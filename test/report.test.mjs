import assert from "node:assert/strict";
import { test } from "node:test";
import { MARKER, render } from "../src/report.mjs";

const health = {
  stars: 43210,
  commits_window: 120,
  total_commits: 3000,
  contributors: 410,
  window_days: 90,
  last_commit_day: "2026-12-28",
};
const zod = { ecosystem: "npm", name: "zod", version: "^4.0.0", repo: "colinhacks/zod" };

test("the table has the figures and links", () => {
  const body = render([{ dependency: zod, facts: { repo: "colinhacks/zod", health, gained: 512 } }], 0);
  assert.ok(body.startsWith(MARKER));
  assert.match(body, /### 1 new dependency\n/);
  assert.match(
    body,
    /\| `zod \^4\.0\.0` \| \[colinhacks\/zod\]\(https:\/\/gitdebt\.com\/colinhacks\/zod\?ref=action\) \| 43,210, \+512 in 30 days \| 120 in 90 days \| 410 \| 2026-12-28 \|/,
  );
  assert.match(body, /chart\.svg\?theme=dark/);
});

test("a figure that reads badly is left out", () => {
  const body = render([{ dependency: zod, facts: { repo: "a/b", health: { ...health, commits_window: 0 }, gained: 0 } }], 0);
  assert.match(body, /\| 43,210 \| 3,000 in all \|/);
});

test("a dependency without a repository keeps its row", () => {
  const body = render([{ dependency: { ...zod, name: "x|`y", repo: null }, facts: null }], 3);
  assert.match(body, /\| `xy \^4\.0\.0` \| {2}\| {2}\| {2}\| {2}\| {2}\|/);
  assert.match(body, /### 4 new dependencies/);
  assert.match(body, /3 more are not in the table/);
  assert.doesNotMatch(body, /<details>/);
});
