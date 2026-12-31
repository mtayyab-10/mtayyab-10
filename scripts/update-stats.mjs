// Refreshes the live numbers in assets/hero-dark.svg and assets/hero-light.svg.
// Run by .github/workflows/profile-stats.yml on a schedule; no dependencies.
//
// Token: STATS_TOKEN (optional personal access token) or the workflow's GITHUB_TOKEN.
//  - GITHUB_TOKEN sees public data: public repos, starred repos, followers, and the
//    contribution total exactly as visitors see it on the profile.
//  - A STATS_TOKEN with read access to your private repos also counts private repos.
import { readFile, writeFile } from 'node:fs/promises';

const login = process.env.GH_LOGIN;
const token = process.env.STATS_TOKEN || process.env.GITHUB_TOKEN;
if (!login || !token) throw new Error('GH_LOGIN and a token are required');

const query = `query ($login: String!) {
  user(login: $login) {
    repositories(ownerAffiliations: OWNER) { totalCount }
    starredRepositories { totalCount }
    followers { totalCount }
    contributionsCollection { contributionCalendar { totalContributions } }
  }
}`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats' },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors || !json.data?.user) {
  throw new Error(`GitHub API error: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
}
const u = json.data.user;
const fmt = (n) => n.toLocaleString('en-US');
const stats = {
  'stat-repos': u.repositories.totalCount,
  'stat-stars': u.starredRepositories.totalCount,
  'stat-contributions': u.contributionsCollection.contributionCalendar.totalContributions,
  'stat-followers': u.followers.totalCount,
};
console.log('Stats:', stats);

for (const file of ['assets/hero-dark.svg', 'assets/hero-light.svg']) {
  const before = await readFile(file, 'utf8');
  let after = before;
  for (const [id, value] of Object.entries(stats)) {
    const re = new RegExp(`(<text id="${id}"[^>]*>)[^<]*(</text>)`);
    if (!re.test(after)) throw new Error(`${file}: element #${id} not found`);
    after = after.replace(re, `$1${fmt(value)}$2`);
  }
  if (after !== before) {
    await writeFile(file, after);
    console.log(`Updated ${file}`);
  } else {
    console.log(`${file} already up to date`);
  }
}
