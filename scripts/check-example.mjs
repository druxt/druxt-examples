#!/usr/bin/env node
/**
 * Checks that an example keeps the examples' contract.
 *
 *   node scripts/check-example.mjs [directory] [--branch <name>]
 *
 * An example is a repository of its own, with a branch for each Druxt line.
 * Each branch installs on its own, runs with no Drupal, opens on StackBlitz,
 * carries a smoke spec and describes itself in a manifest. This script fails when a branch breaks
 * one of those rules, and names the rule.
 *
 * It needs Node alone, so an example copies it and runs it in its own CI.
 * This file, in druxt/druxt-examples, is the one the copies are made from.
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The manifest's file name. */
export const MANIFEST = 'example.json'

/** The manifest's fields that are text. */
export const TEXT = [
  'name',
  'title',
  'description',
  'druxt',
  'renderer',
  'rendererVersion',
  'ui',
  'preset',
]

/** The manifest's fields that are lists of text. */
export const LISTS = ['features', 'drupalOnly']

/** A Druxt line as druxt.js names it, or that line's compat branch. */
export const LINE = /^\d+(?:\.\d+)?\.x(?:-compat)?$/

// A reference to a package outside the registry, which a clone of the
// example alone does not have.
const OUTSIDE = /^(?:link|portal|workspace):/
// A path, which a package manager takes with or without file: before it. It
// takes the name of an archive as a path too, unless that is a web address.
const PATH =
  /^(?:file:|(?=\.{0,2}\/|~\/|[a-z]:\/)|(?!.*:\/\/)(?=.*\.(?:tgz|tar|tar\.gz)$))/i
const DEPENDENCIES = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'resolutions',
  'overrides',
]
const SMOKE = ['mjs', 'js', 'ts', 'mts', 'cjs'].map(
  (extension) => `test/smoke.spec.${extension}`,
)
// The file name of a smoke spec, in whichever directory the manifest puts it.
const SMOKE_NAME = /(?:^|\/)smoke\.spec\.(?:mjs|js|ts|mts|cjs)$/
// A path that leaves the repository.
const LEAVES = /^(?:\/|\.\.(?:\/|$))|\/\.\.(?:\/|$)/

/**
 * Whether a dependency needs something outside the frontend. A path may name
 * a file inside it, such as a packed theme. One that leads out of it is the
 * same problem as a link. npm on Windows reads a backslash as a slash, so it
 * counts as one wherever this runs.
 *
 * @param {string} spec - The dependency's version, range or address.
 * @returns {boolean} Whether a clone of the example alone lacks it.
 */
const isOutside = (spec) => {
  if (OUTSIDE.test(spec)) return true
  const given = spec.replace(/\\/g, '/')
  if (!PATH.test(given)) return false
  const path = posix.normalize(given.replace(PATH, ''))
  return /^(?:\/|~\/|[a-z]:\/|\.\.(?:\/|$))/i.test(path)
}

/**
 * Lists the dependencies a package.json field names. An override can hold
 * more overrides, so it is read all the way down.
 *
 * @param {object} field - The field's value.
 * @param {string} path - The field's name.
 * @returns {Array<[string, string]>} Each dependency's path and version.
 */
const specsOf = (field, path) =>
  Object.entries(field || {}).flatMap(([name, spec]) => {
    if (typeof spec === 'string') return [[`${path}.${name}`, spec]]
    return spec && typeof spec === 'object'
      ? specsOf(spec, `${path}.${name}`)
      : []
  })

const readJson = (file) => {
  if (!existsSync(file)) return { missing: true }
  try {
    return { value: JSON.parse(readFileSync(file, 'utf8')) }
  } catch (error) {
    return { invalid: error.message }
  }
}

const isText = (value) => typeof value === 'string' && value !== ''
const isList = (value) => Array.isArray(value) && value.every(isText)

/**
 * Checks a manifest's own fields.
 *
 * @param {object} value - The parsed manifest.
 * @returns {string[]} A sentence for each thing wrong with it.
 */
export const checkManifest = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['does not hold an object']
  }
  const wrong = []
  const text = TEXT.filter((field) => !isText(value[field]))
  if (text.length) wrong.push(`needs ${text.join(', ')}, each as text`)
  const lists = LISTS.filter((field) => !isList(value[field]))
  if (lists.length) wrong.push(`needs ${lists.join(', ')}, each a list of text`)
  if (typeof value.drupal !== 'boolean') {
    wrong.push('needs drupal, true when the example carries its backend')
  }
  if (isText(value.name) && !/^[a-z][a-z0-9-]*$/.test(value.name)) {
    wrong.push(`names itself "${value.name}", which is not a lowercase slug`)
  }
  if (isText(value.druxt) && !LINE.test(value.druxt)) {
    wrong.push(
      `names the Druxt line as "${value.druxt}". Name it as its branch is named, such as 1.0.x or 2.0.x-compat`,
    )
  }
  if (
    value.app !== undefined &&
    (!isText(value.app) || LEAVES.test(value.app))
  ) {
    wrong.push(
      "names app, the frontend's directory, as something outside the repository",
    )
  }
  if (value.smoke !== undefined) {
    if (!isText(value.smoke) || LEAVES.test(value.smoke)) {
      wrong.push(
        'names smoke, the smoke spec, as something outside the repository',
      )
    } else if (!SMOKE_NAME.test(value.smoke)) {
      wrong.push(
        `names smoke as "${value.smoke}". The file is called smoke.spec, with a JavaScript or TypeScript extension`,
      )
    }
  }
  const links = value.links
  if (
    !links ||
    typeof links !== 'object' ||
    !isText(links.repository) ||
    !isText(links.stackblitz)
  ) {
    wrong.push('needs links.repository and links.stackblitz')
  } else if (links.site !== undefined && !isText(links.site)) {
    wrong.push('names links.site as something other than text')
  }
  if (isList(value.features) && isList(value.drupalOnly)) {
    const unknown = value.drupalOnly.filter(
      (feature) => !value.features.includes(feature),
    )
    if (unknown.length) {
      wrong.push(
        `lists ${unknown.join(', ')} in drupalOnly but not in features`,
      )
    }
  }
  return wrong
}

/**
 * Checks an example's directory against the contract.
 *
 * @param {string} directory - The example's root.
 * @param {{ branch?: string }} [options] - The branch the example is on, to
 *   hold the manifest's Druxt line to it.
 * @returns {Array<{ rule: string, message: string }>} The rules the example
 *   breaks. None when it keeps them all.
 */
export const checkExample = (directory, { branch } = {}) => {
  const failures = []
  const fail = (rule, message) => failures.push({ rule, message })

  // The registry lists what the manifest holds, and reads no other file.
  const manifest = readJson(join(directory, MANIFEST))
  let app = '.'
  let named
  let drupal = false
  if (manifest.missing) {
    fail('manifest', `${MANIFEST} is missing.`)
  } else if (manifest.invalid) {
    fail('manifest', `${MANIFEST} is not valid JSON: ${manifest.invalid}`)
  } else {
    for (const wrong of checkManifest(manifest.value))
      fail('manifest', `${MANIFEST} ${wrong}.`)
    const value = manifest.value || {}
    if (isText(value.app) && !LEAVES.test(value.app)) app = value.app
    if (
      isText(value.smoke) &&
      !LEAVES.test(value.smoke) &&
      SMOKE_NAME.test(value.smoke)
    ) {
      named = value.smoke
    }
    drupal = value.drupal === true
    if (
      branch &&
      LINE.test(branch) &&
      isText(value.druxt) &&
      value.druxt !== branch
    ) {
      fail(
        'manifest-branch',
        `${MANIFEST} names the Druxt line ${value.druxt} on the ${branch} branch. Set "druxt" to "${branch}".`,
      )
    }
  }

  // The frontend installs from the registry, with nothing above it.
  const pkg = readJson(join(directory, app, 'package.json'))
  if (pkg.missing || pkg.invalid) {
    fail(
      'package',
      `${join(app, 'package.json')} is ${pkg.missing ? 'missing' : `not valid JSON: ${pkg.invalid}`}.`,
    )
  } else {
    const value = pkg.value || {}
    const outside = DEPENDENCIES.flatMap((field) =>
      specsOf(value[field], field)
        .filter(([, spec]) => isOutside(spec))
        .map(([name, spec]) => `${name} (${spec})`),
    )
    if (outside.length) {
      fail(
        'standalone',
        `package.json depends on a file outside the frontend: ${outside.join(', ')}. Depend on the published package, so a clone of the example alone installs.`,
      )
    }
    if (!isText(value.packageManager)) {
      fail(
        'package-manager',
        'package.json has no packageManager. Name the one the example installs with, and its version.',
      )
    }
    if (!value.scripts?.dev) {
      fail(
        'scripts',
        `${join(app, 'package.json')} has no dev script. dev starts the example on its mock.`,
      )
    }
  }

  // The smoke spec, which is the same file on every branch of the example.
  // It sits in the frontend's test directory, or in the repository's, or
  // at the path in the manifest's "smoke". A suite on a Node of its own,
  // as a Nuxt 2 example on Node 16 needs, is a package beside the frontend.
  const candidates = named
    ? [named]
    : [...SMOKE.map((file) => join(app, file)), ...SMOKE]
  const smoke = candidates.find((file) => existsSync(join(directory, file)))
  if (!smoke) {
    fail(
      'smoke-spec',
      named
        ? `The smoke spec is missing. The manifest names it as ${named}.`
        : `The smoke spec is missing. Add ${join(app, 'test/smoke.spec.mjs')}, the same file on every branch.`,
    )
  } else {
    // The package the spec belongs to runs it: the nearest package.json at
    // or above the spec, inside the repository.
    let folder = dirname(smoke)
    while (
      folder !== '.' &&
      !existsSync(join(directory, folder, 'package.json'))
    ) {
      folder = dirname(folder)
    }
    const runner = readJson(join(directory, folder, 'package.json'))
    if (!runner.value?.scripts?.test) {
      fail(
        'scripts',
        `${join(folder, 'package.json')} has no test script. test runs the browser specs, the smoke spec among them.`,
      )
    }
  }

  // The backend the preset is recorded from, and a hosted example deploys.
  if (drupal && !existsSync(join(directory, 'drupal', 'composer.json'))) {
    fail(
      'backend',
      'drupal/composer.json is missing, and the manifest says the example carries its backend.',
    )
  }

  // The README: how a reader opens the example, and points it at a Drupal.
  const readme = join(directory, 'README.md')
  if (!existsSync(readme)) {
    fail('readme', 'README.md is missing.')
  } else {
    const text = readFileSync(readme, 'utf8')
    if (!/https:\/\/stackblitz\.com\//.test(text)) {
      fail(
        'stackblitz',
        'README.md has no StackBlitz link. Link the branch, as https://stackblitz.com/github/<owner>/<repository>/tree/<branch>.',
      )
    }
    if (!/\bDRUXT_BASE_URL\b/.test(text)) {
      fail(
        'real-drupal',
        'README.md does not say how to read a real Drupal. Name the variable that sets its URL, DRUXT_BASE_URL.',
      )
    }
  }

  return failures
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2)
  const at = args.indexOf('--branch')
  const branch = at === -1 ? undefined : args[at + 1]
  const directory = resolve(
    args.find(
      (arg, index) => !arg.startsWith('--') && (at === -1 || index !== at + 1),
    ) || '.',
  )
  const failures = checkExample(directory, { branch })
  for (const failure of failures)
    console.error(`${failure.rule}: ${failure.message}`)
  if (failures.length) process.exit(1)
  console.log(`${directory} keeps the examples' contract.`)
}
