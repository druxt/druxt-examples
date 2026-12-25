import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkMounts, main, parse, urlOf } from '../scripts/mounts.mjs'

const mount = (path, changes = {}) => ({
  name: path,
  path,
  url: urlOf(path),
  branch: '0.x',
  ...changes,
})

test('reads the submodules from .gitmodules', () => {
  const text = [
    '[submodule "umami"]',
    '\tpath = umami',
    '\turl = https://github.com/druxt/druxt-example-umami.git',
    '\tbranch = 0.x',
    '[submodule "vue"]',
    '\tpath = vue',
    '\turl = https://github.com/druxt/druxt-example-vue.git',
    '\tbranch = 0.x',
    '',
  ].join('\n')
  assert.deepEqual(parse(text), [mount('umami'), mount('vue')])
})

test('reads a header with a comment after it, as Git does', () => {
  const text = [
    '[submodule "umami"] # The magazine',
    '\tpath = umami',
    '\turl = https://github.com/druxt/another.git',
    '\tbranch = 0.x',
  ].join('\n')
  assert.match(checkMounts(parse(text))[0], /umami\/ is mounted from/)
})

test('the branch checked out is the line, when none is named', () => {
  const root = mkdtempSync(join(tmpdir(), 'druxt-mounts-'))
  execFileSync('git', ['init', '--quiet', '--initial-branch=2.0.x', root])
  const settings = Object.entries(mount('umami', { branch: '1.0.x' }))
    .filter(([key]) => key !== 'name')
    .map(([key, value]) => `\t${key} = ${value}\n`)
  writeFileSync(
    join(root, '.gitmodules'),
    `[submodule "umami"]\n${settings.join('')}`,
  )
  assert.equal(main([], root), 1)
  assert.equal(main(['--branch', '1.0.x'], root), 0)
})

test('mounts on their own line keep every rule', () => {
  const mounts = [mount('umami'), mount('nodejs')]
  assert.deepEqual(checkMounts(mounts), [])
  assert.deepEqual(checkMounts(mounts, { branch: '0.x' }), [])
  // A branch that is not a line, such as a feature branch, holds them to
  // one another.
  assert.deepEqual(checkMounts(mounts, { branch: 'feature/mounts' }), [])
})

test("a mount left on another line's branch", () => {
  const [wrong] = checkMounts([mount('umami')], { branch: '1.0.x' })
  assert.match(wrong, /umami\/ follows the 0\.x branch on the 1\.0\.x branch/)
  const mixed = checkMounts([mount('umami'), mount('vue', { branch: '1.0.x' })])
  assert.match(mixed[0], /more than one line: 0\.x, 1\.0\.x/)
})

test('a mount with no branch, or one that is not a line', () => {
  for (const branch of [undefined, 'main']) {
    const [wrong] = checkMounts([mount('umami', { branch })])
    assert.match(wrong, /Name the Druxt line it follows/)
  }
})

test('a mount from another repository, or at another directory', () => {
  assert.match(
    checkMounts([
      mount('umami', {
        url: 'https://github.com/druxt/umami.demo.druxtjs.org.git',
      }),
    ])[0],
    /Mount it from https:\/\/github\.com\/druxt\/druxt-example-umami\.git/,
  )
  assert.match(
    checkMounts([mount('umami', { path: 'sites/umami' })])[0],
    /not a lowercase slug/,
  )
})

test("this repository's own mounts keep the rules", () => {
  const file = fileURLToPath(new URL('../.gitmodules', import.meta.url))
  assert.deepEqual(checkMounts(parse(readFileSync(file, 'utf8'))), [])
})
