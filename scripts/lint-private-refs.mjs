/**
 * Fails if a tracked file points at a host only the author can reach.
 *
 * This repository is public and its examples are what people copy, so a
 * private URL in it is in front of everyone: in a comment, a lock file or a
 * patch description as much as in the README.
 *
 * The rule is the shape of the host, not a list of known hostnames: anything
 * that resolves only inside a private network. localhost and the loopback
 * addresses are how the examples run, so they are the exceptions.
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Development hosts that are meant to be here. */
const ALLOWED = [/^localhost$/i, /^127(?:\.\d{1,3}){3}$/, /^::1$/]

/** Hosts nobody outside the author's network can resolve. */
const PRIVATE_HOST = [
  /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(local|internal|lan|home|home\.arpa|corp|intranet)$/i,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/,
  /^f[cd][0-9a-f]{2}:/i,
  /^fe[89ab][0-9a-f]:/i,
]

/**
 * The host after a scheme's `://`, or after `git@`. The scheme itself is not
 * matched, since looking for one at every character makes a long line slow.
 *
 * Userinfo is stepped over rather than captured, because a git remote often
 * carries it, as in `https://user:token@host/path`, and capturing the user
 * instead of the host would let the whole URL through. It ends before a path,
 * a query or a fragment, so an address in those is never read as the host.
 */
const URL_HOST =
  /(?::\/\/(?:[^/?#@\s]*@)?|\bgit@)(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9._-]+)/gi

/**
 * A host as a browser reads it, so that an address is judged the same in any
 * spelling: `0x0a00000c` is `10.0.0.12`, and `0:0:0:0:0:0:0:1` is `::1`. An
 * IPv6 address that carries an IPv4 one, as `::ffff:10.0.0.12` does, is that
 * IPv4 address. Anything that is no host is returned as it is.
 *
 * @param {string} written - The host, without brackets.
 * @returns {string} The host to judge.
 */
function normal(written) {
  let host
  try {
    const { hostname } = new URL(
      `http://${written.includes(':') ? `[${written}]` : written}/`,
    )
    host = hostname.replace(/^\[|\]$/g, '')
  } catch {
    return written
  }
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host)
  if (!hex) return host
  const [high, low] = [parseInt(hex[1], 16), parseInt(hex[2], 16)]
  return [high >> 8, high & 255, low >> 8, low & 255].join('.')
}

/**
 * Whether only a private network resolves a host.
 *
 * @param {string} host - The host, in any spelling.
 * @returns {boolean} True for a private one.
 */
function isPrivate(host) {
  const judged = normal(host)
  if (ALLOWED.some((pattern) => pattern.test(judged))) return false
  return PRIVATE_HOST.some((pattern) => pattern.test(judged))
}

/**
 * What follows a scheme, for a URL parser to find the host in: it may be
 * percent-encoded, or behind more than one `@`, where a pattern reads another.
 */
const URL_AFTER = /:\/\/(?=([^\s"'`<>]{1,2048}))/g

/**
 * The host a browser takes from what follows a scheme.
 *
 * @param {string} rest - The URL without its scheme.
 * @returns {string|undefined} The host, or nothing when it is no URL.
 */
function parsed(rest) {
  try {
    return new URL(`http://${rest}`).hostname.replace(/^\[|\]$|[^\w\]]+$/g, '')
  } catch {
    return undefined
  }
}

/**
 * Every private host a text refers to, with the line it is on.
 *
 * @param {string} text - The text.
 * @returns {{ line: number, host: string }[]} The references.
 */
export function findPrivateRefs(text) {
  const found = []
  text.split('\n').forEach((line, index) => {
    // By where each reference starts, so one that both readings find is one.
    const refs = new Map()
    for (const match of line.matchAll(URL_AFTER)) {
      const host = parsed(match[1])
      if (host && isPrivate(host)) refs.set(match.index, host)
    }
    for (const match of line.matchAll(URL_HOST)) {
      // A bracketed address is whole as written, colons at its end included.
      // Any other host may have the sentence's punctuation after it.
      const host = match[1].startsWith('[')
        ? match[1].slice(1, -1)
        : match[1].replace(/[.:]+$/, '')
      if (isPrivate(host)) refs.set(match.index, host)
    }
    for (const [, host] of [...refs].sort(([a], [b]) => a - b))
      found.push({ line: index + 1, host })
  })
  return found
}

/** The tracked files, which are the ones that get published. */
export function trackedFiles(root = ROOT) {
  return execFileSync('git', ['-C', root, 'ls-files', '-z'], {
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean)
}

/**
 * The rule's own source and test name private hosts on purpose: the patterns
 * here, the examples there. Nothing else is exempt. A marker anyone could
 * paste to opt a line out would in time be pasted over a real leak.
 */
const SELF = ['tools/lint-private-refs.mjs', 'test/private-refs.test.mjs']

/**
 * Reads every tracked text file for private hosts.
 *
 * @param {string} [root] - The repository.
 * @returns {string[]} One `file:line: host` for each reference.
 */
export function lintPrivateRefs(root = ROOT) {
  const problems = []
  for (const file of trackedFiles(root)) {
    if (SELF.includes(file)) continue
    let text
    try {
      text = fs.readFileSync(path.join(root, file), 'utf8')
    } catch (error) {
      // A submodule is listed as a file and is a directory, and a deleted file
      // is listed until the deletion is staged. Any other failure would leave
      // a file unread behind a clean result.
      if (!['EISDIR', 'ENOENT'].includes(error.code)) throw error
      continue
    }
    if (text.includes('\0')) continue
    for (const hit of findPrivateRefs(text)) {
      problems.push(`${file}:${hit.line}: ${hit.host}`)
    }
  }
  return problems
}

/**
 * What the command does, apart from the entry guard so a test can call it.
 *
 * @param {string} [root] - The repository.
 * @returns {number} The exit code.
 */
export function main(root = ROOT) {
  const problems = lintPrivateRefs(root)
  if (problems.length > 0) {
    console.error(
      [
        'These tracked files reference a host that only resolves on a private network:',
        '',
        ...problems.map((problem) => `  ${problem}`),
        '',
        'This repository is public. Replace the reference with a public one,',
        'or describe the thing without a URL.',
      ].join('\n'),
    )
    return 1
  }
  console.log('No private hosts referenced by tracked files.')
  return 0
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(main())
}
