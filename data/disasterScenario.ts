export type Cls = 'Person' | 'Vehicle' | 'Building';
export interface Obj { id: string; cls: Cls; e: number; n: number }
export interface Layers { flood: boolean; pins: boolean; roads: boolean; sites: boolean; frustum: boolean }
export type Preset = 'orbit' | 'pov' | 'top' | 'close';
export const ORIGIN = { lat: 26.1445, lon: 91.7362 };
export const ALT = 150;
export const DIM: Record<Cls, [number, number]> = { Person: [0.8, 1.8], Vehicle: [4.5, 1.8], Building: [14, 8] };

/** Procedural DEM (metres, local ENU). Flood basin with a meandering river channel. */
export const terrain = (e: number, n: number): number => {
  const d = Math.abs(e - 90 * Math.sin(n / 150));
  return 16 + 14 * Math.sin(e / 170) * Math.cos(n / 210) + 0.02 * Math.hypot(e, n) - 15 * Math.exp(-((d / 55) ** 2));
};
export const ZONES = [
  { id: 'Z1', name: 'Riverside Colony', e: 40, n: 60, r: 75 },
  { id: 'Z2', name: 'Market Road Ward', e: -120, n: -40, r: 75 },
  { id: 'Z3', name: 'Northern Hamlet', e: 60, n: 160, r: 65 },
];
const lcg = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
export const OBJECTS: Obj[] = (() => {
  const r = lcg(42); const out: Obj[] = [];
  ZONES.forEach((z) => (([['Building', 3], ['Person', 4], ['Vehicle', 2]] as [Cls, number][]).forEach(([cls, k]) => {
    for (let i = 0; i < k; i++) { const a = r() * 6.283, d = r() * z.r * 0.9; out.push({ id: `${z.id}-${cls[0]}${i + 1}`, cls, e: z.e + Math.cos(a) * d, n: z.n + Math.sin(a) * d }); }
  })));
  return out;
})();
const line = (f: (s: number) => [number, number]) => Array.from({ length: 17 }, (_, i) => f(i / 16));
export const ROADS = [
  { id: 'R1', name: 'NH-27 Bypass', pts: line((s) => [-300 + 600 * s, -150 + 350 * s + 40 * Math.sin(s * 6)]) },
  { id: 'R2', name: 'Riverside Road', pts: line((s) => { const n = -300 + 600 * s; return [90 * Math.sin(n / 150) + 28, n]; }) },
  { id: 'R3', name: 'Market Link', pts: line((s) => [-200 + 100 * s, -200 + 300 * s]) },
];
export const FACILITIES = [
  { id: 'H1', kind: 'Hospital', name: 'District Civil Hospital', e: 260, n: -120 },
  { id: 'S1', kind: 'Shelter', name: 'Govt School Shelter', e: 200, n: 110 },
  { id: 'S2', kind: 'Shelter', name: 'Community Hall', e: -250, n: -120 },
];
/** UAV orbit (t in 0..1); gimbal always aimed at the AOI centre. Angles in degrees. */
export function uav(t: number) {
  const a = t * Math.PI * 2, e = 260 * Math.cos(a), n = 260 * Math.sin(a), hz = Math.hypot(e, n);
  return { e, n, alt: ALT, roll: 0, pitch: (-Math.atan2(ALT - terrain(0, 0), hz) * 180) / Math.PI, yaw: (Math.atan2(-e, -n) * 180) / Math.PI };
}
