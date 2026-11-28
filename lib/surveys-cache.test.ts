import test from "node:test";
import assert from "node:assert/strict";
import {
  getCachedSurveyAdmin,
  getCachedSurveys,
  resetSurveysCache,
  setCachedSurveyAdmin,
  setCachedSurveys,
} from "./surveys-cache";

test("surveys cache stores and expires public surveys and admin status by TTL", () => {
  resetSurveysCache();
  assert.equal(getCachedSurveys(1000), null);
  assert.equal(getCachedSurveyAdmin(1000), null);

  setCachedSurveys(
    [
      {
        id: "s1",
        title: "社团活动反馈",
        description: "desc",
        category: "校园活动",
        status: "published",
        questions: [],
        version: 1,
      },
    ],
    1000,
  );
  setCachedSurveyAdmin(true, 1000);

  assert.equal(getCachedSurveys(30_000)?.length, 1);
  assert.equal(getCachedSurveyAdmin(30_000), true);
  assert.equal(getCachedSurveys(70_000), null);
  assert.equal(getCachedSurveyAdmin(70_000), null);

  resetSurveysCache();
});
