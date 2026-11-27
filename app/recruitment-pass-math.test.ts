import test from "node:test";
import assert from "node:assert/strict";
import {
  clampNormalized,
  computePassCardLighting,
  getContactCategoryLabel,
  getContactShortLabel,
  selectPrimaryPassContact,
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
