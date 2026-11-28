import test from "node:test";
import assert from "node:assert/strict";
import {
  PASS_FLIP_DURATION_MS,
  PASS_HOVER_TRANSITION_MS,
  clampNormalized,
  computeContactFanTransform,
  computePassCardLighting,
  getContactCategoryLabel,
  getContactFanAccent,
  getContactShortLabel,
  getPassContactSwitchDirection,
  getPassFaceInteractionState,
  selectPrimaryPassContact,
  stepFanIndex,
} from "./recruitment-pass-math";

test("clampNormalized bounds extreme and invalid inputs into [-1, 1]", () => {
  assert.equal(clampNormalized(2.5), 1);
  assert.equal(clampNormalized(-4), -1);
  assert.equal(clampNormalized(0.35), 0.35);
  assert.equal(clampNormalized(Number.NaN), 0);
});

test("computePassCardLighting holds sculpted diagonal tilt at rest and tracks pointer glare on hover", () => {
  const rest = computePassCardLighting(0.8, -0.7, false, false);
  assert.equal(rest.rotateZ, -22);
  assert.equal(rest.rotateX, 24);
  assert.equal(rest.rotateY, -10);
  assert.equal(rest.glareX, 50);
  assert.equal(rest.glareY, 50);

  const hoverRight = computePassCardLighting(1, -1, false, true);
  assert.ok(hoverRight.rotateY > rest.rotateY);
  assert.ok(hoverRight.rotateX > rest.rotateX);
  assert.equal(hoverRight.glareX, 100);
  assert.equal(hoverRight.glareY, 0);
  assert.ok(hoverRight.glareOpacity > rest.glareOpacity);
  assert.ok(hoverRight.glareOpacity <= 0.6);
});

test("computePassCardLighting straightens rotateZ to 0 and rotates 180deg when flipped for QR scanning", () => {
  const flippedRest = computePassCardLighting(0, 0, true, false);
  assert.equal(flippedRest.rotateY, 180);
  assert.equal(flippedRest.rotateZ, 0);
  assert.equal(flippedRest.rotateX, 0);

  const flippedHover = computePassCardLighting(0.5, 0.5, true, true);
  assert.equal(flippedHover.rotateZ, 0);
  assert.ok(flippedHover.rotateY > 180);
});

test("selectPrimaryPassContact prioritizes explicit selection, then group, then president", () => {
  const sample = [
    { id: "official", title: "物联网社公众号", description: "", image: "/a.png", link: "" },
    { id: "president", title: "社长微信", description: "", image: "/b.png", link: "" },
    { id: "group", title: "招新交流群", description: "", image: "/c.png", link: "" },
  ];

  assert.equal(selectPrimaryPassContact(sample)?.id, "group");
  assert.equal(selectPrimaryPassContact(sample, "president")?.id, "president");
  assert.equal(selectPrimaryPassContact(sample.slice(0, 2))?.id, "president");
  assert.equal(selectPrimaryPassContact([]), null);

  assert.equal(getContactCategoryLabel("president"), "入会咨询");
  assert.equal(getContactCategoryLabel("unknown"), "联系社团");
  assert.equal(getContactShortLabel(sample[0]), "公众号");
});

test("getPassFaceInteractionState isolates active face and keeps flip transitions smooth while hovering", () => {
  const frontIdle = getPassFaceInteractionState(false, false, false);
  assert.equal(frontIdle.frontInteractive, true);
  assert.equal(frontIdle.backInteractive, false);
  assert.equal(frontIdle.transitionMs, PASS_FLIP_DURATION_MS);

  const frontHover = getPassFaceInteractionState(false, true, false);
  assert.equal(frontHover.transitionMs, PASS_HOVER_TRANSITION_MS);

  const backFlippingWhileHover = getPassFaceInteractionState(true, true, true);
  assert.equal(backFlippingWhileHover.frontInteractive, false);
  assert.equal(backFlippingWhileHover.backInteractive, true);
  assert.equal(backFlippingWhileHover.transitionMs, PASS_FLIP_DURATION_MS);

  const returningToFrontWhileHover = getPassFaceInteractionState(false, true, true);
  assert.equal(returningToFrontWhileHover.transitionMs, PASS_FLIP_DURATION_MS);
});

test("getPassContactSwitchDirection returns +1 for rightward and -1 for leftward switches", () => {
  const sample = [
    { id: "president" },
    { id: "official" },
    { id: "treasury" },
    { id: "group" },
  ];

  assert.equal(getPassContactSwitchDirection(sample, "president", "group"), 1);
  assert.equal(getPassContactSwitchDirection(sample, "group", "president"), -1);
  assert.equal(getPassContactSwitchDirection(sample, "official", "official"), 1);
  assert.equal(getPassContactSwitchDirection(sample, null, "official"), 1);
});

test("computeContactFanTransform and stepFanIndex arrange 4 contact cards cyclically around center", () => {
  assert.equal(stepFanIndex(0, -1, 4), 3);
  assert.equal(stepFanIndex(3, 1, 4), 0);
  assert.equal(stepFanIndex(1, 2, 4), 3);
  assert.equal(stepFanIndex(0, 1, 0), 0);

  const center = computeContactFanTransform(0, 0, 4);
  const right1 = computeContactFanTransform(1, 0, 4);
  const right2 = computeContactFanTransform(2, 0, 4);
  const left1 = computeContactFanTransform(3, 0, 4);

  assert.equal(center.isActive, true);
  assert.equal(center.translateX, 0);
  assert.equal(center.zIndex, 5);

  assert.equal(left1.offset, -1);
  assert.ok(left1.translateX < 0);
  assert.ok(left1.rotateZ < 0);

  assert.equal(right1.offset, 1);
  assert.ok(right1.translateX > 0);
  assert.ok(right1.rotateZ > 0);

  assert.equal(right2.offset, 2);
  assert.ok(right2.translateX > right1.translateX);
  assert.ok(right2.scale < right1.scale);

  assert.equal(getContactFanAccent("president"), "cobalt");
  assert.equal(getContactFanAccent("official"), "emerald");
  assert.equal(getContactFanAccent("treasury"), "prism");
  assert.equal(getContactFanAccent("group"), "ink");
});
