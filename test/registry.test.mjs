import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { execFileSync } from 'node:child_process'
import {
  LINES,
  REGISTRY,
  combine,
  fileAddress,
  gather,
  lineOf,
  main,
  orderLines,
} from '../scripts/registry.mjs'
import { manifest } from './helpers.mjs'

const mount = (examples) => {
  const root = mkdtempSync(join(tmpdir(), 'druxt-examples-'))
  for (const [directory, content] of Object.entries(examples)) {
    mkdirSync(join(root, directory), { recursive: true })
    if (content !== null) {
      writeFileSync(
        join(root, directory, 'example.json'),
        typeof content === 'string' ? content : JSON.stringify(content),
      )
    }
  }
  return root
}

const quiet = (run) => {
  const { log, error } = console
  const said = []
  console.log = console.error = (line) => said.push(line)
  try {
    return { status: run(), said }
  } finally {
    Object.assign(console, { log, error })
  }
}

test('gathers the examples that have a manifest, in order', () => {
  const root = mount({
    umami: manifest(),
    dashi: manifest({ name: 'dashi', ui: 'tailwind' }),
    'druxt-site': null,
    '.github': null,
  })
  const { examples, problems } = gather(root)
  assert.deepEqual(problems, [])
  assert.deepEqual(
    examples.map((example) => example.directory),
    ['dashi', 'umami'],
  )
})

test('lists the examples in the order they are mounted', () => {
  const root = mount({
    dashi: manifest({ name: 'dashi', ui: 'tailwind' }),
    haven: manifest({ name: 'haven', ui: 'daisyui' }),
    umami: manifest(),
    vue: manifest({ name: 'vue', renderer: 'vue', ui: 'tailwind' }),
  })
  writeFileSync(
    join(root, '.gitmodules'),
    ['umami', 'haven']
      .map((name) => `[submodule "${name}"]\n\tpath = ${name}\n`)
      .join(''),
  )
  assert.deepEqual(
    gather(root).examples.map((example) => example.directory),
    ['umami', 'haven', 'dashi', 'vue'],
  )
})

test('two examples with one UI framework', () => {
  const root = mount({ umami: manifest(), haven: manifest({ name: 'haven' }) })
  assert.match(
    gather(root).problems.join('\n'),
    /haven and umami both use bootstrap on nuxt/,
  )
})

test('one UI framework on two renderers is not a duplicate', () => {
  const root = mount({
    dashi: manifest({ name: 'dashi', ui: 'tailwind' }),
    vue: manifest({ name: 'vue', ui: 'tailwind', renderer: 'vue' }),
  })
  assert.deepEqual(gather(root).problems, [])
})

test('an example with no UI does not count as a duplicate', () => {
  const root = mount({
    nodejs: manifest({ name: 'nodejs', ui: 'none' }),
    vue: manifest({ name: 'vue', ui: 'none' }),
  })
  assert.deepEqual(gather(root).problems, [])
})

test('examples on two lines', () => {
  const root = mount({
    umami: manifest(),
    dashi: manifest({ ui: 'tailwind', druxt: '1.0.x' }),
  })
  assert.match(gather(root).problems.join('\n'), /more than one Druxt line/)
})

test('a broken manifest is named', () => {
  const root = mount({ umami: '{', dashi: manifest({ ui: '' }) })
  const problems = gather(root).problems.join('\n')
  assert.match(problems, /umami\/example\.json is not valid JSON/)
  assert.match(problems, /dashi\/example\.json needs ui/)
})

test('writes the registry, then finds it current', () => {
  const root = mount({ umami: manifest() })
  assert.equal(quiet(() => main([], root)).status, 0)
  const registry = JSON.parse(readFileSync(join(root, REGISTRY), 'utf8'))
  assert.equal(registry.druxt, '0.x')
  assert.equal(registry.examples[0].directory, 'umami')
  assert.equal(quiet(() => main(['--check'], root)).status, 0)
})

test('a stale registry fails the check', () => {
  const root = mount({ umami: manifest() })
  quiet(() => main([], root))
  writeFileSync(
    join(root, 'umami', 'example.json'),
    JSON.stringify(manifest({ ui: 'tailwind' })),
  )
  const { status, said } = quiet(() => main(['--check'], root))
  assert.equal(status, 1)
  assert.match(said.join('\n'), /examples\.json is stale/)
})

test('no registry file fails the check', () => {
  const root = mount({ umami: manifest() })
  assert.equal(quiet(() => main(['--check'], root)).status, 1)
})

test('problems stop the registry being written', () => {
  const root = mount({ umami: '{' })
  assert.equal(quiet(() => main([], root)).status, 1)
})

test('a line with no examples yet has an empty registry', () => {
  const root = mount({ 'druxt-site': null })
  assert.equal(quiet(() => main([], root)).status, 0)
  assert.deepEqual(JSON.parse(readFileSync(join(root, REGISTRY), 'utf8')), {
    druxt: null,
    examples: [],
  })
})

test('two examples with one name', () => {
  const { problems } = gather(
    mount({ umami: manifest(), copy: manifest({ ui: 'tailwind' }) }),
  )
  assert.match(problems.join('\n'), /copy and umami are both named umami/)
})

test('lines run newest first, with a compat branch after its line', () => {
  assert.deepEqual(
    orderLines([
      '0.x',
      '2.0.x-compat',
      'main',
      '1.0.x',
      '2.0.x',
      '1.x',
      'feature/2.0.x',
      '10.0.x',
    ]),
    ['10.0.x', '2.0.x', '2.0.x-compat', '1.x', '1.0.x', '0.x'],
  )
})

test('every line in one file, with the names a reader sees', () => {
  const { text, problems } = combine({
    '0.x': JSON.stringify({ druxt: null, examples: [] }),
    '2.0.x': JSON.stringify({ druxt: '2.0.x', examples: [manifest()] }),
    '1.0.x': undefined,
  })
  assert.deepEqual(problems, [])
  const registry = JSON.parse(text)
  assert.deepEqual(
    registry.lines.map((line) => [line.druxt, line.examples.length]),
    [
      ['2.0.x', 1],
      ['0.x', 0],
    ],
  )
  assert.equal(registry.labels.ui.tailwind, 'Tailwind CSS')
  assert.equal(registry.labels.renderer.node, 'Node.js')
  assert.equal(registry.labels.features['sign-in'], 'Sign in')
})

test("a line's registry that cannot be read is named", () => {
  const { problems } = combine({ '0.x': '{', '1.0.x': '{}' })
  assert.match(problems.join('\n'), /examples\.json on 0\.x cannot be read/)
  assert.match(problems.join('\n'), /examples\.json on 1\.0\.x cannot be read/)
})

test("a file's address is on GitHub, at one commit", () => {
  assert.equal(
    fileAddress(
      'https://github.com/druxt/druxt-example-umami',
      'abc123',
      './docs/poster.webp',
    ),
    'https://raw.githubusercontent.com/druxt/druxt-example-umami/abc123/docs/poster.webp',
  )
  assert.equal(
    fileAddress(
      'https://github.com/druxt/druxt-example-umami',
      'abc123',
      'docs/poster#wide.webp',
    ),
    'https://raw.githubusercontent.com/druxt/druxt-example-umami/abc123/docs/poster%23wide.webp',
  )
  assert.equal(
    fileAddress('https://example.com/druxt/umami', 'abc123', 'poster.webp'),
    '',
  )
})

// A repository with a remote that has each Druxt line as a branch.
const git = (cwd, ...args) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_SYSTEM: '/dev/null',
    },
  })

const lines = (registries) => {
  const remote = mkdtempSync(join(tmpdir(), 'druxt-examples-remote-'))
  git(remote, 'init', '--quiet', '--initial-branch=0.x')
  for (const [line, registry] of Object.entries(registries)) {
    git(remote, 'checkout', '--quiet', '--orphan', line)
    // An orphan branch starts with the last branch's files.
    rmSync(join(remote, REGISTRY), { force: true })
    if (registry) {
      writeFileSync(join(remote, REGISTRY), JSON.stringify(registry))
    }
    writeFileSync(join(remote, 'README.md'), line)
    git(remote, 'add', '--all')
    git(remote, 'commit', '--quiet', '--message', line)
  }
  const root = mkdtempSync(join(tmpdir(), 'druxt-examples-clone-'))
  git(root, 'clone', '--quiet', '--branch', '0.x', remote, '.')
  return root
}

test('the default branch gathers every line from the remote', () => {
  const root = lines({
    '0.x': { druxt: null, examples: [] },
    '1.0.x': null,
    '2.0.x': { druxt: '2.0.x', examples: [manifest({ druxt: '2.0.x' })] },
    'feature/site': { druxt: '9.x', examples: [] },
  })
  assert.equal(lineOf(root), '0.x')
  // Nothing writes registry.json unasked while the branch has none.
  assert.equal(quiet(() => main([], root)).status, 0)
  assert.equal(quiet(() => main(['--check'], root)).status, 0)

  assert.equal(quiet(() => main(['--lines'], root)).status, 0)
  const registry = JSON.parse(readFileSync(join(root, LINES), 'utf8'))
  assert.deepEqual(
    registry.lines.map((line) => [line.druxt, line.examples.length]),
    [
      ['2.0.x', 1],
      ['0.x', 0],
    ],
  )
  assert.equal(quiet(() => main(['--check'], root)).status, 0)

  // Another line moves: the file here is stale until it is written again.
  git(root, 'update-ref', 'refs/remotes/origin/2.0.x', 'origin/1.0.x')
  const { status, said } = quiet(() => main(['--check'], root))
  assert.equal(status, 1)
  assert.match(said.join('\n'), /registry\.json is stale/)
})

test('a branch that is not a line names its line, or is refused', () => {
  const root = lines({ '0.x': { druxt: null, examples: [] } })
  git(root, 'checkout', '--quiet', '-b', 'feature/registry')
  const { status, said } = quiet(() => main(['--lines'], root))
  assert.equal(status, 1)
  assert.match(said.join('\n'), /Name it with --line/)
  assert.equal(quiet(() => main(['--lines', '--line', '0.x'], root)).status, 0)
})

test("a poster's address is at the commit the example is mounted at", () => {
  const root = lines({ '0.x': { druxt: null, examples: [] } })
  const commit = '1'.repeat(40)
  git(root, 'update-index', '--add', '--cacheinfo', `160000,${commit},umami`)
  mkdirSync(join(root, 'umami'))
  writeFileSync(
    join(root, 'umami', 'example.json'),
    JSON.stringify(
      manifest({ poster: 'docs/poster.webp', posterWide: 'docs/wide.webp' }),
    ),
  )
  mkdirSync(join(root, 'umami', 'docs'))
  for (const name of ['poster', 'wide']) {
    writeFileSync(join(root, 'umami', 'docs', `${name}.webp`), '')
  }
  const { examples, problems } = gather(root)
  assert.deepEqual(problems, [])
  assert.equal(
    examples[0].poster,
    `https://raw.githubusercontent.com/druxt/druxt-example-umami/${commit}/docs/poster.webp`,
  )
  assert.match(examples[0].posterWide, /\/docs\/wide\.webp$/)
})

test('a poster on an example that is not mounted has no address', () => {
  const { problems } = gather(
    mount({ umami: manifest({ poster: 'docs/poster.webp' }) }),
  )
  assert.match(problems.join('\n'), /its address cannot be worked out/)
})

const mounts = (root, ...names) =>
  writeFileSync(
    join(root, '.gitmodules'),
    names.map((name) => `[submodule "${name}"]\n\tpath = ${name}\n`).join(''),
  )

test('a mount that was not fetched is a problem, not an example less', () => {
  const root = mount({ umami: manifest(), vue: null })
  mounts(root, 'umami', 'vue')
  const { problems } = gather(root)
  assert.equal(problems.length, 1)
  assert.match(problems[0], /^vue\/ is mounted and holds no files/)
  assert.match(problems[0], /git submodule update --init vue/)
})

test('a mount whose directory is missing is a problem too', () => {
  const root = mount({ umami: manifest() })
  mounts(root, 'umami', 'vue')
  assert.match(gather(root).problems.join(), /^vue\/ is mounted/)
})

test('a mounted example with no manifest is a problem', () => {
  const root = mount({ umami: manifest(), commerce: null })
  writeFileSync(join(root, 'commerce', 'README.md'), '# Commerce')
  mounts(root, 'umami', 'commerce')
  const { problems } = gather(root)
  assert.equal(problems.length, 1)
  assert.match(problems[0], /^commerce\/ is mounted and has no example\.json/)
})

test('a poster that is not in the example is named', () => {
  const root = mount({ umami: manifest({ poster: 'docs/none.webp' }) })
  git(root, 'init', '--quiet')
  git(
    root,
    'update-index',
    '--add',
    '--cacheinfo',
    `160000,${'a'.repeat(40)},umami`,
  )
  assert.match(
    gather(root).problems.join(),
    /umami\/example\.json names docs\/none\.webp as its poster, and there is no such file/,
  )
})

test('a manifest that is not an object is named', () => {
  const { examples, problems } = gather(mount({ umami: 'null' }))
  assert.deepEqual(examples, [])
  assert.deepEqual(problems, ['umami/example.json does not hold an object.'])
})

test('a manifest does not name its own directory', () => {
  const { examples } = gather(
    mount({ umami: manifest({ directory: 'missing' }) }),
  )
  assert.equal(examples[0].directory, 'umami')
})

test("an example that names another line is a problem on this line's branch", () => {
  const root = mount({ umami: manifest() })
  const { status, said } = quiet(() => main(['--line', '1.0.x'], root))
  assert.equal(status, 1)
  assert.match(
    said.join('\n'),
    /umami\/example\.json names Druxt 0\.x, and this is the 1\.0\.x branch/,
  )
})
