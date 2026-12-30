import { test } from "node:test";
import assert from "node:assert/strict";
import { keywordMatch, scoreCv } from "../lib/atsScore.ts";
import { SAMPLE_CV, SAMPLE_JOB, SAMPLE_RESULT as r } from "../lib/sampleCheck.ts";

test("the example on the checker page is what the checker really returns", () => {
  const kw = keywordMatch(SAMPLE_CV, SAMPLE_JOB, 30);
  const format = scoreCv(SAMPLE_CV).score;
  assert.deepEqual(kw, { percent: r.keywordPercent, matched: r.matched, missing: r.missing });
  assert.equal(format, r.formatScore);
  assert.equal(Math.round(kw.percent * 0.6 + format * 0.4), r.score);
});
