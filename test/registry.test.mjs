import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { REGISTRY, gather, main } from '../scripts/registry.mjs'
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

test('two examples with one UI framework', () => {
  const root = mount({ umami: manifest(), haven: manifest({ name: 'haven' }) })
  assert.match(
    gather(root).problems.join('\n'),
    /haven and umami both use bootstrap/,
  )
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
  assert.match(said.join('\n'), /does not match the manifests/)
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
