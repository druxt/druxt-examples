# Druxt examples

[![CI](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml/badge.svg?branch=1.0.x)](https://github.com/druxt/druxt-examples/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#licence)

Sites and apps built with [Druxt](https://druxtjs.org), the fully decoupled Drupal and Nuxt framework. These run in your browser, on recorded responses, so you don't need a Drupal site.

<table>
  <tr>
    <th width="50%">
      Umami<br>
      <a href="https://github.com/druxt/druxt-example-umami"><img alt="The Umami front page" src="https://raw.githubusercontent.com/druxt/druxt-example-umami/1.0.x/docs/poster.webp"></a>
    </th>
    <th width="50%">
      Commerce<br>
      <a href="https://github.com/druxt/druxt-example-commerce"><img alt="The shop's front page" src="https://raw.githubusercontent.com/druxt/druxt-example-commerce/1.0.x/docs/poster.webp"></a>
    </th>
  </tr>
  <tr>
    <td>
      Drupal's Umami food magazine, with Bootstrap<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-umami/tree/1.0.x">Open in StackBlitz</a><br>
      <a href="https://umami.demo.druxtjs.org">Visit the live site</a>
    </td>
    <td>
      Centarro's Commerce Kickstart shop, with UnoCSS<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-commerce/tree/1.0.x">Open in StackBlitz</a><br>
      <a href="https://commerce.demo.druxtjs.org">Visit the live shop</a>
    </td>
  </tr>
  <tr>
    <th width="50%">
      LocalGov Drupal<br>
      <a href="https://github.com/druxt/druxt-example-localgov"><img alt="The council site's front page" src="https://raw.githubusercontent.com/druxt/druxt-example-localgov/1.0.x/docs/poster.webp"></a>
    </th>
    <th width="50%">
      Open Social<br>
      <a href="https://github.com/druxt/druxt-example-opensocial"><img alt="A member's home page, with a stream of posts" src="https://raw.githubusercontent.com/druxt/druxt-example-opensocial/1.0.x/docs/poster.webp"></a>
    </th>
  </tr>
  <tr>
    <td>
      LocalGov Drupal's demo council, in four governments' design systems<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-localgov/tree/1.0.x?file=DEMO.md">Open in StackBlitz</a>
    </td>
    <td>
      Open Social's demo community, with Bulma<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-opensocial/tree/1.0.x?file=DEMO.md">Open in StackBlitz</a>
    </td>
  </tr>
  <tr>
    <th width="50%">
      Haven<br>
      <a href="https://github.com/druxt/druxt-example-haven"><img alt="The Haven front page" src="https://raw.githubusercontent.com/druxt/druxt-example-haven/1.0.x/docs/poster.webp"></a>
    </th>
    <th width="50%">
      Mercury<br>
      <a href="https://github.com/druxt/druxt-example-mercury"><img alt="The Mercury front page" src="https://raw.githubusercontent.com/druxt/druxt-example-mercury/1.0.x/docs/poster.webp"></a>
    </th>
  </tr>
  <tr>
    <td>
      Drupal CMS's Haven site, with daisyUI<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-haven/tree/1.0.x?file=DEMO.md">Open in StackBlitz</a>
    </td>
    <td>
      Drupal CMS's Mercury component library, with UnoCSS<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-mercury/tree/1.0.x?file=DEMO.md">Open in StackBlitz</a>
    </td>
  </tr>
  <tr>
    <th width="50%">
      Dashi<br>
      <a href="https://github.com/druxt/druxt-example-dashi"><img alt="The Dashi front page" src="https://raw.githubusercontent.com/druxt/druxt-example-dashi/1.0.x/docs/poster.webp"></a>
    </th>
    <th width="50%">
      Vue<br>
      <a href="https://github.com/druxt/druxt-example-vue"><img alt="The meal planner, with recipes on a week" src="https://raw.githubusercontent.com/druxt/druxt-example-vue/1.0.x/docs/poster.webp"></a>
    </th>
  </tr>
  <tr>
    <td>
      Drupal CMS's Dashi food magazine, with Tailwind CSS<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-dashi/tree/1.0.x?file=DEMO.md">Open in StackBlitz</a>
    </td>
    <td>
      A meal planner in Vue, with no Nuxt<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-vue/tree/1.0.x">Open in StackBlitz</a>
    </td>
  </tr>
  <tr>
    <th width="50%">
      Node.js<br>
      <a href="https://github.com/druxt/druxt-example-nodejs"><img alt="A terminal: a command prints a Vue component for a recipe card" src="https://raw.githubusercontent.com/druxt/druxt-example-nodejs/1.0.x/docs/poster.webp"></a>
    </th>
  </tr>
  <tr>
    <td>
      A command-line tool on Druxt's clients, with no Vue and no Nuxt<br>
      <a href="https://stackblitz.com/github/druxt/druxt-example-nodejs/tree/1.0.x">Open in StackBlitz</a>
    </td>
  </tr>
</table>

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
