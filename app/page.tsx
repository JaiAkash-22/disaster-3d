'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { Panel, Toggle, PushBtn, Knob, Led, Screen, Gauge } from '@/components/ui/SkeuomorphicControls';
import VideoFeedMonitor, { Mode } from '@/components/VideoFeedMonitor';
import AgentConsole from '@/components/AgentConsole';
import { frameDetections, missionDetections, Det } from '@/lib/georeferencing';
import { Layers, Preset, uav } from '@/data/disasterScenario';
const Scene = dynamic(() => import('@/components/three/DisasterScene3D'), { ssr: false, loading: () => <div className="p-6 text-xs">Initialising 3D viewport...</div> });
const LAYER_LABELS: [keyof Layers, string][] = [['flood', 'SAR Flood Layer'], ['pins', '3D Detection Pins'], ['roads', 'Road Network & Blocked Routes'], ['sites', 'Hospitals & Shelters'], ['frustum', 'Camera Raycast Frustum']];
const PRESETS: [Preset, string][] = [['orbit', 'Free Orbit'], ['pov', 'Drone Gimbal POV'], ['top', 'Top-Down Tactical'], ['close', 'Incident Close-Up']];
const MODES: [Mode, string][] = [['optical', 'UAV Optical'], ['sat', 'Satellite Pre/Post'], ['sar', 'ISRO RISAT/EOS SAR']];
const dl = (name: string, text: string, type: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
const toCsv = (d: Det[]) => ['detection_id,object_class,bbox_px,latitude,longitude,altitude_m,confidence,damage_severity,positional_error_m,timestamp',
  ...d.map((x) => [x.id, x.cls, x.bbox.map((b) => b.toFixed(0)).join(' '), x.lat.toFixed(6), x.lon.toFixed(6), x.alt.toFixed(1), x.conf.toFixed(2), x.sev, x.err.toFixed(2), x.ts].join(','))].join('\n');
const toGeo = (d: Det[]) => JSON.stringify({ type: 'FeatureCollection', features: d.map((x) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lon, x.lat, x.alt] },
  properties: { detection_id: x.id, object_class: x.cls, bbox_px: x.bbox.map(Math.round), latitude: x.lat, longitude: x.lon, altitude_m: x.alt, confidence: x.conf, damage_severity: x.sev, positional_error_m: x.err, timestamp: x.ts } })) }, null, 2);

export default function Page() {
  const [t, setT] = useState(0.12); const [play, setPlay] = useState(false);
  const [level, setLevel] = useState(12); const [gnss, setGnss] = useState(1.5); const [att, setAtt] = useState(0.3);
  const [mode, setMode] = useState<Mode>('optical'); const [preset, setPreset] = useState<Preset>('orbit');
  const [layers, setLayers] = useState<Layers>({ flood: true, pins: true, roads: true, sites: true, frustum: true });
  const [drawer, setDrawer] = useState(false);
  useEffect(() => { if (!play) return; const id = setInterval(() => setT((v) => (v + 0.0025) % 1), 50); return () => clearInterval(id); }, [play]);
  const mission = useMemo(() => missionDetections(gnss, att, level), [gnss, att, level]);
  const frame = useMemo(() => frameDetections(t, gnss, att, level), [t, gnss, att, level]);
  const tel = useMemo(() => uav(t), [t]);
  const mean = mission.length ? mission.reduce((s, d) => s + d.err, 0) / mission.length : 0;
  return (
    <main className="mx-auto grid max-w-[1500px] gap-4 p-3 md:p-5 lg:grid-cols-[1.5fr_1fr]">
      <div className="grid content-start gap-4">
        <Panel label="3D Tactical Terrain Viewport">
          <div className="well h-[420px] overflow-hidden md:h-[540px]"><Scene t={t} level={level} layers={layers} preset={preset} dets={frame} /></div>
          <div className="mt-3 flex flex-wrap gap-2">{PRESETS.map(([k, l]) => <PushBtn key={k} active={preset === k} onClick={() => setPreset(k)}>{l}</PushBtn>)}</div>
        </Panel>
        <Panel label="Mission Timeline & Layers">
          <div className="flex items-center gap-3"><PushBtn active={play} onClick={() => setPlay(!play)}>{play ? 'Pause' : 'Play'}</PushBtn>
            <input type="range" min={0} max={1} step={0.001} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label="Mission timeline" />
            <Screen className="w-28 text-center">T+{(t * 10).toFixed(1)} min</Screen></div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{LAYER_LABELS.map(([k, l]) => <Toggle key={k} label={l} on={layers[k]} onChange={(v) => setLayers({ ...layers, [k]: v })} />)}</div>
        </Panel>
        <Panel label="Structured Detection Export">
          <div className="flex flex-wrap gap-2"><PushBtn onClick={() => dl('detections.geojson', toGeo(mission), 'application/geo+json')}>Download GeoJSON</PushBtn>
            <PushBtn onClick={() => dl('detections.csv', toCsv(mission), 'text/csv')}>Download CSV</PushBtn><PushBtn active={drawer} onClick={() => setDrawer(!drawer)}>Data Log</PushBtn></div>
          {drawer && <Screen className="mt-3 max-h-64 overflow-auto whitespace-pre text-[10px]">{toCsv(mission)}</Screen>}
        </Panel>
      </div>
      <div className="grid content-start gap-4">
        <Panel label="ISRO DMSP Mission Plate">
          <div className="well p-3 text-xs leading-relaxed"><div className="text-amber-300">ISRO Disaster Management Support Programme</div>
            <div className="mt-2 flex items-center gap-2"><Led on={mode === 'sar'} c="a" /> EOS/RISAT SAR <Led on={mode === 'sat'} c="a" /> Optical <Led on={mode === 'optical'} /> UAV</div></div>
        </Panel>
        <Panel label="UAV Gimbal Live Feed">
          <VideoFeedMonitor tel={tel} level={level} mode={mode} dets={frame} t={t} />
          <div className="mt-3 flex flex-wrap gap-2">{MODES.map(([k, l]) => <PushBtn key={k} active={mode === k} onClick={() => setMode(k)}>{l}</PushBtn>)}</div>
        </Panel>
        <Panel label="Georeferencing Calibration">
          <div className="grid grid-cols-4 items-start gap-2">
            <Knob label="GNSS noise" unit=" m" value={gnss} min={0} max={8} step={0.1} onChange={setGnss} />
            <Knob label="Attitude noise" unit=" deg" value={att} min={0} max={3} step={0.1} onChange={setAtt} />
            <Knob label="Flood stage" unit=" m" value={level} min={4} max={24} step={0.5} onChange={setLevel} />
            <Gauge value={mean} max={15} limit={10} label="MEAN POSITIONAL ERROR" unit="m" /></div>
          <div className="mt-2 flex items-center gap-2 text-xs"><Led c={mean <= 10 ? 'g' : 'r'} pulse={mean > 10} />{mean <= 10 ? 'Within 10 m target' : 'Exceeds 10 m target'} ({mission.length} georeferenced targets)</div>
        </Panel>
        <AgentConsole dets={mission} level={level} />
      </div>
    </main>
  );
}
