import test from "node:test";
import assert from "node:assert/strict";
import {
  PROJECT_TRACKS,
  filterProjects,
  parseLookingFor,
  validateProjectPayload,
  type ClubProjectItem,
} from "./project-catalog";

test("PROJECT_TRACKS defines all three editorial lab tracks cleanly", () => {
  assert.equal(PROJECT_TRACKS.length, 3);
  for (const track of PROJECT_TRACKS) {
    assert.ok(track.diagramCode.length > 0);
    assert.ok(track.headline.length > 5);
    assert.ok(track.stack.length > 0);
  }
});

test("validateProjectPayload validates structured fields and rejects invalid input", () => {
  const valid = validateProjectPayload({
    title: "太仓校园低功耗空气质量节点",
    summary: "基于 ESP32-C3 与温湿度传感器的低功耗无线监测节点。",
    track: "hardware",
    stage: "recruiting",
    lookingFor: ["硬件与嵌入式", "软件与全栈"],
    techStack: "ESP32-C3 · MQTT · KiCad",
    isPublic: true,
  });
  assert.equal(valid.track, "hardware");
  assert.deepEqual(valid.lookingFor, ["硬件与嵌入式", "软件与全栈"]);

  assert.throws(() => validateProjectPayload({ title: "", summary: "abc" }));
  assert.throws(() =>
    validateProjectPayload({
      title: "Valid",
      summary: "Valid summary",
      track: "unknown-track",
    }),
  );
  assert.throws(() =>
    validateProjectPayload({
      title: "Valid",
      summary: "Valid summary",
      lookingFor: ["非法角色"],
    }),
  );
});

test("parseLookingFor deduplicates roles and strips '暂不招募' when combined with active roles", () => {
  assert.deepEqual(parseLookingFor('["算法与AI","算法与AI","暂不招募"]'), ["算法与AI"]);
  assert.deepEqual(parseLookingFor(["暂不招募"]), ["暂不招募"]);
});

test("filterProjects filters by track, recruiting role, scope, and search keyword", () => {
  const items: ClubProjectItem[] = [
    {
      id: "p1",
      title: "边缘视觉书桌整理机械臂",
      summary: "使用树莓派与轻量化检测模型识别物品位置并控制机械夹爪。",
      track: "ai-iot",
      stage: "building",
      lookingFor: ["算法与AI", "硬件与嵌入式"],
      techStack: "Raspberry Pi · OpenCV · PyTorch",
      isPublic: true,
      createdAt: "2026-11-20T10:00:00Z",
      updatedAt: "2026-11-20T10:00:00Z",
      authorNickname: "林溪",
      authorMajor: "人工智能",
      authorGrade: "大三",
      isMine: false,
    },
    {
      id: "p2",
      title: "宿舍温湿度与能耗感知节点",
      summary: "ESP32 定时采集并通过低功耗协议上报。",
      track: "hardware",
      stage: "recruiting",
      lookingFor: ["硬件与嵌入式", "设计与产品"],
      techStack: "ESP32 · MicroPython",
      isPublic: true,
      createdAt: "2026-11-22T10:00:00Z",
      updatedAt: "2026-11-22T10:00:00Z",
      authorNickname: "Developer",
      authorMajor: "物联网工程",
      authorGrade: "大三",
      isMine: true,
    },
  ];

  assert.equal(
    filterProjects(items, { track: "hardware", role: "all", scope: "all", query: "" }).length,
    1,
  );
  assert.equal(
    filterProjects(items, { track: "all", role: "算法与AI", scope: "all", query: "" })[0]?.id,
    "p1",
  );
  assert.equal(
    filterProjects(items, { track: "all", role: "all", scope: "mine", query: "" })[0]?.id,
    "p2",
  );
  assert.equal(
    filterProjects(items, { track: "all", role: "all", scope: "all", query: "opencv" })[0]?.id,
    "p1",
  );
});
