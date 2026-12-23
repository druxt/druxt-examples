import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** A manifest that keeps every rule. */
export const manifest = (changes = {}) => ({
  name: "umami",
  title: "Umami",
  description: "A food magazine on Druxt.",
  druxt: "0.x",
  renderer: "nuxt",
  rendererVersion: "2",
  ui: "bootstrap",
  preset: "umami",
  drupal: true,
  features: ["site", "sign-in"],
  drupalOnly: ["sign-in"],
  links: {
    repository: "https://github.com/druxt/druxt-example-umami",
    stackblitz:
      "https://stackblitz.com/github/druxt/druxt-example-umami/tree/0.x",
  },
  ...changes,
});

/** A package that keeps every rule. */
export const pkg = (changes = {}) => ({
  name: "druxt-example-umami",
  private: true,
  packageManager: "npm@10.9.2",
  scripts: { dev: "node scripts/dev.mjs", test: "playwright test" },
  dependencies: { "druxt-site": "0.16.0" },
  ...changes,
});

const README = [
  "# Umami",
  "[Open on StackBlitz](https://stackblitz.com/github/druxt/druxt-example-umami/tree/0.x)",
  "Set `DRUXT_BASE_URL` to read a real Drupal.",
].join("\n\n");

/**
 * Writes an example to a temporary directory.
 *
 * @param {Record<string, string|object|null>} [files] - Files to write over
 *   the defaults, by path. An object is written as JSON, and null leaves the
 *   file out.
 * @returns {string} The directory.
 */
export const example = (files = {}) => {
  const directory = mkdtempSync(join(tmpdir(), "druxt-example-"));
  const all = {
    "example.json": manifest(),
    "package.json": pkg(),
    "test/smoke.spec.mjs": "",
    "drupal/composer.json": {},
    "README.md": README,
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    if (content === null) continue;
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(
      file,
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return directory;
};
