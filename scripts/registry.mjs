#!/usr/bin/env node
/**
 * Gathers the manifest of each example mounted here into examples.json, the
 * registry for this line.
 *
 *   node scripts/registry.mjs           Write examples.json.
 *   node scripts/registry.mjs --check   Fail when examples.json is stale.
 *
 * A directory is an example when it holds a manifest. The directories
 * carried over from druxt.js hold none, so the registry leaves them out.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MANIFEST, checkManifest } from './check-example.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..')

/** The registry's file name. */
export const REGISTRY = 'examples.json'

/**
 * Reads every example's manifest under a directory.
 *
 * @param {string} [root] - The directory the examples are mounted in.
 * @returns {{ examples: object[], problems: string[] }} The manifests, by
 *   directory name, and what is wrong with any of them.
 */
export const gather = (root = ROOT) => {
  const examples = []
  const problems = []
  const directories = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort()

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
    for (const wrong of checkManifest(manifest)) {
      problems.push(`${directory}/${MANIFEST} ${wrong}.`)
    }
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
      continue
    }
    // The directory is where the example is mounted, whatever its manifest says.
    examples.push({ ...manifest, directory })
  }

  // A reader looks for a UI framework and should find one example for it.
  const byUi = new Map()
  for (const example of examples) {
    if (!example.ui || example.ui === 'none') continue
    byUi.set(example.ui, [...(byUi.get(example.ui) || []), example.directory])
  }
  for (const [ui, users] of byUi) {
    if (users.length > 1) {
      problems.push(
        `${users.join(' and ')} both use ${ui}. Each example on a line shows a different UI framework.`,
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
 * The command.
 *
 * @param {string[]} argv - The command's arguments.
 * @param {string} [root] - The directory the examples are mounted in.
 * @returns {number} The exit status.
 */
export const main = (argv, root = ROOT) => {
  const { examples, problems } = gather(root)
  for (const problem of problems) console.error(problem)
  if (problems.length) return 1

  const file = join(root, REGISTRY)
  const next = render(examples)
  if (argv.includes('--check')) {
    const current = existsSync(file) ? readFileSync(file, 'utf8') : ''
    if (current !== next) {
      console.error(
        `${REGISTRY} does not match the manifests. Run node scripts/registry.mjs and commit it.`,
      )
      return 1
    }
    console.log(`${REGISTRY} matches ${examples.length} manifest(s).`)
    return 0
  }
  writeFileSync(file, next)
  console.log(`Wrote ${REGISTRY} with ${examples.length} example(s).`)
  return 0
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(main(process.argv.slice(2)))
}
