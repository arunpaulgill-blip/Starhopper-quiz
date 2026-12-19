// Lightweight zero-dependency Supabase Auth + REST client for StarHopper
(function (global) {
  const SUPABASE_URL = "https://nsknbqvkfeetiiiforqw.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Wy1eosnJpVzCI91ptpu0fA_CoRsYoWC";
  const SESSION_KEY = "starhopper_supa_session_v1";

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (!session) localStorage.removeItem(SESSION_KEY);
      else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage errors
    }
  }

  function normalizeSession(data) {
    if (!data || !data.access_token) return null;
    const expiresIn = Number(data.expires_in || 3600);
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + expiresIn * 1000,
      user: data.user || null
    };
  }

  async function authRequest(path, body, accessToken) {
    const headers = {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    const res = await fetch(`${SUPABASE_URL}${path}`, {
      method: "POST",
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { message: text };
    }
    if (!res.ok) {
      throw new Error(json.error_description || json.msg || json.message || `Auth error (${res.status})`);
    }
    return json;
  }

  async function ensureValidSession() {
    let sess = loadSession();
    if (!sess || !sess.access_token) return null;
    if (sess.expires_at && Date.now() < sess.expires_at - 30000) {
      return sess;
    }
    if (!sess.refresh_token) {
      saveSession(null);
      return null;
    }
    try {
      const refreshed = await authRequest("/auth/v1/token?grant_type=refresh_token", {
        refresh_token: sess.refresh_token
      });
      const next = normalizeSession(refreshed);
      saveSession(next);
      return next;
    } catch {
      saveSession(null);
      return null;
    }
  }

  async function rest(path, options = {}) {
    const sess = await ensureValidSession();
    if (!sess) throw new Error("Not signed in");

    const headers = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${sess.access_token}`,
      "Content-Type": "application/json",
      ...(options.headers || {})
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    if (!res.ok) {
      const msg = (json && (json.message || json.hint || json.details)) || `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return json;
  }

  async function signIn(email, password) {
    const data = await authRequest("/auth/v1/token?grant_type=password", { email, password });
    const sess = normalizeSession(data);
    saveSession(sess);
    return sess;
  }

  async function signUp(email, password) {
    const redirectTo = `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, "auth.html")}`;
    const data = await authRequest("/auth/v1/signup", { email, password, options: { emailRedirectTo: redirectTo } });
    const sess = normalizeSession(data);
    if (sess) saveSession(sess);
    return { session: sess, needsEmailConfirm: !sess };
  }

  async function signOut() {
    const sess = loadSession();
    saveSession(null);
    if (sess && sess.access_token) {
      try {
        await authRequest("/auth/v1/logout", null, sess.access_token);
      } catch {
        // Ignore network errors on logout
      }
    }
  }

  async function fetchProfile() {
    const rows = await rest("starhopper_profiles?select=*&limit=1");
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  }

  async function upsertProfile(profile) {
    const sess = await ensureValidSession();
    if (!sess || !sess.user) return null;
    const payload = {
      user_id: sess.user.id,
      buddy: profile.buddy,
      buddy_name: profile.buddyName,
      stars: profile.stars,
      rounds_done: profile.roundsDone,
      math_rounds: profile.mathRounds,
      round_size: profile.roundSize,
      unlocked_stickers: profile.unlockedStickers,
      updated_at: new Date().toISOString()
    };
    const rows = await rest("starhopper_profiles?on_conflict=user_id", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: payload
    });
    return Array.isArray(rows) ? rows[0] : null;
  }

  async function fetchQuestions() {
    const rows = await rest("starhopper_questions?select=*&order=created_at.desc");
    return Array.isArray(rows) ? rows : [];
  }

  async function insertQuestion(q) {
    const sess = await ensureValidSession();
    if (!sess || !sess.user) return null;
    const rows = await rest("starhopper_questions", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: {
        user_id: sess.user.id,
        subject: q.subject,
        topic: q.topic || "School Chapter",
        question: q.question,
        options: q.options,
        answer: q.answer,
        hint: q.hint || "",
        explanation: q.explanation || ""
      }
    });
    return Array.isArray(rows) ? rows[0] : null;
  }

  async function deleteQuestion(id) {
    await rest(`starhopper_questions?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE"
    });
  }

  async function insertSession(entry) {
    const sess = await ensureValidSession();
    if (!sess || !sess.user) return null;
    const rows = await rest("starhopper_sessions", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: {
        user_id: sess.user.id,
        mode: entry.mode,
        subject_key: entry.subjectKey,
        label: entry.label,
        total_questions: entry.totalQuestions,
        first_try_wins: entry.firstTryWins,
        solved_with_clue: entry.solvedWithClue,
        stars_earned: entry.starsEarned
      }
    });
    return Array.isArray(rows) ? rows[0] : null;
  }

  async function fetchSessions(limit = 8) {
    const rows = await rest(`starhopper_sessions?select=*&order=completed_at.desc&limit=${limit}`);
    return Array.isArray(rows) ? rows : [];
  }

  async function fetchLearningCentre() {
    const memberships = await rest("starhopper_family_members?select=family_id&limit=1");
    if (!Array.isArray(memberships) || !memberships.length) return null;
    const familyId = memberships[0].family_id;
    const [students, weeks, plan, subjects, chapters, topics, lessons, performance, settings] = await Promise.all([
      rest("starhopper_students?select=id,name,grade,board,family_id&family_id=eq." + encodeURIComponent(familyId) + "&active=eq.true&limit=1"),
      rest("starhopper_learning_weeks?select=id,week_number,starts_on,ends_on,status,student_id&family_id=eq." + encodeURIComponent(familyId) + "&order=week_number"),
      rest("starhopper_weekly_plan?select=id,week_id,topic_id,day_of_week,activity_type,instructions,duration_minutes,scheduled_on,status,display_order&family_id=eq." + encodeURIComponent(familyId) + "&order=scheduled_on,display_order"),
      rest("starhopper_subjects?select=id,name,display_order&family_id=eq." + encodeURIComponent(familyId) + "&order=display_order"),
      rest("starhopper_chapters?select=id,subject_id,title,display_order&family_id=eq." + encodeURIComponent(familyId) + "&order=display_order"),
      rest("starhopper_topics?select=id,chapter_id,title,learning_objective,prerequisite_topic_id,display_order&family_id=eq." + encodeURIComponent(familyId) + "&order=display_order"),
      rest("starhopper_lessons?select=id,topic_id,title,learning_objective,explanation_en,explanation_hi,examples,vocabulary,oral_questions,independent_practice&family_id=eq." + encodeURIComponent(familyId) + "&order=created_at.desc"),
      rest("starhopper_topic_performance?select=id,topic_id,attempts,correct,needs_revision,mastery_level,current_difficulty,independent_correct_streak,consecutive_incorrect&family_id=eq." + encodeURIComponent(familyId)),
      rest("starhopper_learning_settings?select=official_start_date,exam_period_end,plan_paused&family_id=eq." + encodeURIComponent(familyId) + "&limit=1")
    ]);
    return {
      familyId,
      student: students?.[0] || null,
      weeks: Array.isArray(weeks) ? weeks : [],
      plan: Array.isArray(plan) ? plan : [],
      subjects: Array.isArray(subjects) ? subjects : [],
      chapters: Array.isArray(chapters) ? chapters : [],
      topics: Array.isArray(topics) ? topics : [],
      lessons: Array.isArray(lessons) ? lessons : [],
      performance: Array.isArray(performance) ? performance : [],
      settings: settings?.[0] || null
    };
  }

  async function fetchTopicQuestions(topicId) {
    const memberships = await rest("starhopper_family_members?select=family_id&limit=1");
    if (!Array.isArray(memberships) || !memberships.length) return [];
    const familyId = encodeURIComponent(memberships[0].family_id);
    const rows = await rest("starhopper_question_bank?select=id,topic_id,question_type,prompt,options,expected_answer,hint,explanation,difficulty,active&family_id=eq." + familyId + "&topic_id=eq." + encodeURIComponent(topicId) + "&active=eq.true&order=difficulty,created_at");
    return Array.isArray(rows) ? rows : [];
  }

  // Multiple-choice questions from the family's uploaded lessons, with the subject name,
  // so the Quiz Buddy can mix them into subject rounds.
  async function fetchLessonQuizQuestions() {
    const rows = await rest("starhopper_question_bank?select=id,question_type,prompt,options,expected_answer,hint,explanation,difficulty,topic:starhopper_topics(title,chapter:starhopper_chapters(subject:starhopper_subjects(name)))&active=eq.true&question_type=in.(multiple_choice,mcq)");
    return Array.isArray(rows) ? rows : [];
  }

  async function completeLearningActivity(planItemId, childReflection = "") {
    return rest("rpc/starhopper_complete_activity", {
      method: "POST",
      body: { p_plan_item_id: planItemId, p_child_reflection: childReflection }
    });
  }

  async function recordTopicAttempt(attempt) {
    return rest("rpc/starhopper_record_topic_attempt", {
      method: "POST",
      body: {
        p_family_id: attempt.familyId,
        p_student_id: attempt.studentId,
        p_topic_id: attempt.topicId,
        p_question_id: attempt.questionId,
        p_is_correct: Boolean(attempt.isCorrect),
        p_hint_used: Boolean(attempt.hintUsed)
      }
    });
  }

  async function fetchStudentPapers(studentId) {
    const memberships = await rest("starhopper_family_members?select=family_id&limit=1");
    if (!Array.isArray(memberships) || !memberships.length) return [];
    const familyId = encodeURIComponent(memberships[0].family_id);
    const rows = await rest("starhopper_weekly_materials?select=id,week_id,title,storage_path,created_at,material_type&family_id=eq." + familyId + "&student_id=eq." + encodeURIComponent(studentId) + "&material_type=in.(question_paper,worksheet)&order=created_at.desc");
    return Array.isArray(rows) ? rows : [];
  }

  async function studentPaperUrl(material) {
    const buckets = { question_paper:"starhopper-question-papers", worksheet:"starhopper-worksheets" };
    const bucket = buckets[material?.material_type];
    if (!bucket || !material?.storage_path) throw new Error("This student paper is unavailable.");
    const session = await ensureValidSession();
    const response = await fetch(SUPABASE_URL + "/storage/v1/object/sign/" + bucket + "/" + material.storage_path, {
      method:"POST",
      headers:{ apikey:SUPABASE_PUBLISHABLE_KEY, Authorization:"Bearer " + session.access_token, "Content-Type":"application/json" },
      body:JSON.stringify({ expiresIn:3600 })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Could not open this paper.");
    return SUPABASE_URL + "/storage/v1" + data.signedURL;
  }

  global.SupaSync = {
    getCurrentSession: ensureValidSession,
    getCachedSession: loadSession,
    signIn,
    signUp,
    signOut,
    fetchProfile,
    upsertProfile,
    fetchQuestions,
    insertQuestion,
    deleteQuestion,
    insertSession,
    fetchSessions,
    fetchLearningCentre,
    fetchTopicQuestions,
    fetchLessonQuizQuestions,
    completeLearningActivity,
    recordTopicAttempt,
    fetchStudentPapers,
    studentPaperUrl
  };
})(window);

