import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findPrivateRefs } from '../scripts/lint-private-refs.mjs'

const hosts = (text) => findPrivateRefs(text).map(({ host }) => host)

test('a private host is found however its address is written', () => {
  for (const [text, host] of [
    ['http://10.1.2.3/', '10.1.2.3'],
    ['HTTP://10.1.2.3', '10.1.2.3'],
    ['See http://10.1.2.3.', '10.1.2.3'],
    ['https://user:token@cms.internal/x', 'cms.internal'],
    ['git@cms.internal:a/b.git', 'cms.internal'],
    ['http://[fd00::]/', 'fd00::'],
    ['http://[fe80::1]', 'fe80::1'],
    ['https://127.cms.internal/', '127.cms.internal'],
  ]) {
    assert.deepEqual(hosts(text), [host], text)
  }
})

test('a public host, and this computer, are left alone', () => {
  for (const text of [
    'https://druxtjs.org/?mail=x@10.1.2.3',
    'http://127.0.0.1:3000',
    'http://localhost:3000',
    'http://[::1]:3000',
    'https://example.ddev.site',
  ]) {
    assert.deepEqual(hosts(text), [], text)
  }
})

test('a long line does not make it slow', () => {
  const start = Date.now()
  hosts('a'.repeat(500000))
  assert.ok(Date.now() - start < 1000)
})
