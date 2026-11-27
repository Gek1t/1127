import test from "node:test";
import assert from "node:assert/strict";
import {
  computePassTilt,
  contactActionLabel,
  contactCategoryLabel,
  pickPassBackContact,
  RECRUITMENT_FAQ_ITEMS,
  RECRUITMENT_STARTERS,
} from "./recruitment-utils";

test("computePassTilt returns neutral state at center and clamps extreme cursor values", () => {
  const center = computePassTilt(0, 0);
  assert.deepEqual(center, { rotateX: 0, rotateY: 0, glareX: 50, glareY: 50 });

  const topRight = computePassTilt(0.5, -0.5, 12);
  assert.equal(topRight.rotateY, 12);
  assert.equal(topRight.rotateX, 12);
  assert.equal(topRight.glareX, 100);
  assert.equal(topRight.glareY, 0);

  const clamped = computePassTilt(3.5, -8.2, 10);
  assert.equal(clamped.rotateY, 10);
  assert.equal(clamped.rotateX, 10);
  assert.equal(clamped.glareX, 100);
  assert.equal(clamped.glareY, 0);
});

test("pickPassBackContact prioritizes president, honors explicit preference, and handles empty list", () => {
  assert.equal(pickPassBackContact([]), null);

  const sample = [
    { id: "treasury", title: "财务", description: "", image: "/t.png", link: "" },
    { id: "group", title: "招新群", description: "", image: "/g.png", link: "" },
    { id: "president", title: "社长微信", description: "", image: "/p.png", link: "" },
  ];

  assert.equal(pickPassBackContact(sample)?.id, "president");
  assert.equal(pickPassBackContact(sample, "group")?.id, "group");
  assert.equal(pickPassBackContact(sample, "unknown")?.id, "president");
});

test("contact labels and starter content are populated cleanly", () => {
  assert.equal(contactCategoryLabel("president"), "入会咨询 · 社长直联");
  assert.equal(contactActionLabel("group"), "放大入群二维码");
  assert.equal(contactActionLabel("official"), "放大公众号二维码");
  assert.ok(RECRUITMENT_FAQ_ITEMS.length >= 4);
  assert.ok(RECRUITMENT_STARTERS.length >= 5);
});
