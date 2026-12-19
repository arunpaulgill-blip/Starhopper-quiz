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

  // --- Question rotation ---
  // Remember which questions were shown recently (per subject) so each round
  // starts with ones she hasn't seen for a while.
  const RECENT_KEY = "starhopper_recent_quiz_v1";
  let lessonQuizQuestions = [];
  const SUBJECT_KEYS = { english: "english", hindi: "hindi", marathi: "marathi", science: "science", "evs / social studies": "evssst", evs: "evssst", "social studies": "evssst" };

  function loadRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "{}"); } catch { return {}; }
  }
  function rememberShown(key, questions) {
    const all = loadRecent();
    const texts = questions.map((q) => q.question);
    all[key] = [...texts, ...(all[key] || []).filter((t) => !texts.includes(t))].slice(0, 60);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(all)); } catch {}
  }
  function freshestFirst(key, pool, count) {
    const recent = loadRecent()[key] || [];
    const rank = (q) => { const i = recent.indexOf(q.question); return i < 0 ? 1e9 : i; };
    // Unseen questions first (in random order), then the ones seen longest ago.
    const ordered = shuffle(pool).sort((x, y) => rank(y) - rank(x));
    return ordered.slice(0, count);
  }
  function toQuizQuestion(row) {
    const options = Array.isArray(row.options) ? row.options.map(String) : [];
    const answer = options.findIndex((o) => o.trim().toLowerCase() === String(row.expected_answer || "").trim().toLowerCase());
    if (options.length < 2 || answer < 0) return null;
    const order = shuffle(options.map((text, i) => ({ text, correct: i === answer })));
    return {
      fromLesson: true,
      subject: SUBJECT_KEYS[String(row.topic?.chapter?.subject?.name || "").toLowerCase()] || null,
      topic: row.topic?.title || "From your lessons",
      question: row.prompt,
      options: order.map((o) => o.text),
      answer: order.findIndex((o) => o.correct),
      hint: row.hint || "",
      explanation: row.explanation || ""
    };
  }
  async function loadLessonQuizQuestions() {
    if (!window.SupaSync || !window.SupaSync.fetchLessonQuizQuestions) return;
    try {
      const rows = await window.SupaSync.fetchLessonQuizQuestions();
      lessonQuizQuestions = rows.map(toQuizQuestion).filter((q) => q && q.subject);
    } catch (err) {
      console.warn("StarHopper could not load lesson questions:", err);
    }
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
        questions = freshestFirst("custom", state.customQuestions, state.roundSize);
      } else {
        const bank = (window.QUIZ_BANK[key] || []).slice();
        const customForSubj = state.customQuestions.filter((q) => q.subject === key);
        const fromLessons = lessonQuizQuestions.filter((q) => q.subject === key);
        questions = freshestFirst(key, [...fromLessons, ...customForSubj, ...bank], state.roundSize);
      }
    }

    if (mode !== "math") rememberShown(key, questions);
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
    const mathLevel = currentRound.mode === "math" ? Number(currentRound.key) : 0;
    const allFirstTry = currentRound.firstTryWins === currentRound.questions.length;
    const levelTip = mathLevel && mathLevel < 3 && allFirstTry ? ` You got every one first try. Ready to try Math Level ${mathLevel + 1}?`
      : mathLevel === 3 && allFirstTry ? " You got every one first try. Try the daily warm-up in the Learning Centre for even harder steps." : "";
    $("summarySubtitle").textContent = `${state.buddyName} is proud of how calmly you solved ${currentRound.label}!${levelTip}`;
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

    // Sync round + profile to Supabase in background if signed in
    syncRoundToCloud(earnedStars);
  }

  // --- Supabase Cloud Sync Helpers ---
  function setCloudAlerts(errMsg, okMsg) {
    const errEl = $("cloudAuthError");
    const okEl = $("cloudAuthSuccess");
    if (errEl) {
      errEl.textContent = errMsg || "";
      errEl.classList.toggle("hidden", !errMsg);
    }
    if (okEl) {
      okEl.textContent = okMsg || "";
      okEl.classList.toggle("hidden", !okMsg);
    }
  }

  function updateCloudButton(sess) {
    const btn = $("cloudBtn");
    if (!btn) return;
    if (sess && sess.user) {
      btn.textContent = "☁️ Connected";
      btn.title = "Family account connected. Click to view cloud sync status.";
      btn.classList.add("cloud-on");
    } else {
      btn.textContent = "☁️ Cloud Sync";
      btn.title = "Sync Stars & Questions with Supabase";
      btn.classList.remove("cloud-on");
    }
  }

  async function renderCloudModalState() {
    if (!window.SupaSync) return;
    setCloudAlerts("", "");
    const sess = await window.SupaSync.getCurrentSession();
    updateCloudButton(sess);

    const isSignedIn = Boolean(sess && sess.user);
    $("cloudAuthForm").classList.toggle("hidden", isSignedIn);
    $("cloudConnectedPanel").classList.toggle("hidden", !isSignedIn);

    if (isSignedIn) {
      $("cloudUserEmail").textContent = sess.user.email || "Family Account";
      await renderCloudSessions();
    }
  }

  async function renderCloudSessions() {
    const list = $("cloudSessionsList");
    if (!list) return;
    list.innerHTML = "<p class='modal-tip'>Loading recent practice rounds...</p>";
    try {
      const rows = await window.SupaSync.fetchSessions(8);
      list.innerHTML = "";
      if (!rows.length) {
        const p = document.createElement("p");
        p.className = "modal-tip";
        p.textContent = "No synced rounds yet — finish one 5-minute round to see it here!";
        list.appendChild(p);
        return;
      }
      rows.forEach((r) => {
        const row = document.createElement("div");
        row.className = "custom-item";
        const left = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = `${r.label} `;
        const detail = document.createElement("span");
        detail.textContent = `• ${r.first_try_wins} first-try, ${r.solved_with_clue} with clue (+${r.stars_earned} ⭐)`;
        left.append(strong, detail);

        const dateEl = document.createElement("span");
        dateEl.className = "section-tag";
        dateEl.textContent = new Date(r.completed_at).toLocaleDateString();

        row.append(left, dateEl);
        list.appendChild(row);
      });
    } catch (err) {
      list.innerHTML = "";
      const p = document.createElement("p");
      p.className = "modal-tip";
      p.textContent = "Could not load sessions: " + err.message;
      list.appendChild(p);
    }
  }

  async function syncAllWithCloud() {
    if (!window.SupaSync) return;
    const sess = await window.SupaSync.getCurrentSession();
    updateCloudButton(sess);
    if (!sess) return;

    try {
      const remoteProfile = await window.SupaSync.fetchProfile();
      if (remoteProfile) {
        state.stars = Math.max(state.stars, remoteProfile.stars || 0);
        state.roundsDone = Math.max(state.roundsDone, remoteProfile.rounds_done || 0);
        state.mathRounds = Math.max(state.mathRounds, remoteProfile.math_rounds || 0);
        state.buddy = remoteProfile.buddy || state.buddy;
        state.buddyName = remoteProfile.buddy_name || state.buddyName;
        state.roundSize = remoteProfile.round_size || state.roundSize;
        const mergedStickers = new Set([
          ...state.unlockedStickers,
          ...(Array.isArray(remoteProfile.unlocked_stickers) ? remoteProfile.unlocked_stickers : [])
        ]);
        state.unlockedStickers = Array.from(mergedStickers);
      }
      await window.SupaSync.upsertProfile(state);

      // Push any local-only custom questions up, then pull canonical cloud list
      for (const q of state.customQuestions) {
        if (!q.id) {
          const inserted = await window.SupaSync.insertQuestion(q);
          if (inserted && inserted.id) q.id = inserted.id;
        }
      }
      const cloudQs = await window.SupaSync.fetchQuestions();
      state.customQuestions = cloudQs.map((q) => ({
        id: q.id,
        subject: q.subject,
        topic: q.topic,
        question: q.question,
        options: q.options,
        answer: q.answer,
        hint: q.hint,
        explanation: q.explanation
      }));

      await loadLessonQuizQuestions();
      saveState();
      renderHeaderAndHome();
      if (!$("parentModal").classList.contains("hidden")) renderCustomList();
      return true;
    } catch (err) {
      console.error("StarHopper cloud sync failed:", err);
      throw err;
    }
  }

  async function syncRoundToCloud(earnedStars) {
    if (!window.SupaSync) return;
    const sess = await window.SupaSync.getCurrentSession();
    if (!sess) return;
    try {
      await window.SupaSync.upsertProfile(state);
      await window.SupaSync.insertSession({
        mode: currentRound.mode,
        subjectKey: String(currentRound.key),
        label: currentRound.label,
        totalQuestions: currentRound.questions.length,
        firstTryWins: currentRound.firstTryWins,
        solvedWithClue: currentRound.solvedWithClue,
        starsEarned: earnedStars
      });
    } catch (err) {
      // Keep local progress safe; report the failure for debugging.
      console.warn("StarHopper could not sync this practice round:", err);
    }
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
      delBtn.addEventListener("click", async () => {
        const removed = state.customQuestions.splice(idx, 1)[0];
        saveState();
        renderCustomList();
        renderHeaderAndHome();
        if (removed && removed.id && window.SupaSync) {
          const sess = await window.SupaSync.getCurrentSession();
          if (sess) {
            window.SupaSync.deleteQuestion(removed.id).catch(() => {});
          }
        }
      });

      row.append(info, delBtn);
      list.appendChild(row);
    });
  }

  function openModal(id) {
    if (id === "tablesModal") renderTablesHelper(2);
    if (id === "parentModal") renderCustomList();
    if (id === "cloudModal") renderCloudModalState();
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
    $("cloudBtn").addEventListener("click", () => openModal("cloudModal"));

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
        if (window.SupaSync) window.SupaSync.upsertProfile(state).catch(() => {});
      });
    });

    document.querySelectorAll("#roundSizeControl .seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roundSize = Number(btn.dataset.size);
        saveState();
        renderHeaderAndHome();
        if (window.SupaSync) window.SupaSync.upsertProfile(state).catch(() => {});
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

    $("customForm").addEventListener("submit", async (e) => {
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

      const newQ = {
        subject,
        topic,
        question,
        options,
        answer,
        hint: hint || "Take a calm guess from what you read in class!",
        explanation: `The correct answer is "${options[answer]}".`
      };

      state.customQuestions.unshift(newQ);
      saveState();
      $("customForm").reset();
      renderCustomList();
      renderHeaderAndHome();

      if (window.SupaSync) {
        try {
          const sess = await window.SupaSync.getCurrentSession();
          if (sess) {
            const inserted = await window.SupaSync.insertQuestion(newQ);
            if (inserted && inserted.id) {
              newQ.id = inserted.id;
              saveState();
            }
          }
        } catch {
          // Keeps local copy if offline
        }
      }
    });

    $("clearCustomBtn").addEventListener("click", async () => {
      const toDelete = state.customQuestions.filter((q) => q.id).map((q) => q.id);
      state.customQuestions = [];
      saveState();
      renderCustomList();
      renderHeaderAndHome();
      if (toDelete.length && window.SupaSync) {
        const sess = await window.SupaSync.getCurrentSession();
        if (sess) {
          Promise.all(toDelete.map((id) => window.SupaSync.deleteQuestion(id))).catch(() => {});
        }
      }
    });

    // Cloud Sync Modal Events
    $("cloudAuthForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setCloudAlerts("", "");
      const email = $("cloudEmail").value.trim();
      const password = $("cloudPassword").value;
      const button = $("cloudSignInBtn");
      let signedIn = false;
      button.disabled = true;
      button.textContent = "Signing in…";
      try {
        const sess = await window.SupaSync.signIn(email, password);
        signedIn = Boolean(sess && sess.user);
        updateCloudButton(sess);
        $("cloudUserEmail").textContent = sess?.user?.email || email;
        $("cloudPassword").value = "";
        $("cloudAuthForm").classList.add("hidden");
        $("cloudConnectedPanel").classList.remove("hidden");
        setCloudAlerts("", "Signed in. Syncing your family data…");

        const synced = await syncAllWithCloud();
        if (!synced) throw new Error("Please sign in again to sync this family account.");
        await renderCloudSessions();
        setCloudAlerts("", "Signed in and synced. This window will close shortly.");
        window.setTimeout(() => closeModal("cloudModal"), 1800);
      } catch (err) {
        if (signedIn) {
          setCloudAlerts("Signed in, but cloud sync failed: " + (err.message || "Please try again.") + " Your account remains connected. Use Sync Now to retry.", "");
        } else {
          setCloudAlerts(err.message || "Could not sign in. Please check your email and password.", "");
        }
      } finally {
        button.disabled = false;
        button.textContent = "Sign In";
      }
    });

    $("cloudSignUpBtn").addEventListener("click", async () => {
      setCloudAlerts("", "");
      const email = $("cloudEmail").value.trim();
      const password = $("cloudPassword").value;
      if (!email || password.length < 6) {
        setCloudAlerts("Please enter a valid email and a password of at least 6 characters.", "");
        return;
      }
      try {
        const res = await window.SupaSync.signUp(email, password);
        if (res.needsEmailConfirm) {
          setCloudAlerts("", "Account created! Please check your email to confirm, then click Sign In.");
        } else {
          await syncAllWithCloud();
          await renderCloudModalState();
          setCloudAlerts("", "Family account created and synced!");
        }
      } catch (err) {
        setCloudAlerts(err.message, "");
      }
    });

    $("cloudSyncNowBtn").addEventListener("click", async () => {
      setCloudAlerts("", "");
      try {
        const synced = await syncAllWithCloud();
        if (!synced) throw new Error("Please sign in again to sync this family account.");
        await renderCloudSessions();
        setCloudAlerts("", "Synced latest stars and questions. Practice history refreshed.");
      } catch (err) {
        setCloudAlerts("Sync failed: " + err.message + ". Your practice is still saved on this device.", "");
      }
    });

    $("cloudSignOutBtn").addEventListener("click", async () => {
      await window.SupaSync.signOut();
      await renderCloudModalState();
    });

    // Hydrate from Supabase on startup if already signed in.
    // A cloud failure must not interrupt offline practice.
    syncAllWithCloud().catch((err) => {
      console.warn("StarHopper could not refresh cloud data on startup:", err);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
  if (window.location.hash === "#cloud") {
    document.addEventListener("DOMContentLoaded", () => $("cloudBtn")?.click(), { once: true });
  }
})();

