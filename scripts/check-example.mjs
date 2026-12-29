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

/**
 * What a manifest may name as its renderer, its UI framework and a feature,
 * and how each is written for a reader. The registry carries these names, so
 * a site that lists the examples keeps no list of its own. A new one is
 * added here.
 */
export const LABELS = {
  renderer: {
    node: 'Node.js',
    nuxt: 'Nuxt',
    vue: 'Vue',
  },
  ui: {
    bootstrap: 'Bootstrap',
    bulma: 'Bulma',
    daisyui: 'daisyUI',
    'govuk-frontend': 'GOV.UK Frontend',
    none: 'No UI framework',
    'nuxt-ui': 'Nuxt UI',
    tailwind: 'Tailwind CSS',
    unocss: 'UnoCSS',
  },
  features: {
    blocks: 'Blocks',
    breadcrumb: 'Breadcrumbs',
    canvas: 'Drupal Canvas',
    client: 'Druxt client',
    commerce: 'Commerce',
    entity: 'Entities',
    menu: 'Menus',
    metatags: 'Meta tags',
    multilingual: 'Multilingual',
    'no-nuxt': 'Without Nuxt',
    router: 'Router',
    schema: 'Schemas',
    search: 'Search',
    'sign-in': 'Sign in',
    site: 'Druxt Site',
    static: 'Static site',
    store: 'Vuex store',
    views: 'Views',
  },
}

/**
 * The licences an example may name, as SPDX identifiers. A new one is added
 * here.
 */
export const LICENSES = [
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'CC-BY-4.0',
  'CC0-1.0',
  'GPL-2.0-only',
  'GPL-2.0-or-later',
  'GPL-3.0-only',
  'GPL-3.0-or-later',
  'ISC',
  'MIT',
]

/** How much of StackBlitz an example opens with. */
export const VIEWS = ['preview', 'editor', 'both']

/** The manifest's fields that name a picture of the example. */
export const POSTERS = ['poster', 'posterWide']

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

// An address a page may link to or load from.
const HTTPS = /^https:\/\/\S+$/
// A picture a browser shows.
const PICTURE = /\.(?:webp|avif|png|jpe?g)$/i

const isText = (value) => typeof value === 'string' && value !== ''
const isList = (value) => Array.isArray(value) && value.every(isText)

/**
 * Reads an SPDX licence expression: identifiers from LICENSES, joined by AND
 * and OR, with brackets. An example has no need of WITH or of "+".
 *
 * @param {unknown} value - The expression, such as "MIT AND GPL-2.0-or-later".
 * @returns {string|undefined} The expression written one way, so two
 *   spellings of the same one compare equal. Undefined when it is not one.
 */
export const licence = (value) => {
  if (!isText(value)) return undefined
  const tokens = value.match(/[()]|[^\s()]+/g) || []
  let at = 0
  // Each level returns its text and whether it holds an OR at its top, which
  // is what needs brackets inside an AND.
  const one = () => {
    const token = tokens[at++]
    if (token === '(') {
      const inner = either()
      if (!inner || tokens[at++] !== ')') return undefined
      return inner
    }
    return LICENSES.includes(token) ? { text: token } : undefined
  }
  const joined = (word, next, wrap) => () => {
    const parts = [next()]
    while (tokens[at] === word) {
      at += 1
      parts.push(next())
    }
    if (parts.includes(undefined)) return undefined
    if (parts.length === 1) return parts[0]
    return {
      text: parts.map(wrap).join(` ${word} `),
      or: word === 'OR',
    }
  }
  const both = joined('AND', one, (part) =>
    part.or ? `(${part.text})` : part.text,
  )
  const either = joined('OR', both, (part) => part.text)
  const whole = either()
  return whole && at === tokens.length ? whole.text : undefined
}

/**
 * Checks what a manifest says about running the example in a browser tab.
 *
 * The field is left out for an example that cannot run in one.
 *
 * @param {unknown} value - The manifest's stackblitz field.
 * @returns {string[]} A sentence for each thing wrong with it.
 */
const checkStackblitz = (value) => {
  if (value === undefined) return []
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [
      'names stackblitz as something other than an object. Leave it out when the example cannot run in a browser tab',
    ]
  }
  const wrong = []
  if (!isText(value.repo) || !/^[\w.-]+\/[\w.-]+$/.test(value.repo)) {
    wrong.push('needs stackblitz.repo, as owner/name on GitHub')
  }
  if (!isText(value.branch)) wrong.push('needs stackblitz.branch')
  if (
    value.file !== undefined &&
    (!isText(value.file) || LEAVES.test(value.file))
  ) {
    wrong.push(
      'names stackblitz.file as something other than a file in the repository',
    )
  }
  if (value.view !== undefined && !VIEWS.includes(value.view)) {
    wrong.push(
      `names stackblitz.view as "${value.view}", which is not one of ${VIEWS.join(', ')}`,
    )
  }
  return wrong
}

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
  } else {
    for (const [name, link] of Object.entries(links)) {
      if (!isText(link) || !HTTPS.test(link)) {
        wrong.push(
          `names links.${name} as something other than an https address`,
        )
      }
    }
  }
  if (
    isText(value.renderer) &&
    !Object.hasOwn(LABELS.renderer, value.renderer)
  ) {
    wrong.push(
      `names the renderer "${value.renderer}", which is not one of ${Object.keys(LABELS.renderer).join(', ')}. A new one is added to LABELS in druxt-examples' scripts/check-example.mjs`,
    )
  }
  if (value.license !== undefined && !licence(value.license)) {
    wrong.push(
      `names license as ${JSON.stringify(value.license)}, which is not an SPDX expression of ${LICENSES.join(', ')}, such as "MIT" or "MIT AND GPL-2.0-or-later". A new licence is added to LICENSES in druxt-examples' scripts/check-example.mjs`,
    )
  }
  if (isText(value.ui) && !Object.hasOwn(LABELS.ui, value.ui)) {
    wrong.push(
      `names the UI framework "${value.ui}", which is not one of ${Object.keys(LABELS.ui).join(', ')}. A new one is added to LABELS in druxt-examples' scripts/check-example.mjs`,
    )
  }
  if (isList(value.features)) {
    const unlabelled = value.features.filter(
      (feature) => !Object.hasOwn(LABELS.features, feature),
    )
    if (unlabelled.length) {
      wrong.push(
        `lists ${unlabelled.join(', ')} in features, which the registry has no name for. A new one is added to LABELS in druxt-examples' scripts/check-example.mjs`,
      )
    }
  }
  wrong.push(...checkStackblitz(value.stackblitz))
  for (const field of POSTERS) {
    const poster = value[field]
    if (poster === undefined) continue
    if (!isText(poster) || LEAVES.test(poster) || !PICTURE.test(poster)) {
      wrong.push(
        `names ${field} as something other than a picture in the repository, such as docs/poster.webp`,
      )
    }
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
  let licensed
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
    licensed = licence(value.license)
    for (const field of POSTERS) {
      const poster = value[field]
      if (
        isText(poster) &&
        !LEAVES.test(poster) &&
        !existsSync(join(directory, poster))
      ) {
        fail(
          'poster',
          `${MANIFEST} names ${field} as ${poster}, which is missing.`,
        )
      }
    }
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
    if (
      licensed &&
      value.license !== undefined &&
      licence(value.license) !== licensed
    ) {
      fail(
        'licence',
        `${MANIFEST} names the licence ${licensed}, and ${join(app, 'package.json')} names ${JSON.stringify(value.license)}. Name the same one in both.`,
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
