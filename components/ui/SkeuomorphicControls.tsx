'use client';
import { ReactNode, useRef } from 'react';
export const Panel = ({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) => (
  <section className={`panel ${className}`}><i className="screw tl" /><i className="screw tr" /><i className="screw bl" /><i className="screw br" /><h3 className="engrave">{label}</h3>{children}</section>
);
export const Led = ({ c = 'g', on = true, pulse = false }: { c?: 'g' | 'a' | 'r'; on?: boolean; pulse?: boolean }) => (
  <span className={`led ${on ? 'on-' + c : ''} ${pulse && on ? 'pulse' : ''}`} />
);
export const Screen = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`well crt p-2 text-[12px] text-emerald-300 ${className}`}>{children}</div>
);
export const PushBtn = ({ children, onClick, active = false }: { children: ReactNode; onClick: () => void; active?: boolean }) => (
  <button type="button" className={`btn ${active ? 'active' : ''}`} onClick={onClick}>{children}</button>
);
export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="tog" onClick={() => onChange(!on)}>
      <span className="slot"><span className={`lever ${on ? 'up' : ''}`} /></span><span>{label}</span><Led on={on} />
    </button>
  );
}
export function Knob({ label, value, min, max, step = 0.1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const ang = -135 + (270 * (value - min)) / (max - min);
  return (
    <div className="knobwrap">
      <div className="knob" style={{ transform: `rotate(${ang}deg)` }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v: value }; }}
        onPointerMove={(e) => { if (!drag.current) return; const nv = drag.current.v + ((drag.current.y - e.clientY) / 150) * (max - min); onChange(Math.min(max, Math.max(min, Math.round(nv / step) * step))); }}
        onPointerUp={() => { drag.current = null; }}><i /></div>
      <span>{label}</span><span className="text-amber-300">{value.toFixed(1)}{unit}</span>
    </div>
  );
}
export function Gauge({ value, max, limit, label, unit }: { value: number; max: number; limit: number; label: string; unit: string }) {
  const pt = (d: number) => [50 + 40 * Math.sin((d * Math.PI) / 180), 50 - 40 * Math.cos((d * Math.PI) / 180)];
  const arc = (a: number, b: number) => { const [x1, y1] = pt(a), [x2, y2] = pt(b); return `M${x1} ${y1} A40 40 0 0 1 ${x2} ${y2}`; };
  const a = -90 + 180 * Math.min(1, value / max), la = -90 + (180 * limit) / max;
  return (
    <div className="well p-2 text-center">
      <svg viewBox="0 0 100 60"><path d={arc(-90, la)} stroke="#34f58a" strokeWidth="5" fill="none" /><path d={arc(la, 90)} stroke="#ff3b30" strokeWidth="5" fill="none" />
        <line x1="50" y1="50" x2={50 + 34 * Math.sin((a * Math.PI) / 180)} y2={50 - 34 * Math.cos((a * Math.PI) / 180)} stroke="#ffb020" strokeWidth="2" /><circle cx="50" cy="50" r="4" fill="#889" /></svg>
      <div className={value <= limit ? 'text-emerald-300' : 'text-red-400'}>{value.toFixed(1)} {unit}</div><div className="text-[10px] text-slate-500">{label}</div>
    </div>
  );
}
