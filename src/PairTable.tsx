import { useCore, useLoaded } from "./model/load";
import { t } from "./i18n";
import type { Core } from "./model/load";
import { personName } from "./model/catalog";
/** One pair's plain-word table (public/data/pairs.json): [中文, English] per row. */
type Text = [string, string];
export interface PairRow {
  kind: Text;
  /** Relation kinds the pair settled into: CS AR EM MP, 0 main / 1 side. */
  kinds?: [Kind, 0 | 1][];
  why?: Text;
  lead?: Text;
  feel?: Text;
  change?: Text;
  /** Affiliation band 0 hostile … 4 very close (null unobserved), uneven 0/1, who leads (person, −1 on a par,
   * null unobserved), the two directions' final [affiliation, dominance]: a→b then b→a, a < b. */
  bp?: [number | null, 0 | 1, number | null, ([number, number] | null)[]];
}
export type Kind = "CS" | "AR" | "EM" | "MP";
/** The four relation kinds in plain words. */
export const kinds: Record<Kind, { name: Text; gloss: Text; color: string }> = {
  CS: {
    name: ["亲密同伴", "Close companions"],
    gloss: ["不分彼此，共享所有、共担风险", "No line between them; they share what they have and the risks"],
    color: "#94c4b2",
  },
  AR: {
    name: ["上下从属", "Superior and subordinate"],
    gloss: ["一方居上位、作决定，另一方服从或敬重", "One ranks higher and decides; the other defers or looks up"],
    color: "#ddb780",
  },
  EM: {
    name: ["平等相待", "On equal terms"],
    gloss: ["地位对等，讲究轮流与相互回报", "Equal standing; turns are taken and favours returned"],
    color: "#a8b7d2",
  },
  MP: {
    name: ["利益交换", "Exchange of interests"],
    gloss: ["按条件与得失往来，各取所需", "Dealings by terms, costs and gains; each takes what they need"],
    color: "#d3a6a0",
  },
};
let request: Promise<Record<string, PairRow>> | null = null;
function loadPairs() {
  request ??= fetch("./data/pairs.json").then(
    (r) => {
      if (!r.ok) throw Error(r.status + " pairs.json");
      return r.json();
    },
    (error) => {
      request = null;
      throw error;
    },
  );
  return request;
}
export const usePairs = () => useLoaded(loadPairs, "pairs");
export const tx = (x: Text) => t(x[0], x[1]);
export function KindChip({ kind, side }: { kind: Kind; side?: boolean }) {
  const k = kinds[kind];
  return (
    <span className={"tag kind-chip" + (side ? " side" : "")} style={{ color: k.color }} title={tx(k.gloss)}>
      <i style={{ background: k.color }} />
      {tx(k.name)}
      {side && <small>{t("（次要）", " (minor)")}</small>}
    </span>
  );
}
/** The pair's table as of the end of all stories; people are site person indices. */
export default function PairTable({ a, b }: { a: number; b: number }) {
  const { data, error } = usePairs();
  const core = useCore().data;
  if (error) return null;
  if (!data) return <p className="control-note">{t("读取中…", "Loading…")}</p>;
  const row = data[a < b ? `${a}-${b}` : `${b}-${a}`];
  if (!row) return null;
  const lines: [string, Text | undefined][] = [
    [t("关系类型", "Type"), row.kind],
    [t("判断依据", "Grounds"), row.why],
    [t("主导方", "Who leads"), row.lead],
    [t("情感倾向", "Feelings"), row.feel],
    [t("演变", "Change over time"), row.change],
  ];
  const used = new Set((row.kinds ?? []).map(([k]) => k));
  return (
    <section className="pair-table">
      <h3 className="mini-heading">
        {t("关系概览", "Relationship overview")}
        <span>{t("综合全部剧情", "over all stories")}</span>
      </h3>
      <div className="tags">
        {core && <BpChips row={row} core={core} a={Math.min(a, b)} b={Math.max(a, b)} only="band" />}
        {row.kinds?.map(([k, side]) => (
          <KindChip key={k} kind={k} side={side === 1} />
        ))}
        {core && <BpChips row={row} core={core} a={Math.min(a, b)} b={Math.max(a, b)} only="lead" />}
      </div>
      <table>
        <tbody>
          {lines
            .filter(([, v]) => v)
            .map(([label, v]) => (
              <tr key={label}>
                <th>{label}</th>
                <td>{tx(v!)}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <details className="kind-legend">
        <summary>{t("四种关系类型说明", "The four relationship types")}</summary>
        <ul>
          {(Object.keys(kinds) as Kind[]).map((k) => (
            <li key={k} className={used.has(k) ? "on" : ""}>
              <b style={{ color: kinds[k].color }}>{tx(kinds[k].name)}</b>
              <span>{tx(kinds[k].gloss)}</span>
            </li>
          ))}
        </ul>
        <p>
          {t(
            "一对关系可以同时属于两种类型，例如既是上下从属，又是亲密同伴。本表由大模型阅读剧情后归纳，仅供参考，不是官方设定。",
            "A pair can belong to two types at once, for example superior and subordinate as well as close companions. A language model summarised this from the dialogue; it is a reading, not official lore.",
          )}
        </p>
      </details>
    </section>
  );
}
const BANDS: { name: Text; color: string }[] = [
  { name: ["敌对", "Hostile"], color: "#d98a8a" },
  { name: ["偏冷淡", "Cool"], color: "#d3a6a0" },
  { name: ["中性", "Neutral"], color: "#a4979f" },
  { name: ["友善", "Friendly"], color: "#b5cfa6" },
  { name: ["十分亲近", "Very close"], color: "#94c4b2" },
];
const signed = (v: number) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2);
/** How warm the pair is and who leads in practice, next to the relation kinds. */
export function BpChips({
  row,
  core,
  a,
  b,
  only,
}: {
  row: PairRow;
  core: Core;
  a?: number;
  b?: number;
  /** Just the affiliation band or just who leads; both by default. */
  only?: "band" | "lead";
}) {
  if (!row.bp) return null;
  const [band, asym, lead, dirs] = row.bp;
  const name = (p: number) => personName(core, p);
  const detail =
    a !== undefined && b !== undefined
      ? dirs
          .map((d, i) =>
            d
              ? `${name(i ? b : a)} → ${name(i ? a : b)}：${t("友善度", "affiliation")} ${signed(d[0])} · ${t("支配度", "dominance")} ${signed(d[1])}`
              : "",
          )
          .filter(Boolean)
          .join("\n")
      : undefined;
  return (
    <>
      {band !== null && only !== "lead" && (
        <span className="tag bp-chip" style={{ color: BANDS[band].color }} title={detail}>
          <i style={{ background: BANDS[band].color }} />
          {tx(BANDS[band].name)}
          {asym ? <small>{t("（不对等）", " (uneven)")}</small> : null}
        </span>
      )}
      {lead !== null && only !== "band" && (
        <span className="tag bp-chip lead" title={detail}>
          {lead < 0 ? t("地位相当", "On a par") : t(`${name(lead)}主导`, `${name(lead)} leads`)}
        </span>
      )}
    </>
  );
}
