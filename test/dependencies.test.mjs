import assert from "node:assert/strict";
import { test } from "node:test";
import { addedDependencies, githubRepo, systemOf } from "../src/dependencies.mjs";

/** @param {Partial<import("../src/dependencies.mjs").Change>} change */
const change = (change) => ({
  change_type: "added",
  manifest: "package.json",
  ecosystem: "npm",
  name: "zod",
  version: "^4.0.0",
  source_repository_url: null,
  ...change,
});

test("a new version of an old dependency is not new", () => {
  assert.deepEqual(addedDependencies([change({}), change({ change_type: "removed", version: "^3.0.0" })]), []);
});

test("a lockfile entry is not new, and a dependency counts once", () => {
  const added = addedDependencies([
    change({ manifest: "package-lock.json", name: "deep" }),
    change({}),
    change({ manifest: "apps/web/package.json" }),
  ]);
  assert.deepEqual(added, [{ ecosystem: "npm", name: "zod", version: "^4.0.0", repo: null }]);
});

test("an action and a stated source name their repository", () => {
  const added = addedDependencies([
    change({ ecosystem: "actions", name: "actions/cache/restore", manifest: ".github/workflows/ci.yml" }),
    change({ source_repository_url: "https://github.com/colinhacks/zod.git" }),
  ]);
  assert.deepEqual(added.map((one) => one.repo), ["actions/cache", "colinhacks/zod"]);
});

test("only GitHub addresses give a repository", () => {
  assert.equal(githubRepo("https://gitlab.com/a/b"), null);
  assert.equal(githubRepo(null), null);
});

test("GitHub's ecosystem names map to the API's", () => {
  assert.equal(systemOf("pip"), "pypi");
  assert.equal(systemOf("rust"), "cargo");
  assert.equal(systemOf("composer"), null);
});
