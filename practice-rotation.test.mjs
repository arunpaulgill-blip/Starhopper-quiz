import assert from "node:assert/strict";
import { pickPracticeQuestion, rememberRecent, nextAdaptiveState } from "./learningRules.mjs";
import { makeMathQuestion, makeFreshMathQuestion, MATH_LEVELS } from "./mathLadder.mjs";

const bank = [];
for (const d of [1, 2, 3]) for (let i = 1; i <= 8; i++) bank.push({ id: `d${d}q${i}`, difficulty: d });

// Rotation: across many sets at the same step, she sees many different questions, not the same one.
let recent = [];
const firstQuestions = new Set();
for (let set = 0; set < 8; set++) {
  const q = pickPracticeQuestion(bank, 1, { recentIds: recent });
  assert.equal(q.difficulty, 1);
  firstQuestions.add(q.id);
  recent = rememberRecent(recent, q.id);
}
assert.equal(firstQuestions.size, 8, "every level-1 question should be used before any repeats");

// Within one set nothing repeats.
const asked = [];
for (let i = 0; i < 8; i++) asked.push(pickPracticeQuestion(bank, 2, { askedIds: asked }).id);
assert.equal(new Set(asked).size, 8);

// When all at a level were seen, the one seen longest ago comes back first.
const lvl3 = bank.filter((q) => q.difficulty === 3).map((q) => q.id);
assert.equal(pickPracticeQuestion(bank, 3, { recentIds: lvl3 }).id, lvl3.at(-1));

// Falls back to the nearest easier level, then harder, then null.
assert.equal(pickPracticeQuestion(bank.filter((q) => q.difficulty !== 3), 3).difficulty, 2);
assert.equal(pickPracticeQuestion(bank.filter((q) => q.difficulty === 3), 1).difficulty, 3);
assert.equal(pickPracticeQuestion([], 1), null);

// The maths ladder climbs to step 5 after steady independent success and comes back down after struggles.
let state = { difficulty: 1 };
for (let i = 0; i < 12; i++) state = nextAdaptiveState(state, true, false, MATH_LEVELS);
assert.equal(state.difficulty, 5);
state = nextAdaptiveState(state, false, false, MATH_LEVELS);
state = nextAdaptiveState(state, false, false, MATH_LEVELS);
assert.equal(state.difficulty, 4);
assert.equal(nextAdaptiveState({ difficulty: 3, correctStreak: 1 }, true, false).difficulty, 3, "topic practice still tops out at 3");

// Every ladder step produces valid whole-number answers, and later steps use bigger numbers.
const biggest = (level) => Math.max(...Array.from({ length: 300 }, () => {
  const q = makeMathQuestion(level);
  assert.match(q.answer, /^\d+$/, `step ${level}: ${q.prompt} -> ${q.answer}`);
  assert.ok(q.prompt && q.hint);
  return Math.max(...(q.prompt.match(/\d+/g) || [0]).map(Number), Number(q.answer));
}));
const peaks = [1, 2, 3, 4, 5].map(biggest);
for (let i = 1; i < peaks.length; i++) assert.ok(peaks[i] >= peaks[i - 1] * 0.9, `step ${i + 1} should not be easier than step ${i}: ${peaks}`);
assert.ok(Array.from({ length: 200 }, () => makeMathQuestion(5).operation).some((op) => op === "word_problem"));

// No repeated prompts inside one warm-up.
const used = [];
for (let i = 0; i < 5; i++) used.push(makeFreshMathQuestion(1, used).prompt);
assert.equal(new Set(used).size, 5);

console.log("StarHopper question rotation and maths ladder checks passed.");
