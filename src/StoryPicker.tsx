import { useMemo, useState } from "react";
import { Check, Search, X } from "lucide-react";
import { t, plural, locale } from "./i18n";
import { archiveCode, archiveTitle, categoryName } from "./archives";
import { personName } from "./model/catalog";
import type { Core } from "./model/load";
import type { FullIndex } from "./model/fullstory";
/** What the custom table's story list needs: the full table to choose from and the current choice. */
export type Picker = {
  core: Core;
  base: FullIndex;
  /** Chosen stories as indices into the full table. */
  chosen: number[];
  setChosen: (f: (c: number[]) => number[]) => void;
  /** The table is still catching up with the latest ticks. */
  busy?: boolean;
};
type Cat = "all" | "主线" | "活动";
const num = (n: number) => n.toLocaleString(locale());
/** The custom table's right-hand list: tick stories, filter by kind or title, or add everyone's stories by name. */
export default function StoryPicker({ core, base, chosen, setChosen, busy, now }: Picker & { now?: number }) {
  const [query, setQuery] = useState("");
  const [who, setWho] = useState("");
  const [cat, setCat] = useState<Cat>("all");
  const [onlyChosen, setOnlyChosen] = useState(false);
  const picked = useMemo(() => new Set(chosen), [chosen]);
  const metas = base.data.stories.map((s) => core.manifest.stories[s]);
  // Who speaks in which stories, for "add every story with this character".
  const appears = useMemo(() => {
    const m = new Map<number, Set<number>>();
    for (const [p, t0] of base.data.lines) {
      const set = m.get(p) ?? new Set<number>();
      set.add(t0);
      m.set(p, set);
    }
    return m;
  }, [base]);
  const q = query.trim().toLocaleLowerCase();
  const rows = metas
    .map((meta, t0) => ({ meta, t0 }))
    .filter(
      ({ meta, t0 }) =>
        (cat === "all" || meta.category === cat) &&
        (!onlyChosen || picked.has(t0)) &&
        (!q || (meta.title + " " + archiveTitle(meta) + " " + archiveCode(meta)).toLocaleLowerCase().includes(q)),
    );
  const w = who.trim().toLocaleLowerCase();
  const people = useMemo(() => {
    if (!w) return [];
    return [...appears.entries()]
      .filter(([p]) => {
        const [name, en] = core.people.people[p];
        return (name + " " + en).toLocaleLowerCase().includes(w);
      })
      .sort((a, b) => b[1].size - a[1].size)
      .slice(0, 6);
  }, [w, appears, core]);
  const add = (ts: Iterable<number>) => setChosen((c) => [...new Set([...c, ...ts])].sort((a, b) => a - b));
  const toggle = (t0: number) =>
    setChosen((c) => (c.includes(t0) ? c.filter((x) => x !== t0) : [...c, t0].sort((a, b) => a - b)));
  const listed = rows.map((r) => r.t0);
  const allListed = listed.length > 0 && listed.every((t0) => picked.has(t0));
  return (
    <>
      <div className="panel-heading">
        <span className="eyebrow">{t("自定义表", "Custom table")}</span>
        <h2>
          {t(`已选 ${chosen.length} 个`, `${chosen.length} `)}
          <em>{t("故事", chosen.length === 1 ? "story" : "stories")}</em>
        </h2>
        <p>
          {t(
            "关系网和时间轴只由勾选的故事组成，按剧情年代排列。每段关系仅计入所选故事中的表现，取截至当前故事的累计平均，篇幅越长的故事占比越大。选择保存在本机浏览器。",
            "The network and its timeline are made of the ticked stories alone, in story order. Each relation counts the chosen stories only: its value is the running mean up to the current story, longer stories weighing more. Your choice is kept in this browser.",
          )}
        </p>
      </div>
      <div className="navigation-controls picker-controls">
        <label className="search-box">
          <Search size={15} />
          <input
            aria-label={t("按角色添加", "Add by character")}
            placeholder={t("输入角色名，添加其出场的全部故事…", "A name adds every story they appear in…")}
            value={who}
            onChange={(e) => setWho(e.target.value)}
          />
          {who && (
            <button aria-label={t("清空", "Clear")} onClick={() => setWho("")}>
              <X size={13} />
            </button>
          )}
        </label>
        {people.length > 0 && (
          <div className="picker-people">
            {people.map(([p, set]) => {
              const all = [...set].every((t0) => picked.has(t0));
              return (
                <button key={p} disabled={all} onClick={() => add(set)}>
                  {personName(core, p)}
                  <small>{all ? t("已全部选上", "all in") : t(`+${set.size} 个故事`, `+${set.size}`)}</small>
                </button>
              );
            })}
          </div>
        )}
        <label className="search-box">
          <Search size={15} />
          <input
            aria-label={t("筛选故事", "Filter stories")}
            placeholder={t("按标题筛选故事…", "Filter stories by title…")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button aria-label={t("清空", "Clear")} onClick={() => setQuery("")}>
              <X size={13} />
            </button>
          )}
        </label>
        <div className="fs-show" role="group" aria-label={t("剧情分类", "Story type")}>
          {(["all", "主线", "活动"] as Cat[]).map((c) => (
            <button key={c} className={cat === c ? "active" : ""} aria-pressed={cat === c} onClick={() => setCat(c)}>
              {c === "all" ? t("全部", "All") : categoryName(c)}
            </button>
          ))}
          <button className={onlyChosen ? "active" : ""} aria-pressed={onlyChosen} onClick={() => setOnlyChosen((v) => !v)}>
            {t("只看已选", "Chosen only")}
          </button>
        </div>
        <div className="list-heading">
          <span>
            {busy ? t("正在更新关系网…", "Updating the network…") : t(`列出 ${listed.length} 个`, `${listed.length} listed`)}
          </span>
          <span className="picker-actions">
            <button
              className="text-button"
              disabled={!listed.length}
              onClick={() =>
                allListed
                  ? setChosen((c) => c.filter((t0) => !listed.includes(t0)))
                  : add(listed)
              }
            >
              {allListed ? t("取消列出的", "Untick listed") : t("全选列出的", "Tick listed")}
            </button>
            <button className="text-button" disabled={!chosen.length} onClick={() => setChosen(() => [])}>
              {t("清空", "Clear all")}
            </button>
          </span>
        </div>
      </div>
      <div className="event-list picker-list">
        {rows.map(({ meta, t0 }) => {
          const on = picked.has(t0);
          return (
            <article key={t0} className={"event-row picker-row" + (on ? " on" : "") + (now === base.data.stories[t0] && on ? " now" : "")}>
              <button type="button" role="checkbox" aria-checked={on} onClick={() => toggle(t0)}>
                <span className="picker-box" style={{ "--archive-color": meta.color } as React.CSSProperties}>
                  {on && <Check size={12} />}
                </span>
                <span className="event-title">
                  {archiveTitle(meta)}
                  <small>
                    {archiveCode(meta)} · {t(`${num(meta.rel)} 条关系`, plural("relation", meta.rel))}
                  </small>
                </span>
              </button>
            </article>
          );
        })}
        {!rows.length && <p className="list-empty">{t("没有符合条件的故事", "No stories match")}</p>}
      </div>
    </>
  );
}
