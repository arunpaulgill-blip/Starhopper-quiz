import { readFileSync } from "node:fs";
const html = readFileSync("family.html", "utf8");
const js = readFileSync("family.js", "utf8");
const css = readFileSync("family.css", "utf8");
const learningHtml = readFileSync("learning.html", "utf8");
const learningJs = readFileSync("learning.js", "utf8");
const rules = readFileSync("learningRules.mjs", "utf8");
const migration = readFileSync("supabase/migrations/20261218171241_starhopper_learning_centre.sql", "utf8");
const materialMigration = readFileSync("supabase/migrations/20261218180330_starhopper_material_controls.sql", "utf8");
const supabaseClient = readFileSync("supabaseClient.js", "utf8");
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
const refs = new Set([...js.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1]));
const missing = [...refs].filter(id => !ids.has(id) && id !== "createFamilyBtn");
if (missing.length) {
  console.error("Missing HTML IDs referenced by family.js:", missing.join(", "));
  process.exit(1);
}
for (const view of ["overview","curriculum","planner","worksheets","submissions","review","progress","settings"]) {
  if (!html.includes('id="view-' + view + '"')) throw new Error("Missing view: " + view);
}
for (const id of ["scheduleForm","officialStartDate","examPeriodEnd","pausePlan","progressSummary","topicProgressList","activityHistoryList","questionPaperForm","answerSheetForm","worksheetUploadForm","worksheetUploadWeek","lessonList","topicList"]) {
  if (!ids.has(id)) throw new Error("Missing Parent Centre control: " + id);
}
if (!/size:A4/.test(css) || !/print-root/.test(css) || !/answer-key/.test(css)) throw new Error("A4 print styles are missing.");
for (const marker of ["starhopper_weekly_submissions","starhopper_weekly_approvals","starhopper_mock_test_topics","starhopper_question_bank"]) {
  if (!js.includes(marker)) throw new Error("Missing workflow integration: " + marker);
}
if (!learningHtml.includes('id="activityList"') || !learningHtml.includes('type="module"')) throw new Error("Student Learning Centre did not load.");
if (!learningJs.includes("fetchLearningCentre") || !learningJs.includes("recordTopicAttempt") || !learningJs.includes("fetchStudentPapers")) throw new Error("Student lesson, papers or adaptive practice flow is missing.");
if (/answer_sheet|starhopper-answer-sheets/.test(learningHtml+learningJs+supabaseClient)) throw new Error("Student code must not request parent answer sheets.");
if (/id="(chapterForm|topicForm)"/.test(html) || /saveChapter|saveTopic/.test(js)) throw new Error("Chapters and topics are loaded into Supabase directly; the manual forms should stay removed.");
if (/id="lessonForm"/.test(html) || /saveLesson/.test(js)) throw new Error("The manual lesson builder should stay removed; lessons are loaded into Supabase directly.");
if (!supabaseClient.includes("material_type=in.(question_paper,worksheet)") || !js.includes("data-reject")) throw new Error("Student paper filter or explicit rejection action is missing.");
for (const marker of ["starhopper_learning_settings","starhopper_activity_history","starhopper_weekly_materials","starhopper_topic_attempts","starhopper_answer_sheets","starhopper_question_papers"]) {
  if (!migration.includes(marker)) throw new Error("Migration is missing " + marker);
}
if (/\b(suppliers|buyers|rfqs)\b/i.test(migration)) throw new Error("StarHopper migration must not touch supplier platform tables.");
for (const marker of ["starhopper-worksheets","starhopper-textbook-pages","starhopper_weekly_reviews_outcome_check","'rejected'"]) {
  if (!materialMigration.includes(marker)) throw new Error("Material migration is missing " + marker);
}
if (!rules.includes("function availableStudyWeeks") || !rules.includes("function nextAdaptiveState")) throw new Error("Schedule and adaptive learning rules are missing.");
console.log("StarHopper smoke checks passed.");

