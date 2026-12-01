'use client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, Color, PlaneGeometry } from 'three';
import { DIM, FACILITIES, Layers, OBJECTS, Preset, ROADS, terrain, uav } from '@/data/disasterScenario';
import { INTR, Det, pixelToGround } from '@/lib/georeferencing';
type V3 = [number, number, number];
const P = (e: number, n: number, u: number): V3 => [e, u, -n];
const CLS: Record<string, string> = { Person: '#ff3b30', Vehicle: '#ffb020', Building: '#8a929c' };

function Rig({ preset, tel }: { preset: Preset; tel: ReturnType<typeof uav> }) {
  const { camera } = useThree();
  const ctl = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  useEffect(() => {
    const go = (p: V3, tg: V3) => { camera.position.set(...p); if (ctl.current) { ctl.current.target.set(...tg); ctl.current.update(); } };
    if (preset === 'orbit') go([420, 300, 420], [0, 10, 0]);
    if (preset === 'top') go([0, 750, 1], [0, 0, 0]);
    if (preset === 'close') go([90, 70, -100], [40, 5, -60]);
  }, [preset, camera]);
  useFrame(() => { if (preset === 'pov') { camera.position.set(...P(tel.e, tel.n, tel.alt)); camera.lookAt(0, terrain(0, 0), 0); } });
  return <OrbitControls ref={ctl} makeDefault enabled={preset !== 'pov'} />;
}
export default function DisasterScene3D({ t, level, layers, preset, dets }: { t: number; level: number; layers: Layers; preset: Preset; dets: Det[] }) {
  const tel = useMemo(() => uav(t), [t]);
  const geo = useMemo(() => {
    const g = new PlaneGeometry(800, 800, 96, 96), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const h = terrain(p.getX(i), p.getY(i)); p.setZ(i, h);
      const k = Math.min(1, Math.max(0, h / 36)), c = new Color().setHSL(0.3 - 0.17 * k, 0.35, 0.2 + 0.3 * k);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(col, 3)); g.rotateX(-Math.PI / 2); g.computeVertexNormals();
    return g;
  }, []);
  const corners = useMemo(() => ([[0, 70], [640, 70], [640, 400], [0, 400]] as [number, number][])
    .map(([u, v]) => pixelToGround(u, v, tel, INTR, terrain)).filter((x): x is NonNullable<typeof x> => !!x).map((c) => P(c.e, c.n, c.h + 1)), [tel]);
  const drone = P(tel.e, tel.n, tel.alt);
  return (
    <Canvas camera={{ position: [420, 300, 420], fov: 50, far: 5000 }}>
      <color attach="background" args={['#0a0e13']} />
      <fog attach="fog" args={['#0a0e13', 1000, 2600]} />
      <ambientLight intensity={0.7} /><directionalLight position={[300, 500, 200]} intensity={1.3} />
      <mesh geometry={geo}><meshStandardMaterial vertexColors roughness={0.95} /></mesh>
      {layers.flood && <mesh rotation-x={-Math.PI / 2} position={[0, level, 0]}><planeGeometry args={[800, 800]} /><meshStandardMaterial color="#2fa8ff" transparent opacity={0.55} roughness={0.2} metalness={0.3} /></mesh>}
      {OBJECTS.map((o) => { const [w, h] = DIM[o.cls], s = o.cls === 'Building' ? 1 : 3, act = dets.some((d) => d.id === o.id);
        return (<mesh key={o.id} position={P(o.e, o.n, terrain(o.e, o.n) + (h * s) / 2)}><boxGeometry args={[w * s, h * s, (o.cls === 'Building' ? 10 : w) * s]} /><meshStandardMaterial color={act ? '#00e5ff' : CLS[o.cls]} emissive={act ? '#00a0b0' : '#000'} /></mesh>); })}
      {layers.roads && ROADS.map((r) => (<Line key={r.id} points={r.pts.map(([e, n]) => P(e, n, terrain(e, n) + 1.5))} color={r.pts.some(([e, n]) => terrain(e, n) < level) ? '#ff3b30' : '#e8edf2'} lineWidth={3} />))}
      {layers.sites && FACILITIES.map((f) => (<mesh key={f.id} position={P(f.e, f.n, terrain(f.e, f.n) + 8)}><cylinderGeometry args={[7, 7, 16, 16]} /><meshStandardMaterial color={f.kind === 'Hospital' ? '#34c8ff' : '#ffb020'} /></mesh>))}
      <group position={drone} scale={3}><mesh><boxGeometry args={[6, 1.5, 6]} /><meshStandardMaterial color="#c9d1d9" /></mesh>
        {([[4, 4], [-4, 4], [4, -4], [-4, -4]] as [number, number][]).map(([x, z]) => (<mesh key={`${x}${z}`} position={[x, 1, z]}><cylinderGeometry args={[2.5, 2.5, 0.2, 16]} /><meshStandardMaterial color="#34f58a" /></mesh>))}</group>
      {layers.frustum && corners.length === 4 && (<>
        {corners.map((c, i) => <Line key={i} points={[drone, c]} color="#ffb020" lineWidth={1.5} transparent opacity={0.8} />)}
        <Line points={[...corners, corners[0]]} color="#ffb020" lineWidth={2} /></>)}
      {layers.pins && dets.map((d) => { const g = P(d.e, d.n, d.alt); return (<group key={d.id}>
        <Line points={[drone, g]} color="#ff3b30" lineWidth={1} transparent opacity={0.6} />
        <mesh position={P(d.e, d.n, d.alt + 7)} rotation-x={Math.PI}><coneGeometry args={[3, 14, 8]} /><meshStandardMaterial color={CLS[d.cls]} emissive={CLS[d.cls]} emissiveIntensity={0.6} /></mesh></group>); })}
      <Rig preset={preset} tel={tel} />
    </Canvas>
  );
}
