import assert from "node:assert/strict";
import { availableStudyWeeks, studyWeekRange, dateForStudyDay, nextAdaptiveState } from "./learningRules.mjs";

assert.equal(availableStudyWeeks("2027-01-01", "2027-03-31"), 13);
assert.equal(availableStudyWeeks("2027-03-30", "2027-03-31"), 1);
assert.equal(availableStudyWeeks("2027-04-01", "2027-03-31"), 0);
assert.deepEqual(studyWeekRange("2027-01-01", "2027-01-12", 1), { startsOn: "2027-01-01", endsOn: "2027-01-07" });
assert.deepEqual(studyWeekRange("2027-01-01", "2027-01-12", 2), { startsOn: "2027-01-08", endsOn: "2027-01-12" });
assert.equal(dateForStudyDay("2027-01-01", 6), "2027-01-06");
assert.equal(dateForStudyDay("2027-01-01", 7), null);

let adaptive = nextAdaptiveState({ difficulty: 1 }, true, false);
assert.equal(adaptive.difficulty, 1);
adaptive = nextAdaptiveState(adaptive, true, false);
assert.equal(adaptive.difficulty, 2);
assert.equal(adaptive.action, "move_up");
adaptive = nextAdaptiveState(adaptive, false, false);
assert.equal(adaptive.action, "hint_and_retry");
adaptive = nextAdaptiveState(adaptive, false, false);
assert.equal(adaptive.difficulty, 1);
assert.equal(adaptive.needsRevision, true);
adaptive = nextAdaptiveState({ difficulty: 1 }, true, true);
assert.equal(adaptive.difficulty, 1);
assert.equal(adaptive.correctStreak, 0);
assert.equal(adaptive.action, "correct_with_hint");
assert.equal(nextAdaptiveState({ difficulty: 1, incorrectStreak: 1 }, false).action, "review_prerequisite");

console.log("StarHopper learning rule checks passed.");
