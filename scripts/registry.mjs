#!/usr/bin/env node
/**
 * Gathers the manifest of each example mounted here into examples.json, the
 * registry for this line. On the default branch it also writes
 * registry.json, every line's registry in one file.
 *
 *   node scripts/registry.mjs           Write the registries.
 *   node scripts/registry.mjs --check   Fail when one is stale.
 *
 *   --lines          Write registry.json when the branch has none yet.
 *   --line <name>    The Druxt line this checkout is, when its branch is
 *                    not named after one. Its examples.json is read from
 *                    the files here, and every other line's from the remote.
 *   --remote <name>  The remote the other lines are read from. origin, when
 *                    not given.
 *   --fetch          Fetch the other lines' branches first, as CI has to.
 *
 * A directory is an example when it holds a manifest. The directories
 * carried over from druxt.js hold none, so the registry leaves them out.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  LABELS,
  LINE,
  MANIFEST,
  POSTERS,
  checkManifest,
} from './check-example.mjs'
import { parse } from './mounts.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..')

/** The file name of a line's registry. */
export const REGISTRY = 'examples.json'

/** The file name of every line's registry together. */
export const LINES = 'registry.json'

const git = (root, ...args) =>
  execFileSync('git', ['-C', root, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })

/**
 * The commit an example is mounted at, as the index has it. A pin that is
 * staged counts, so the registry can be written in the commit that moves it.
 *
 * @param {string} root - The directory the examples are mounted in.
 * @param {string} directory - The example's directory.
 * @returns {string} The commit, or nothing when the directory is not a
 *   mounted repository.
 */
export const pinOf = (root, directory) => {
  try {
    const entry = /^160000 ([0-9a-f]{40}) /.exec(
      git(root, 'ls-files', '--stage', '--', directory),
    )
    return entry ? entry[1] : ''
  } catch (error) {
    return ''
  }
}

/**
 * Where a file of an example is served from, at one commit.
 *
 * @param {string} repository - The example's repository on GitHub, as its
 *   manifest links to it.
 * @param {string} commit - The commit.
 * @param {string} path - The file's path in the repository.
 * @returns {string} The address, or nothing when the repository is not one
 *   on GitHub.
 */
export const fileAddress = (repository, commit, path) => {
  const at = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(
    repository || '',
  )
  return at
    ? `https://raw.githubusercontent.com/${at[1]}/${commit}/${path.replace(/^\.\//, '').split('/').map(encodeURIComponent).join('/')}`
    : ''
}

/**
 * Reads every example's manifest under a directory.
 *
 * @param {string} [root] - The directory the examples are mounted in.
 * @returns {{ examples: object[], problems: string[] }} The manifests, in
 *   the order .gitmodules mounts them, and what is wrong with any of them.
 */
export const gather = (root = ROOT) => {
  const examples = []
  const problems = []
  // A page lists the examples in the registry's order, so the order is
  // chosen here: the one .gitmodules mounts them in. A directory it does
  // not mount comes after those, by name.
  const modules = join(root, '.gitmodules')
  const mounted = existsSync(modules)
    ? parse(readFileSync(modules, 'utf8')).map((mount) => mount.path)
    : []
  const place = (name) =>
    mounted.includes(name) ? mounted.indexOf(name) : mounted.length
  const directories = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()
    .sort((a, b) => place(a) - place(b))

  // A mount that gives no example is a mistake, and leaving it out without a
  // word would write a registry that is short of it.
  for (const path of mounted) {
    if (existsSync(join(root, path, MANIFEST))) continue
    const empty =
      !existsSync(join(root, path)) || !readdirSync(join(root, path)).length
    problems.push(
      empty
        ? `${path}/ is mounted and holds no files. Fetch it with git submodule update --init ${path}.`
        : `${path}/ is mounted and has no ${MANIFEST}. Give the example one, or unmount it until it has.`,
    )
  }

  for (const directory of directories) {
    const file = join(root, directory, MANIFEST)
    if (!existsSync(file)) continue
    let manifest
    try {
      manifest = JSON.parse(readFileSync(file, 'utf8'))
    } catch (error) {
      problems.push(
        `${directory}/${MANIFEST} is not valid JSON: ${error.message}`,
      )
      continue
    }
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
      problems.push(`${directory}/${MANIFEST} does not hold an object.`)
      continue
    }
    const wrong = checkManifest(manifest)
    for (const sentence of wrong) {
      problems.push(`${directory}/${MANIFEST} ${sentence}.`)
    }
    // The directory is where the example is mounted, whatever its manifest says.
    const example = { ...manifest, directory }
    // A page that shows a poster loads it from an address, not from a path
    // in a repository it has no copy of.
    const posters = wrong.length
      ? []
      : POSTERS.filter((field) => manifest[field] !== undefined)
    const missing = posters.filter(
      (field) => !existsSync(join(root, directory, manifest[field])),
    )
    for (const field of missing) {
      problems.push(
        `${directory}/${MANIFEST} names ${manifest[field]} as its ${field}, and there is no such file.`,
      )
    }
    if (posters.length) {
      const commit = pinOf(root, directory)
      const address = (path) =>
        commit && fileAddress(manifest.links.repository, commit, path)
      if (!address(manifest[posters[0]])) {
        problems.push(
          `${directory}/${MANIFEST} names a poster, and its address cannot be worked out. The example has to be mounted as a submodule, with links.repository on GitHub.`,
        )
      } else {
        for (const field of posters) example[field] = address(manifest[field])
      }
    }
    examples.push(example)
  }

  // A page links to an example by its name.
  const byName = new Map()
  for (const example of examples) {
    if (typeof example.name !== 'string') continue
    byName.set(example.name, [
      ...(byName.get(example.name) || []),
      example.directory,
    ])
  }
  for (const [name, users] of byName) {
    if (users.length > 1) {
      problems.push(
        `${users.join(' and ')} are both named ${name}. Each example on a line has a name of its own.`,
      )
    }
  }

  // A reader looks for a UI framework and should find one site for it. An
  // example on another renderer, such as the Vue app, is not one of the
  // sites, and may use a framework that a site also uses.
  const byUi = new Map()
  for (const example of examples) {
    if (!example.ui || example.ui === 'none') continue
    const key = JSON.stringify([example.renderer, example.ui])
    byUi.set(key, [...(byUi.get(key) || []), example.directory])
  }
  for (const [key, users] of byUi) {
    if (users.length > 1) {
      const [renderer, ui] = JSON.parse(key)
      problems.push(
        `${users.join(' and ')} both use ${ui} on ${renderer}. Each example on a renderer shows a different UI framework.`,
      )
    }
  }

  const lines = [...new Set(examples.map((example) => example.druxt))]
  if (lines.length > 1) {
    problems.push(
      `The examples name more than one Druxt line: ${lines.join(', ')}.`,
    )
  }

  return { examples, problems }
}

/**
 * Renders the registry file.
 *
 * @param {object[]} examples - The gathered manifests.
 * @returns {string} The file's contents.
 */
export const render = (examples) =>
  `${JSON.stringify({ druxt: examples[0]?.druxt ?? null, examples }, null, 2)}\n`

/**
 * Puts Druxt's lines in the order a reader wants: the newest first, and a
 * line's compat branch straight after it.
 *
 * @param {string[]} names - The lines, as their branches are named.
 * @returns {string[]} The lines that are lines, in order.
 */
export const orderLines = (names) => {
  const key = (name) => {
    const [major, minor] = name.replace(/-compat$/, '').split('.')
    // 1.x is every minor of 1, so it sorts above 1.0.x.
    return [
      Number(major),
      minor === 'x' ? Infinity : Number(minor),
      name.endsWith('-compat') ? 0 : 1,
    ]
  }
  return [...new Set(names)]
    .filter((name) => LINE.test(name))
    .sort((a, b) => {
      const [left, right] = [key(a), key(b)]
      const at = left.findIndex((part, index) => part !== right[index])
      return at === -1 ? 0 : right[at] - left[at]
    })
}

/**
 * Renders every line's registry as one file.
 *
 * @param {Record<string, string | undefined>} registries - Each line's
 *   examples.json as text, by the line's branch. A line with none yet is
 *   left out.
 * @returns {{ text: string, problems: string[] }} The file's contents, and
 *   what is wrong with any line's registry.
 */
export const combine = (registries) => {
  const problems = []
  const lines = []
  for (const line of orderLines(Object.keys(registries))) {
    if (registries[line] === undefined) continue
    try {
      const { examples } = JSON.parse(registries[line])
      if (!Array.isArray(examples)) throw new Error('it has no examples list')
      lines.push({ druxt: line, examples })
    } catch (error) {
      problems.push(`${REGISTRY} on ${line} cannot be read: ${error.message}`)
    }
  }
  return {
    text: `${JSON.stringify({ lines, labels: LABELS }, null, 2)}\n`,
    problems,
  }
}

/**
 * The Druxt line a checkout is.
 *
 * @param {string} root - The checkout.
 * @param {string} [named] - The line the command was given.
 * @returns {string} The line named, when it is one. Else the branch when it
 *   is a line, else the branch every example is mounted from. Nothing when
 *   none says.
 */
export const lineOf = (root, named) => {
  if (named && LINE.test(named)) return named
  try {
    const branch = git(root, 'rev-parse', '--abbrev-ref', 'HEAD').trim()
    if (LINE.test(branch)) return branch
  } catch (error) {
    // Not a repository: the mounts may still say.
  }
  const file = join(root, '.gitmodules')
  const mounted = existsSync(file)
    ? [...new Set(parse(readFileSync(file, 'utf8')).map((m) => m.branch))]
    : []
  return mounted.length === 1 && LINE.test(mounted[0] || '') ? mounted[0] : ''
}

/**
 * Reads every other line's registry from a remote's branches.
 *
 * @param {string} root - The checkout.
 * @param {object} options - Where to read.
 * @param {string} options.remote - The remote.
 * @param {string} options.except - The line this checkout is, which is read
 *   from its files and not from the remote.
 * @param {boolean} [options.fetch] - Whether to fetch the branches first.
 * @returns {Record<string, string | undefined>} Each line's examples.json,
 *   by branch. Undefined for a line that has none yet.
 */
export const remoteRegistries = (root, { remote, except, fetch }) => {
  const names = fetch
    ? git(root, 'ls-remote', '--heads', remote)
        .split('\n')
        .map((line) => line.split('refs/heads/')[1])
    : git(
        root,
        'for-each-ref',
        '--format=%(refname:lstrip=3)',
        `refs/remotes/${remote}`,
      ).split('\n')
  // CI's clone is shallow and needs one commit of each line. A full clone
  // stays full: a shallow fetch into it would cut its history.
  const depth =
    fetch && git(root, 'rev-parse', '--is-shallow-repository').trim() === 'true'
      ? ['--depth=1']
      : []
  const registries = {}
  for (const line of orderLines(names.filter(Boolean))) {
    if (line === except) continue
    if (fetch) {
      git(
        root,
        'fetch',
        '--quiet',
        ...depth,
        remote,
        `+refs/heads/${line}:refs/remotes/${remote}/${line}`,
      )
    }
    try {
      registries[line] = git(root, 'show', `${remote}/${line}:${REGISTRY}`)
    } catch (error) {
      registries[line] = undefined
    }
  }
  return registries
}

const optionOf = (argv, name) => {
  const at = argv.indexOf(name)
  return at === -1 ? undefined : argv[at + 1]
}

/**
 * Writes a file, or in a check says whether it is current.
 *
 * @param {string} root - The checkout.
 * @param {string} name - The file's name.
 * @param {string} next - What it should hold.
 * @param {boolean} check - Whether to compare and not write.
 * @param {string} what - What it holds, for the message.
 * @returns {boolean} False when a check finds it stale.
 */
const settle = (root, name, next, check, what) => {
  const file = join(root, name)
  if (!check) {
    writeFileSync(file, next)
    console.log(`Wrote ${name} with ${what}.`)
    return true
  }
  const current = existsSync(file) ? readFileSync(file, 'utf8') : ''
  if (current !== next) {
    console.error(
      `${name} is stale. Run node scripts/registry.mjs and commit it.`,
    )
    return false
  }
  console.log(`${name} matches ${what}.`)
  return true
}

/**
 * The command.
 *
 * @param {string[]} argv - The command's arguments.
 * @param {string} [root] - The directory the examples are mounted in.
 * @returns {number} The exit status.
 */
export const main = (argv, root = ROOT) => {
  const { examples, problems } = gather(root)
  // A line's branch is made by copying another's. An example that still names
  // the old line would be listed under it.
  const named = lineOf(root, optionOf(argv, '--line'))
  for (const { directory, druxt } of examples) {
    if (named && druxt !== named) {
      problems.push(
        `${directory}/${MANIFEST} names Druxt ${druxt}, and this is the ${named} branch.`,
      )
    }
  }
  for (const problem of problems) console.error(problem)
  if (problems.length) return 1

  const check = argv.includes('--check')
  const next = render(examples)
  let current = settle(
    root,
    REGISTRY,
    next,
    check,
    `${examples.length} ${check ? 'manifest(s)' : 'example(s)'}`,
  )

  // Every line's registry in one file is the default branch's alone to
  // keep, so a branch with no such file is left without one.
  if (!argv.includes('--lines') && !existsSync(join(root, LINES))) {
    return current ? 0 : 1
  }
  const line = lineOf(root, optionOf(argv, '--line'))
  if (!line) {
    console.error(
      `${LINES} needs the Druxt line this checkout is. Name it with --line.`,
    )
    return 1
  }
  let others
  try {
    others = remoteRegistries(root, {
      remote: optionOf(argv, '--remote') || 'origin',
      except: line,
      fetch: argv.includes('--fetch'),
    })
  } catch (error) {
    console.error(`The other lines cannot be read: ${error.message}`)
    return 1
  }
  const combined = combine({ ...others, [line]: next })
  for (const problem of combined.problems) console.error(problem)
  if (combined.problems.length) return 1
  const count = Object.values(others).filter((text) => text !== undefined)
  current =
    settle(root, LINES, combined.text, check, `${count.length + 1} line(s)`) &&
    current
  return current ? 0 : 1
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(main(process.argv.slice(2)))
}
