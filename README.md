# Druxt examples

[![CI](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#licence)

Sites and apps built with [Druxt](https://druxtjs.org), the fully decoupled Drupal and Nuxt framework. These run in your browser, on recorded responses, so you don't need a Drupal site.

| Umami                                                                                                                                                                                             | Commerce                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [![The Umami front page](https://raw.githubusercontent.com/druxt/druxt-example-umami/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-umami)                                       | [![The shop's front page](https://raw.githubusercontent.com/druxt/druxt-example-commerce/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-commerce) |
| Drupal's Umami food magazine, with Bootstrap<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-umami/tree/1.0.x)<br>[Visit the live site](https://umami.demo.druxtjs.org) | Centarro's Commerce Kickstart shop, with UnoCSS<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-commerce/tree/1.0.x)                     |

| Haven                                                                                                                                                       | Mercury                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![The Haven front page](https://raw.githubusercontent.com/druxt/druxt-example-haven/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-haven) | [![The Mercury front page](https://raw.githubusercontent.com/druxt/druxt-example-mercury/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-mercury) |
| Drupal CMS's Haven site, with daisyUI<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-haven/tree/1.0.x?file=DEMO.md)              | Drupal CMS's Mercury component library, with UnoCSS<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-mercury/tree/1.0.x?file=DEMO.md)    |

| Dashi                                                                                                                                                        | Vue                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [![The Dashi front page](https://raw.githubusercontent.com/druxt/druxt-example-dashi/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-dashi)  | [![The meal planner, with recipes on a week](https://raw.githubusercontent.com/druxt/druxt-example-vue/1.0.x/docs/poster.webp)](https://github.com/druxt/druxt-example-vue) |
| Drupal CMS's Dashi food magazine, with Tailwind CSS<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-dashi/tree/1.0.x?file=DEMO.md) | A meal planner in Vue, with no Nuxt<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-vue/tree/1.0.x)                                               |

| Node.js                                                                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| <pre>$ npm run dev -- types<br>$ npm run dev -- sample node--recipe<br>$ npm run dev -- schema node--recipe<br>$ npm run dev -- stubs node--recipe<br>$ npm run dev -- views</pre>[See what each one prints](https://github.com/druxt/druxt-example-nodejs) |
| A command-line tool on Druxt's clients, with no Vue and no Nuxt<br>[Open in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-nodejs/tree/1.0.x)                                                                                                |

## Run one on your own machine

Each example is a repository of its own, so clone the one you want:

```sh
git clone https://github.com/druxt/druxt-example-haven.git
cd druxt-example-haven
npm install
npm run dev
```

[Umami](https://github.com/druxt/druxt-example-umami#try-it) and [Commerce](https://github.com/druxt/druxt-example-commerce#try-it) keep their app in `nuxt/`. Their READMEs have the commands.

Or fetch them all:

```sh
git clone --recurse-submodules https://github.com/druxt/druxt-examples.git
```

## Use your own Drupal

Set `DRUXT_BASE_URL` to your site's address when you start an example. Its README says what that Drupal needs.

## The registry

[`examples.json`](examples.json) lists the examples here, with each one's features, UI framework, pictures and links. [`registry.json`](registry.json) has every Druxt version's list in one file, for a page that shows them.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers adding an example and the checks each one has to pass. Questions are welcome on the [Druxt Discord](https://discord.druxtjs.org).

## Licence

[MIT](LICENSE). Each example has its own licence.
