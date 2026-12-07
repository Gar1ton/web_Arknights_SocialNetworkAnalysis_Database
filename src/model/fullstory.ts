import { type AtlasEdge, type AtlasNode, type ArchiveStats, type Community, type Direction, octantKeys } from "../data";
import type { Core } from "./load";
import { useLoaded } from "./load";
import { bisect } from "./model";
import { edgeId, nodeId, toHundred, type AtlasAt } from "./atlas";
import type { StateRow } from "./types";
/**
 * The full-story table of named characters (public/data/fullstory.json, from one continuous run over every story).
 * Time is the story index t = 0..stories.length-1 over the main story and the events in
 * chronological order; operator records are not on this timeline. A relation at story t is its state as that story
 * ends, carried over from every story before. The 主线 / 活动 filter shows the state at the latest story of that kind.
 * The custom table (customIndex, public/data/custom.json) steps through the events of a chosen set of stories instead.
 */
export interface FullStoryData {
  run: string;
  /** Site story index of each table story, in chronological order. */
  stories: number[];
  /** person, story, lines in that story. */
  lines: [number, number, number][];
  /** observer, subject. */
  pairs: [number, number][];
  /** pair, story, state as the story ends: b p type, turn (0/1). */
  values: number[][];
  /** arc id, its two people with most evidence, first story, last story. */
  arcs: [number, [number, number?], number, number][];
  /** person, [story, arc id] at each change. */
  arcOf: [number, [number, number][]][];
  /** person, [story, Big Five O C E A N in −1..1] at each change. */
  bigFive: [number, [number, (number | null)[]][]][];
  /** Fixed positions by how many people are shown: people, [person, x, y] (scripts/layout_fullstory.ts). */
  layouts?: [number, [number, number, number][]][];
}
export const PAIR = 0,
  T = 1,
  TYPE = 4;
export type Scope = "all" | "main" | "event";
const KIND: AtlasNode["kind"][] = ["named", "named", "doctor", "npc"];
let request: Promise<FullStoryData> | null = null;
export function loadFullStory() {
  request ??= fetch("./data/fullstory.json").then(
    (r) => {
      if (!r.ok) throw Error(r.status + " fullstory.json");
      return r.json();
    },
    (error) => {
      request = null;
      throw error;
    },
  );
  return request;
}
export const useFullStory = () => useLoaded(loadFullStory, "fullstory");
/** The custom table's events and readings (public/data/custom.json), loaded only by that page. */
export interface CustomData {
  run: string;
  /** Every event of the full table's stories in order: story (full-table index), event in the story file, topic. */
  events: [number, number, string][];
  /** pair (full-table pair index), event, the pair's affiliation and dominance in that event; by pair, then event. */
  readings: [number, number, number, number][];
}
let customRequest: Promise<CustomData> | null = null;
export function loadCustom() {
  customRequest ??= fetch("./data/custom.json").then(
    (r) => {
      if (!r.ok) throw Error(r.status + " custom.json");
      return r.json();
    },
    (error) => {
      customRequest = null;
      throw error;
    },
  );
  return customRequest;
}
export const useCustom = () => useLoaded(loadCustom, "custom");
export interface FullIndex {
  data: FullStoryData;
  n: number;
  /** "主线" or "活动" for each table story. */
  category: string[];
  /** Directed pair index -> its rows in story order. */
  rows: number[][][];
  /** Undirected edge id -> [a, b, pair a→b, pair b→a]. */
  edges: Map<string, [number, number, number, number]>;
  arcOf: Map<number, [number, number][]>;
  bigFive: Map<number, [number, (number | null)[]][]>;
  /** person -> by scope, the steps where they speak and their running total of lines there (sparse: a table of
   * thousands of event steps would otherwise hold a full row per person). */
  lines: Map<number, Record<Scope, [number[], number[]]>>;
  arcs: Map<number, [number, [number, number?], number, number]>;
  maxArc: number;
  /** The custom table steps through events: per step, its story (full-table index), event in the story file, topic. */
  steps?: [number, number, string][];
}
export function indexFull(core: Core, data: FullStoryData): FullIndex {
  const n = data.stories.length;
  const category = data.stories.map((s) => core.manifest.stories[s].category);
  const rows: number[][][] = data.pairs.map(() => []);
  for (const v of data.values) rows[v[PAIR]].push(v);
  for (const r of rows) r.sort((a, b) => a[T] - b[T]);
  const edges = new Map<string, [number, number, number, number]>();
  data.pairs.forEach(([o, s], i) => {
    const id = edgeId(o, s);
    const [a, b] = o < s ? [o, s] : [s, o];
    const e = edges.get(id) ?? [a, b, -1, -1];
    if (o === a) e[2] = i;
    else e[3] = i;
    edges.set(id, e);
  });
  const lines = new Map<number, Record<Scope, [number[], number[]]>>();
  for (const [p, t, k] of [...data.lines].sort((a, b) => a[1] - b[1])) {
    let l = lines.get(p);
    if (!l) lines.set(p, (l = { all: [[], []], main: [[], []], event: [[], []] }));
    for (const s of ["all", category[t] === "主线" ? "main" : "event"] as Scope[]) {
      const [ts, sum] = l[s];
      const before = sum.length ? sum[sum.length - 1] : 0;
      if (ts.length && ts[ts.length - 1] === t) sum[sum.length - 1] += k;
      else {
        ts.push(t);
        sum.push(before + k);
      }
    }
  }
  return {
    data,
    n,
    category,
    rows,
    edges,
    arcOf: new Map(data.arcOf),
    bigFive: new Map(data.bigFive),
    lines,
    arcs: new Map(data.arcs.map((a) => [a[0], a])),
    maxArc: Math.max(0, ...data.arcs.map((a) => a[0])),
  };
}
const inScope = (ix: FullIndex, scope: Scope, t: number) =>
  scope === "all" || ix.category[t] === (scope === "main" ? "主线" : "活动");
/** The row a directed pair is in as of story t under the scope, or null before it forms. */
export function rowAt(ix: FullIndex, pair: number, t: number, scope: Scope) {
  if (pair < 0) return null;
  const rows = ix.rows[pair];
  for (let i = bisect(rows, t, (r) => r[T]) - 1; i >= 0; i--) if (inScope(ix, scope, rows[i][T])) return rows[i];
  return null;
}
const intensity = (b: number, p: number) => Math.min(1, Math.hypot(b, p) / Math.SQRT2);
export function asOf(row: number[], _scope?: Scope) {
  return { b: row[2], p: row[3], type: row[4], turn: !!row[5] };
}
/** The relation-type octant of a point, the nearest of eight 45° sectors of the circumplex. */
export const octantOf = (b: number, p: number) =>
  Math.abs(b) < 1e-9 && Math.abs(p) < 1e-9 ? 0 : Math.round((((Math.atan2(p, b) * 180) / Math.PI + 360) % 360) / 45) % 8;
/**
 * The custom table: the events of the chosen stories (indices into the full table, any order), in story order, one
 * step per event. Each pair starts fresh; as of an event its value is the mean of all its readings so far in the
 * chosen stories. No parameter: nothing is tuned to the data.
 */
export function customIndex(core: Core, base: FullIndex, data: CustomData, chosen: number[]): FullIndex {
  const picked = new Set(chosen.filter((t) => t >= 0 && t < base.n));
  const step = new Map<number, number>();
  const steps: [number, number, string][] = [];
  const firstStep = new Map<number, number>();
  data.events.forEach((ev, e) => {
    if (!picked.has(ev[0])) return;
    if (!firstStep.has(ev[0])) firstStep.set(ev[0], steps.length);
    step.set(e, steps.length);
    steps.push(ev);
  });
  const pairs: [number, number][] = [],
    pid = new Map<number, number>();
  const values: number[][] = [];
  const state = new Map<number, [number, number, number]>();
  // Readings come sorted by pair, then event: a pair's running mean needs only its own earlier readings.
  for (const [pair, e, b, p] of data.readings) {
    const i = step.get(e);
    if (i === undefined) continue;
    let k = pid.get(pair);
    if (k === undefined) {
      k = pairs.length;
      pid.set(pair, k);
      pairs.push(base.data.pairs[pair]);
    }
    const [n0, b0, p0] = state.get(k) ?? [0, 0, 0];
    const n = n0 + 1,
      nb = b0 + (b - b0) / n,
      np = p0 + (p - p0) / n;
    state.set(k, [n, nb, np]);
    const turn = n0 > 0 && Math.sign(Math.round(nb * 100)) * Math.sign(Math.round(b0 * 100)) < 0 ? 1 : 0;
    values.push([k, i, Math.round(nb * 100) / 100, Math.round(np * 100) / 100, octantOf(nb, np), turn]);
  }
  // Lines are counted per story: they arrive with the story's first event.
  const lines = base.data.lines.flatMap(([p, t, k]) => {
    const i = firstStep.get(t);
    return i === undefined ? [] : [[p, i, k] as [number, number, number]];
  });
  const ix = indexFull(core, {
    run: base.data.run,
    stories: steps.map(([t]) => base.data.stories[t]),
    lines,
    pairs,
    values,
    arcs: [],
    arcOf: [],
    bigFive: [],
    layouts: base.data.layouts,
  });
  return { ...ix, steps };
}
function direction(row: number[] | null, scope: Scope): Direction | null {
  if (!row) return null;
  const v = asOf(row, scope);
  return { type: octantKeys[v.type], benevolence: v.b, power: v.p, intensity: intensity(v.b, v.p) };
}
/** One direction's history as the relation panel draws it: positions are story numbers 1..n. */
export function historyRows(ix: FullIndex, pair: number, scope: Scope): StateRow[] {
  if (pair < 0) return [];
  const [o, s] = ix.data.pairs[pair];
  return ix.rows[pair]
    .filter((r) => inScope(ix, scope, r[T]))
    .map((r) => {
      const v = asOf(r, scope);
      return [r[T] + 1, o, s, v.type, v.b, v.p, intensity(v.b, v.p)] as StateRow;
    });
}
/** A person's lines up to and including step t under the scope. */
export function linesAt(ix: FullIndex, p: number, scope: Scope, t: number) {
  const l = ix.lines.get(p)?.[scope];
  if (!l) return 0;
  const i = bisect(l[0], t, (x) => x);
  return i ? l[1][i - 1] : 0;
}
export function arcAt(ix: FullIndex, p: number, t: number) {
  const ch = ix.arcOf.get(p);
  if (!ch) return -1;
  const i = bisect(ch, t, (c) => c[0]);
  return i ? ch[i - 1][1] : -1;
}
/** Brandes betweenness over index arrays, normalised to 0–1 (fast enough to follow the slider). */
function betweenness(ids: string[], adj: number[][]): number[] {
  const n = ids.length,
    score = new Float64Array(n),
    sigma = new Float64Array(n),
    dist = new Int32Array(n),
    delta = new Float64Array(n),
    stack = new Int32Array(n),
    queue = new Int32Array(n);
  const pred: number[][] = ids.map(() => []);
  for (let s = 0; s < n; s++) {
    sigma.fill(0);
    dist.fill(-1);
    delta.fill(0);
    for (const l of pred) l.length = 0;
    sigma[s] = 1;
    dist[s] = 0;
    let head = 0,
      tail = 0,
      top = 0;
    queue[tail++] = s;
    while (head < tail) {
      const v = queue[head++];
      stack[top++] = v;
      for (const w of adj[v]) {
        if (dist[w] < 0) {
          dist[w] = dist[v] + 1;
          queue[tail++] = w;
        }
        if (dist[w] === dist[v] + 1) {
          sigma[w] += sigma[v];
          pred[w].push(v);
        }
      }
    }
    while (top) {
      const w = stack[--top];
      for (const v of pred[w]) delta[v] += (sigma[v] / sigma[w]) * (1 + delta[w]);
      if (w !== s) score[w] += delta[w];
    }
  }
  const scale = n > 2 ? 1 / ((n - 1) * (n - 2)) : 0;
  return Array.from(score, (v) => v * scale);
}
export type FullAt = AtlasAt & {
  /** Relations formed by story t, and how many people each arc has then. */
  arcSize: Map<number, number>;
};
/** The network as of story t: relations formed by then at their as-of values; arcs as of t. */
export function fullAt(core: Core, ix: FullIndex, t: number, scope: Scope, withBetweenness = true): FullAt {
  const edges: AtlasEdge[] = [];
  const fresh = new Set<string>();
  const octants = Object.fromEntries(octantKeys.map((k) => [k, 0])) as ArchiveStats["octants"];
  const outDeg = new Map<number, number>(),
    inDeg = new Map<number, number>();
  const stories = new Map<string, number>();
  let relations = 0,
    benevolence = 0,
    power = 0,
    maxStories = 1;
  for (const [id, [a, b, ab, ba]] of ix.edges) {
    const rab = rowAt(ix, ab, t, scope),
      rba = rowAt(ix, ba, t, scope);
    if (!rab && !rba) continue;
    const seen = new Set<number>();
    for (const pair of [ab, ba])
      if (pair >= 0) for (const r of ix.rows[pair]) if (r[T] <= t && inScope(ix, scope, r[T])) seen.add(r[T]);
    stories.set(id, seen.size);
    maxStories = Math.max(maxStories, seen.size);
    edges.push({
      id,
      source: nodeId(a),
      target: nodeId(b),
      events: seen.size,
      weight: 0,
      ab: direction(rab, scope),
      ba: direction(rba, scope),
    });
    if ((rab && rab[T] === t) || (rba && rba[T] === t)) fresh.add(id);
    for (const [r, from, to] of [
      [rab, a, b],
      [rba, b, a],
    ] as const)
      if (r) {
        const v = asOf(r, scope);
        relations++;
        benevolence += v.b;
        power += v.p;
        octants[octantKeys[v.type]]++;
        outDeg.set(from, (outDeg.get(from) ?? 0) + 1);
        inDeg.set(to, (inDeg.get(to) ?? 0) + 1);
      }
  }
  for (const e of edges)
    e.weight = Math.round(Math.max(0.08, Math.log1p(e.events) / Math.log1p(maxStories)) * 1000) / 1000;
  const index = new Map<string, number>();
  const adj: number[][] = [];
  const ids: string[] = [];
  const add = (id: string) => {
    if (!index.has(id)) {
      index.set(id, ids.length);
      ids.push(id);
      adj.push([]);
    }
    return index.get(id)!;
  };
  for (const e of edges) {
    const i = add(e.source),
      j = add(e.target);
    adj[i].push(j);
    adj[j].push(i);
  }
  const between = withBetweenness ? betweenness(ids, adj) : ids.map(() => 0);
  const arcSize = new Map<number, number>();
  const scopeLines: Scope = scope;
  const nodes: AtlasNode[] = ids.map((id, i) => {
    const p = +id.slice(1);
    const [name, en, kind] = core.people.people[p];
    const arc = arcAt(ix, p, t);
    arcSize.set(arc, (arcSize.get(arc) ?? 0) + 1);
    const hist = ix.bigFive.get(p);
    const k = hist ? bisect(hist, t, (h) => h[0]) : 0;
    const v = hist && k ? hist[k - 1][1] : [null, null, null, null, null];
    return {
      id,
      name,
      en: kind === 2 ? en || "Doctor" : en,
      kind: KIND[kind],
      messages: linesAt(ix, p, scopeLines, t),
      community: Math.max(0, arc),
      degree: adj[i].length,
      outDegree: outDeg.get(p) ?? 0,
      inDegree: inDeg.get(p) ?? 0,
      betweenness: Math.round(between[i] * 10000) / 10000,
      profile: { description: core.people.persona[String(p)]?.d ?? "", bigFive: v.map(toHundred) },
    };
  });
  const communities: Community[] = Array.from({ length: ix.maxArc + 1 }, (_, a) => {
    const arc = ix.arcs.get(a);
    const size = arcSize.get(a) ?? 0;
    if (!arc || !size) return { label: "", size: 0 };
    return { label: `${core.people.people[arc[1][0]][0]} 等 ${size} 人`, size };
  });
  const n = nodes.length;
  const mutual = edges.filter((e) => e.ab && e.ba).length;
  return {
    id: "fullstory",
    communities,
    stats: {
      nodes: n,
      pairs: edges.length,
      relations,
      mutual,
      density: n > 1 ? Math.round((edges.length / ((n * (n - 1)) / 2)) * 10000) / 10000 : 0,
      reciprocity: edges.length ? Math.round((mutual / edges.length) * 10000) / 10000 : 0,
      avgDegree: n ? Math.round(((2 * edges.length) / n) * 100) / 100 : 0,
      octants,
      avgBenevolence: relations ? benevolence / relations : 0,
      avgPower: relations ? power / relations : 0,
    },
    nodes,
    edges,
    fresh,
    arcSize,
  };
}
/** Directed relations known after each story, for the timeline curve (positions 1..n), as on the story pages. */
export function growth(ix: FullIndex, scope: Scope) {
  const per = new Array(ix.n).fill(0);
  for (const rows of ix.rows) {
    const r = rows.find((x) => inScope(ix, scope, x[T]));
    if (r) per[r[T]]++;
  }
  let acc = 0;
  return per.map((k, t) => ({ pos: t + 1, n: (acc += k) }));
}
/** Turn marks of one directed pair under the scope: story indices. */
export function turnsOf(ix: FullIndex, pair: number, scope: Scope) {
  if (pair < 0) return [];
  return ix.rows[pair].filter((r) => inScope(ix, scope, r[T]) && asOf(r, scope).turn).map((r) => r[T]);
}
/**
 * fullAt by story and scope, computed once. Betweenness (the slow part on a large network) is computed only when
 * asked for and cached separately.
 */
export function fullCache(core: Core, ix: FullIndex, limit = Infinity) {
  const plain = new Map<string, FullAt>(),
    between = new Map<string, FullAt>();
  return (t: number, scope: Scope, withBetweenness: boolean) => {
    const key = t + "|" + scope;
    const store = withBetweenness ? between : plain;
    let v = store.get(key);
    if (!v) {
      v = fullAt(core, ix, t, scope, withBetweenness);
      store.set(key, v);
      // Thousands of event steps would not fit in memory: the oldest computed step goes first.
      if (store.size > limit) store.delete(store.keys().next().value!);
    }
    return v;
  };
}
