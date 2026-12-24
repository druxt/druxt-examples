import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkExample } from '../scripts/check-example.mjs'
import { example, manifest, pkg } from './helpers.mjs'

const rules = (directory, options) =>
  checkExample(directory, options).map((failure) => failure.rule)

test('an example that keeps every rule', () => {
  assert.deepEqual(checkExample(example(), { branch: '0.x' }), [])
})

test('a missing manifest', () => {
  assert.deepEqual(rules(example({ 'example.json': null })), ['manifest'])
})

test('a manifest that is not JSON', () => {
  assert.deepEqual(rules(example({ 'example.json': '{' })), ['manifest'])
})

test('a manifest with a field missing names the field', () => {
  const failures = checkExample(
    example({ 'example.json': manifest({ ui: '' }) }),
  )
  assert.deepEqual(
    failures.map(({ rule }) => rule),
    ['manifest'],
  )
  assert.match(failures[0].message, /needs ui/)
})

test('a line that is not a branch name', () => {
  const failures = checkExample(
    example({ 'example.json': manifest({ druxt: 'latest' }) }),
  )
  assert.deepEqual(
    failures.map(({ rule }) => rule),
    ['manifest'],
  )
  assert.match(failures[0].message, /Name it as its branch is named/)
})

test('compat and three-part lines are lines', () => {
  for (const druxt of ['1.0.x', '2.0.x', '2.0.x-compat']) {
    assert.deepEqual(
      rules(example({ 'example.json': manifest({ druxt }) })),
      [],
    )
  }
})

test('a manifest on the wrong branch', () => {
  assert.deepEqual(rules(example(), { branch: '1.0.x' }), ['manifest-branch'])
})

test('a feature only Drupal serves must be a feature', () => {
  const [failure] = checkExample(
    example({ 'example.json': manifest({ drupalOnly: ['sockets'] }) }),
  )
  assert.match(failure.message, /sockets in drupalOnly but not in features/)
})

test('links need a repository and a StackBlitz address', () => {
  const [failure] = checkExample(
    example({ 'example.json': manifest({ links: {} }) }),
  )
  assert.match(failure.message, /links\.repository and links\.stackblitz/)
})

test('a linked dependency', () => {
  const directory = example({
    'package.json': pkg({
      dependencies: { druxt: 'link:../../packages/druxt' },
    }),
  })
  assert.deepEqual(rules(directory), ['standalone'])
})

test('a file dependency inside the frontend is allowed, and one above it is not', () => {
  const inside = example({
    'package.json': pkg({ dependencies: { theme: 'file:vendor/theme.tgz' } }),
  })
  assert.deepEqual(rules(inside), [])
  const above = example({
    'package.json': pkg({ dependencies: { theme: 'file:../theme' } }),
  })
  assert.deepEqual(rules(above), ['standalone'])
})

test('no packageManager, and no dev or test script', () => {
  const directory = example({
    'package.json': pkg({ packageManager: undefined, scripts: {} }),
  })
  assert.deepEqual(rules(directory), ['package-manager', 'scripts', 'scripts'])
})

test('a frontend in a directory of its own', () => {
  const directory = example({
    'example.json': manifest({ app: 'nuxt' }),
    'package.json': null,
    'test/smoke.spec.mjs': null,
    'nuxt/package.json': pkg(),
    'nuxt/test/smoke.spec.mjs': '',
  })
  assert.deepEqual(rules(directory), [])
})

test('an app outside the repository', () => {
  const [failure] = checkExample(
    example({ 'example.json': manifest({ app: '../nuxt' }) }),
  )
  assert.match(failure.message, /outside the repository/)
})

test('a smoke spec in a test package beside the frontend', () => {
  const directory = example({
    'example.json': manifest({
      app: 'nuxt',
      smoke: 'e2e/specs/smoke.spec.js',
    }),
    'package.json': null,
    'test/smoke.spec.mjs': null,
    'nuxt/package.json': pkg({ scripts: { dev: 'node scripts/dev.mjs' } }),
    'e2e/package.json': { scripts: { test: 'playwright test' } },
    'e2e/specs/smoke.spec.js': '',
  })
  assert.deepEqual(rules(directory), [])
})

test('a smoke spec in the repository, with the frontend in a directory', () => {
  const directory = example({
    'example.json': manifest({ app: 'nuxt' }),
    'package.json': { scripts: { test: 'playwright test' } },
    'nuxt/package.json': pkg({ scripts: { dev: 'node scripts/dev.mjs' } }),
  })
  assert.deepEqual(rules(directory), [])
})

test('a smoke spec the manifest names and the repository lacks', () => {
  const [failure, ...rest] = checkExample(
    example({ 'example.json': manifest({ smoke: 'e2e/smoke.spec.js' }) }),
  )
  assert.equal(failure.rule, 'smoke-spec')
  assert.match(failure.message, /e2e\/smoke\.spec\.js/)
  assert.deepEqual(rest, [])
})

test('a smoke spec outside the repository, or under another name', () => {
  for (const [smoke, pattern] of [
    ['../smoke.spec.mjs', /outside the repository/],
    ['test/../../smoke.spec.mjs', /outside the repository/],
    ['e2e/specs/navigation.spec.js', /called smoke\.spec/],
  ]) {
    const failures = checkExample(
      example({ 'example.json': manifest({ smoke }) }),
    )
    assert.match(failures[0].message, pattern)
  }
})

test('a test package with no test script', () => {
  const directory = example({
    'example.json': manifest({ smoke: 'e2e/smoke.spec.js' }),
    'e2e/package.json': { scripts: {} },
    'e2e/smoke.spec.js': '',
  })
  const failures = checkExample(directory)
  assert.deepEqual(
    failures.map(({ rule }) => rule),
    ['scripts'],
  )
  assert.match(failures[0].message, /e2e\/package\.json has no test script/)
})

test('a missing smoke spec', () => {
  assert.deepEqual(rules(example({ 'test/smoke.spec.mjs': null })), [
    'smoke-spec',
  ])
})

test('a backend the manifest claims and the repository lacks', () => {
  assert.deepEqual(rules(example({ 'drupal/composer.json': null })), [
    'backend',
  ])
})

test('an example with no backend of its own', () => {
  const directory = example({
    'example.json': manifest({ drupal: false }),
    'drupal/composer.json': null,
  })
  assert.deepEqual(rules(directory), [])
})

test('a README with no StackBlitz link and no real Drupal', () => {
  assert.deepEqual(rules(example({ 'README.md': '# Umami' })), [
    'stackblitz',
    'real-drupal',
  ])
})

test('a missing README', () => {
  assert.deepEqual(rules(example({ 'README.md': null })), ['readme'])
})

test('a manifest that is not an object', () => {
  for (const content of ['null', '[]', '"umami"']) {
    const failures = checkExample(example({ 'example.json': content }))
    assert.deepEqual(
      failures.map(({ rule }) => rule),
      ['manifest'],
    )
    assert.match(failures[0].message, /does not hold an object/)
  }
})

test('a dependency on a directory is held to where its path leads', () => {
  const standalone = (theme) =>
    rules(example({ 'package.json': pkg({ dependencies: { theme } }) }))
  for (const theme of [
    'file:./../theme',
    'file:vendor/../../theme',
    'file:/srv/theme',
    'file:~/theme',
    'file:..\\theme',
    'file:vendor\\..\\..\\theme',
    '..\\theme',
    'C:\\theme',
    'vendor/../../theme.tgz',
    '../theme.tar.gz',
    '../theme',
  ]) {
    assert.deepEqual(standalone(theme), ['standalone'], theme)
  }
  for (const theme of [
    'file:./vendor/theme.tgz',
    'file:vendor\\theme.tgz',
    'vendor/theme.tgz',
    'https://example.com/a/../../theme.tgz',
    'file:vendor/../theme',
    './vendor/theme',
  ]) {
    assert.deepEqual(standalone(theme), [], theme)
  }
})

test('an override inside an override is checked too', () => {
  const directory = example({
    'package.json': pkg({
      overrides: {
        'is-odd': { '.': '3.0.1', 'is-number': 'file:../is-number' },
        'is-even': { '.': 'link:../is-even' },
      },
    }),
  })
  const failures = checkExample(directory)
  assert.deepEqual(
    failures.map(({ rule }) => rule),
    ['standalone'],
  )
  assert.match(failures[0].message, /overrides\.is-odd\.is-number/)
  assert.match(failures[0].message, /overrides\.is-even\.\. \(link:/)
})

test('the command checks the directory it is given', () => {
  const script = fileURLToPath(
    new URL('../scripts/check-example.mjs', import.meta.url),
  )
  const run = (args, cwd) =>
    spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
  const good = example()
  const bad = example({ 'example.json': null })

  assert.equal(run([good], bad).status, 0)
  assert.equal(run([bad], good).status, 1)
  assert.equal(run([], good).status, 0)
  assert.equal(run([good, '--branch', '0.x'], bad).status, 0)
  assert.equal(run(['--branch', '0.x', good], bad).status, 0)
  assert.match(run(['--branch', '1.0.x'], good).stderr, /manifest-branch/)
})
