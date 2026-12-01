import { FACILITIES, ROADS, ZONES, terrain } from '@/data/disasterScenario';
import type { Det } from './georeferencing';
export interface AgentOut { name: string; summary: string; trace: string[] }
export interface Zone { id: string; name: string; score: number; level: 'Critical' | 'High' | 'Moderate'; wet: number }
export interface Action { unit: string; target: string; reason: string }
export interface Plan { agents: AgentOut[]; zones: Zone[]; actions: Action[]; briefing?: string }
const SEV: Record<string, number> = { Critical: 3, High: 2, Moderate: 1, Low: 0 };

/** Deterministic 4-agent pipeline: each agent consumes the previous agent's findings. */
export function runAgents(dets: Det[], level: number): Plan {
  const people = dets.filter((d) => d.cls === 'Person'), wetP = people.filter((d) => d.depth > 0), wet = dets.filter((d) => d.depth > 0);
  let fl = 0, tot = 0;
  for (let e = -400; e <= 400; e += 40) for (let n = -400; n <= 400; n += 40) { tot++; if (terrain(e, n) < level) fl++; }
  const pct = Math.round((100 * fl) / tot);
  const a1: AgentOut = { name: 'Perception & Change-Detection', summary: `${dets.length} objects fused; ${wetP.length}/${people.length} persons in floodwater; ${pct}% of AOI inundated.`,
    trace: [`Fused UAV detections with SAR flood extent at stage ${level.toFixed(1)} m (pre-flood baseline 6.0 m)`, `Inundation on 40 m grid: ${pct}% of AOI`, `Below water line: ${wet.filter((d) => d.cls === 'Building').length} buildings, ${wet.filter((d) => d.cls === 'Vehicle').length} vehicles, ${wetP.length} persons`] };
  const blocked = ROADS.filter((r) => r.pts.some(([e, n]) => terrain(e, n) < level));
  const sites = FACILITIES.map((f) => ({ ...f, ok: terrain(f.e, f.n) > level + 1 }));
  const near = (e: number, n: number, kind: string) => sites.filter((s) => s.ok && s.kind === kind).sort((a, b) => Math.hypot(a.e - e, a.n - n) - Math.hypot(b.e - e, b.n - n))[0];
  const a2: AgentOut = { name: 'Geospatial & Accessibility', summary: `${blocked.length}/${ROADS.length} roads impassable; ${sites.filter((s) => s.ok).length}/${sites.length} facilities usable.`,
    trace: [...ROADS.map((r) => `${r.name}: ${blocked.includes(r) ? 'BLOCKED (segment below water line)' : 'passable'}`), ...sites.map((s) => `${s.name}: ${s.ok ? 'usable (dry, >1 m freeboard)' : 'inundated'}`)] };
  const zones: Zone[] = ZONES.map((z) => {
    const m = dets.filter((d) => Math.hypot(d.e - z.e, d.n - z.n) <= z.r * 1.2);
    const score = m.reduce((s, d) => s + (d.cls === 'Person' ? (d.depth > 0 ? 4 : 1) : d.cls === 'Vehicle' ? (d.depth > 0 ? 2 : 0.5) : SEV[d.sev]), 0);
    return { id: z.id, name: z.name, score: Math.round(score * 10) / 10, wet: m.filter((d) => d.cls === 'Person' && d.depth > 0).length, level: (score >= 16 ? 'Critical' : score >= 8 ? 'High' : 'Moderate') as Zone['level'] };
  }).sort((a, b) => b.score - a.score);
  const a3: AgentOut = { name: 'Triage & Prioritization', summary: zones.map((z) => `${z.name}: ${z.level}`).join(' | '),
    trace: ['Score = person in water 4 / person dry 1 / vehicle in water 2 / building by damage 1-3', ...zones.map((z) => `${z.name}: score ${z.score}, ${z.wet} persons in water -> ${z.level}`)] };
  let boats = 3, ambu = 2, heli = 1; const actions: Action[] = [];
  zones.forEach((z) => {
    const zz = ZONES.find((q) => q.id === z.id)!, f = near(zz.e, zz.n, 'Hospital'), s = near(zz.e, zz.n, 'Shelter');
    if (z.wet > 0 && boats > 0) { const k = Math.min(boats, Math.ceil(z.wet / 3)); boats -= k; actions.push({ unit: `${k}x rescue boat`, target: z.name, reason: `${z.wet} persons in floodwater; road access unreliable` }); }
    if (z.level === 'Critical' && heli > 0) { heli--; actions.push({ unit: '1x helicopter', target: z.name, reason: `Highest triage score (${z.score}); air-lift to ${f ? f.name : 'nearest dry ground'}` }); }
    if (ambu > 0 && f) { ambu--; actions.push({ unit: '1x ambulance', target: z.name, reason: `Stage at ${s ? s.name : 'high ground'}, transfer to ${f.name}` }); }
  });
  const a4: AgentOut = { name: 'Logistics & Response Commander', summary: `${actions.length} assignments; reserve: ${boats} boats, ${ambu} ambulances, ${heli} helicopters.`,
    trace: actions.length ? actions.map((a) => `${a.unit} -> ${a.target}: ${a.reason}`) : ['No zone requires dispatch at this water level.'] };
  return { agents: [a1, a2, a3, a4], zones, actions };
}
