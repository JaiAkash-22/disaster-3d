import { DIM, OBJECTS, ORIGIN, terrain, uav } from '@/data/disasterScenario';
export type V3 = [number, number, number];
export interface Tel { e: number; n: number; alt: number; roll: number; pitch: number; yaw: number }
export interface Intr { f: number; sw: number; sh: number; W: number; H: number; cx: number; cy: number; k1: number; k2: number }
export type Terrain = (e: number, n: number) => number;
export interface Det { id: string; cls: string; bbox: [number, number, number, number]; lat: number; lon: number; alt: number; conf: number; sev: string; err: number; ts: string; e: number; n: number; depth: number }
export const INTR: Intr = { f: 8.8, sw: 13.2, sh: 8.25, W: 640, H: 400, cx: 320, cy: 200, k1: -0.05, k2: 0.01 };
const R = Math.PI / 180;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Camera axes in ENU: x right, y down, z forward. yaw clockwise from north, pitch -90 = nadir. */
export function basis(t: Tel) {
  const p = t.pitch * R, y = t.yaw * R, r = t.roll * R;
  const fwd: V3 = [Math.cos(p) * Math.sin(y), Math.cos(p) * Math.cos(y), Math.sin(p)];
  const r0: V3 = [Math.cos(y), -Math.sin(y), 0];
  const d0 = cross(fwd, r0), c = Math.cos(r), s = Math.sin(r);
  const right = [0, 1, 2].map((i) => r0[i] * c + d0[i] * s) as V3;
  const down = [0, 1, 2].map((i) => -r0[i] * s + d0[i] * c) as V3;
  return { fwd, right, down };
}
/** Pixel (u,v) -> ground (E,N,H): undistort, build ray, intersect DEM by fixed-point iteration. */
export function pixelToGround(u: number, v: number, t: Tel, K: Intr, ter: Terrain) {
  const fx = (K.f / K.sw) * K.W, fy = (K.f / K.sh) * K.H;
  const xd = (u - K.cx) / fx, yd = (v - K.cy) / fy; let x = xd, y = yd;
  for (let i = 0; i < 4; i++) { const r2 = x * x + y * y, s = 1 + K.k1 * r2 + K.k2 * r2 * r2; x = xd / s; y = yd / s; }
  const { fwd, right, down } = basis(t);
  const d = [0, 1, 2].map((i) => fwd[i] + x * right[i] + y * down[i]) as V3;
  if (d[2] >= -1e-6) return null;
  let h = 0, e = 0, n = 0;
  for (let i = 0; i < 6; i++) { const k = (h - t.alt) / d[2]; e = t.e + k * d[0]; n = t.n + k * d[1]; h = ter(e, n); }
  return { e, n, h };
}
/** Forward projection (ground -> pixel) with radial distortion; zc = depth along optical axis. */
export function groundToPixel(e: number, n: number, h: number, t: Tel, K: Intr) {
  const { fwd, right, down } = basis(t), v: V3 = [e - t.e, n - t.n, h - t.alt], zc = dot(v, fwd);
  if (zc <= 1) return null;
  const x = dot(v, right) / zc, y = dot(v, down) / zc, r2 = x * x + y * y, s = 1 + K.k1 * r2 + K.k2 * r2 * r2;
  return { u: K.cx + (K.f / K.sw) * K.W * x * s, v: K.cy + (K.f / K.sh) * K.H * y * s, zc };
}
export const toLatLon = (e: number, n: number) => ({ lat: ORIGIN.lat + n / 111320, lon: ORIGIN.lon + e / (111320 * Math.cos(ORIGIN.lat * R)) });
const rng = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
/** Adds GNSS (m) and attitude (deg) noise to telemetry. */
export function perturb(t: Tel, gnss: number, att: number, seed: number): Tel {
  const r = rng(seed);
  return { e: t.e + gauss(r) * gnss, n: t.n + gauss(r) * gnss, alt: t.alt + gauss(r) * gnss * 1.5, roll: t.roll + gauss(r) * att, pitch: t.pitch + gauss(r) * att, yaw: t.yaw + gauss(r) * att };
}
export function frameDetections(t: number, gnss: number, att: number, level: number): Det[] {
  const tel = uav(t), seed = Math.round(t * 1000) + 17, noisy = perturb(tel, gnss, att, seed), r = rng(seed + 5), out: Det[] = [];
  OBJECTS.forEach((o) => {
    const h = terrain(o.e, o.n), [w, ht] = DIM[o.cls], b = groundToPixel(o.e, o.n, h, tel, INTR);
    if (!b || b.u < 24 || b.u > INTR.W - 24 || b.v < 30 || b.v > INTR.H - 6) return;
    const pw = Math.max(8, (w * (INTR.f / INTR.sw) * INTR.W) / b.zc), ph = Math.max(10, (ht * (INTR.f / INTR.sh) * INTR.H) / b.zc);
    const est = pixelToGround(b.u + gauss(r) * 0.6, b.v + gauss(r) * 0.6, noisy, INTR, terrain);
    if (!est) return;
    const depth = level - h, ll = toLatLon(est.e, est.n);
    out.push({ id: o.id, cls: o.cls, bbox: [b.u - pw / 2, b.v - ph, b.u + pw / 2, b.v], ...ll, alt: est.h, e: est.e, n: est.n, depth,
      conf: Math.min(0.99, 0.97 - b.zc / 1800 - (o.cls === 'Person' ? 0.06 : 0) + r() * 0.02),
      sev: depth > 3 ? 'Critical' : depth > 1.5 ? 'High' : depth > 0 ? 'Moderate' : 'Low',
      err: Math.hypot(est.e - o.e, est.n - o.n), ts: new Date(Date.UTC(2026, 7, 14, 6, 0, 0) + t * 600000).toISOString() });
  });
  return out;
}
/** Whole-mission record set: best-confidence sighting per object over 48 frames. */
export function missionDetections(gnss: number, att: number, level: number): Det[] {
  const best = new Map<string, Det>();
  for (let i = 0; i < 48; i++) frameDetections(i / 48, gnss, att, level).forEach((d) => { const p = best.get(d.id); if (!p || d.conf > p.conf) best.set(d.id, d); });
  return Array.from(best.values());
}
