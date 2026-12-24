# Druxt examples

[![CI](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#licence)

Sites and apps built with [Druxt](https://druxtjs.org), the fully decoupled Drupal and Nuxt framework. These run in your browser, on recorded responses, so you don't need a Drupal site.

| Haven                                                                                                                                                       | Mercury                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![The Haven front page](https://raw.githubusercontent.com/druxt/druxt-example-haven/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-haven) | [![The Mercury front page](https://raw.githubusercontent.com/druxt/druxt-example-mercury/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-mercury) |
| Drupal CMS's Haven site, with daisyUI<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-haven/tree/1.0.x?file=DEMO.md)              | Drupal CMS's Mercury component library, with UnoCSS<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-mercury/tree/1.0.x?file=DEMO.md)    |

| Dashi                                                                                                                                                        | Vue                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![The Dashi front page](https://raw.githubusercontent.com/druxt/druxt-example-dashi/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-dashi)  | [![The meal planner, with recipes on a week](https://raw.githubusercontent.com/druxt/druxt-example-vue/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-vue) |
| Drupal CMS's Dashi food magazine, with Tailwind CSS<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-dashi/tree/1.0.x?file=DEMO.md) | A meal planner in Vue, with no Nuxt<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-vue/tree/1.0.x)                                               |

There is also a [Node.js example](https://github.com/druxt/druxt-example-nodejs): a command-line tool on Druxt's clients, with no Vue and no Nuxt. [Open it in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-nodejs/tree/1.0.x).

## Run one on your own machine

Each example is a repository of its own, so clone the one you want:

```sh
git clone https://github.com/druxt/druxt-example-haven.git
cd druxt-example-haven
npm install
npm run dev
```

Or fetch them all:

```sh
git clone --recurse-submodules https://github.com/druxt/druxt-examples.git
```

## Use your own Drupal

Set `DRUXT_BASE_URL` to your site's address when you start an example. Its README says what that Drupal needs.

## The registry

[`examples.json`](examples.json) lists the examples here, with each one's features, UI framework, pictures and links. [`registry.json`](registry.json) has every Druxt version's list in one file, for a page that shows them.

## Older examples

These came from druxt.js, and run from a [druxt.js](https://github.com/druxt/druxt.js) checkout against the Drupal in `drupal/`:

| Directory            | What it is                                                   |
| -------------------- | ------------------------------------------------------------ |
| `druxt-site`         | A full site on the `druxt-site` module                       |
| `druxt-daisyui`      | Recipe Box: swipe through recipes and save the ones you like |
| `druxt-bootstrapvue` | A content table that saves changes back to Drupal            |
| `druxt-tailwind`     | The meal planner the Vue example began as                    |
| `node-client`        | The command-line tool the Node.js example began as           |
| `shared`             | The Cypress commands and content the others share            |

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers adding an example and the checks each one has to pass. Questions are welcome on the [Druxt Discord](https://discord.druxtjs.org).

## Licence

[MIT](LICENSE), except `drupal/`. That directory is a Drupal site, so it is [GPL-2.0-or-later](drupal/LICENSE.txt), as Drupal is. Each linked example has its own licence.
