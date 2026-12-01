'use client';
import { useEffect, useRef } from 'react';
import { INTR, Det, Tel, pixelToGround } from '@/lib/georeferencing';
import { terrain } from '@/data/disasterScenario';
import { Led } from './ui/SkeuomorphicControls';
export type Mode = 'optical' | 'sat' | 'sar';
const COL: Record<string, string> = { Person: '#ff3b30', Vehicle: '#ffb020', Building: '#34c8ff' };
export default function VideoFeedMonitor({ tel, level, mode, dets, t }: { tel: Tel; level: number; mode: Mode; dets: Det[]; t: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g) return;
    const S = 8;
    for (let v = 0; v < INTR.H; v += S) for (let u = 0; u < INTR.W; u += S) {
      const p = pixelToGround(u + S / 2, v + S / 2, tel, INTR, terrain); let c = '#05080a';
      if (p) {
        const k = Math.min(1, Math.max(0, p.h / 36)), wet = p.h < level;
        if (mode === 'sar') { const q = wet ? 22 : 80 + ((k * 110) | 0); c = `rgb(${q},${q},${q})`; }
        else if (mode === 'sat') c = wet && p.h >= 6 ? 'rgb(255,60,200)' : p.h < 6 ? 'rgb(30,70,120)' : `rgb(${50 + ((k * 40) | 0)},${70 + ((k * 40) | 0)},60)`;
        else c = wet ? `rgb(40,${90 + ((k * 60) | 0)},140)` : `rgb(${60 + ((k * 80) | 0)},${90 + ((k * 70) | 0)},${45 + ((k * 30) | 0)})`;
      }
      g.fillStyle = c; g.fillRect(u, v, S, S);
    }
    g.font = '12px monospace'; g.lineWidth = 2;
    dets.forEach((d) => { const [x1, y1, x2, y2] = d.bbox; g.strokeStyle = COL[d.cls] ?? '#fff'; g.fillStyle = g.strokeStyle; g.strokeRect(x1, y1, x2 - x1, y2 - y1); g.fillText(`${d.cls} ${(d.conf * 100).toFixed(0)}%`, x1, Math.max(12, y1 - 3)); });
    g.fillStyle = '#34f58a'; g.fillText(mode === 'sar' ? 'RISAT/EOS SAR' : mode === 'sat' ? 'SAT CHANGE: PRE 6.0 m / POST ' + level.toFixed(1) + ' m' : 'UAV OPTICAL', 8, 392);
  }, [tel, level, mode, dets]);
  const fps = 28 + 3 * Math.sin(t * 90), lat = 34 + 6 * Math.cos(t * 70);
  return (
    <div>
      <div className="well crt"><canvas ref={ref} width={INTR.W} height={INTR.H} className="w-full block rounded" /></div>
      <div className="mt-2 flex items-center gap-4 text-[11px]"><Led on /> REC <span>EDGE FPS {fps.toFixed(1)}</span><span>LATENCY {lat.toFixed(0)} ms</span><span>{dets.length} TARGETS</span></div>
    </div>
  );
}
