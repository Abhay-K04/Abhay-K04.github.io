// Collects the latest GitHub and Credly numbers into data.json. Run by .github/workflows/site.yml.
// If one source fails, its previous numbers are kept.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const USER = 'Abhay-K04';
const CREDLY = 'abhay-k.f4038802';
const SINCE = '2026-12-23'; // repositories created after this day count as new
const RECENT = '2026-09-01'; // for "earned since September 2026"
const FEATURED = ['nyxcore', 'omenflux', 'idscodeimprovementanalysis', 'rmmlresearchrepository', 'havamana'];
const SKIP = /\bhms\b|hospital|\blabs?\b|practi[cs]e|assignment|homework|tutorial|\btest(ing)?\b|\bdemo\b|exercise|\d{6,}|github\.io/i;

const plain = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// A new project shows up by itself when it is original, has a description and doesn't look like coursework.
// Add the topic "portfolio" to a repository to always show it, or "hide" to never show it.
export const pick = repos => {
  const seen = [...FEATURED];
  return repos
    .filter(r => !r.fork && !r.archived && !r.private && !r.topics?.includes('hide'))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .filter(r => {
      const name = plain(r.name), words = `${r.name} ${r.description ?? ''}`.replace(/[-_]/g, ' ');
      const wanted = r.topics?.includes('portfolio')
        || (r.created_at.slice(0, 10) > SINCE && r.description?.trim() && r.size > 0 && !SKIP.test(words));
      if (!wanted || name === plain(USER) || seen.some(s => name.startsWith(s) || s.startsWith(name))) return false;
      seen.push(name);
      return true;
    })
    .slice(0, 6)
    .map(r => ({
      repo: r.full_name,
      name: r.name.replace(/[-_]+/g, ' ').trim(),
      about: (r.description ?? '').trim().slice(0, 180),
      language: r.language === 'Jupyter Notebook' ? 'Python notebook' : r.language,
      year: r.created_at.slice(0, 4),
    }));
};

const token = process.env.GITHUB_TOKEN;
const get = async (url, options = {}) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), ...options, headers: { 'User-Agent': 'portfolio-updater', ...options.headers } });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res;
};
const auth = token ? { Authorization: `Bearer ${token}` } : {};

const repositories = async () => {
  const repos = [];
  for (let page = 1; page <= 10; page++) {
    const part = await (await get(`https://api.github.com/users/${USER}/repos?per_page=100&page=${page}`, { headers: auth })).json();
    repos.push(...part);
    if (part.length < 100) break;
  }
  if (!repos.length) throw new Error('no repositories returned');
  return {
    stats: { repos: repos.length, python: repos.filter(r => ['Python', 'Jupyter Notebook'].includes(r.language)).length },
    projects: pick(repos),
  };
};

const LEVELS = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
const fromApi = async () => {
  const query = `{ user(login: "${USER}") { contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionLevel } } } } } }`;
  const body = await (await get('https://api.github.com/graphql', { method: 'POST', headers: auth, body: JSON.stringify({ query }) })).json();
  const c = body.data.user.contributionsCollection.contributionCalendar;
  return { total: c.totalContributions, days: c.weeks.flatMap(w => w.contributionDays.map(d => [d.date, LEVELS.indexOf(d.contributionLevel)])) };
};
const fromPage = async () => {
  const html = await (await get(`https://github.com/users/${USER}/contributions`)).text();
  const days = [...html.matchAll(/<td[^>]*data-date="([^"]+)"[^>]*>/g)].map(m => [m[1], +m[0].match(/data-level="(\d)/)[1]]);
  return { total: +html.match(/([\d,]+)\s+contributions?\s+in the last year/)[1].replaceAll(',', ''), days: days.sort((a, b) => a[0].localeCompare(b[0])) };
};
const activity = async () => {
  const { total, days } = token ? await fromApi().catch(e => (console.log('API failed, reading the page:', e.message), fromPage())) : await fromPage();
  if (!Number.isFinite(total) || days.length < 300) throw new Error('contribution calendar looks wrong');
  const weeks = Math.ceil(days.length / 7); // each column starts on a Sunday
  return { stats: { contributions: total }, days: days.slice((weeks - 20) * 7) };
};

const badges = async () => {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const { data, metadata } = await (await get(`https://www.credly.com/users/${CREDLY}/badges.json?page=${page}`, { headers: { Accept: 'application/json' } })).json();
    all.push(...data);
    if (page >= metadata.total_pages) break;
  }
  if (!all.length) throw new Error('no badges returned');
  const security = /security|incident|vulnerab|governance|hacking|threat|forensic|penetration/i;
  return { stats: {
    badges: all.length,
    security: all.filter(b => security.test(b.badge_template.name)).length,
    recent: all.filter(b => b.issued_at_date >= RECENT).length,
  } };
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('../data.json', import.meta.url);
  const data = await readFile(file, 'utf8').then(JSON.parse).catch(() => ({ stats: {}, days: [], projects: [] }));
  const results = await Promise.allSettled([repositories(), activity(), badges()]);
  for (const r of results) {
    if (r.status === 'rejected') { console.log('Kept previous numbers:', r.reason.message); continue; }
    const { stats, ...rest } = r.value;
    Object.assign(data.stats, stats);
    Object.assign(data, rest);
    if (rest.days) data.updated = new Date().toISOString();
  }
  await writeFile(file, JSON.stringify(data) + '\n');
  console.log(data.stats, `${data.projects.length} new projects`);
}
