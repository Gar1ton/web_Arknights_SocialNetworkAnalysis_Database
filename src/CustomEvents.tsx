import { memo, useEffect, useMemo, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { t } from "./i18n";
import { archiveCode, archiveTitle } from "./archives";
import { personName } from "./model/catalog";
import { useStory, type Core } from "./model/load";
import type { FullIndex } from "./model/fullstory";
import { storyHash } from "./routes";
import { summaryOutline } from "./StoryPanes";
const num = (n: number) => n.toLocaleString();
type Line = { kind: "story"; t0: number; id: string; title: string; code: string; count: number } | { kind: "event"; t0: number; topic: string };
const StoryHead = memo(function StoryHead({ title, code, count }: { title: string; code: string; count: number }) {
  return (
    <p className="scene-head custom-story-head">
      <span>{title}</span>
      <i />
      <small>
        {code} · {t(`${num(count)} 个事件`, `${num(count)} events`)}
      </small>
    </p>
  );
});
const EventLine = memo(function EventLine({
  t0,
  topic,
  now,
  onSeek,
  children,
}: {
  t0: number;
  topic: string;
  now: boolean;
  onSeek: (t0: number) => void;
  children?: React.ReactNode;
}) {
  return (
    <article className={"event-row" + (now ? " now" : "")} aria-current={now ? "step" : undefined} data-step={t0}>
      <button type="button" onClick={() => onSeek(t0)}>
        <span className="row-index">{String(t0 + 1).padStart(4, "0")}</span>
        <span className="event-title">{topic || t("（无标题）", "(untitled)")}</span>
      </button>
      {children}
    </article>
  );
});
/** The current event's people and summary, read from its story's file when it opens. */
function Summary({ core, id, i, onPerson }: { core: Core; id: string; i: number; onPerson: (p: number) => void }) {
  const story = useStory(id).data;
  const e = story?.ev[i];
  if (!e) return <div className="event-summary">{t("读取中…", "Loading…")}</div>;
  const { lead, steps } = summaryOutline(e[4]);
  return (
    <div className="event-summary" lang="zh-CN">
      <p className="event-people">
        {e[5].map((p) => (
          <button key={p} type="button" onClick={() => onPerson(p)}>
            {personName(core, p)}
          </button>
        ))}
      </p>
      {lead && <p className="event-lead">{lead}</p>}
      {steps.length > 0 && (
        <ol className="event-steps">
          {steps.map((x, j) => (
            <li key={j}>{x}</li>
          ))}
        </ol>
      )}
      <a className="text-button" href={storyHash(id)}>
        {t("打开这段剧情的图谱", "Open this story's graph")} <ArrowUpRight size={12} />
      </a>
    </div>
  );
}
/**
 * The custom table's timeline as a list: every event of the chosen stories in order, under its story. It follows the
 * timeline, and a click moves the network to that event. Only the current row changes from step to step, so playing
 * through thousands of events stays light.
 */
export default function CustomEvents({
  core,
  ix,
  cur,
  onSeek,
  onPerson,
}: {
  core: Core;
  ix: FullIndex;
  cur: number;
  onSeek: (t0: number) => void;
  onPerson: (p: number) => void;
}) {
  const steps = ix.steps ?? [];
  const lines = useMemo(() => {
    const out: Line[] = [];
    let last = -1;
    steps.forEach(([story, , topic], t0) => {
      if (story !== last) {
        const meta = core.manifest.stories[ix.data.stories[t0]];
        let count = 0;
        for (let k = t0; k < steps.length && steps[k][0] === story; k++) count++;
        out.push({ kind: "story", t0, id: meta.id, title: archiveTitle(meta), code: archiveCode(meta), count });
        last = story;
      }
      out.push({ kind: "event", t0, topic });
    });
    return out;
  }, [ix, core]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = box.current;
    const el = container?.querySelector<HTMLElement>(`[data-step="${cur}"]`);
    if (!el || !container) return;
    const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top: offset - Math.min(container.clientHeight * 0.22, 120), behavior: "auto" });
  }, [cur]);
  const meta = steps[cur] ? core.manifest.stories[ix.data.stories[cur]] : null;
  const stories = lines.filter((l) => l.kind === "story").length;
  return (
    <>
      <div className="panel-heading">
        <span className="eyebrow">{t("事件次序", "Events in order")}</span>
        <h2>
          {num(steps.length)}
          {t(" 个", " ")}
          <em>{t("事件", "events")}</em>
        </h2>
        <p>
          {t(
            `来自所选的 ${stories} 个故事，按剧情年代与发生先后排列。列表跟随时间轴；点一个事件，关系网停在它结束时。`,
            `From the ${stories} chosen stories, in story order and as they happen. The list follows the timeline; click an event and the network stops where it ends.`,
          )}
        </p>
      </div>
      <div className="event-list custom-events" ref={box}>
        {lines.map((l) =>
          l.kind === "story" ? (
            <StoryHead key={"s" + l.t0} title={l.title} code={l.code} count={l.count} />
          ) : (
            <EventLine key={l.t0} t0={l.t0} topic={l.topic} now={l.t0 === cur} onSeek={onSeek}>
              {l.t0 === cur && meta && <Summary core={core} id={meta.id} i={steps[cur][1]} onPerson={onPerson} />}
            </EventLine>
          ),
        )}
      </div>
      <div className="panel-bottom">
        <small>
          {t(
            "事件标题和经过由大模型根据台词概括，可能有误。",
            "Event titles and summaries are a language model's digest of the script and may be wrong.",
          )}
        </small>
      </div>
    </>
  );
}
