import { nextAdaptiveState } from "./learningRules.mjs";
import { lessonItems } from "./lessonFormat.mjs";

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c]));
const dateLabel = (value) => new Date(value + "T12:00:00").toLocaleDateString(undefined, { weekday:"long", day:"numeric", month:"short" });
let model = null;
let currentActivity = null;
let currentPractice = null;
let warmup = null;

function showMessage(message, help = false) {
  $("learningStatus").textContent = message;
  $("learningStatus").classList.remove("hidden");
  $("signInHelp").classList.toggle("hidden", !help);
  $("learningContent").classList.add("hidden");
}

async function init() {
  try {
    const session = await window.SupaSync.getCurrentSession();
    if (!session) return showMessage("Sign in to the family account to open the learning plan.", true);
    model = await window.SupaSync.fetchLearningCentre();
    if (!model?.student) return showMessage("This family account does not have a linked student yet. Open the Parent Centre to finish setup.");
    model.papers = await window.SupaSync.fetchStudentPapers(model.student.id);
    $("learningStatus").classList.add("hidden");
    $("learningContent").classList.remove("hidden");
    render();
  } catch (error) {
    showMessage(error.message || "The learning plan could not be loaded. Please try again.");
  }
}

function currentWeek() {
  return model.weeks.find((week) => week.status !== "approved") || model.weeks.at(-1) || null;
}

function activityStatus(item) {
  if (item.status === "completed") return "completed";
  if (item.status === "missed") return "missed";
  if (model.settings?.plan_paused) return "pending";
  if (item.scheduled_on && item.scheduled_on < localDate()) return "missed";
  return "pending";
}

function localDate() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}

function render() {
  const week = currentWeek();
  const calendarSaved = Boolean(model.settings?.official_start_date);
  $("studentName").textContent = model.student.name;
  $("weekLabel").textContent = week ? `Week ${week.week_number}` : (calendarSaved ? "Week 1 pending" : "Not started");
  $("planState").textContent = model.settings?.plan_paused ? "Paused" : (week?.status || (calendarSaved ? "Calendar set · Week 1 pending" : "Waiting for the parent"));
  const planItems = model.plan.filter((item) => !week || item.week_id === week.id);
  let emptyMessage = "No activities are scheduled yet. Ask your parent to choose the start date and add a lesson from the textbook.";
  if (!week && calendarSaved) {
    emptyMessage = model.topics.length
      ? "Your study dates are saved. Your parent still needs to create Week 1 in the Parent Centre."
      : "Your study dates are saved. Your parent needs to add a textbook chapter and topic, then create Week 1 in the Parent Centre.";
  }
  $("activityList").innerHTML = planItems.length
    ? planItems.sort((a,b) => String(a.scheduled_on || "").localeCompare(String(b.scheduled_on || ""))).map(renderActivity).join("")
    : '<article class="activity-card"><b>No activities are scheduled yet.</b><span class="muted">' + esc(emptyMessage) + '</span></article>';
  document.querySelectorAll("[data-start]").forEach((button) => button.addEventListener("click", () => startActivity(button.dataset.start)));
  renderPapers();
}

function renderPapers() {
  const papers = model.papers || [];
  $("studentPaperList").innerHTML = papers.length
    ? papers.map((paper) => {
      const week = model.weeks.find((x) => x.id === paper.week_id);
      const label = paper.material_type === "worksheet" ? "Worksheet" : "Question paper";
      return '<article class="activity-card"><div class="activity-top"><div><h3>' + esc(label) + '</h3><div class="activity-meta">' + esc(paper.title) + (week ? ' · Week ' + week.week_number : '') + ' · ' + dateLabel(paper.created_at.slice(0,10)) + '</div></div><button data-paper="' + esc(paper.id) + '">Open paper</button></div></article>';
    }).join("")
    : '<article class="activity-card"><span class="muted">No papers have been added yet.</span></article>';
  document.querySelectorAll("[data-paper]").forEach((button) => button.addEventListener("click", async () => {
    const paper = papers.find((x) => x.id === button.dataset.paper);
    if (!paper) return;
    button.disabled = true;
    try {
      const url = await window.SupaSync.studentPaperUrl(paper);
      button.outerHTML = '<a class="button" target="_blank" rel="noopener" href="' + esc(url) + '">Open paper</a>';
    } catch (error) {
      button.disabled = false;
      button.textContent = error.message || "Could not open paper";
    }
  }));
}

function renderActivity(item) {
  const status = activityStatus(item);
  const topic = model.topics.find((x) => x.id === item.topic_id);
  const title = item.activity_type === "math_warmup" ? "Maths warm-up" : (topic?.title || "Learning activity");
  const label = item.activity_type.replaceAll("_", " ");
  const disabled = model.settings?.plan_paused || status === "completed";
  return `<article class="activity-card">
    <div class="activity-top"><div><h2>${esc(title)}</h2><div class="activity-meta">${item.scheduled_on ? dateLabel(item.scheduled_on) : "Date to be set"} · ${esc(label)} · ${Number(item.duration_minutes || 20)} minutes</div></div><span class="status ${status}">${status}</span></div>
    <p class="muted">${esc(item.instructions || (item.activity_type === "math_warmup" ? "Mental maths and number sense. Work calmly through the four operations." : "Read the lesson, talk about it, then try the short practice."))}</p>
    <div class="actions"><button data-start="${item.id}" ${disabled ? "disabled" : ""}>${item.activity_type === "math_warmup" ? "Start warm-up" : "Open lesson"}</button></div>
  </article>`;
}

async function startActivity(id) {
  currentActivity = model.plan.find((x) => x.id === id);
  if (!currentActivity) return;
  if (currentActivity.activity_type === "math_warmup") return startWarmup();
  const lesson = model.lessons.find((x) => x.topic_id === currentActivity.topic_id);
  if (!lesson) {
    $("lessonPanel").innerHTML = '<h2>Lesson coming soon</h2><p>The parent can add this lesson using the uploaded textbook pages.</p>';
    $("lessonPanel").classList.remove("hidden");
    return;
  }
  renderLesson(lesson, currentActivity);
}

function list(values, fallback = "Not added yet.") {
  // Students see questions only; answers stay in the parent guide.
  const items = lessonItems(values, { showAnswers: false });
  return items.length ? `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="muted">${fallback}</p>`;
}

function renderLesson(lesson, activity) {
  const topic = model.topics.find((x) => x.id === activity.topic_id);
  const revision = model.performance.find((x) => x.topic_id === activity.topic_id)?.needs_revision;
  const prerequisite = topic?.prerequisite_topic_id && model.topics.find((x) => x.id === topic.prerequisite_topic_id);
  const revisionNote = revision && prerequisite
    ? `<p class="notice">Let’s revisit an earlier idea first: ${esc(prerequisite.title)}. You can take this one small step at a time.</p>`
    : "";
  $("lessonPanel").innerHTML = `
    <h2>${esc(lesson.title)}</h2>
    ${revisionNote}
    <section class="lesson-section"><h3>What you will learn</h3><p>${esc(lesson.learning_objective || topic?.learning_objective || "Understand this lesson in your own words.")}</p></section>
    <section class="lesson-section"><h3>English</h3><p>${esc(lesson.explanation_en)}</p></section>
    <section class="lesson-section"><h3>Hindi · ghar jaisi simple baat</h3><p lang="hi">${esc(lesson.explanation_hi)}</p></section>
    <section class="lesson-section"><h3>Important words</h3>${list(lesson.vocabulary)}</section>
    <section class="lesson-section"><h3>Let’s look at examples</h3>${list(lesson.examples)}</section>
    <section class="lesson-section"><h3>Talk it through</h3>${list(lesson.oral_questions)}</section>
    <section class="lesson-section"><h3>Try it on your own</h3><p>${esc(lesson.independent_practice || "Explain the idea in one or two sentences, then write it in your own words.")}</p></section>
    <div class="actions"><button class="secondary" id="startTopicPractice">Practise with questions from your parent</button><button id="completeLesson">Mark lesson complete</button></div>
    <p class="muted">Take your time. A hint is here if you need one.</p>`;
  $("lessonPanel").classList.remove("hidden");
  $("practicePanel").classList.add("hidden");
  $("completeLesson").addEventListener("click", () => completeActivity(activity, "Lesson read and discussed."));
  $("startTopicPractice").addEventListener("click", () => startTopicPractice(activity.topic_id));
  $("lessonPanel").scrollIntoView({ behavior:"smooth", block:"start" });
}

async function completeActivity(activity, reflection = "") {
  try {
    await window.SupaSync.completeLearningActivity(activity.id, reflection);
    model = await window.SupaSync.fetchLearningCentre();
    $("lessonPanel").classList.add("hidden");
    $("practicePanel").classList.add("hidden");
    currentActivity = null;
    render();
  } catch (error) {
    window.alert(error.message || "Could not save progress. Please try again.");
  }
}

function getWarmupState() {
  try { return JSON.parse(localStorage.getItem("starhopper_warmup_state") || "{}"); } catch { return {}; }
}
function saveWarmupState(value) {
  try { localStorage.setItem("starhopper_warmup_state", JSON.stringify(value)); } catch {}
}
function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function makeMathQuestion(level) {
  const operations = level === 1 ? ["addition","subtraction"] : level === 2 ? ["addition","subtraction","multiplication","division"] : ["addition","subtraction","multiplication","division"];
  const operation = operations[randomInt(0, operations.length - 1)];
  let a, b, answer, prompt, hint;
  if (operation === "addition") {
    a = level === 1 ? randomInt(2, 20) : randomInt(12, level === 2 ? 99 : 300);
    b = level === 1 ? randomInt(1, 9) : randomInt(5, level === 2 ? 80 : 200);
    answer = a + b; prompt = `${a} + ${b} = ?`; hint = `Start at ${a} and count on ${b}.`;
  } else if (operation === "subtraction") {
    a = level === 1 ? randomInt(8, 20) : randomInt(20, level === 2 ? 99 : 300);
    b = level === 1 ? randomInt(1, Math.min(a, 9)) : randomInt(5, Math.min(a, level === 2 ? 80 : 200));
    answer = a - b; prompt = `${a} − ${b} = ?`; hint = `Take away ${b} from ${a}, one step at a time.`;
  } else if (operation === "multiplication") {
    const table = level === 2 ? randomInt(2, 5) : randomInt(2, 9);
    b = randomInt(2, 10); answer = table * b; prompt = `${table} × ${b} = ?`; hint = `Count in ${table}s or split ${b} into smaller groups.`;
  } else {
    b = level === 2 ? [2,5,10][randomInt(0,2)] : randomInt(2,9);
    answer = randomInt(2,10); a = b * answer; prompt = `${a} ÷ ${b} = ?`; hint = `Share ${a} into ${b} equal groups.`;
  }
  return { prompt, answer:String(answer), hint, operation };
}

function startWarmup() {
  warmup = { state: getWarmupState(), question: null, number: 1, wrongCount: 0, hintUsed: false };
  renderWarmupQuestion();
}

function renderWarmupQuestion(message = "") {
  const level = Math.min(3, Math.max(1, Number(warmup.state.difficulty) || 1));
  warmup.question ||= makeMathQuestion(level);
  $("practicePanel").innerHTML = `<h2>Maths warm-up · Easy step ${level}</h2>
    <p>Question ${warmup.number} of 5. No timer. Think it through at your pace.</p>
    <div class="practice-question"><strong>${esc(warmup.question.prompt)}</strong></div>
    <div class="answer-row"><input id="warmupAnswer" inputmode="numeric" aria-label="Your answer" autocomplete="off"><button id="submitWarmup">Check answer</button></div>
    <p id="warmupFeedback" class="notice">${esc(message || "You can ask for a hint any time.")}</p>
    <div class="actions"><button class="secondary" id="warmupHint">Show a hint</button></div>`;
  $("practicePanel").classList.remove("hidden");
  $("submitWarmup").addEventListener("click", submitWarmup);
  $("warmupAnswer").addEventListener("keydown", (event) => { if (event.key === "Enter") submitWarmup(); });
  $("warmupHint").addEventListener("click", () => { warmup.hintUsed = true; $("warmupFeedback").textContent = warmup.question.hint; });
  $("practicePanel").scrollIntoView({ behavior:"smooth", block:"start" });
}

async function submitWarmup() {
  const answer = $("warmupAnswer").value.trim();
  if (!answer) return;
  const correct = answer === warmup.question.answer;
  if (!correct) {
    warmup.wrongCount += 1;
    if (warmup.wrongCount === 1) {
      const firstMiss = nextAdaptiveState(warmup.state, false, false);
      warmup.state = { difficulty:firstMiss.difficulty, correctStreak:firstMiss.correctStreak, incorrectStreak:firstMiss.incorrectStreak, needsRevision:firstMiss.needsRevision };
      warmup.hintUsed = true;
      $("warmupFeedback").textContent = "That’s okay. Here’s a hint: " + warmup.question.hint + " Try this one again.";
      return;
    }
  }
  const adaptive = nextAdaptiveState(warmup.state, correct, warmup.hintUsed);
  warmup.state = { difficulty:adaptive.difficulty, correctStreak:adaptive.correctStreak, incorrectStreak:adaptive.incorrectStreak, needsRevision:adaptive.needsRevision };
  saveWarmupState(warmup.state);
  if (correct) {
    warmup.number += 1;
    warmup.wrongCount = 0;
    warmup.hintUsed = false;
    if (warmup.number > 5) {
      const oldActivity = currentActivity;
      $("practicePanel").innerHTML = `<h2>Warm-up finished</h2><p>You worked through five questions. Take a breath, then tell a parent one thing that helped.</p><div class="actions"><button id="finishWarmup">Mark warm-up complete</button></div>`;
      $("finishWarmup").addEventListener("click", () => completeActivity(oldActivity, "Finished five calm mental maths questions."));
      return;
    }
    warmup.question = null;
    const text = adaptive.action === "move_up" ? "You solved two without a hint. Let’s try one step up." : adaptive.action === "correct_with_hint" ? "You worked it out with a hint. That helps you learn; we’ll keep practising at this step." : "Nice thinking. Let’s try another.";
    return renderWarmupQuestion(text);
  }
  warmup.wrongCount = 0;
  warmup.hintUsed = false;
  const text = adaptive.action === "move_down" || adaptive.action === "review_prerequisite" ? "Let’s make the next one a little simpler. We can take small steps." : "That’s okay. Let’s try a smaller step together.";
  warmup.question = null;
  renderWarmupQuestion(text);
}

async function startTopicPractice(topicId) {
  try {
    const performance = model.performance.find((x) => x.topic_id === topicId) || {};
    let difficulty = Number(performance.current_difficulty) || 1;
    let questions = await window.SupaSync.fetchTopicQuestions(topicId);
    questions = questions.filter((q) => q.active);
    const question = questions.find((q) => Number(q.difficulty) === difficulty)
      || questions.filter((q) => Number(q.difficulty) < difficulty).at(-1)
      || questions.find((q) => Number(q.difficulty) === 1);
    if (!question) {
      $("practicePanel").innerHTML = '<h2>Practice together</h2><p>Your parent can add a few questions from the textbook before you practise them here.</p>';
      $("practicePanel").classList.remove("hidden");
      return;
    }
    currentPractice = { topicId, difficulty, questions, index:Math.max(0,questions.indexOf(question)), wrongCount:0, hintUsed:false };
    renderTopicQuestion();
  } catch (error) {
    $("practicePanel").innerHTML = `<p class="notice">${esc(error.message)}</p>`;
    $("practicePanel").classList.remove("hidden");
  }
}

function renderTopicQuestion(message = "") {
  const practice = currentPractice;
  const question = practice.questions[practice.index];
  const options = Array.isArray(question.options) ? question.options : [];
  const input = ["multiple_choice","mcq"].includes(String(question.question_type || "").toLowerCase()) && options.length
    ? `<div class="actions">${options.map((option, i) => `<button class="secondary" data-answer="${esc(option)}">${String.fromCharCode(65+i)}. ${esc(option)}</button>`).join("")}</div>`
    : '<div class="answer-row"><input id="topicAnswer" aria-label="Your answer" autocomplete="off"><button id="submitTopicAnswer">Check answer</button></div>';
  $("practicePanel").innerHTML = `<h2>Try one question</h2><p>Easy step ${practice.difficulty}. Take your time; a hint is fine.</p>
    <div class="practice-question"><strong>${esc(question.prompt)}</strong>${input}</div>
    <p id="topicFeedback" class="notice">${esc(message || "Work it out in your head or on paper.")}</p>
    <div class="actions"><button id="topicHint" class="secondary">Show a hint</button></div>`;
  $("practicePanel").classList.remove("hidden");
  $("topicHint").addEventListener("click", () => { practice.hintUsed = true; $("topicFeedback").textContent = question.hint || question.explanation || "Look at the question one smaller step at a time."; });
  document.querySelectorAll("[data-answer]").forEach((button) => button.addEventListener("click", () => submitTopicAnswer(button.dataset.answer)));
  if ($("submitTopicAnswer")) $("submitTopicAnswer").addEventListener("click", () => submitTopicAnswer($("topicAnswer").value));
}

async function submitTopicAnswer(value) {
  const practice = currentPractice;
  if (!practice) return;
  const question = practice.questions[practice.index];
  const correct = String(value || "").trim().toLocaleLowerCase() === String(question.expected_answer || "").trim().toLocaleLowerCase();
  try {
    const result = await window.SupaSync.recordTopicAttempt({
      familyId:model.familyId,studentId:model.student.id,topicId:practice.topicId,
      questionId:question.id,isCorrect:correct,hintUsed:practice.hintUsed
    });
    const previousDifficulty = practice.difficulty;
    if (!correct) {
      practice.wrongCount += 1;
      model = await window.SupaSync.fetchLearningCentre();
      if (practice.wrongCount === 1) {
        practice.hintUsed = true;
        const hint = question.hint || question.explanation || "Look for one clue in the question.";
        $("topicFeedback").textContent = "That’s okay. " + hint + " Try this one again when you’re ready.";
        return;
      }
    }
    if (correct) {
      currentPractice = null;
      const newDifficulty = Number(result?.difficulty || previousDifficulty);
      const message = newDifficulty > previousDifficulty ? "Two independent answers correct. Moving up one gentle step."
        : practice.hintUsed ? "You got it with a hint. That is learning; this answer won’t count as independent mastery."
        : "Good thinking. Keep practising at this step.";
      $("practicePanel").innerHTML = `<h2>${correct ? "You worked it out" : "Let’s take a smaller step"}</h2><p class="notice">${esc(message)}</p>`;
      model = await window.SupaSync.fetchLearningCentre();
      return;
    }
    practice.difficulty = Number(result?.difficulty || Math.max(1,practice.difficulty-1));
    const topic = model.topics.find((x) => x.id === practice.topicId);
    const prerequisite = topic?.prerequisite_topic_id && model.topics.find((x) => x.id === topic.prerequisite_topic_id);
    if (result?.needsRevision && prerequisite) {
      const priorLesson = model.lessons.find((x) => x.topic_id === prerequisite.id);
      $("practicePanel").innerHTML = `<h2>Let’s take a smaller step</h2><p class="notice">This can wait. Try the earlier topic, ${esc(prerequisite.title)}, with a parent, then return when it feels clearer.</p>${priorLesson ? `<button id="openPrerequisite">Open earlier lesson</button>` : ""}`;
      if (priorLesson) $("openPrerequisite").addEventListener("click", () => renderLesson(priorLesson,{...currentActivity,topic_id:prerequisite.id}));
      model = await window.SupaSync.fetchLearningCentre();
      return;
    }
    practice.wrongCount = 0;
    practice.hintUsed = false;
    const nextIndex = practice.questions.findIndex((q,i)=>i!==practice.index&&Number(q.difficulty)===practice.difficulty);
    const fallbackIndex = practice.questions.findIndex((q)=>Number(q.difficulty)<=practice.difficulty);
    if(nextIndex<0&&fallbackIndex<0){$("practicePanel").innerHTML='<h2>Let’s pause here</h2><p class="notice">There are no easier questions in this topic yet. Ask your parent to review the earlier lesson with you.</p>';model=await window.SupaSync.fetchLearningCentre();return}
    practice.index = nextIndex>=0?nextIndex:fallbackIndex;
    const response = "It’s okay to miss one. We’ve moved to an easier question. Take your time.";
    renderTopicQuestion(response);
    model = await window.SupaSync.fetchLearningCentre();
  } catch (error) {
    $("topicFeedback").textContent = error.message || "Could not save this practice. Try again.";
  }
}

init();
