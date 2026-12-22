import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const dataFile = 'data/stay-safe-v1.json';
const site = 'https://chalkbadger.com/';

export function staySafeData({ toolsIndex, warnings, assays, cases }, refresh = false) {
  const tools = Object.fromEntries(Object.entries(toolsIndex).map(
    ([id, { name, packages = [] }]) => [id, { name, packages }]));
  const byQuestion = new Map(cases.filter(q => q.incidentId).map(q => [q.id.toLowerCase(), q]));
  const incidents = {};
  const matchableWarnings = warnings.flatMap(w => {
    if (!w.packageVersions) return [];
    const incidentIds = w.related.flatMap(id => {
      const q = byQuestion.get(id.toLowerCase());
      if (!q) return [];
      incidents[q.incidentId] = { title: q.title, url: site + '#questions/' + q.id };
      return [q.incidentId];
    });
    return w.packageVersions.map(versions => ({
      id: w.id, ...versions, title: w.title, scope: w.scope, status: w.status,
      action: w.action ?? w.resolution, url: site + '#warnings/' + w.id, incidents: incidentIds,
    }));
  });
  const badges = Object.values(assays).filter(a => a.badge && a.testedVersion).map(a => ({
    id: a.id, tool: a.tool, tested: a.testedVersion, kind: a.badge.kind === 'Pattern' ? 'pattern' : 'boundary',
    message: a.badge.message, status: a.badge.status, url: a.url,
  }));
  const content = { tools, warnings: matchableWarnings, assays: badges, incidents };
  const revision = 'sha256:' + createHash('sha256').update(JSON.stringify(content)).digest('hex');
  const published = (!refresh && priorPublication(revision)) || new Date().toISOString().slice(0, 10);
  return JSON.stringify({ format_version: 1, revision, published, ...content }, null, 2) + '\n';
}

function priorPublication(revision) {
  try {
    const previous = JSON.parse(readFileSync(dataFile, 'utf8'));
    if (previous.revision === revision && /^\d{4}-\d{2}-\d{2}$/.test(previous.published)) return previous.published;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
