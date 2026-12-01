'use client';
import { useEffect, useState } from 'react';
import { Panel, Led } from './ui/SkeuomorphicControls';
import type { Plan } from '@/lib/agents';
import type { Det } from '@/lib/georeferencing';
export default function AgentConsole({ dets, level }: { dets: Det[]; level: number }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  useEffect(() => {
    const id = setTimeout(() => {
      fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dets, level }) })
        .then((r) => r.json()).then(setPlan).catch(() => setPlan(null));
    }, 350);
    return () => clearTimeout(id);
  }, [dets, level]);
  return (
    <Panel label="4-Agent Tactical Reasoning Console">
      {!plan ? <div className="well p-3 text-xs">Agents initialising...</div> : (
        <div className="grid gap-2 text-xs">
          {plan.agents.map((a, i) => (
            <details key={a.name} className="well p-2" open={i === 3}>
              <summary className="cursor-pointer text-amber-300">Agent {i + 1}: {a.name}</summary>
              <p className="mt-1 text-emerald-300">{a.summary}</p>
              <ul className="mt-1 list-disc pl-4 text-slate-400">{a.trace.map((l) => <li key={l}>{l}</li>)}</ul>
            </details>
          ))}
          <div className="well p-2">{plan.zones.map((z) => (
            <div key={z.id} className="flex items-center gap-2"><Led c={z.level === 'Critical' ? 'r' : z.level === 'High' ? 'a' : 'g'} pulse={z.level === 'Critical'} />{z.name}: {z.level} ({z.score})</div>
          ))}</div>
          <div className="well p-2"><div className="text-amber-300">Explainable recommendations</div>
            {plan.actions.map((a) => <p key={a.unit + a.target}>{a.unit} to {a.target}: {a.reason}</p>)}
            {plan.briefing && <p className="mt-1 text-sky-300">{plan.briefing}</p>}</div>
        </div>)}
    </Panel>
  );
}
