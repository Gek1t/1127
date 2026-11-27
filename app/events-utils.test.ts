import test from "node:test";
import assert from "node:assert/strict";
import {
  buildActivityDeck,
  buildCompetitionDeck,
  computeFanCardTransform,
  countActivityNotices,
  countNoticesByTab,
  extractDateBadge,
  extractNoticeSummary,
  parseDifficultyLevel,
  parseNoticeSections,
  resolveEventsMode,
} from "./events-utils";

test("resolveEventsMode maps competition to dark competition mode and others to activity mode", () => {
  assert.equal(resolveEventsMode("competition"), "competition");
  assert.equal(resolveEventsMode("all"), "activity");
  assert.equal(resolveEventsMode("activity"), "activity");
  assert.equal(resolveEventsMode("archive"), "activity");
});

test("countNoticesByTab and countActivityNotices tally categories accurately", () => {
  const sample = [
    { kind: "activity" },
    { kind: "activity" },
    { kind: "competition" },
    { kind: "training" },
    { kind: "archive" },
    { kind: "notice" },
    { kind: "unknown" },
  ];
  const counts = countNoticesByTab(sample);
  assert.equal(counts.all, 7);
  assert.equal(counts.activity, 2);
  assert.equal(counts.competition, 1);
  assert.equal(counts.training, 1);
  assert.equal(counts.archive, 1);
  assert.equal(counts.notice, 1);
  assert.equal(counts.resource, 0);
  assert.equal(counts.team, 0);
  assert.equal(countActivityNotices(sample), 6);
});

test("computeFanCardTransform creates symmetric 3D arc geometry with center card elevated", () => {
  const center = computeFanCardTransform(2, 2, 5);
  assert.equal(center.offset, 0);
  assert.equal(center.translateX, 0);
  assert.equal(center.rotateZ, 0);
  assert.equal(center.scale, 1);
  assert.equal(center.zIndex, 30);

  const left1 = computeFanCardTransform(1, 2, 5);
  const right1 = computeFanCardTransform(3, 2, 5);
  assert.equal(left1.translateX, -right1.translateX);
  assert.equal(left1.rotateZ, -right1.rotateZ);
  assert.equal(left1.translateY, right1.translateY);
  assert.ok(left1.zIndex < center.zIndex);

  const left2 = computeFanCardTransform(0, 2, 5);
  const right2 = computeFanCardTransform(4, 2, 5);
  assert.equal(left2.translateX, -right2.translateX);
  assert.equal(left2.rotateZ, -right2.rotateZ);
  assert.ok(left2.zIndex < left1.zIndex);

  // Cyclic symmetry when activeIndex shifts to index 1: card 4 wraps to far-left (-2)
  const wrappedLeft = computeFanCardTransform(4, 1, 5);
  assert.equal(wrappedLeft.offset, -2);
  assert.equal(wrappedLeft.translateX, left2.translateX);
  assert.equal(wrappedLeft.zIndex, left2.zIndex);
});

test("buildActivityDeck returns 5 pure activity cards and prioritizes live notices", () => {
  const deckEmpty = buildActivityDeck([], () => "活动报名");
  assert.equal(deckEmpty.length, 5);
  assert.equal(deckEmpty[4].id, "anchor-archive");
  assert.deepEqual(deckEmpty[4].action, { type: "tab", tab: "archive" });

  const deckWithLive = buildActivityDeck(
    [{ id: "a1", kind: "activity", title: "焊板工作坊", content: "动手焊接第一块电路板。" }],
    () => "活动报名",
  );
  assert.equal(deckWithLive.length, 5);
  assert.equal(deckWithLive[0].title, "焊板工作坊");
  assert.equal(deckWithLive[0].action.type, "notice");
});

test("buildCompetitionDeck returns 5 pure competition cards and strictly respects auth boundary", () => {
  const lockedDeck = buildCompetitionDeck(
    [{ id: "c1", kind: "competition", title: "不应泄露的私密赛事", content: "详情" }],
    false,
  );
  assert.equal(lockedDeck.length, 5);
  assert.equal(lockedDeck[0].id, "track-robotics");
  assert.ok(lockedDeck.every((card) => card.title !== "不应泄露的私密赛事"));

  const unlockedDeck = buildCompetitionDeck(
    [
      {
        id: "c1",
        kind: "competition",
        title: "第十八届蓝桥杯",
        content: "算法与软件竞赛",
        competitionInfo: {
          sortDate: "2026-12-18",
          dateLabel: "2026-12-18 · 报名截止",
          difficulty: "2–4",
          difficultyReason: "算法进阶科目需扎实基础。",
        },
      },
    ],
    true,
  );
  assert.equal(unlockedDeck.length, 5);
  assert.equal(unlockedDeck[0].title, "第十八届蓝桥杯");
  assert.equal(unlockedDeck[0].action.type, "notice");
});

test("parseDifficultyLevel parses single values, ranges, and empty input", () => {
  assert.deepEqual(parseDifficultyLevel("4"), { min: 4, max: 4, label: "4/5" });
  assert.deepEqual(parseDifficultyLevel("3–5"), { min: 3, max: 5, label: "3–5/5" });
  assert.deepEqual(parseDifficultyLevel("2-4"), { min: 2, max: 4, label: "2–4/5" });
  assert.equal(parseDifficultyLevel(""), null);
  assert.equal(parseDifficultyLevel(undefined), null);
});

test("parseNoticeSections structures bracketed competition copy and preserves plain text", () => {
  const structured = parseNoticeSections(
    "【参赛难度】4/5\n需要算法基础。\n\n【时间安排】\n报名截止 2026年12月7日\n\n【官方信息与参考来源】\nhttps://example.com",
  );
  assert.equal(structured.length, 3);
  assert.equal(structured[0].heading, "参赛难度");
  assert.match(structured[0].body, /需要算法基础/);
  assert.equal(structured[1].heading, "时间安排");
  assert.equal(structured[2].heading, "官方信息与参考来源");

  const plain = parseNoticeSections("本周五晚七点在实验室举办焊板工作坊。");
  assert.equal(plain.length, 1);
  assert.equal(plain[0].heading, null);
  assert.equal(plain[0].body, "本周五晚七点在实验室举办焊板工作坊。");
});

test("extractNoticeSummary prefers concise difficultyReason for competitions and truncates cleanly", () => {
  const compSummary = extractNoticeSummary({
    kind: "competition",
    content: "【参赛难度】4/5（社团参考评估）",
    competitionInfo: {
      sortDate: "2026-12-07",
      dateLabel: "2026-12-07 截止",
      difficulty: "4",
      difficultyReason: "需要算子正确性验证、精度控制和性能调优。",
    },
  });
  assert.equal(compSummary, "需要算子正确性验证、精度控制和性能调优。");

  const longSummary = extractNoticeSummary(
    { kind: "activity", content: "一二三四五六七八九十".repeat(4) },
    15,
  );
  assert.equal(longSummary.length, 16);
  assert.ok(longSummary.endsWith("…"));
});

test("extractDateBadge formats exact dates, monthly estimates, unconfirmed dates, and urgent flags", () => {
  const now = Date.parse("2026-11-27T12:00:00+08:00");

  const urgent = extractDateBadge(
    {
      kind: "competition",
      competitionInfo: {
        sortDate: "2026-12-07",
        dateLabel: "2026-12-07 · 报名截止",
        difficulty: "4",
        difficultyReason: "",
      },
    },
    now,
  );
  assert.deepEqual(urgent, { primary: "12.07", secondary: "2026", isUrgent: true });

  const monthly = extractDateBadge(
    {
      kind: "competition",
      competitionInfo: {
        sortDate: "2027-05",
        dateLabel: "预计2027年5月",
        difficulty: "4",
        difficultyReason: "",
      },
    },
    now,
  );
  assert.deepEqual(monthly, { primary: "5 月", secondary: "预计 2027" });

  const tbd = extractDateBadge(
    {
      kind: "competition",
      competitionInfo: {
        sortDate: null,
        dateLabel: "日程未确认",
        difficulty: "5",
        difficultyReason: "",
      },
    },
    now,
  );
  assert.deepEqual(tbd, { primary: "待定", secondary: "日程待公布" });

  const standard = extractDateBadge({
    kind: "activity",
    event_at: "2026-12-12T14:00:00+08:00",
  });
  assert.deepEqual(standard, { primary: "12.12", secondary: "2026" });
});
