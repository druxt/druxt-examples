#!/usr/bin/env node
/**
 * Checks the example repositories mounted here as submodules.
 *
 *   node scripts/mounts.mjs [--branch <name>]
 *
 * Each example is a repository of its own, druxt/druxt-example-<name>,
 * mounted at <name>/ on the branch of the Druxt line this branch is for. A
 * line's branch is made by copying another's, and a mount left on the old
 * line would run that line's example under this line's name. This script
 * fails when a mount names another repository, another directory or another
 * line.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LINE } from './check-example.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..')

/** Where an example's repository is, by its name. */
export const urlOf = (name) =>
  `https://github.com/druxt/druxt-example-${name}.git`

/**
 * Reads the submodules a .gitmodules file names.
 *
 * @param {string} text - The file's text.
 * @returns {Array<{ name: string, path?: string, url?: string, branch?: string }>}
 *   Each submodule with its settings.
 */
export const parse = (text) => {
  const mounts = new Map()
  // Git reads its own file, so a header with a comment after it, or any other
  // form Git takes, is not left out here.
  const list = text.trim()
    ? execFileSync('git', ['config', '--file', '-', '--null', '--list'], {
        encoding: 'utf8',
        input: text,
      })
    : ''
  for (const entry of list.split('\0')) {
    const [, name, key, value] =
      /^submodule\.([^]+)\.(path|url|branch)\n([^]*)$/.exec(entry) || []
    if (name)
      mounts.set(name, { ...(mounts.get(name) || { name }), [key]: value })
  }
  return [...mounts.values()]
}

/**
 * Checks the mounts against the rules.
 *
 * @param {ReturnType<typeof parse>} mounts - The submodules.
 * @param {{ branch?: string }} [options] - The branch this is, to hold the
 *   mounts to it when it is a Druxt line.
 * @returns {string[]} A sentence for each thing wrong.
 */
export const checkMounts = (mounts, { branch } = {}) => {
  const wrong = []
  const line = branch && LINE.test(branch) ? branch : undefined
  for (const { name, path, url, branch: mounted } of mounts) {
    if (!/^[a-z][a-z0-9-]*$/.test(path || '')) {
      wrong.push(
        `${name} is mounted at "${path}", which is not a lowercase slug.`,
      )
      continue
    }
    if (url !== urlOf(path)) {
      wrong.push(
        `${path}/ is mounted from ${url}. Mount it from ${urlOf(path)}.`,
      )
    }
    if (!mounted || !LINE.test(mounted)) {
      wrong.push(
        `${path}/ names the branch "${mounted ?? ''}". Name the Druxt line it follows, such as 1.0.x.`,
      )
    } else if (line && mounted !== line) {
      wrong.push(
        `${path}/ follows the ${mounted} branch on the ${line} branch. Set its branch to ${line}.`,
      )
    }
  }
  const lines = [...new Set(mounts.map((mount) => mount.branch))]
  if (!line && lines.length > 1) {
    wrong.push(`The mounts follow more than one line: ${lines.join(', ')}.`)
  }
  return wrong
}

/** The branch checked out, or nothing outside a branch. */
const checkedOut = (root) => {
  try {
    return execFileSync('git', ['-C', root, 'branch', '--show-current'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return undefined
  }
}

/**
 * The command.
 *
 * @param {string[]} argv - The command's arguments.
 * @param {string} [root] - The repository.
 * @returns {number} The exit status.
 */
export const main = (argv, root = ROOT) => {
  const file = join(root, '.gitmodules')
  const mounts = existsSync(file) ? parse(readFileSync(file, 'utf8')) : []
  const branch = argv.includes('--branch')
    ? argv[argv.indexOf('--branch') + 1]
    : checkedOut(root)
  const wrong = checkMounts(mounts, { branch })
  for (const sentence of wrong) console.error(sentence)
  if (wrong.length) return 1
  console.log(
    `${mounts.length} example(s) mounted: ${mounts.map(({ path }) => path).join(', ') || 'none'}.`,
  )
  return 0
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(main(process.argv.slice(2)))
}
