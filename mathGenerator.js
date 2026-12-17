// Procedural Math Question Generator for Std 3 (Levels 1, 2, 3)
(function (global) {
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[randInt(0, arr.length - 1)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Builds 4 unique non-negative numeric options including `correctVal`
  function buildNumberOptions(correctVal, nearbyOffsets) {
    const set = new Set([correctVal]);
    const offsets = shuffle(nearbyOffsets || [-3, -2, -1, 1, 2, 3, 4, 5, 10, -10]);
    for (const off of offsets) {
      if (set.size >= 4) break;
      const cand = correctVal + off;
      if (cand >= 0 && !set.has(cand)) {
        set.add(cand);
      }
    }
    let fallback = 1;
    while (set.size < 4) {
      if (!set.has(correctVal + fallback)) set.add(correctVal + fallback);
      fallback++;
    }
    const options = shuffle(Array.from(set).map(String));
    return {
      options,
      answer: options.indexOf(String(correctVal))
    };
  }

  function makeDivisionQuestion(divisors, maxQuotient) {
    const divisor = pick(divisors);
    const quotient = randInt(2, maxQuotient);
    const dividend = divisor * quotient;
    const { options, answer } = buildNumberOptions(quotient, [-2, -1, 1, 2, 3, divisor]);

    const skipList = [];
    for (let i = 1; i <= quotient; i++) {
      skipList.push(divisor * i);
    }

    return {
      topic: `Division (÷ ${divisor})`,
      question: `${dividend} ÷ ${divisor} = ?`,
      options,
      answer,
      hint: `Count by ${divisor}s until you reach ${dividend}, or tap "See Picture" to share ${dividend} dots into ${divisor} equal groups!`,
      explanation: `${dividend} shared into ${divisor} equal groups gives ${quotient} in each group (${divisor} × ${quotient} = ${dividend}).`,
      visual: dividend <= 30
        ? { type: "groups", total: dividend, groups: divisor, mode: "share" }
        : { type: "skip", step: divisor, target: dividend, list: skipList }
    };
  }

  function makeMultiplicationQuestion(tables, maxFactor) {
    const a = pick(tables);
    const b = randInt(2, maxFactor);
    const product = a * b;
    const { options, answer } = buildNumberOptions(product, [-a, a, -2, 2, 4, -4, 5]);

    const skipList = [];
    for (let i = 1; i <= b; i++) {
      skipList.push(a * i);
    }

    return {
      topic: `Times Table (${a})`,
      question: `${a} × ${b} = ?`,
      options,
      answer,
      hint: `Think of ${b} groups of ${a}, or skip-count by ${a}: ${skipList.slice(0, Math.max(1, b - 1)).join(", ")}...`,
      explanation: `${b} groups of ${a} makes ${product}!`,
      visual: product <= 30
        ? { type: "groups", total: product, groups: b, mode: "multiply" }
        : { type: "skip", step: a, target: product, list: skipList }
    };
  }

  function makeSkipCountQuestion(steps) {
    const step = pick(steps);
    const startMult = randInt(1, 3);
    const missingIdx = randInt(2, 4);
    const seq = [];
    for (let i = 0; i < 5; i++) {
      seq.push((startMult + i) * step);
    }
    const missingVal = seq[missingIdx];
    const display = seq.map((v, idx) => (idx === missingIdx ? "___" : v)).join(", ");
    const { options, answer } = buildNumberOptions(missingVal, [-step, step, -1, 1, 2, -2]);

    return {
      topic: `Skip Counting by ${step}`,
      question: `Fill in the missing number:\n${display}`,
      options,
      answer,
      hint: `Each number jumps forward by +${step}. Add ${step} to ${seq[missingIdx - 1]}!`,
      explanation: `Adding ${step} to ${seq[missingIdx - 1]} gives ${missingVal}.`,
      visual: { type: "skip", step, target: missingVal, list: seq }
    };
  }

  function makeAddSubQuestion(allowThreeDigit, allowCarry) {
    const isAdd = Math.random() < 0.55;
    let a, b;

    if (!allowThreeDigit && !allowCarry) {
      // Gentle 2-digit without carry/borrow
      const t1 = randInt(1, 6);
      const o1 = randInt(1, 6);
      const t2 = randInt(1, 9 - t1);
      const o2 = randInt(1, 9 - o1);
      if (isAdd) {
        a = t1 * 10 + o1;
        b = t2 * 10 + o2;
      } else {
        const bigT = randInt(4, 8);
        const bigO = randInt(5, 9);
        a = bigT * 10 + bigO;
        b = randInt(1, bigT - 1) * 10 + randInt(1, bigO - 1);
      }
    } else if (!allowThreeDigit) {
      a = randInt(25, 89);
      b = isAdd ? randInt(12, 48) : randInt(12, a - 5);
    } else {
      a = randInt(120, 480);
      b = isAdd ? randInt(105, 390) : randInt(102, a - 20);
    }

    const ans = isAdd ? a + b : a - b;
    const { options, answer } = buildNumberOptions(ans, [-10, 10, -2, 2, -1, 1, 20]);

    return {
      topic: isAdd ? "Addition (+)" : "Subtraction (−)",
      question: `${a} ${isAdd ? "+" : "−"} ${b} = ?`,
      options,
      answer,
      hint: isAdd
        ? "Add the Ones column first, then the Tens (and Hundreds)!"
        : "Start from the Ones column on the right. Check if you need to borrow from Tens!",
      explanation: `${a} ${isAdd ? "+" : "−"} ${b} = ${ans}.`,
      visual: { type: "hto", number: a }
    };
  }

  function makeMissingFactorQuestion(tables) {
    const a = pick(tables);
    const b = randInt(2, 9);
    const product = a * b;
    const { options, answer } = buildNumberOptions(b, [-2, -1, 1, 2, 3, a]);

    return {
      topic: "Missing Number",
      question: `${a} × ___ = ${product}`,
      options,
      answer,
      hint: `This is just like ${product} ÷ ${a}! How many ${a}s make ${product}?`,
      explanation: `${a} × ${b} = ${product}, so the missing number is ${b}.`,
      visual: product <= 30
        ? { type: "groups", total: product, groups: a, mode: "share" }
        : null
    };
  }

  function makeWordProblem() {
    const templates = [
      () => {
        const groups = pick([2, 3, 4, 5]);
        const each = randInt(2, 6);
        const total = groups * each;
        const { options, answer } = buildNumberOptions(each, [-1, 1, 2, -2, groups]);
        return {
          topic: "Word Problem (Sharing)",
          question: `Sara has ${total} stickers. She shares them equally among ${groups} friends. How many stickers does each friend get?`,
          options,
          answer,
          hint: `"Share equally" means divide! Find ${total} ÷ ${groups}.`,
          explanation: `${total} ÷ ${groups} = ${each} stickers for each friend.`,
          visual: { type: "groups", total, groups, mode: "share" }
        };
      },
      () => {
        const boxes = pick([3, 4, 5]);
        const items = randInt(3, 7);
        const total = boxes * items;
        const { options, answer } = buildNumberOptions(total, [-items, items, 2, -2, 3]);
        return {
          topic: "Word Problem (Groups)",
          question: `There are ${boxes} pencil boxes. Each box has ${items} pencils. How many pencils are there in total?`,
          options,
          answer,
          hint: `Multiply ${boxes} × ${items} (or add ${items} repeated ${boxes} times)!`,
          explanation: `${boxes} × ${items} = ${total} pencils in total.`,
          visual: total <= 30 ? { type: "groups", total, groups: boxes, mode: "multiply" } : null
        };
      },
      () => {
        const paid = pick([20, 50]);
        const cost = paid === 20 ? randInt(6, 15) : randInt(15, 38);
        const change = paid - cost;
        const { options, answer } = buildNumberOptions(change, [-2, 2, 5, -5, 10]);
        return {
          topic: "Money Word Problem",
          question: `Aarav buys a notebook for ₹ ${cost}. He gives the shopkeeper ₹ ${paid}. How much change should he get back?`,
          options: options.map((o) => `₹ ${o}`),
          answer,
          hint: `"Change back" means subtract: ${paid} − ${cost}.`,
          explanation: `₹ ${paid} − ₹ ${cost} = ₹ ${change}.`,
          visual: null
        };
      }
    ];
    return pick(templates)();
  }

  function generateMathRound(level, count) {
    const questions = [];
    const seenTexts = new Set();
    const conceptPool = shuffle(global.QUIZ_BANK ? global.QUIZ_BANK.math_concepts : []);
    let conceptIdx = 0;

    let attempts = 0;
    while (questions.length < count && attempts < 80) {
      attempts++;
      let q;
      if (level === 1) {
        const roll = questions.length % 4;
        if (roll === 0) q = makeDivisionQuestion([2, 5, 10], 6);
        else if (roll === 1) q = makeMultiplicationQuestion([2, 5, 10], 6);
        else if (roll === 2) q = makeSkipCountQuestion([2, 5, 10]);
        else q = makeAddSubQuestion(false, false);
      } else if (level === 2) {
        const roll = questions.length % 5;
        if (roll === 0) q = makeDivisionQuestion([2, 3, 4, 5, 10], 8);
        else if (roll === 1) q = makeMultiplicationQuestion([2, 3, 4, 5, 10], 9);
        else if (roll === 2) q = makeMissingFactorQuestion([2, 3, 4, 5]);
        else if (roll === 3) q = makeAddSubQuestion(false, true);
        else q = makeSkipCountQuestion([3, 4, 5]);
      } else {
        // Level 3: ICSE Explorer mixes word problems, concepts, 3-digit ops & tables 2-9
        const roll = questions.length % 5;
        if (roll === 0) q = makeWordProblem();
        else if (roll === 1 && conceptIdx < conceptPool.length) {
          q = Object.assign({}, conceptPool[conceptIdx++]);
        } else if (roll === 2) q = makeDivisionQuestion([2, 3, 4, 5, 6, 7, 8, 9], 9);
        else if (roll === 3) q = makeAddSubQuestion(true, true);
        else q = makeMultiplicationQuestion([3, 4, 6, 7, 8, 9], 9);
      }

      if (q && !seenTexts.has(q.question)) {
        seenTexts.add(q.question);
        questions.push(q);
      }
    }
    return questions;
  }

  global.MathGen = { generateMathRound };
})(window);
