import { NextResponse } from 'next/server';
import { runAgents } from '@/lib/agents';
export const runtime = 'nodejs';
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const plan = runAgents(Array.isArray(body.dets) ? body.dets : [], Number(body.level) || 12);
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    try {
      const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: 'You are a disaster response commander. Write a 3-sentence briefing from this plan.' }, { role: 'user', content: JSON.stringify({ zones: plan.zones, actions: plan.actions }) }] }) });
      const j = await r.json();
      plan.briefing = j.choices?.[0]?.message?.content;
    } catch { plan.briefing = undefined; }
  }
  return NextResponse.json(plan);
}
