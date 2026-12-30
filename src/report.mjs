/**
 * @import { Dependency } from "./dependencies.mjs"
 * @import { Facts } from "./gitdebt.mjs"
 */

export const MARKER = "<!-- gitdebt-dependency-report -->";
const SITE = "https://gitdebt.com";
const API = "https://api.gitdebt.com";

const number = new Intl.NumberFormat("en-US");

/** @param {string} text */
const code = (text) => `\`${text.replace(/[`|\r\n]/g, "")}\``;

/** @param {Facts} facts */
function row({ health, gained }) {
  const stars = number.format(health.stars) + (gained > 0 ? `, +${number.format(gained)} in 30 days` : "");
  const commits =
    health.commits_window > 0
      ? `${number.format(health.commits_window)} in ${health.window_days} days`
      : `${number.format(health.total_commits)} in all`;
  return [stars, commits, number.format(health.contributors), health.last_commit_day ?? ""];
}

/** @param {string} repo */
function chart(repo) {
  const image = `${API}/api/repos/${repo}/chart.svg`;
  return [
    `<a href="${SITE}/${repo}?ref=action"><picture>`,
    `<source media="(prefers-color-scheme: dark)" srcset="${image}?theme=dark" />`,
    `<img alt="Star history of ${repo}" src="${image}?theme=light" />`,
    "</picture></a>",
  ].join("");
}

/**
 * The report as Markdown.
 * @param {{ dependency: Dependency, facts: Facts | null }[]} entries
 * @param {number} left dependencies that the limit left out
 */
export function render(entries, left) {
  const count = entries.length + left;
  const lines = [
    MARKER,
    `### ${count === 1 ? "1 new dependency" : `${count} new dependencies`}`,
    "",
    "| Dependency | Repository | Stars | Commits | Contributors | Last commit |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const { dependency, facts } of entries) {
    const name = code(`${dependency.name} ${dependency.version}`.trim());
    const repo = facts?.repo ?? dependency.repo;
    const cells = facts ? row(facts) : ["", "", "", ""];
    const link = repo ? `[${repo}](${facts ? SITE : "https://github.com"}/${repo}${facts ? "?ref=action" : ""})` : "";
    lines.push(`| ${[name, link, ...cells].join(" | ")} |`);
  }
  if (left > 0) lines.push("", `${left} more are not in the table. Raise \`max\` to see them.`);
  const repos = [...new Set(entries.flatMap(({ facts }) => facts?.repo ?? []))];
  if (repos.length > 0) {
    lines.push("", "<details><summary>Star history</summary>", "", ...repos.map((repo) => `${chart(repo)}\n`), "</details>");
  }
  lines.push("", `Data: [gitdebt](${SITE}?ref=action)`);
  return `${lines.join("\n")}\n`;
}
