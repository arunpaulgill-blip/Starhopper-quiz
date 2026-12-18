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
    const redirectTo = `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, "auth.html")}`;\n    const data = await authRequest("/auth/v1/signup", { email, password, options: { emailRedirectTo: redirectTo } });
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
    fetchSessions
  };
})(window);
