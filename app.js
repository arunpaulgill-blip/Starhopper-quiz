(function () {
  const STORAGE_KEY = "starhopper_std3_state_v1";

  const STICKERS = [
    { id: "first_round", icon: "🌟", title: "First Steps", reqText: "Finish 1 round", check: (s) => s.roundsDone >= 1 },
    { id: "five_stars", icon: "🦋", title: "Calm Thinker", reqText: "Earn 10 stars", check: (s) => s.stars >= 10 },
    { id: "math_hero", icon: "🧮", title: "Number Explorer", reqText: "Finish 3 Math rounds", check: (s) => s.mathRounds >= 3 },
    { id: "word_wizard", icon: "📖", title: "Word Wizard", reqText: "Earn 25 stars", check: (s) => s.stars >= 25 },
    { id: "super_star", icon: "🚀", title: "ICSE Rocket", reqText: "Finish 8 rounds", check: (s) => s.roundsDone >= 8 },
    { id: "champion", icon: "👑", title: "Bright Star", reqText: "Earn 50 stars", check: (s) => s.stars >= 50 }
  ];

  const SUBJECT_LABELS = {
    science: "Science",
    evssst: "EVS & SST",
    english: "English",
    hindi: "Hindi (हिंदी)",
    marathi: "Marathi (मराठी)",
    custom: "My School Chapters",
    math1: "Math • Level 1",
    math2: "Math • Level 2",
    math3: "Math • Level 3"
  };

  const CHEERS = [
    "You've got this! Take your time.",
    "Nice and calm — read every word carefully.",
    "Using hints is smart learning!",
    "Step by step, you're doing great!",
    "No rush at all. Let's think together!"
  ];

  const defaultState = {
    buddy: "🐼",
    buddyName: "Pip",
    stars: 0,
    roundsDone: 0,
    mathRounds: 0,
    roundSize: 5,
    soundOn: true,
    unlockedStickers: [],
    customQuestions: []
  };

  let state = loadState();
  let currentRound = null;
  let audioCtx = null;

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      return { ...defaultState, ...JSON.parse(raw) };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Gentle synthesized sounds using Web Audio API
  function playTone(type) {
    if (!state.soundOn) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      if (!audioCtx) audioCtx = new AudioContext();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const now = audioCtx.currentTime;
      const playNote = (freq, startOffset, duration, gainVal = 0.08) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(gainVal, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration);
      };

      if (type === "correct") {
        playNote(523.25, 0, 0.14);
        playNote(659.25, 0.1, 0.22);
      } else if (type === "gentle") {
        playNote(330, 0, 0.16, 0.05);
      } else if (type === "win") {
        playNote(523.25, 0, 0.15);
        playNote(659.25, 0.12, 0.15);
        playNote(783.99, 0.24, 0.3);
      }
    } catch {
      // Ignore audio blocks
    }
  }

  function showScreen(screenId) {
    ["homeScreen", "quizScreen", "summaryScreen"].forEach((id) => {
      $(id).classList.toggle("active", id === screenId);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderHeaderAndHome() {
    $("headerBuddy").textContent = state.buddy;
    $("totalStars").textContent = state.stars;
    $("soundBtn").textContent = state.soundOn ? "🔊" : "🔇";
    $("heroGreeting").textContent = `Hi! ${state.buddyName} & you are ready for a calm 5-minute adventure!`;

    document.querySelectorAll(".buddy-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.buddy === state.buddy);
    });

    document.querySelectorAll("#roundSizeControl .seg-btn").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.size) === state.roundSize);
    });

    const count = state.customQuestions.length;
    $("customCountLabel").textContent = count === 1 ? "1 parent-added question" : `${count} parent-added questions`;

    renderStickers();
  }

  function renderStickers() {
    const shelf = $("stickerShelf");
    shelf.innerHTML = "";
    STICKERS.forEach((st) => {
      const earned = state.unlockedStickers.includes(st.id) || st.check(state);
      const tile = document.createElement("div");
      tile.className = "sticker-tile" + (earned ? " earned" : "");

      const icon = document.createElement("span");
      icon.className = "sticker-icon";
      icon.textContent = earned ? st.icon : "🔒";

      const title = document.createElement("span");
      title.className = "sticker-title";
      title.textContent = st.title;

      const req = document.createElement("span");
      req.className = "sticker-req";
      req.textContent = earned ? "Unlocked!" : st.reqText;

      tile.append(icon, title, req);
      shelf.appendChild(tile);
    });
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startQuiz(mode, key) {
    let questions = [];
    let label = "";

    if (mode === "math") {
      const level = Number(key);
      label = SUBJECT_LABELS[`math${level}`];
      questions = window.MathGen.generateMathRound(level, state.roundSize);
    } else {
      label = SUBJECT_LABELS[key] || "Quiz";
      if (key === "custom") {
        if (state.customQuestions.length === 0) {
          openModal("parentModal");
          return;
        }
        questions = shuffle(state.customQuestions).slice(0, state.roundSize);
      } else {
        const bank = (window.QUIZ_BANK[key] || []).slice();
        const customForSubj = state.customQuestions.filter((q) => q.subject === key);
        const combined = shuffle([...customForSubj, ...bank]);
        questions = combined.slice(0, state.roundSize);
      }
    }

    currentRound = {
      mode,
      key,
      label,
      questions,
      index: 0,
      firstTryWins: 0,
      solvedWithClue: 0,
      hadWrongTapThisQ: false,
      usedClueThisQ: false,
      answeredThisQ: false
    };

    $("quizTopicBadge").textContent = label;
    $("quizBuddyAvatar").textContent = state.buddy;
    showScreen("quizScreen");
    renderCurrentQuestion();
  }

  function renderProgressDots() {
    const dots = $("progressDots");
    dots.innerHTML = "";
    currentRound.questions.forEach((_, idx) => {
      const dot = document.createElement("span");
      dot.className = "p-dot";
      if (idx < currentRound.index) dot.classList.add("done");
      else if (idx === currentRound.index) dot.classList.add("current");
      dots.appendChild(dot);
    });
  }

  function renderVisualAid(visual) {
    const box = $("visualAidBox");
    box.innerHTML = "";
    if (!visual) return;

    const title = document.createElement("div");
    title.className = "visual-title";

    if (visual.type === "groups") {
      const perGroup = Math.floor(visual.total / visual.groups);
      title.textContent =
        visual.mode === "share"
          ? `Picture Helper: ${visual.total} dots shared into ${visual.groups} equal groups (${perGroup} in each group!)`
          : `Picture Helper: ${visual.groups} groups with ${perGroup} dots in each`;
      box.appendChild(title);

      const wrap = document.createElement("div");
      wrap.className = "dot-groups-wrap";
      for (let g = 1; g <= visual.groups; g++) {
        const grp = document.createElement("div");
        grp.className = "dot-group";
        const lbl = document.createElement("span");
        lbl.className = "dot-group-label";
        lbl.textContent = `Group ${g}`;
        grp.appendChild(lbl);
        for (let d = 0; d < perGroup; d++) {
          const dot = document.createElement("span");
          dot.className = "visual-dot";
          grp.appendChild(dot);
        }
        wrap.appendChild(grp);
      }
      box.appendChild(wrap);
    } else if (visual.type === "skip") {
      title.textContent = `Skip Counting by ${visual.step}s:`;
      box.appendChild(title);
      const wrap = document.createElement("div");
      wrap.className = "skip-pills";
      visual.list.forEach((n) => {
        const pill = document.createElement("span");
        pill.className = "skip-pill" + (n === visual.target ? " target" : "");
        pill.textContent = n === visual.target ? "?" : n;
        wrap.appendChild(pill);
      });
      box.appendChild(wrap);
    } else if (visual.type === "hto") {
      const numStr = String(visual.number).padStart(3, " ");
      title.textContent = "Place Value Box (Hundreds • Tens • Ones):";
      box.appendChild(title);
      const table = document.createElement("div");
      table.className = "hto-table";
      ["H", "T", "O"].forEach((h) => {
        const hd = document.createElement("div");
        hd.className = "hto-head";
        hd.textContent = h;
        table.appendChild(hd);
      });
      for (let i = 0; i < 3; i++) {
        const cell = document.createElement("div");
        cell.className = "hto-cell";
        cell.textContent = numStr[i].trim() || "—";
        table.appendChild(cell);
      }
      box.appendChild(table);
    } else if (visual.type === "fraction") {
      title.textContent = `Fraction Bar (${visual.shaded} shaded out of ${visual.total} equal parts):`;
      box.appendChild(title);
      const bar = document.createElement("div");
      bar.className = "fraction-bar";
      for (let i = 0; i < visual.total; i++) {
        const part = document.createElement("div");
        part.className = "fraction-part" + (i < visual.shaded ? " shaded" : "");
        bar.appendChild(part);
      }
      box.appendChild(bar);
    }
  }

  function renderCurrentQuestion() {
    const q = currentRound.questions[currentRound.index];
    currentRound.hadWrongTapThisQ = false;
    currentRound.usedClueThisQ = false;
    currentRound.answeredThisQ = false;

    renderProgressDots();
    $("buddyMessage").textContent = CHEERS[currentRound.index % CHEERS.length];
    $("questionMeta").textContent = `Question ${currentRound.index + 1} of ${currentRound.questions.length} • ${q.topic || currentRound.label}`;
    $("questionText").textContent = q.question;

    // Reset helpers & feedback
    $("hintBanner").classList.add("hidden");
    $("hintBanner").textContent = "";
    $("visualAidBox").classList.add("hidden");
    $("visualAidBox").innerHTML = "";
    $("feedbackFooter").classList.add("hidden");

    $("hintBtn").classList.toggle("hidden", !q.hint);
    $("visualBtn").classList.toggle("hidden", !q.visual);
    if (q.visual) {
      renderVisualAid(q.visual);
    }

    const grid = $("optionsGrid");
    grid.innerHTML = "";
    const letters = ["A", "B", "C", "D"];
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";

      const badge = document.createElement("span");
      badge.className = "option-letter";
      badge.textContent = letters[idx];

      const txt = document.createElement("span");
      txt.textContent = optText;

      btn.append(badge, txt);
      btn.addEventListener("click", () => handleAnswerTap(idx, btn));
      grid.appendChild(btn);
    });

    $("nextBtn").textContent =
      currentRound.index === currentRound.questions.length - 1 ? "Finish Round 🎉" : "Next Question →";
  }

  function revealHint() {
    const q = currentRound.questions[currentRound.index];
    if (!q.hint) return;
    currentRound.usedClueThisQ = true;
    $("hintBanner").textContent = `💡 Clue: ${q.hint}`;
    $("hintBanner").classList.remove("hidden");
  }

  function revealVisual() {
    const q = currentRound.questions[currentRound.index];
    if (!q.visual) return;
    currentRound.usedClueThisQ = true;
    $("visualAidBox").classList.remove("hidden");
  }

  function handleAnswerTap(chosenIdx, btnEl) {
    if (currentRound.answeredThisQ) return;
    const q = currentRound.questions[currentRound.index];

    if (chosenIdx === q.answer) {
      currentRound.answeredThisQ = true;
      btnEl.classList.add("correct");
      playTone("correct");

      document.querySelectorAll(".option-btn").forEach((b) => {
        b.disabled = true;
      });

      if (!currentRound.hadWrongTapThisQ && !currentRound.usedClueThisQ) {
        currentRound.firstTryWins++;
        $("buddyMessage").textContent = "Woohoo! Got it on the first try! ⭐";
      } else {
        currentRound.solvedWithClue++;
        $("buddyMessage").textContent = "Great thinking! You worked it out calmly! 🌟";
      }

      $("explanationBox").textContent = q.explanation || "Well done!";
      $("feedbackFooter").classList.remove("hidden");
    } else {
      // Gentle retry — never punish or end the question on 1 wrong tap
      currentRound.hadWrongTapThisQ = true;
      btnEl.classList.add("tried-wrong");
      btnEl.disabled = true;
      playTone("gentle");
      $("buddyMessage").textContent = "Almost! Let's check a clue and try another option 💡";

      if (q.hint) revealHint();
      if (q.visual) revealVisual();
    }
  }

  function finishRound() {
    const earnedStars = currentRound.firstTryWins * 2 + currentRound.solvedWithClue * 1 + 1;
    state.stars += earnedStars;
    state.roundsDone += 1;
    if (currentRound.mode === "math") state.mathRounds += 1;

    let newlyUnlocked = null;
    STICKERS.forEach((st) => {
      if (!state.unlockedStickers.includes(st.id) && st.check(state)) {
        state.unlockedStickers.push(st.id);
        newlyUnlocked = st;
      }
    });

    saveState();
    renderHeaderAndHome();
    playTone("win");

    $("summaryBuddy").textContent = state.buddy;
    $("summaryTitle").textContent = `Awesome Effort!`;
    $("summarySubtitle").textContent = `${state.buddyName} is proud of how calmly you solved ${currentRound.label}!`;
    $("statFirstTry").textContent = currentRound.firstTryWins;
    $("statWithClue").textContent = currentRound.solvedWithClue;
    $("statStars").textContent = `+${earnedStars} ⭐`;

    const badgeBox = $("unlockedBadge");
    if (newlyUnlocked) {
      badgeBox.textContent = `🎉 New Sticker Unlocked: ${newlyUnlocked.icon} ${newlyUnlocked.title}!`;
      badgeBox.classList.remove("hidden");
    } else {
      badgeBox.classList.add("hidden");
    }

    showScreen("summaryScreen");
  }

  // Times Tables Helper (2 to 10)
  function renderTablesHelper(num = 2) {
    const tabs = $("tableTabs");
    tabs.innerHTML = "";
    for (let n = 2; n <= 10; n++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "table-tab" + (n === num ? " active" : "");
      btn.textContent = `${n}×`;
      btn.addEventListener("click", () => renderTablesHelper(n));
      tabs.appendChild(btn);
    }

    const skip = $("skipStrip");
    skip.innerHTML = "";
    for (let i = 1; i <= 10; i++) {
      const pill = document.createElement("span");
      pill.className = "skip-pill";
      pill.textContent = nTimes(num, i);
      skip.appendChild(pill);
    }

    const grid = $("tableGrid");
    grid.innerHTML = "";
    for (let i = 1; i <= 10; i++) {
      const row = document.createElement("div");
      row.className = "table-row-pill";
      row.textContent = `${num} × ${i} = ${num * i}`;
      grid.appendChild(row);
    }
  }

  function nTimes(n, i) {
    return n * i;
  }

  // Custom Questions Manager
  function renderCustomList() {
    $("savedCustomCount").textContent = state.customQuestions.length;
    const list = $("customList");
    list.innerHTML = "";
    if (state.customQuestions.length === 0) {
      const empty = document.createElement("p");
      empty.className = "modal-tip";
      empty.textContent = "No custom questions yet. Add questions from yesterday's school chapter above!";
      list.appendChild(empty);
      return;
    }

    state.customQuestions.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "custom-item";

      const info = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `[${SUBJECT_LABELS[item.subject] || item.subject}] `;
      const span = document.createElement("span");
      span.textContent = item.question;
      info.append(strong, span);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-danger-soft";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        state.customQuestions.splice(idx, 1);
        saveState();
        renderCustomList();
        renderHeaderAndHome();
      });

      row.append(info, delBtn);
      list.appendChild(row);
    });
  }

  function openModal(id) {
    if (id === "tablesModal") renderTablesHelper(2);
    if (id === "parentModal") renderCustomList();
    $(id).classList.remove("hidden");
  }

  function closeModal(id) {
    $(id).classList.add("hidden");
  }

  // Event Wiring
  function init() {
    renderHeaderAndHome();

    $("homeBtn").addEventListener("click", () => showScreen("homeScreen"));
    $("backHomeBtn").addEventListener("click", () => showScreen("homeScreen"));
    $("summaryHomeBtn").addEventListener("click", () => showScreen("homeScreen"));

    $("playAgainBtn").addEventListener("click", () => {
      if (currentRound) startQuiz(currentRound.mode, currentRound.key);
    });

    $("soundBtn").addEventListener("click", () => {
      state.soundOn = !state.soundOn;
      saveState();
      renderHeaderAndHome();
    });

    $("tablesBtn").addEventListener("click", () => openModal("tablesModal"));
    $("parentBtn").addEventListener("click", () => openModal("parentModal"));

    document.querySelectorAll(".modal-close").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal").forEach((mod) => {
      mod.addEventListener("click", (e) => {
        if (e.target === mod) closeModal(mod.id);
      });
    });

    document.querySelectorAll(".buddy-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.buddy = btn.dataset.buddy;
        state.buddyName = btn.dataset.name;
        saveState();
        renderHeaderAndHome();
      });
    });

    document.querySelectorAll("#roundSizeControl .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roundSize = Number(btn.dataset.size);
        saveState();
        renderHeaderAndHome();
      });
    });

    document.querySelectorAll(".topic-card").forEach((card) => {
      card.addEventListener("click", () => {
        const mode = card.dataset.mode;
        const key = mode === "math" ? card.dataset.level : card.dataset.subject;
        startQuiz(mode, key);
      });
    });

    $("hintBtn").addEventListener("click", revealHint);
    $("visualBtn").addEventListener("click", revealVisual);
    $("nextBtn").addEventListener("click", () => {
      if (currentRound.index < currentRound.questions.length - 1) {
        currentRound.index++;
        renderCurrentQuestion();
      } else {
        finishRound();
      }
    });

    $("customForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const subject = $("cSubject").value;
      const topic = $("cTag").value.trim() || "School Chapter";
      const question = $("cQuestion").value.trim();
      const options = [
        $("cOpt0").value.trim(),
        $("cOpt1").value.trim(),
        $("cOpt2").value.trim(),
        $("cOpt3").value.trim()
      ];
      const answer = Number($("cAnswer").value);
      const hint = $("cHint").value.trim();

      if (!question || options.some((o) => !o)) return;

      state.customQuestions.push({
        subject,
        topic,
        question,
        options,
        answer,
        hint: hint || "Take a calm guess from what you read in class!",
        explanation: `The correct answer is "${options[answer]}".`
      });
      saveState();
      $("customForm").reset();
      renderCustomList();
      renderHeaderAndHome();
    });

    $("clearCustomBtn").addEventListener("click", () => {
      state.customQuestions = [];
      saveState();
      renderCustomList();
      renderHeaderAndHome();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
