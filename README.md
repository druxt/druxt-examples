# Druxt examples

The example sites and apps for [Druxt](https://druxtjs.org), the fully
decoupled Drupal and Nuxt framework.

This repository is the `examples/` directory of
[druxt/druxt.js](https://github.com/druxt/druxt.js), where it is mounted as
a git submodule. It has one branch for each Druxt line from 1.0, `1.0.x` and
`2.0.x`, and druxt.js mounts the branch that matches its own. The `0.x` line
of druxt.js keeps its examples in its own tree.

## Run the examples from druxt.js

The examples depend on the packages in a druxt.js checkout, so they run from
there and not from a clone of this repository alone:

```bash
git clone https://github.com/druxt/druxt.js.git
cd druxt.js
yarn install
yarn examples   # fetches this repository into examples/
```

Every path and command below is relative to the druxt.js root.

## What is here

The directories below cover the main ways to build with Druxt. They run
from the all-in-one site module and three themed showcases to a plain-Node
CLI over the framework-agnostic clients. The test infrastructure the
examples share is here too.

| Directory            | What it is                                                                                                                                                                                                                                         | Stack                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| `druxt-site`         | A full site on the `druxt-site` all-in-one module, and the suite's canonical reference. Its `pages/examples/` demo pages cover the framework patterns (debug, wrappers, schema, router modes, entity queries/forms, menu editing, custom modules). | Nuxt 2 + druxt-site   |
| `druxt-daisyui`      | Recipe Box: swipe through recipes one at a time and save the ones you like to a persistent collection. Open any recipe in an in-page detail panel. DaisyUI 4 / Tailwind 3.                                                                         | Nuxt 2 + DaisyUI      |
| `druxt-tailwind`     | Meal Planner: drag recipes onto a 7-day grid. Totals and a shopping list are computed live. Tailwind CSS utilities only, and **no Nuxt**: plain Vue 2 + Vite 4, with each Nuxt module's wiring done by hand.                                       | Vue 2 + Vite 4        |
| `druxt-bootstrapvue` | Content Ops Console: a dense, sortable/filterable content + taxonomy table with authenticated inline write-back to Drupal's JSON:API over real OAuth2. BootstrapVue 2.                                                                             | Nuxt 2 + BootstrapVue |
| `node-client`        | `druxt-inspect`: a CLI (`types`, `schema`, `stubs`, `sample`, `views`) proving `DruxtClient`/`DruxtSchema` run anywhere Node does, with no Vue/Nuxt. Backend-free Jest suite via recorded fixtures.                                                | Node                  |
| `shared`             | Cypress commands and Umami content fixtures used by the app examples above, imported not copied.                                                                                                                                                   | Cypress               |

Only `druxt-site` represents Drupal's "Site" model (menu, breadcrumb,
generic content browsing via the wildcard router). That's deliberate, and
it's the one app in the suite meant to be read that way.

Recipe Box, Meal Planner, and Content Ops Console are each a distinct,
purpose-built application drawn from the same Umami demo content. They are
not three reskins of one brochure site: none of them provide a site-wide
menu or breadcrumb, and none resolve arbitrary Drupal paths.

Design briefs (mood board, palette, typography, component specs) for the
three themed apps are in the project's internal workspace wiki, not in this
repo.

## Backend

Every example targets the minimal Umami demo Drupal backend at
`examples/drupal` (the full druxtjs.org site backend is in
[druxt/druxtjs.org](https://github.com/druxt/druxtjs.org)):

```bash
cd examples/drupal
.devtools/assemble && .devtools/provision && .devtools/start
# prints the URL it's serving on, default http://127.0.0.1:8888
```

You need PHP 8.3, Composer, and SQLite. Docker is not required. See
`examples/drupal/.devtools/README.md` for details.

## Quick start

```bash
# From the monorepo root:
yarn install
yarn build        # once, or `yarn dev` to watch-rebuild packages/*/dist

# Then any example (BASE_URL defaults to http://127.0.0.1:8888):
yarn example:druxt-site         # :3000, Nuxt + druxt-site
yarn example:druxt-daisyui      # :3001, Nuxt + DaisyUI
yarn example:druxt-bootstrapvue # :3004, Nuxt + BootstrapVue
yarn example:druxt-tailwind     # :3002, Vite (no Nuxt)

# The CLI (no dev server):
cd examples/node-client && node bin/druxt-inspect.js --help
```

## Tests

Each app example includes Cypress specs (runnable against a live backend):

```bash
yarn example:druxt-site:test
yarn example:druxt-daisyui:test
yarn example:druxt-tailwind:test
yarn example:druxt-bootstrapvue:test
```

`node-client` runs backend-free:

```bash
yarn test:node-client
```

CI runs all of the above in `.github/workflows/ci.yml`:

- `test-e2e` covers `druxt-site` + Storybook + docs
- `test-examples` runs the three themed apps as a matrix
- `test-node-client` runs the CLI suite

## Docs

- `druxt-site`'s example pages map to framework features; see the app's
  README for the page table.
- Guides for the `custom-module` and `node-client` patterns are on the docs
  site under `/guides`.

## The registry

`examples.json` is the list of examples on this line that have an
`example.json` manifest. An entry gives the example's features, UI
framework, mock preset and links. `npm run registry` rewrites it from the manifests, and
CI fails when it is stale. The directories above came from druxt.js before
manifests existed, so the registry does not list them.

Run the two commands in this section from this repository's own directory, which
is `examples/` in a druxt.js checkout.

`npm run check -- <directory>` checks an example against the contract every
example keeps. An example installs on its own and starts on its mock. It
opens on StackBlitz, and it has a smoke spec. The spec is `test/smoke.spec.mjs` in
the frontend or at the root, unless the manifest's `smoke` names another
path. Browser tests that need a newer Node than the frontend go in a package of
their own. The manifest's `smoke` is then the path to the spec in that
package.

## Licence

[MIT](LICENSE), except `drupal/`. That directory is a Drupal site, so it is
licensed [GPL-2.0-or-later](drupal/LICENSE.txt), as Drupal is.
