import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceX,
  forceY,
  forceCollide,
  type SimulationNodeDatum,
} from "d3-force";
import {
  type AtlasNode,
  type AtlasEdge,
  degreeMap,
  neighborhood,
} from "./data";
import { type Settings } from "./settings";
export type Point = { x: number; y: number };
/** Circle order: community first, then most connected first. */
export function ringOrder(nodes: AtlasNode[], degrees: Map<string, number>) {
  return [...nodes].sort(
    (a, b) =>
      a.community - b.community ||
      (degrees.get(b.id) || 0) - (degrees.get(a.id) || 0) ||
      a.id.localeCompare(b.id),
  );
}
/** Radius that leaves `gap` units of arc between neighbours on a ring. */
const ringRadius = (count: number, min: number, gap: number) =>
  Math.max(min, (count * gap) / (Math.PI * 2));
function medianNearest(points: Point[]) {
  if (points.length < 2) return 0;
  const nearest = points.map((p, i) => {
    let best = Infinity;
    points.forEach((q, j) => {
      if (i !== j) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
    });
    return best;
  });
  return nearest.sort((a, b) => a - b)[nearest.length >> 1];
}
/**
 * Positions in the 1000×760 scene, centred on (500, 380). Unless `compact`,
 * the network layout keeps a median neighbour spacing of about
 * 0.8 × s.distance, so larger graphs extend beyond the view and are panned or
 * zoomed instead of being squeezed into it.
 */
export function makeLayout(
  nodes: AtlasNode[],
  edges: AtlasEdge[],
  s: Settings,
  selected: string | null,
  compact = false,
): Map<string, Point> {
  const positions = new Map<string, Point>();
  if (!nodes.length) return positions;
  const degrees = degreeMap(edges);
  if (s.mode === "ego" && selected) {
    const distances = neighborhood(selected, edges, 1);
    const rings = [
      ringOrder(
        nodes.filter((n) => n.id !== selected && distances.has(n.id)),
        degrees,
      ),
      ringOrder(
        nodes.filter((n) => !distances.has(n.id)),
        degrees,
      ),
    ];
    positions.set(selected, { x: 500, y: 380 });
    const inner = ringRadius(rings[0].length, s.hops === 2 ? 170 : 240, 30);
    const outer = ringRadius(rings[1].length, inner + 90, 30);
    rings.forEach((ring, r) =>
      ring.forEach((n, i) => {
        const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2;
        const radius = r === 0 ? inner : outer;
        positions.set(n.id, {
          x: 500 + Math.cos(a) * radius,
          y: 380 + Math.sin(a) * radius,
        });
      }),
    );
    return positions;
  }
  if (s.layout === "circular" || s.mode === "chord") {
    const ordered = ringOrder(nodes, degrees);
    const radius = compact ? 300 : ringRadius(ordered.length, 300, 24);
    ordered.forEach((n, i) => {
      const a = (i / ordered.length) * Math.PI * 2 - Math.PI / 2;
      positions.set(n.id, {
        x: 500 + Math.cos(a) * radius,
        y: 380 + Math.sin(a) * radius,
      });
    });
    return positions;
  }
  const groups = Math.max(1, ...nodes.map((n) => n.community + 1));
  const groupCenter = (f: number) =>
    groups === 1
      ? { x: 500, y: 380 }
      : {
          x: 500 + Math.cos((f / groups) * Math.PI * 2 - 1.9) * 240,
          y: 380 + Math.sin((f / groups) * Math.PI * 2 - 1.9) * 235,
        };
  const crowd = Math.min(1, 60 / nodes.length);
  // Landing keeps the original tight clustering; the workbench spreads out.
  const pull = (s.layout === "organic" ? 0.22 : 0.08) * (compact ? 1 : 0.45);
  const points: (SimulationNodeDatum & { id: string; community: number })[] =
    nodes.map((n, i) => {
      const c = groupCenter(n.community),
        angle = i * 2.399;
      return {
        id: n.id,
        community: n.community,
        x: c.x + Math.cos(angle) * 60,
        y: c.y + Math.sin(angle) * 60,
      };
    });
  const links = edges.map((e) => ({
    source: e.source,
    target: e.target,
    weight:
      s.weight === "affinity"
        ? e.weight
        : s.weight === "intensity"
          ? Math.min(1, Math.max(e.ab?.intensity ?? 0, e.ba?.intensity ?? 0))
          : 0.5,
  }));
  const sim = forceSimulation(points)
    .randomSource(() => 0.42)
    .force("charge", forceManyBody().strength(-s.repulsion))
    .force(
      "link",
      forceLink(links)
        .id((n) => (n as (typeof points)[number]).id)
        .distance(s.distance)
        .strength((l) => 0.1 + l.weight * 0.25),
    )
    .force(
      "x",
      forceX<(typeof points)[number]>((n) =>
        s.layout === "organic" ? groupCenter(n.community).x : 500,
      ).strength(s.gravity * pull),
    )
    .force(
      "y",
      forceY<(typeof points)[number]>((n) =>
        s.layout === "organic" ? groupCenter(n.community).y : 380,
      ).strength(s.gravity * pull),
    )
    .force(
      "collide",
      forceCollide<(typeof points)[number]>().radius((n) =>
        s.overlap
          ? (12 + 10 * crowd + Math.sqrt(degrees.get(n.id) || 0) * 2.2) *
            (0.6 + 0.4 * crowd)
          : 1,
      ),
    )
    .stop();
  sim.tick(230);
  const xs = points.map((p) => p.x!),
    ys = points.map((p) => p.y!);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const fit = Math.min(
    720 / Math.max(1, maxX - minX),
    560 / Math.max(1, maxY - minY),
    1.8,
  );
  const spread = compact
    ? 0
    : Math.min(
        6,
        (s.distance * 0.8) / Math.max(1, medianNearest(points as Point[])),
      );
  const scale = Math.max(fit, spread);
  points.forEach((p) =>
    positions.set(p.id, {
      x: 500 + (p.x! - (minX + maxX) / 2) * scale,
      y: 380 + (p.y! - (minY + maxY) / 2) * scale,
    }),
  );
  return positions;
}
export function curve(a: Point, b: Point, index: number, chord = false) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const bend = (index % 2 ? 1 : -1) * 0.14;
  return {
    c: chord
      ? { x: 500, y: 380 }
      : { x: (a.x + b.x) / 2 - dy * bend, y: (a.y + b.y) / 2 + dx * bend },
    path: chord
      ? `M${a.x},${a.y} Q500,380 ${b.x},${b.y}`
      : `M${a.x},${a.y} Q${(a.x + b.x) / 2 - dy * bend},${(a.y + b.y) / 2 + dx * bend} ${b.x},${b.y}`,
  };
}
/**
 * ForceAtlas2 in LinLog mode (Jacomy et al. 2014; Noack's LinLog energy model): attraction grows with the log of the
 * distance, repulsion falls with distance and grows with both people's degree. It pulls
 * tight groups together and pushes groups apart, which a spring layout squeezes into one knot. Plain O(n²)
 * repulsion: fine for the few hundred people a custom table lays out.
 */
function forceAtlas2(
  ids: string[],
  links: { a: number; b: number; w: number }[],
  start: Point[],
  iterations: number,
): Point[] {
  const n = ids.length;
  const x = Float64Array.from(start, (p) => p.x),
    y = Float64Array.from(start, (p) => p.y);
  const deg = new Float64Array(n);
  for (const l of links) {
    deg[l.a]++;
    deg[l.b]++;
  }
  const mass = Float64Array.from(deg, (d) => d + 1);
  const fx = new Float64Array(n),
    fy = new Float64Array(n),
    ox = new Float64Array(n),
    oy = new Float64Array(n);
  const kr = 2,
    kg = 1,
    tolerance = 1;
  let speed = 1;
  for (let it = 0; it < iterations; it++) {
    ox.set(fx);
    oy.set(fy);
    fx.fill(0);
    fy.fill(0);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dx = x[i] - x[j],
          dy = y[i] - y[j];
        const d2 = dx * dx + dy * dy || 1e-4;
        const f = (kr * mass[i] * mass[j]) / d2;
        fx[i] += dx * f;
        fy[i] += dy * f;
        fx[j] -= dx * f;
        fy[j] -= dy * f;
      }
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(x[i], y[i]) || 0.01;
      fx[i] -= (x[i] / d) * kg * mass[i];
      fy[i] -= (y[i] / d) * kg * mass[i];
    }
    for (const { a, b, w } of links) {
      const dx = x[a] - x[b],
        dy = y[a] - y[b];
      const d = Math.hypot(dx, dy);
      if (!d) continue;
      // LinLog: the pull grows with the log of the distance. Hubs are not dissuaded, so the best-connected stay
      // in the middle of their group.
      const f = (w * Math.log(1 + d)) / d;
      fx[a] -= dx * f;
      fy[a] -= dy * f;
      fx[b] += dx * f;
      fy[b] += dy * f;
    }
    // Adaptive speed: people whose force keeps flipping (swinging) slow down; the whole graph speeds up while
    // forces agree from one step to the next.
    let swing = 0,
      traction = 0;
    const sw = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      sw[i] = Math.hypot(fx[i] - ox[i], fy[i] - oy[i]);
      swing += mass[i] * sw[i];
      traction += (mass[i] * Math.hypot(fx[i] + ox[i], fy[i] + oy[i])) / 2;
    }
    const target = (tolerance * traction) / Math.max(swing, 1e-9);
    speed = it ? Math.min(target, speed * 1.5) : Math.min(target, 1);
    for (let i = 0; i < n; i++) {
      // No one jumps more than 10 units in a step, however strong the pull.
      const s = Math.min((0.1 * speed) / (1 + speed * Math.sqrt(sw[i])), 10 / (Math.hypot(fx[i], fy[i]) || 1));
      x[i] += fx[i] * s;
      y[i] += fy[i] * s;
    }
  }
  return ids.map((_, i) => ({ x: x[i], y: y[i] }));
}
/**
 * The custom table's layout: each connected group of people laid out on its own by ForceAtlas2 in LinLog mode
 * (started from `seed`, the full table's places, when given, so a group keeps its familiar shape), brought to a
 * readable spacing, then the groups packed side by side, largest in the middle. The result is not squeezed into
 * the canvas: a large choice reaches past it and is panned or zoomed, as on the full table.
 */
export function packedLayout(
  nodes: AtlasNode[],
  edges: AtlasEdge[],
  seed?: Map<string, Point>,
): Map<string, Point> {
  const out = new Map<string, Point>();
  if (!nodes.length) return out;
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const parent = nodes.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const inside = edges.filter((e) => index.has(e.source) && index.has(e.target));
  for (const e of inside) parent[find(index.get(e.source)!)] = find(index.get(e.target)!);
  const groups = new Map<number, AtlasNode[]>();
  nodes.forEach((n, i) => {
    const r = find(i);
    const g = groups.get(r);
    if (g) g.push(n);
    else groups.set(r, [n]);
  });
  const degrees = degreeMap(inside);
  const byGroup = new Map<number, AtlasEdge[]>();
  for (const e of inside) {
    const r = find(index.get(e.source)!);
    const l = byGroup.get(r);
    if (l) l.push(e);
    else byGroup.set(r, [e]);
  }
  // Drawn radius plus room for the name under it, in final units.
  const SPACING = 46;
  const radiusOf = (id: string) => 10 + Math.sqrt(degrees.get(id) || 0) * 2.2;
  const laid = [...groups.entries()]
    .map(([r, members]) => {
      const local = new Map<string, Point>();
      if (members.length === 1) {
        local.set(members[0].id, { x: 0, y: 0 });
        return { local, reach: SPACING / 2 };
      }
      const ids = members.map((n) => n.id);
      const at = new Map(ids.map((id, i) => [id, i]));
      const seeded = seed && ids.every((id) => seed.has(id));
      let cx = 0,
        cy = 0;
      if (seeded)
        for (const id of ids) {
          cx += seed!.get(id)!.x / ids.length;
          cy += seed!.get(id)!.y / ids.length;
        }
      const start = ids.map((id, i) =>
        seeded
          ? { x: seed!.get(id)!.x - cx, y: seed!.get(id)!.y - cy }
          : { x: Math.cos(i * 2.399) * 10 * Math.sqrt(i + 1), y: Math.sin(i * 2.399) * 10 * Math.sqrt(i + 1) },
      );
      const links = (byGroup.get(r) ?? []).map((e) => ({
        a: at.get(e.source)!,
        b: at.get(e.target)!,
        w: 0.4 + Math.min(1, Math.max(e.ab?.intensity ?? 0, e.ba?.intensity ?? 0)),
      }));
      // First the shape, in the algorithm's own units.
      const shape = forceAtlas2(ids, links, start, Math.round(Math.min(400, 90 + 30000 / ids.length)));
      // Bring the group to the readable spacing: its median nearest-neighbour distance becomes SPACING.
      const nearest = shape.map((p, i) => {
        let best = Infinity;
        shape.forEach((q, j) => {
          if (i !== j) best = Math.min(best, Math.hypot(p.x - q.x, p.y - q.y));
        });
        return best;
      });
      const median = nearest.sort((a, b) => a - b)[nearest.length >> 1] || 1;
      const k = SPACING / median;
      let mx = 0,
        my = 0;
      for (const p of shape) {
        mx += p.x / shape.length;
        my += p.y / shape.length;
      }
      let reach = 0;
      shape.forEach((p, i) => {
        const q = { x: (p.x - mx) * k, y: (p.y - my) * k };
        local.set(ids[i], q);
        reach = Math.max(reach, Math.hypot(q.x, q.y) + radiusOf(ids[i]));
      });
      // Nudge apart whoever still overlaps at that spacing, nothing else moves.
      const pts = ids.map((id) => ({ ...local.get(id)! }));
      const room = ids.map((id) => radiusOf(id) + 10);
      for (let pass = 0; pass < 6; pass++)
        for (let i = 0; i < pts.length; i++)
          for (let j = i + 1; j < pts.length; j++) {
            const dx = pts[j].x - pts[i].x,
              dy = pts[j].y - pts[i].y,
              d = Math.hypot(dx, dy) || 0.01,
              lack = room[i] + room[j] - d;
            if (lack <= 0) continue;
            const mx = (dx / d) * lack * 0.5,
              my = (dy / d) * lack * 0.5;
            pts[i].x -= mx;
            pts[i].y -= my;
            pts[j].x += mx;
            pts[j].y += my;
          }
      pts.forEach((p, i) => {
        local.set(ids[i], p);
        reach = Math.max(reach, Math.hypot(p.x, p.y) + radiusOf(ids[i]));
      });
      return { local, reach: reach + 16 };
    })
    .sort((a, b) => b.reach - a.reach);
  // Pack the groups as circles: each goes to the first free spot along a spiral from the middle.
  const placed: { x: number; y: number; r: number }[] = [];
  for (const g of laid) {
    let spot = { x: 0, y: 0 };
    if (placed.length)
      for (let k = 0; ; k++) {
        const a = k * 0.3,
          d = 4 * k * 0.3 + placed[0].r * 0.5;
        const c = { x: Math.cos(a) * d * 1.3, y: Math.sin(a) * d };
        if (placed.every((q) => Math.hypot(q.x - c.x, q.y - c.y) >= q.r + g.reach)) {
          spot = c;
          break;
        }
      }
    placed.push({ ...spot, r: g.reach });
    for (const [id, p] of g.local) out.set(id, { x: spot.x + p.x, y: spot.y + p.y });
  }
  // Centred on the scene at full size: the canvas opens on the middle, the rest is panned or zoomed.
  const xs = [...out.values()].map((p) => p.x),
    ys = [...out.values()].map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
    cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  for (const [id, p] of out) out.set(id, { x: 500 + p.x - cx, y: 380 + p.y - cy });
  return out;
}
