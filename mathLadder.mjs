// Daily maths warm-up questions on a 5-step ladder for Std 3 (ICSE).
// Each step adds a little more: bigger numbers, regrouping, tables, then word problems.
export const MATH_LEVELS = 5;
export const LEVEL_NAMES = {
  1: "Gentle start",
  2: "Growing strong",
  3: "Tables and bigger numbers",
  4: "Carrying, borrowing and missing numbers",
  5: "Word problems and ICSE challenge"
};

const int = (rand, min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (rand, list) => list[int(rand, 0, list.length - 1)];
const q = (prompt, answer, hint, operation) => ({ prompt, answer: String(answer), hint, operation });

const BUILDERS = {
  1: [
    (r) => { const a = int(r, 2, 20), b = int(r, 1, 9); return q(`${a} + ${b} = ?`, a + b, `Start at ${a} and count on ${b}.`, "addition"); },
    (r) => { const a = int(r, 8, 20), b = int(r, 1, Math.min(a, 9)); return q(`${a} − ${b} = ?`, a - b, `Take away ${b} from ${a}, one step at a time.`, "subtraction"); },
    (r) => { const t = pick(r, [2, 5, 10]), b = int(r, 1, 10); return q(`${t} × ${b} = ?`, t * b, `Count in ${t}s, ${b} times.`, "multiplication"); }
  ],
  2: [
    (r) => { const a = int(r, 11, 59), b = int(r, 10, 39); return q(`${a} + ${b} = ?`, a + b, `Add the tens first, then the ones.`, "addition"); },
    (r) => { const a = int(r, 30, 99), b = int(r, 10, a - 5); return q(`${a} − ${b} = ?`, a - b, `Take away the tens first, then the ones.`, "subtraction"); },
    (r) => { const t = int(r, 2, 5), b = int(r, 2, 10); return q(`${t} × ${b} = ?`, t * b, `Count in ${t}s or split ${b} into smaller groups.`, "multiplication"); },
    (r) => { const d = pick(r, [2, 5, 10]), ans = int(r, 2, 10); return q(`${d * ans} ÷ ${d} = ?`, ans, `Share ${d * ans} into ${d} equal groups.`, "division"); }
  ],
  3: [
    (r) => { const a = int(r, 100, 499), b = int(r, 100, 399); return q(`${a} + ${b} = ?`, a + b, `Add hundreds, then tens, then ones.`, "addition"); },
    (r) => { const a = int(r, 300, 999), b = int(r, 100, a - 50); return q(`${a} − ${b} = ?`, a - b, `Subtract ones, then tens, then hundreds.`, "subtraction"); },
    (r) => { const t = int(r, 2, 9), b = int(r, 2, 10); return q(`${t} × ${b} = ?`, t * b, `Use the ${t} times table.`, "multiplication"); },
    (r) => { const d = int(r, 2, 9), ans = int(r, 2, 10); return q(`${d * ans} ÷ ${d} = ?`, ans, `Which number times ${d} makes ${d * ans}?`, "division"); }
  ],
  4: [
    (r) => { const a = int(r, 158, 689), b = int(r, 145, 299); return q(`${a} + ${b} = ?`, a + b, `Add the ones first. If it is 10 or more, carry 1 ten.`, "addition"); },
    (r) => { const a = int(r, 401, 904), b = int(r, 128, 389); return q(`${a} − ${b} = ?`, a - b, `If the top digit is smaller, borrow 1 from the next place.`, "subtraction"); },
    (r) => { const a = int(r, 12, 49), b = int(r, 2, 5); return q(`${a} × ${b} = ?`, a * b, `Split ${a} into tens and ones: multiply each by ${b}, then add.`, "multiplication"); },
    (r) => { const d = int(r, 2, 9), ans = int(r, 11, 20); return q(`${d * ans} ÷ ${d} = ?`, ans, `Share the tens first, then the ones.`, "division"); },
    (r) => { const b = int(r, 15, 60), total = b + int(r, 12, 80); return q(`? + ${b} = ${total}`, total - b, `What do you add to ${b} to reach ${total}? Try ${total} − ${b}.`, "missing_number"); },
    (r) => { const t = int(r, 3, 9), ans = int(r, 3, 10); return q(`${t} × ? = ${t * ans}`, ans, `Count in ${t}s until you reach ${t * ans}.`, "missing_number"); }
  ],
  5: [
    (r) => { const a = int(r, 260, 480), b = int(r, 60, 250); return q(`Riya had ₹${a}. She spent ₹${b} on books. How many rupees are left?`, a - b, `Spent means take away: ${a} − ${b}.`, "word_problem"); },
    (r) => { const n = int(r, 3, 9), each = int(r, 12, 45); return q(`One box holds ${each} pencils. How many pencils are in ${n} boxes?`, n * each, `${n} boxes of ${each}: multiply ${each} × ${n}.`, "word_problem"); },
    (r) => { const g = int(r, 3, 9), each = int(r, 6, 12); return q(`${g * each} sweets are shared equally among ${g} children. How many does each child get?`, each, `Shared equally means divide: ${g * each} ÷ ${g}.`, "word_problem"); },
    (r) => { const h = int(r, 1, 3), m = pick(r, [10, 15, 20, 30, 45]); return q(`How many minutes are there in ${h} hour${h > 1 ? "s" : ""} and ${m} minutes?`, h * 60 + m, `1 hour = 60 minutes. ${h} × 60, then add ${m}.`, "time"); },
    (r) => { const n = pick(r, [8, 12, 16, 20, 24, 28, 36, 40]), half = r() < 0.5; return q(`What is ${half ? "half" : "one quarter"} of ${n}?`, half ? n / 2 : n / 4, half ? `Split ${n} into 2 equal parts.` : `Split ${n} into 4 equal parts.`, "fraction"); },
    (r) => { const a = int(r, 2, 9) * 100 + int(r, 0, 9), b = int(r, 101, 399); const big = Math.max(a, b + 100); return q(`${big} − ${b} = ?`, big - b, `Borrow carefully when a digit is 0.`, "subtraction"); },
    (r) => { const a = int(r, 23, 99), b = int(r, 3, 9); return q(`${a} × ${b} = ?`, a * b, `Multiply the ones, carry, then multiply the tens.`, "multiplication"); }
  ]
};

export function makeMathQuestion(level, rand = Math.random) {
  const step = Math.min(MATH_LEVELS, Math.max(1, Number(level) || 1));
  return pick(rand, BUILDERS[step])(rand);
}

// Builds a question that has not already been used in this warm-up.
export function makeFreshMathQuestion(level, usedPrompts = [], rand = Math.random) {
  const used = new Set(usedPrompts);
  let question = makeMathQuestion(level, rand);
  for (let i = 0; i < 30 && used.has(question.prompt); i++) question = makeMathQuestion(level, rand);
  return question;
}
