import { appendFileSync, readFileSync } from "node:fs";
import { addedDependencies, systemOf } from "./dependencies.mjs";
import { factsOf, repoOfPackage } from "./gitdebt.mjs";
import { MARKER, render } from "./report.mjs";

/** @import { Change, Dependency } from "./dependencies.mjs" */

const WAIT_MS = 120_000;
const AT_ONCE = 4;

/** @param {string} name */
const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? "").trim();

/**
 * @param {string} name
 * @returns {string}
 */
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run this in GitHub Actions.`);
  return value;
}

/** @param {string} level @param {string} message */
const annotate = (level, message) =>
  console.log(`::${level}::${message.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`);

/** An answer of the GitHub API that is not a success. */
class GitHubError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * @param {string} path
 * @param {string} [method]
 * @param {object} [body]
 */
async function github(path, method = "GET", body) {
  const response = await fetch(`${process.env.GITHUB_API_URL ?? "https://api.github.com"}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${input("token")}`,
      "user-agent": "gitdebt-dependency-action",
      "x-github-api-version": "2022-11-28",
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    const answer = await response.json().catch(() => ({}));
    throw new GitHubError(response.status, `${method} ${path}: ${response.status} ${answer.message ?? ""}`);
  }
  return response;
}

/** @param {string} path */
async function pages(path) {
  const items = [];
  /** @type {string | null} */
  let next = path;
  while (next) {
    const response = await github(next);
    items.push(...(await response.json()));
    const link = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("link") ?? "");
    next = link ? link[1].slice(link[1].indexOf("/repos/")) : null;
  }
  return items;
}

/**
 * @param {Dependency} dependency
 * @param {number} deadline
 */
async function look(dependency, deadline) {
  try {
    const system = systemOf(dependency.ecosystem);
    const repo = dependency.repo ?? (system && (await repoOfPackage(system, dependency.name)));
    return { dependency: { ...dependency, repo }, facts: repo ? await factsOf(repo, deadline) : null };
  } catch (error) {
    annotate("warning", `No figures for ${dependency.name}: ${error instanceof Error ? error.message : error}`);
    return { dependency, facts: null };
  }
}

/** @param {Dependency[]} dependencies */
async function lookAll(dependencies) {
  const deadline = Date.now() + WAIT_MS;
  const entries = new Array(dependencies.length);
  let next = 0;
  const work = async () => {
    for (let index = next++; index < dependencies.length; index = next++) {
      entries[index] = await look(dependencies[index], deadline);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return entries;
}

/**
 * Keeps one comment: writes it, changes it, or removes it when nothing is new.
 * @param {string} repository
 * @param {number} number
 * @param {string | null} body
 */
async function comment(repository, number, body) {
  const comments = await pages(`/repos/${repository}/issues/${number}/comments?per_page=100`);
  const mine = comments.find((one) => one.body?.startsWith(MARKER));
  if (!body) {
    if (mine) await github(`/repos/${repository}/issues/comments/${mine.id}`, "DELETE");
  } else if (!mine) {
    await github(`/repos/${repository}/issues/${number}/comments`, "POST", { body });
  } else if (mine.body.trim() !== body.trim()) {
    await github(`/repos/${repository}/issues/comments/${mine.id}`, "PATCH", { body });
  }
}

async function main() {
  const event = JSON.parse(readFileSync(required("GITHUB_EVENT_PATH"), "utf8"));
  const pull = event.pull_request;
  if (!pull) {
    annotate("error", "This action reads a pull request. Use it in a workflow with `on: pull_request`.");
    process.exitCode = 1;
    return;
  }
  const max = Number(input("max") || 20);
  if (!Number.isInteger(max) || max < 1) {
    annotate("error", "`max` must be a whole number from 1.");
    process.exitCode = 1;
    return;
  }

  const repository = required("GITHUB_REPOSITORY");
  /** @type {Change[]} */
  let changes;
  try {
    changes = await pages(`/repos/${repository}/dependency-graph/compare/${pull.base.sha}...${pull.head.sha}`);
  } catch (error) {
    if (!(error instanceof GitHubError) || ![403, 404].includes(error.status)) throw error;
    annotate(
      "error",
      "GitHub gives no dependency changes. Turn on the dependency graph in the repository settings (Advanced Security), and give the job `contents: read`.",
    );
    process.exitCode = 1;
    return;
  }

  const added = addedDependencies(changes);
  appendFileSync(required("GITHUB_OUTPUT"), `count=${added.length}\n`);
  const body = added.length > 0 ? render(await lookAll(added.slice(0, max)), Math.max(0, added.length - max)) : null;
  appendFileSync(required("GITHUB_STEP_SUMMARY"), body ?? "This pull request adds no dependency.\n");
  console.log(`New dependencies: ${added.length}`);

  if (input("comment") !== "true") return;
  try {
    await comment(repository, pull.number, body);
  } catch (error) {
    if (!(error instanceof GitHubError) || error.status !== 403) throw error;
    // A pull request from a fork gets a token that cannot write.
    annotate("notice", "The report is in the job summary only: the token cannot write comments on this pull request.");
  }
}

await main().catch((error) => {
  annotate("error", error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
