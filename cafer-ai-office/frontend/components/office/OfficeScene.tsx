"use client";

import { CameraControls, Environment, Html, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { AGENT_STATUS } from "@/lib/labels";
import type { Agent, Department } from "@/lib/types";
import { DESK_SLOTS, GAP, INITIAL_CAMERA, ROOM_D, ROOM_W, WALL_H, focusCamera, roomCenter } from "./layout";

/* ---------- Paylaşılan geometri ve malzemeler (performans için bir kez oluşturulur) ---------- */

const G = {
  deskTop: new THREE.BoxGeometry(1.5, 0.06, 0.75),
  deskLeg: new THREE.BoxGeometry(0.05, 0.72, 0.05),
  monitor: new THREE.BoxGeometry(0.62, 0.38, 0.03),
  screen: new THREE.PlaneGeometry(0.56, 0.32),
  stand: new THREE.BoxGeometry(0.05, 0.18, 0.05),
  keyboard: new THREE.BoxGeometry(0.42, 0.02, 0.14),
  seat: new THREE.BoxGeometry(0.46, 0.08, 0.44),
  back: new THREE.BoxGeometry(0.46, 0.5, 0.06),
  chairPost: new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8),
  chairBase: new THREE.CylinderGeometry(0.25, 0.25, 0.03, 16),
  body: new THREE.CapsuleGeometry(0.17, 0.3, 4, 12),
  head: new THREE.SphereGeometry(0.15, 20, 16),
  hair: new THREE.SphereGeometry(0.155, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  arm: new THREE.CapsuleGeometry(0.045, 0.26, 4, 8),
  leg: new THREE.CapsuleGeometry(0.06, 0.42, 4, 8),
  ring: new THREE.RingGeometry(0.34, 0.42, 40),
  orb: new THREE.SphereGeometry(0.075, 16, 12),
  pot: new THREE.CylinderGeometry(0.2, 0.15, 0.36, 16),
  leaf: new THREE.IcosahedronGeometry(0.32, 0),
  mug: new THREE.CylinderGeometry(0.04, 0.035, 0.09, 10),
};

const M = {
  desk: new THREE.MeshStandardMaterial({ color: "#d9b98f", roughness: 0.55 }),
  metal: new THREE.MeshStandardMaterial({ color: "#2b3242", roughness: 0.4, metalness: 0.7 }),
  monitor: new THREE.MeshStandardMaterial({ color: "#11151f", roughness: 0.35, metalness: 0.4 }),
  keyboard: new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.6 }),
  skin: new THREE.MeshStandardMaterial({ color: "#f1c9a5", roughness: 0.7 }),
  hair: new THREE.MeshStandardMaterial({ color: "#2a1f1a", roughness: 0.9 }),
  trousers: new THREE.MeshStandardMaterial({ color: "#2b3550", roughness: 0.8 }),
  pot: new THREE.MeshStandardMaterial({ color: "#f2efe9", roughness: 0.5 }),
  leaf: new THREE.MeshStandardMaterial({ color: "#3f8f4f", roughness: 0.8, flatShading: true }),
  leaf2: new THREE.MeshStandardMaterial({ color: "#58a95f", roughness: 0.8, flatShading: true }),
  frame: new THREE.MeshStandardMaterial({ color: "#1c2333", roughness: 0.35, metalness: 0.8 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: "#cfe3ff",
    transparent: true,
    opacity: 0.16,
    roughness: 0.04,
    metalness: 0.1,
    clearcoat: 1,
    envMapIntensity: 2,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  sofa: new THREE.MeshStandardMaterial({ color: "#3a4767", roughness: 0.9 }),
  table: new THREE.MeshStandardMaterial({ color: "#f5f1ea", roughness: 0.35 }),
  board: new THREE.MeshStandardMaterial({ color: "#fbfbfd", roughness: 0.3 }),
  ground: new THREE.MeshStandardMaterial({ color: "#151c33", roughness: 0.95 }),
  corridor: new THREE.MeshStandardMaterial({ color: "#232c48", roughness: 0.8 }),
};

function useWoodTexture() {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d")!;
    const rows = 16;
    const h = c.height / rows;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < rows; r++) {
      let x = -rnd() * 200;
      while (x < c.width) {
        const w = 160 + rnd() * 180;
        const l = 52 + rnd() * 10;
        ctx.fillStyle = `hsl(${28 + rnd() * 8}, ${42 + rnd() * 12}%, ${l}%)`;
        ctx.fillRect(x, r * h, w, h);
        ctx.strokeStyle = "rgba(60,35,15,0.10)";
        for (let g = 0; g < 4; g++) {
          ctx.beginPath();
          const gy = r * h + rnd() * h;
          ctx.moveTo(x, gy);
          ctx.bezierCurveTo(x + w * 0.3, gy + 2, x + w * 0.6, gy - 2, x + w, gy);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(50,28,12,0.35)";
        ctx.fillRect(x, r * h, 2, h);
        x += w;
      }
      ctx.fillStyle = "rgba(50,28,12,0.3)";
      ctx.fillRect(0, r * h, c.width, 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1.5);
    tex.anisotropy = 8;
    return tex;
  }, []);
}

/* ---------- Mobilya ---------- */

const Desk = memo(function Desk({ status }: { status: Agent["status"] }) {
  const screenRef = useRef<THREE.MeshStandardMaterial>(null);
  const color = AGENT_STATUS[status]?.color ?? "#000";
  useFrame(({ clock }) => {
    const m = screenRef.current;
    if (!m) return;
    const t = clock.elapsedTime;
    m.emissiveIntensity =
      status === "WORKING" ? 1.1 + Math.sin(t * 9) * 0.15 : status === "ERROR" ? 0.6 + Math.abs(Math.sin(t * 4)) * 1 : status === "OFFLINE" ? 0 : 0.7;
  });
  return (
    <group>
      <mesh geometry={G.deskTop} material={M.desk} position={[0, 0.74, 0]} castShadow receiveShadow />
      {[
        [-0.7, -0.33],
        [0.7, -0.33],
        [-0.7, 0.33],
        [0.7, 0.33],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={G.deskLeg} material={M.metal} position={[x, 0.37, z]} />
      ))}
      <mesh geometry={G.stand} material={M.metal} position={[0, 0.86, -0.2]} />
      <mesh geometry={G.monitor} material={M.monitor} position={[0, 1.1, -0.22]} castShadow />
      <mesh geometry={G.screen} position={[0, 1.1, -0.204]}>
        <meshStandardMaterial
          ref={screenRef}
          color={status === "OFFLINE" ? "#05070c" : "#0b1220"}
          emissive={status === "OFFLINE" ? "#000" : color}
          emissiveIntensity={0.7}
          toneMapped={false}
        />
      </mesh>
      <mesh geometry={G.keyboard} material={M.keyboard} position={[0, 0.78, 0.08]} />
      <mesh geometry={G.mug} material={M.pot} position={[0.55, 0.82, 0.05]} />
    </group>
  );
});

function Chair({ color }: { color: string }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }), [color]);
  return (
    <group>
      <mesh geometry={G.chairBase} material={M.metal} position={[0, 0.02, 0]} />
      <mesh geometry={G.chairPost} material={M.metal} position={[0, 0.23, 0]} />
      <mesh geometry={G.seat} material={mat} position={[0, 0.46, 0]} castShadow />
      <mesh geometry={G.back} material={mat} position={[0, 0.74, 0.22]} castShadow />
    </group>
  );
}

function Plant({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh geometry={G.pot} material={M.pot} position={[0, 0.18, 0]} castShadow />
      <mesh geometry={G.leaf} material={M.leaf} position={[0, 0.62, 0]} castShadow />
      <mesh geometry={G.leaf} material={M.leaf2} position={[0.12, 0.88, 0.05]} scale={0.7} castShadow />
      <mesh geometry={G.leaf} material={M.leaf} position={[-0.1, 0.98, -0.06]} scale={0.5} castShadow />
    </group>
  );
}

function MeetingArea({ accent }: { accent: string }) {
  const rug = useMemo(() => new THREE.MeshStandardMaterial({ color: accent, roughness: 1, transparent: true, opacity: 0.28 }), [accent]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 0]} material={rug} receiveShadow>
        <circleGeometry args={[1.25, 40]} />
      </mesh>
      <mesh position={[0, 0.72, 0]} material={M.table} castShadow receiveShadow>
        <cylinderGeometry args={[0.65, 0.65, 0.05, 32]} />
      </mesh>
      <mesh position={[0, 0.36, 0]} material={M.metal}>
        <cylinderGeometry args={[0.06, 0.18, 0.7, 12]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.95, 0.24, Math.sin(a) * 0.95]} material={M.sofa} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.46, 16]} />
          </mesh>
        );
      })}
    </group>
  );
}

function Sofa() {
  return (
    <group>
      <mesh position={[0, 0.22, 0]} material={M.sofa} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.36, 0.7]} />
      </mesh>
      <mesh position={[0, 0.55, 0.3]} material={M.sofa} castShadow>
        <boxGeometry args={[1.7, 0.5, 0.14]} />
      </mesh>
      {[-0.82, 0.82].map((x) => (
        <mesh key={x} position={[x, 0.4, 0]} material={M.sofa}>
          <boxGeometry args={[0.12, 0.36, 0.7]} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Cam bölmeler ---------- */

function GlassWall({ length, axis, pos }: { length: number; axis: "x" | "z"; pos: [number, number] }) {
  const t = 0.05;
  const size: [number, number, number] = axis === "x" ? [length, WALL_H, t] : [t, WALL_H, length];
  const rail: [number, number, number] = axis === "x" ? [length, 0.06, 0.09] : [0.09, 0.06, length];
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <mesh position={[0, WALL_H / 2, 0]} material={M.glass} renderOrder={2}>
        <boxGeometry args={size} />
      </mesh>
      <mesh position={[0, WALL_H, 0]} material={M.frame} castShadow>
        <boxGeometry args={rail} />
      </mesh>
      <mesh position={[0, 0.03, 0]} material={M.frame}>
        <boxGeometry args={rail} />
      </mesh>
    </group>
  );
}

function Post({ x, z }: { x: number; z: number }) {
  return (
    <mesh position={[x, WALL_H / 2, z]} material={M.frame} castShadow>
      <boxGeometry args={[0.08, WALL_H, 0.08]} />
    </mesh>
  );
}

/* ---------- Ajan karakteri ---------- */

type V2 = [number, number];

/**
 * Boştaki ajanların gidebileceği noktalar (ön sıra oda koordinatlarında; arka sıra odalarda z aynalanır).
 * look: varınca bakacağı nokta.
 */
const SPOTS: { at: V2; look: V2 }[] = [
  { at: [1.25, -0.3], look: [2.35, -1.05] }, // toplantı masası
  { at: [3.0, -2.35], look: [3.6, -2.6] }, // kahve köşesi
  { at: [1.1, 2.45], look: [1.1, 4] }, // kapı / koridora bakış
  { at: [1.3, 1.15], look: [2.4, 1.9] }, // dinlenme alanı
];
const AISLE_X = 0.6; // masalar ile toplantı alanı arasındaki boş koridor
const WALK_SPEED = 0.85; // m/sn

/** Masadan hedefe, mobilyaların arasından geçen rota: koltuk → arka şerit → koridor → hedef. */
function buildRoute(seat: V2, front: boolean): { path: V2[]; look: V2 } {
  const s = front ? 1 : -1;
  const spot = SPOTS[Math.floor(Math.random() * SPOTS.length)];
  const at: V2 = [spot.at[0] + (Math.random() - 0.5) * 0.25, spot.at[1] * s + (Math.random() - 0.5) * 0.25];
  const lane = seat[1] < 0.5 ? 0.15 : 2.45;
  return { path: [seat, [seat[0], lane], [AISLE_X, lane], [AISLE_X, at[1]], at], look: [spot.look[0], spot.look[1] * s] };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
/** Model -z yönüne bakar; (dx, dz) yönüne dönmek için gereken y açısı. */
const headingTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);

const AgentFigure = memo(function AgentFigure({
  agent,
  seat,
  front,
  ambient,
  selected,
  onSelect,
}: {
  agent: Agent;
  seat: V2;
  front: boolean;
  ambient: boolean;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Mesh>(null);
  const armR = useRef<THREE.Mesh>(null);
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const orb = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const st = AGENT_STATUS[agent.status] ?? AGENT_STATUS.OFFLINE;
  const offline = agent.status === "OFFLINE";
  const phase = useMemo(() => Math.random() * Math.PI * 2, []);
  // Yürüyüş durumu: React yeniden çizimini tetiklememek için ref içinde tutulur.
  const sim = useRef({
    mode: "seated" as "seated" | "walk" | "away",
    pos: [seat[0], seat[1]] as V2,
    route: [] as V2[],
    path: [] as V2[],
    i: 0,
    returning: false,
    look: [0, 0] as V2,
    heading: 0,
    standing: 0,
    moving: 0,
    timer: 8 + Math.random() * 25,
  });

  // Uçtan uca testler için salt okunur durum kancası (yalnızca konum/mod bilgisi).
  useEffect(() => {
    const w = window as unknown as { __caferWalk?: Record<string, unknown> };
    w.__caferWalk = w.__caferWalk ?? {};
    w.__caferWalk[agent.id] = sim.current;
    return () => {
      delete w.__caferWalk?.[agent.id];
    };
  }, [agent.id]);

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: offline ? "#5b6477" : agent.avatar_color,
        roughness: 0.6,
        transparent: offline,
        opacity: offline ? 0.45 : 1,
      }),
    [offline, agent.avatar_color],
  );
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: st.color, transparent: true, opacity: offline ? 0.25 : 0.85, toneMapped: false }),
    [st.color, offline],
  );
  const orbMat = useMemo(() => new THREE.MeshBasicMaterial({ color: st.color, toneMapped: false }), [st.color]);

  useFrame(({ clock }, rawDt) => {
    // Yavaş bilgisayarlarda da gerçek zamanla ilerlesin; tek karede aşırı sıçramayı önlemek için üst sınır 0,5 sn.
    const dt = Math.min(rawDt, 0.5);
    const t = clock.elapsedTime + phase;
    const m = sim.current;
    // Görev geldiğinde (veya yürüyüş kapatıldığında) masaya dön: sahne her zaman gerçek durumu gösterir.
    const mustSit = agent.status !== "IDLE" || !ambient;

    if (m.mode === "seated") {
      m.standing = Math.max(0, m.standing - dt * 2.5);
      m.heading = lerpAngle(m.heading, 0, Math.min(1, dt * 6));
      m.timer -= dt;
      if (m.timer <= 0) {
        if (mustSit) m.timer = 5 + Math.random() * 10;
        else {
          const r = buildRoute(seat, front);
          m.route = r.path;
          m.path = r.path;
          m.look = r.look;
          m.i = 1;
          m.returning = false;
          m.mode = "walk";
        }
      }
    } else if (m.mode === "walk") {
      if (mustSit && !m.returning) {
        // geldiği yoldan geri dön
        m.path = [[m.pos[0], m.pos[1]], ...m.route.slice(0, m.i).reverse()];
        m.i = 1;
        m.returning = true;
      }
      m.standing = Math.min(1, m.standing + dt * 2.5);
      if (m.standing >= 1) {
        const target = m.path[m.i];
        const dx = target[0] - m.pos[0];
        const dz = target[1] - m.pos[1];
        const dist = Math.hypot(dx, dz);
        const step = WALK_SPEED * dt * (m.returning && mustSit ? 1.4 : 1);
        if (dist > 1e-3) m.heading = lerpAngle(m.heading, headingTo(dx, dz), Math.min(1, dt * 10));
        if (dist <= step) {
          m.pos = [target[0], target[1]];
          m.i += 1;
          if (m.i >= m.path.length) {
            if (m.returning) {
              m.mode = "seated";
              m.pos = [seat[0], seat[1]];
              m.timer = 15 + Math.random() * 35;
            } else {
              m.mode = "away";
              m.timer = 4 + Math.random() * 8;
            }
          }
        } else {
          m.pos = [m.pos[0] + (dx / dist) * step, m.pos[1] + (dz / dist) * step];
        }
        m.moving = Math.min(1, m.moving + dt * 6);
      }
    } else {
      // hedefte oyalanma
      m.moving = Math.max(0, m.moving - dt * 6);
      m.heading = lerpAngle(m.heading, headingTo(m.look[0] - m.pos[0], m.look[1] - m.pos[1]), Math.min(1, dt * 4));
      m.timer -= dt;
      if (m.timer <= 0 || mustSit) {
        m.path = m.route.slice().reverse();
        m.i = 1;
        m.returning = true;
        m.mode = "walk";
      }
    }
    if (m.mode !== "walk") m.moving = Math.max(0, m.moving - dt * 6);

    const stand = m.standing;
    const swing = Math.sin(t * 9) * 0.55 * m.moving;
    if (root.current) {
      root.current.position.set(m.pos[0], 0, m.pos[1]);
      root.current.rotation.y = m.heading;
    }
    if (body.current) {
      const seatedBob =
        agent.status === "WORKING" ? Math.abs(Math.sin(t * 6)) * 0.025 : agent.status === "IDLE" ? Math.sin(t * 1.5) * 0.012 : 0;
      body.current.position.y = lerp(seatedBob, 0.2 + Math.abs(Math.sin(t * 9)) * 0.03 * m.moving, stand);
      body.current.rotation.z = agent.status === "ERROR" ? Math.sin(t * 2) * 0.08 : 0;
      body.current.rotation.x = agent.status === "OFFLINE" ? 0.25 : 0;
    }
    const typing = agent.status === "WORKING" ? 0.18 : 0;
    if (armL.current) armL.current.rotation.x = lerp(-1.2 + Math.sin(t * 14) * typing, swing, stand);
    if (armR.current) armR.current.rotation.x = lerp(-1.2 + Math.cos(t * 14) * typing, -swing, stand);
    for (const [leg, dir] of [
      [legL.current, 1],
      [legR.current, -1],
    ] as const) {
      if (!leg) continue;
      leg.visible = stand > 0.05;
      leg.scale.y = Math.max(0.01, stand);
      leg.rotation.x = -swing * dir;
    }
    if (orb.current) {
      orb.current.position.y = 1.62 + stand * 0.2 + Math.sin(t * 2.5) * 0.05;
      const s =
        agent.status === "AWAITING_APPROVAL" ? 1 + Math.abs(Math.sin(t * 3)) * 0.6 : agent.status === "ERROR" ? 1 + Math.abs(Math.sin(t * 6)) * 0.5 : 1;
      orb.current.scale.setScalar(s);
    }
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(agent.id);
  };

  return (
    <group
      ref={root}
      position={[seat[0], 0, seat[1]]}
      onClick={click}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      <mesh geometry={G.ring} material={ringMat} rotation-x={-Math.PI / 2} position={[0, 0.015, 0]} scale={selected || hover ? 1.25 : 1} />
      <mesh ref={legL} geometry={G.leg} material={M.trousers} position={[-0.09, 0.4, 0]} visible={false} castShadow />
      <mesh ref={legR} geometry={G.leg} material={M.trousers} position={[0.09, 0.4, 0]} visible={false} castShadow />
      <group ref={body}>
        <mesh geometry={G.body} material={bodyMat} position={[0, 0.82, 0.02]} castShadow />
        <mesh geometry={G.head} material={offline ? bodyMat : M.skin} position={[0, 1.27, 0]} castShadow />
        <mesh geometry={G.hair} material={offline ? bodyMat : M.hair} position={[0, 1.29, 0.01]} rotation-x={0.25} />
        <mesh ref={armL} geometry={G.arm} material={bodyMat} position={[-0.2, 0.92, -0.08]} />
        <mesh ref={armR} geometry={G.arm} material={bodyMat} position={[0.2, 0.92, -0.08]} />
      </group>
      {!offline && <mesh ref={orb} geometry={G.orb} material={orbMat} position={[0, 1.62, 0]} />}
      {(hover || selected) && (
        <Html position={[0, 2.1, 0]} center distanceFactor={10} zIndexRange={[20, 0]} className="office-label">
          <div className="whitespace-nowrap rounded-lg border border-white/15 bg-navy-900/90 px-2.5 py-1.5 text-center shadow-lg backdrop-blur">
            <div className="text-[13px] font-semibold text-white">{agent.name}</div>
            <div className="text-[10px] text-slate-400">{agent.role}</div>
            <div className="mt-0.5 text-[10px] font-bold" style={{ color: st.color }}>
              {st.label}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
});

/* ---------- Kahve köşesi ---------- */

function CoffeeStation() {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} material={M.desk} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.9, 0.45]} />
      </mesh>
      <mesh position={[-0.12, 1.05, 0]} material={M.monitor} castShadow>
        <boxGeometry args={[0.28, 0.3, 0.26]} />
      </mesh>
      <mesh position={[-0.12, 1.02, 0.135]}>
        <planeGeometry args={[0.1, 0.06]} />
        <meshBasicMaterial color="#f97316" toneMapped={false} />
      </mesh>
      <mesh geometry={G.mug} material={M.pot} position={[0.15, 0.95, 0.05]} />
      <mesh geometry={G.mug} material={M.pot} position={[0.25, 0.95, -0.08]} />
    </group>
  );
}

/* ---------- Oda ---------- */

const Room = memo(function Room({
  dept,
  index,
  wood,
  selected,
  selectedAgent,
  ambient,
  onSelectDept,
  onSelectAgent,
}: {
  dept: Department;
  ambient: boolean;
  index: number;
  wood: THREE.Texture;
  selected: boolean;
  selectedAgent: string | null;
  onSelectDept: (id: string) => void;
  onSelectAgent: (id: string) => void;
}) {
  const [hover, setHover] = useState(false);
  const [cx, cz] = roomCenter(index);
  const front = index < 3; // ön sıradaki odaların kapısı koridora (+z) bakar
  const hw = ROOM_W / 2;
  const hd = ROOM_D / 2;
  const floorMat = useMemo(() => new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6, metalness: 0.02 }), [wood]);
  const accentMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: dept.color, transparent: true, opacity: selected ? 0.95 : hover ? 0.75 : 0.45, toneMapped: false }),
    [dept.color, selected, hover],
  );
  const working = dept.agents.filter((a) => a.status === "WORKING").length;
  const waiting = dept.agents.filter((a) => a.status === "AWAITING_APPROVAL").length;
  const errors = dept.agents.filter((a) => a.status === "ERROR").length;
  const doorZ = front ? hd : -hd;
  const backZ = front ? -hd : hd;
  const doorFrom = 0.3;
  const doorTo = 1.9;

  return (
    <group position={[cx, 0, cz]}>
      {/* zemin (tıklanabilir) */}
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.005, 0]}
        material={floorMat}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectDept(dept.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHover(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHover(false);
          document.body.style.cursor = "";
        }}
      >
        <planeGeometry args={[ROOM_W, ROOM_D]} />
      </mesh>
      {/* departman renk şeridi */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.011, doorZ - Math.sign(doorZ) * 0.1]} material={accentMat}>
        <planeGeometry args={[ROOM_W - 0.2, 0.08]} />
      </mesh>

      {/* cam duvarlar */}
      <GlassWall length={ROOM_W} axis="x" pos={[0, backZ]} />
      <GlassWall length={ROOM_D} axis="z" pos={[-hw, 0]} />
      <GlassWall length={ROOM_D} axis="z" pos={[hw, 0]} />
      <GlassWall length={hw + doorFrom} axis="x" pos={[(-hw + doorFrom) / 2, doorZ]} />
      <GlassWall length={hw - doorTo} axis="x" pos={[(doorTo + hw) / 2, doorZ]} />
      {[
        [-hw, -hd],
        [hw, -hd],
        [-hw, hd],
        [hw, hd],
        [doorFrom, doorZ],
        [doorTo, doorZ],
      ].map(([x, z], i) => (
        <Post key={i} x={x} z={z} />
      ))}

      {/* masalar ve ajanlar */}
      {dept.agents.map((a, i) => {
        const [dx, dz] = DESK_SLOTS[i % DESK_SLOTS.length];
        return (
          <group key={a.id}>
            <group position={[dx, 0, dz]}>
              <Desk status={a.status} />
              <group position={[0, 0, 0.72]}>
                <Chair color={dept.color} />
              </group>
            </group>
            <AgentFigure
              agent={a}
              seat={[dx, dz + 0.72]}
              front={front}
              ambient={ambient}
              selected={selectedAgent === a.id}
              onSelect={onSelectAgent}
            />
          </group>
        );
      })}

      {/* toplantı ve dinlenme alanı */}
      <group position={[2.35, 0, front ? -1.05 : 1.05]}>
        <MeetingArea accent={dept.color} />
      </group>
      <group position={[2.4, 0, front ? 1.9 : -1.9]} rotation-y={front ? Math.PI : 0}>
        <Sofa />
      </group>
      <mesh position={[hw - 0.04, 1.35, front ? -1.05 : 1.05]} rotation-y={-Math.PI / 2} material={M.board}>
        <planeGeometry args={[1.9, 0.95]} />
      </mesh>
      <group position={[-hw + 0.4, 0, backZ - Math.sign(backZ) * 0.4]}>
        <Plant />
      </group>
      <group position={[hw - 0.4, 0, backZ - Math.sign(backZ) * 0.4]} rotation-y={-Math.PI / 2}>
        <CoffeeStation />
      </group>
      {/* Orta saksı yalnızca ön sıra odalarda: arka sıradaki odalarda yürüme yolunun üzerine düşüyor. */}
      {front && (
        <group position={[-1.6, 0, backZ - Math.sign(backZ) * 0.35]}>
          <Plant scale={0.8} />
        </group>
      )}

      {/* oda tabelası */}
      <Html position={[-hw + 0.2, WALL_H + 0.35, backZ]} zIndexRange={[10, 0]} className="office-label">
        <button
          onClick={() => onSelectDept(dept.id)}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-navy-900/85 px-2.5 py-1 text-left shadow-lg backdrop-blur transition hover:bg-navy-800"
          style={{ borderColor: selected ? dept.color : "rgba(255,255,255,0.15)" }}
          data-testid={`room-label-${dept.id}`}
        >
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: dept.color, boxShadow: `0 0 10px ${dept.color}` }} />
          <span className="text-xs font-semibold text-white">{dept.name}</span>
          {working > 0 && <span className="rounded-full bg-blue-500/25 px-1.5 text-[10px] font-bold text-blue-200">{working} çalışıyor</span>}
          {waiting > 0 && <span className="rounded-full bg-amber-400/25 px-1.5 text-[10px] font-bold text-amber-200">{waiting} onay</span>}
          {errors > 0 && <span className="rounded-full bg-rose-500/25 px-1.5 text-[10px] font-bold text-rose-200">{errors} hata</span>}
        </button>
      </Html>
    </group>
  );
});

/* ---------- Kamera ---------- */

function CameraRig({ focusIndex, resetToken }: { focusIndex: number | null; resetToken: number }) {
  const ref = useRef<CameraControls>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const v = focusIndex == null ? { pos: INITIAL_CAMERA.pos, target: INITIAL_CAMERA.target } : focusCamera(focusIndex);
    c.setLookAt(v.pos[0], v.pos[1], v.pos[2], v.target[0], v.target[1], v.target[2], true);
  }, [focusIndex, resetToken]);
  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={6}
      maxDistance={55}
      minPolarAngle={0.15}
      maxPolarAngle={1.3}
      smoothTime={0.45}
      draggingSmoothTime={0.15}
    />
  );
}

/* ---------- Sahne ---------- */

function World(props: SceneProps) {
  const wood = useWoodTexture();
  const width = 3 * ROOM_W + 2 * GAP + 4;
  const depth = 2 * ROOM_D + GAP + 4;
  const focusIndex = props.focusDept ? props.departments.findIndex((d) => d.id === props.focusDept) : -1;
  return (
    <>
      <color attach="background" args={["#0a1128"]} />
      <fog attach="fog" args={["#0a1128", 45, 90]} />
      <hemisphereLight args={["#d7e4ff", "#3a2a1c", 0.75]} />
      <directionalLight
        position={[14, 22, 10]}
        intensity={1.7}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-12, 10, -8]} intensity={0.35} color="#9db7ff" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.5} position={[0, 6, 6]} scale={[14, 3, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={1.2} position={[-8, 3, -4]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} color="#8fb0ff" />
        <Lightformer form="ring" intensity={1.5} position={[8, 5, -6]} scale={3} color="#ffd9a8" />
      </Environment>

      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]} material={M.ground} receiveShadow>
        <planeGeometry args={[width + 30, depth + 30]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} material={M.corridor} receiveShadow>
        <planeGeometry args={[width, depth]} />
      </mesh>

      {props.departments.map((d, i) => (
        <Room
          key={d.id}
          dept={d}
          index={i}
          wood={wood}
          selected={props.selectedDept === d.id}
          selectedAgent={props.selectedAgent}
          ambient={props.ambient}
          onSelectDept={props.onSelectDept}
          onSelectAgent={props.onSelectAgent}
        />
      ))}

      {/* koridor dekorasyonu */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (ROOM_W / 2 + GAP / 2), 0, 0]}>
          <Plant scale={1.3} />
        </group>
      ))}

      <CameraRig focusIndex={focusIndex >= 0 ? focusIndex : null} resetToken={props.resetToken} />
    </>
  );
}

export interface SceneProps {
  departments: Department[];
  selectedDept: string | null;
  selectedAgent: string | null;
  focusDept: string | null;
  resetToken: number;
  /** Boştaki ajanlar ara ara ofiste yürüsün mü */
  ambient: boolean;
  onSelectDept: (id: string) => void;
  onSelectAgent: (id: string) => void;
}

export default function OfficeScene(props: SceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [...INITIAL_CAMERA.pos], fov: 32, near: 0.5, far: 200 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      data-testid="office-canvas"
    >
      <World {...props} />
    </Canvas>
  );
}
