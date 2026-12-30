/**
 * One entry of GitHub's dependency comparison.
 * @typedef {object} Change
 * @property {string} change_type
 * @property {string} manifest
 * @property {string} ecosystem
 * @property {string} name
 * @property {string} version
 * @property {string | null} source_repository_url
 *
 * @typedef {object} Dependency
 * @property {string} ecosystem
 * @property {string} name
 * @property {string} version
 * @property {string | null} repo `owner/repo`, when the change states it
 */

/** GitHub's name of an ecosystem, and the name in the gitdebt API. */
const SYSTEMS = new Map([
  ["npm", "npm"],
  ["pip", "pypi"],
  ["pypi", "pypi"],
  ["cargo", "cargo"],
  ["rust", "cargo"],
  ["gomod", "go"],
  ["go", "go"],
  ["maven", "maven"],
  ["nuget", "nuget"],
  ["rubygems", "rubygems"],
]);

/** A lockfile names the dependencies of dependencies, which nobody chose here. */
const LOCKFILE =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Pipfile\.lock|pdm\.lock|composer\.lock|Gemfile\.lock|go\.sum|packages\.lock\.json|gradle\.lockfile|pubspec\.lock|Package\.resolved)$/;

/** @param {string} ecosystem */
export function systemOf(ecosystem) {
  return SYSTEMS.get(ecosystem.toLowerCase()) ?? null;
}

/** @param {string | null} address */
export function githubRepo(address) {
  const match = /^(?:https?:\/\/)?github\.com\/([\w.-]+)\/([\w.-]+)/.exec(address ?? "");
  return match ? `${match[1]}/${match[2].replace(/\.git$/, "")}` : null;
}

/** @param {Change} change */
function statedRepo(change) {
  if (change.ecosystem === "actions") return githubRepo(`github.com/${change.name}`);
  return githubRepo(change.source_repository_url);
}

/**
 * The dependencies that a pull request adds. A new version of one that was
 * there before is an update, and a move to another manifest is not new.
 * @param {Change[]} changes
 * @returns {Dependency[]}
 */
export function addedDependencies(changes) {
  /** @param {Change} change */
  const key = (change) => `${change.ecosystem}:${change.name}`;
  const direct = changes.filter((change) => !LOCKFILE.test(change.manifest));
  const removed = new Set(direct.filter((c) => c.change_type === "removed").map(key));
  /** @type {Map<string, Dependency>} */
  const added = new Map();
  for (const change of direct) {
    if (change.change_type !== "added" || removed.has(key(change)) || added.has(key(change))) continue;
    added.set(key(change), {
      ecosystem: change.ecosystem,
      name: change.name,
      version: change.version,
      repo: statedRepo(change),
    });
  }
  return [...added.values()].sort((a, b) => a.name.localeCompare(b.name));
}
