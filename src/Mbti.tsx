import { t } from "./i18n";
import type { Mbti } from "./model/types";
type Text = [string, string];
/** The four MBTI dimensions: left pole, right pole, each with its standard name and a one-line description. */
const AXES: [string, string, Text, Text, Text, Text][] = [
  ["E", "I", ["外倾", "Extraversion"], ["内倾", "Introversion"],
    ["精力指向外部世界，倾向于在与他人的交往中获得动力", "Energy turned outward; drawn to and energised by others"],
    ["精力指向内心世界，倾向于在独处与思考中获得动力", "Energy turned inward; restored by solitude and reflection"]],
  ["S", "N", ["实感", "Sensing"], ["直觉", "Intuition"],
    ["关注具体事实与亲身经验，重视当下与细节", "Attends to concrete facts and experience, the present and the details"],
    ["关注整体关联与潜在可能，重视意义与未来", "Attends to patterns and possibilities, meaning and the future"]],
  ["T", "F", ["思考", "Thinking"], ["情感", "Feeling"],
    ["依据逻辑与原则作出判断，力求客观公正", "Decides by logic and principle, aiming to be objective"],
    ["依据价值与人际感受作出判断，重视和谐与体谅", "Decides by values and how people feel, valuing harmony"]],
  ["J", "P", ["判断", "Judging"], ["知觉", "Perceiving"],
    ["偏好事先计划、按部就班，希望事情有明确结论", "Prefers plans, order and settled conclusions"],
    ["偏好保持弹性、随机应变，愿意对新信息保持开放", "Prefers flexibility and adapting, open to new information"]],
];
const tx = (x: [string, string]) => t(x[0], x[1]);
/** The four dimensions' poles as chart labels, left pole first, e.g. ["E 外倾", "I 内倾"]. */
export const mbtiPoles = (): [string, string][] => AXES.map(([l, r, ln, rn]) => [`${l} ${tx(ln)}`, `${r} ${tx(rn)}`]);
/** The four temperament groups by their middle letters, in the colours personality-type sites commonly use. */
const ROLES: Record<string, { name: Text; color: string }> = {
  NT: { name: ["分析家", "Analyst"], color: "#88619a" },
  NF: { name: ["外交家", "Diplomat"], color: "#33a474" },
  SJ: { name: ["守护者", "Sentinel"], color: "#4298b4" },
  SP: { name: ["探险家", "Explorer"], color: "#e4ae3a" },
};
/** The nearest full type: each undecided letter taken from the side its axis leans to, however slightly. */
function nearest(mbti: Mbti) {
  const type = mbti.a.map(([letter, lean]) => (letter === "X" ? lean : letter)).join("");
  const role = /[EI]N[TF][JP]/.test(type)
    ? ROLES["N" + type[2]]
    : /[EI]S[TF][JP]/.test(type)
      ? ROLES["S" + type[3]]
      : null;
  return { type, role };
}
/** A character's MBTI: four letters and how far each axis leans; an empty box until the reading is done. */
export default function MbtiCard({
  mbti,
  sample,
  compact,
  ready = true,
}: {
  mbti?: Mbti;
  sample?: boolean;
  compact?: boolean;
  /** The readings are published; false shows the "still being worked out" box. */
  ready?: boolean;
}) {
  if (!mbti)
    return (
      <div className="mbti-empty">
        {ready
          ? t("该角色暂无性格类型读数。", "No personality type reading for this character.")
          : t(
              "性格类型（MBTI）尚在计算，完成后将在此显示四个字母，以及各维度的倾向方向与明显程度。",
              "The personality type (MBTI) is still being worked out. It will show here: four letters and how clearly each one leans.",
            )}
      </div>
    );
  const undecided = mbti.a.every(([letter]) => letter === "X");
  return (
    <div className="mbti-card">
      <div className="mbti-type">
        {mbti.a.map(([letter], i) => (
          <span key={i} className={letter === "X" ? "undecided" : ""}>
            {letter}
          </span>
        ))}
        {!compact &&
          (() => {
            const { type, role } = nearest(mbti);
            return role ? (
              <span
                className="mbti-full"
                style={{ color: role.color, borderColor: role.color }}
                title={t(
                  `最接近的完整类型：${type}（${role.name[0]}）。灰色 X 一项按较近的一侧补全。`,
                  `Nearest full type: ${type} (${role.name[1]}). Each grey X takes the side it leans to.`,
                )}
              >
                {type}
              </span>
            ) : null;
          })()}
        {sample && <span className="sample-badge">{t("试样", "SAMPLE")}</span>}
      </div>
      {AXES.map(([l, r, ln, rn, ld, rd], i) => {
        const [letter, lean, pct] = mbti.a[i];
        const left = lean === l;
        const width = Math.max(2, Math.abs(pct - 50));
        return (
          <div className="mbti-axis" key={i} title={letter === "X" ? t("两端差异不显著", "No clear lean either way") : ""}>
            <span className={left && letter !== "X" ? "on" : ""} title={tx(ld)}>
              {l} · {tx(ln)}
            </span>
            <div className="mbti-track">
              <b />
              <i
                style={{
                  left: left ? `${50 - width}%` : "50%",
                  width: `${width}%`,
                  opacity: letter === "X" ? 0.35 : 1,
                }}
              />
            </div>
            <span className={!left && letter !== "X" ? "on" : ""} title={tx(rd)}>
              {tx(rn)} · {r}
            </span>
          </div>
        );
      })}
      {undecided && (
        <p className="control-note">
          {t("四个维度均未呈现明显倾向。", "None of the four dimensions shows a clear lean.")}
        </p>
      )}
      {!compact && (
        <>
          {mbti.d && (
            <p className="mbti-brief" lang="zh-CN">
              {mbti.d}
            </p>
          )}
          <details className="kind-legend mbti-legend">
            <summary>{t("八项倾向说明", "The eight preferences")}</summary>
            <ul>
              {AXES.flatMap(([l, r, ln, rn, ld, rd]) => [
                <li key={l}>
                  <b>{l} · {tx(ln)}</b>
                  <span>{tx(ld)}</span>
                </li>,
                <li key={r}>
                  <b>{r} · {tx(rn)}</b>
                  <span>{tx(rd)}</span>
                </li>,
              ])}
            </ul>
          </details>
          <p className="figure-note">
            {t(
              `横条越长，表示该维度的倾向越明显；灰色字母 X 表示两端差异不显著。本读数由大模型依据剧情台词推断${mbti.d ? "，介绍文字由大模型根据判断时写下的理由整理" : ""}，并非官方设定。`,
              `The longer the bar, the clearer the lean on that dimension; a grey X means no clear lean either way. Inferred by a language model from the dialogue${mbti.d ? ", and the text written by a language model from the reasons it gave" : ""}; not official lore.`,
            )}
          </p>
        </>
      )}
    </div>
  );
}
