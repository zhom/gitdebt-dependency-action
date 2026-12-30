/**
 * @typedef {object} Health
 * @property {number} stars
 * @property {number} commits_window
 * @property {number} total_commits
 * @property {number} contributors
 * @property {number} window_days
 * @property {string | null} last_commit_day
 *
 * @typedef {object} Facts
 * @property {string} repo
 * @property {Health} health
 * @property {number} gained stars of the last 30 days
 */

const API = "https://api.gitdebt.com";
const USER_AGENT = "gitdebt-dependency-action";
const POLL_MS = 5_000;
const RETRIES = 4;
const DAY_MS = 86_400_000;

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A request that waits as long as a full API asks.
 * @param {string} path
 */
async function request(path) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${API}${path}`, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(30_000),
    });
    const busy = response.status === 429 || response.status === 503;
    if (!busy || attempt === RETRIES) return response;
    await sleep(1_000 * Math.max(1, Number(response.headers.get("retry-after")) || 2 ** attempt));
  }
}

/**
 * @param {string} system
 * @param {string} name
 * @returns {Promise<string | null>}
 */
export async function repoOfPackage(system, name) {
  const path = name.split("/").map(encodeURIComponent).join("/");
  const response = await request(`/api/packages/${system}/${path}`);
  if (!response.ok) return null;
  return (await response.json()).repo;
}

/**
 * The facts of a repository, or null when GitHub has no such public one or
 * gitdebt has not read it before the deadline.
 * @param {string} repo
 * @param {number} deadline
 * @returns {Promise<Facts | null>}
 */
export async function factsOf(repo, deadline) {
  // The report puts a repository that gitdebt does not know in its queue.
  let report = await request(`/api/repos/${repo}/report.md`);
  while (report.status === 202 && Date.now() < deadline) {
    await sleep(POLL_MS);
    report = await request(`/api/repos/${repo}/report.md`);
  }
  if (report.status !== 200) return null;
  // `from` is a day of the window itself, so 30 days start 29 days ago.
  const from = new Date(Date.now() - 29 * DAY_MS).toISOString().slice(0, 10);
  const [health, stars] = await Promise.all([
    request(`/api/repos/${repo}/health.json`),
    request(`/api/repos/${repo}/stars.json?from=${from}`),
  ]);
  if (health.status !== 200 || !stars.ok) return null;
  /** @type {{ series: { delta: number }[] }} */
  const { series } = await stars.json();
  return {
    repo,
    health: await health.json(),
    gained: series.reduce((sum, day) => sum + day.delta, 0),
  };
}
