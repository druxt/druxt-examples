# Contributing

Each example is a repository of its own, `druxt/druxt-example-<name>`, mounted here as a git submodule. Fix an example in its own repository. Change this one to add an example, or to move one to a newer commit.

## Branches

There is a branch for each Druxt version from 1.0, such as `1.0.x`. Every example mounted on a branch follows the branch of the same name in its own repository. The 0.x examples are in [druxt.js](https://github.com/druxt/druxt.js/tree/0.x/examples).

## Update an example

```sh
git submodule update --init
git submodule update --remote haven
git add haven
npm run registry
```

The registry reads the staged commit, so stage the example first. Commit it with `examples.json` and `registry.json`.

## Add an example

1. Mount it, on this branch's Druxt version:

   ```sh
   git submodule add -b 1.0.x https://github.com/druxt/druxt-example-<name>.git <name>
   ```

2. Check it with `npm run check -- <name>`.
3. Run `npm run registry`.
4. Add it to the table in the README.

`npm run check` tells you what is missing. An example has to:

- install on its own, and start on its mock with no Drupal
- open on StackBlitz, with a link in its README
- read a real Drupal when `DRUXT_BASE_URL` is set, and say so in its README
- have a smoke test, `test/smoke.spec.mjs` unless its manifest names another file

## The manifest

An example describes itself in `example.json`. The registry is made from these files, so nothing is listed by hand.

| Field                        | What it holds                                                                                                                                 |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `renderer`, `ui`, `features` | Names from the `LABELS` list in `scripts/check-example.mjs`. Add a new one there.                                                             |
| `license`                    | One SPDX expression, such as `MIT AND GPL-2.0-or-later`. It has to match `package.json`.                                                      |
| `stackblitz`                 | `repo`, `branch`, the `file` to open, and a `view`: `preview`, `editor` or `both`. Leave it out when the example cannot run in a browser tab. |
| `poster`, `posterWide`       | Pictures of the example in its own repository.                                                                                                |
| `smoke`                      | The path of the smoke test, when it is not the usual one.                                                                                     |

Sites on the same renderer each use a different UI framework.

## Checks

```sh
npm test
npm run mounts
npm run registry:check
npm run lint:private
```

`registry.json` is on the default branch alone. After changing the examples on another branch, run `npm run registry -- --fetch` on the default one.
