/** 更新日志 on the landing page, newest first: date, title, the changes. [中文, English] each. */
type Text = [string, string];
/** Someone thanked for an update: the ID they go by, nothing else. */
export type Thanks = { name: string };
export const changelog: {
  date: string;
  title: Text;
  items: Text[];
  /** Error reports from the site whose senders agreed to be named. */
  reports?: Thanks[];
  /** Viewers whose suggestions under the Bilibili videos were answered and taken up. */
  bilibili?: Thanks[];
}[] = [
  {
    date: "2026-12-10",
    title: ["性格介绍与性格类型走势", "Personality notes and type trends"],
    items: [
      [
        "为 972 位角色新增性格介绍：名字下方一句概括，性格类型（MBTI）卡片中一段说明。收录范围为至少一项倾向明显、台词不少于 30 句的角色。",
        "Personality notes for 972 characters: one line under the name and a paragraph in the personality type (MBTI) card. Characters with at least one clear lean and 30 or more lines are covered.",
      ],
      [
        "角色页新增“性格类型在各段剧情里的变化”图，按剧情年代给出四个维度的逐段读数与累计走势，位于友善度走势图上方。",
        "Character pages gain a chart of the personality type story by story: each dimension's reading per story and its running value, in story order, above the affiliation chart.",
      ],
    ],
  },
  {
    date: "2026-12-07",
    title: ["第五版数据（r5.1）", "Data release 5 (r5.1)"],
    items: [
      [
        "本版重新处理全部 423 个故事，共约 36.4 万行台词，涉及 1,563 位具名角色；整理出 13,138 个事件、19,328 组人物关系，调用大模型约 5.7 万次。",
        "This release reprocesses all 423 stories: about 364,000 lines and 1,563 named characters, giving 13,138 events and 19,328 relations, with some 57,000 language-model calls.",
      ],
      [
        "角色身份复核：逐一核查 2,449 组可能指向同一人物的称呼。145 处此前误并的说话人恢复原名（1,277 行台词）；新合并 47 组跨剧情的同一人物（1,170 行）及 313 处单段剧情内的化名、伪装与称谓（4,681 行）；共用一具身体或与过去的自己对话的角色（如塔露拉与科西切）保持分立。台词由此归到正确的人物名下，关系不再错连或断开。",
        "Speaker identities re-checked: 2,449 pairs of names that might be one person were examined. 145 earlier wrong merges were undone (1,277 lines); 47 people were joined across stories (1,170 lines) and 313 aliases, disguises and forms of address within single stories (4,681 lines); characters who share one body or talk with their past selves (such as Talulah and Kashchey) stay apart. Lines now sit under the right person, so relations are no longer misattached or split.",
      ],
      [
        "剧情年代复核：对照 PRTS 泰拉年表与剧情台词核对全部 95 个主线与活动，修正年份误读与先后错位（如《阴云火花》《覆潮之下》《乌萨斯的孩子们》），《时间啊，向前！》移至第十七章之后；8 个联动活动单独排列，不再混入正史时间线。",
        "Story chronology re-checked: all 95 main and event stories were checked against the PRTS Terra chronology and the dialogue. Misread years and misplaced stories were fixed (e.g. A Light Spark in Darkness, Under Tides, Children of Ursus); Time, Forward! now follows Chapter 17; the 8 collaboration events sit apart from the canon timeline.",
      ],
      [
        "全部剧情改为一次连续推演，各段剧情中的关系前后衔接、逐段累积。",
        "Every story is now read in one continuous pass: relations carry over from one story to the next.",
      ],
      [
        "新增关系概览表，归纳两人所属的关系类型（亲密同伴、上下从属、平等相待、利益交换），以及判断依据、主导方、情感倾向与演变。",
        "A relationship overview for each pair: its type (close companions, superior and subordinate, on equal terms, an exchange of interests), the grounds, who leads, the feelings and how it changed.",
      ],
      ["新增角色性格类型（MBTI）读数。", "Personality type (MBTI) readings for the characters."],
      [
        "事件摘要改为“概述 + 分步记叙”的格式。",
        "Event summaries now give an overview followed by the steps.",
      ],
      [
        "全剧情总表不再将干员密录计入时间轴；新增自定义表，可自选剧情组合，观察关系在其中的演变。",
        "Operator records leave the full-story timeline; a new custom table follows relations across the stories you choose.",
      ],
      [
        "角色页的逐段剧情走势图重新设计，关系条目可直接跳转至对应角色。",
        "Redesigned story-by-story charts on character pages; relation entries link to the other character.",
      ],
    ],
    reports: [{ name: "hik4rl" }, { name: "黑领" }],
    bilibili: [
      { name: "你i我唯一" },
      { name: "鬼畜音乐本一家" },
      { name: "浜名八事" },
      { name: "考古小分队队长" },
      { name: "、天野洋子" },
    ],
  },
  {
    date: "2026-11-04",
    title: ["移动端适配", "Phone layout"],
    items: [["图谱页面适配手机屏幕，时间轴默认折叠。", "Graph pages fit phone screens; the timeline starts folded."]],
  },
  {
    date: "2026-11-03",
    title: ["第四版数据与全剧情总表", "Data release 4 and the full-story table"],
    items: [
      [
        "各段剧情改由全剧情推演生成，可沿时间轴回放。",
        "Story pages now come from the full-story run and replay along a timeline.",
      ],
      ["新增全剧情总表，按剧情年代呈现全部具名角色的关系网。", "The full-story table: every named character's network in story order."],
      ["收录活动「时间啊，向前！」。", "Adds the event Time, Forward!"],
    ],
  },
  {
    date: "2026-10-18",
    title: ["英文界面", "English interface"],
    items: [["新增英文界面，剧情与角色采用官方英文名称。", "An English interface with the official English story and character names."]],
  },
];
