import { readFileSync } from "node:fs";
const html = readFileSync("family.html", "utf8");
const js = readFileSync("family.js", "utf8");
const css = readFileSync("family.css", "utf8");
const ids = new Set([...html.matchAll(/\\bid="([^"]+)"/g)].map(m => m[1]));
const refs = new Set([...js.matchAll(/\\$\\("([^"]+)"\\)/g)].map(m => m[1]));
const missing = [...refs].filter(id => !ids.has(id) && id !== "createFamilyBtn");
if (missing.length) {
  console.error("Missing HTML IDs referenced by family.js:", missing.join(", "));
  process.exit(1);
}
for (const view of ["overview","curriculum","planner","worksheets","submissions","review","settings"]) {
  if (!html.includes('id="view-' + view + '"')) throw new Error("Missing view: " + view);
}
if (!/size:A4/.test(css) || !/print-root/.test(css) || !/answer-key/.test(css)) {
  throw new Error("A4 worksheet / answer-key print styles are missing.");
}
for (const marker of ["starhopper_weekly_submissions","starhopper_weekly_approvals","starhopper_mock_test_topics","starhopper_question_bank"]) {
  if (!js.includes(marker)) throw new Error("Missing workflow integration: " + marker);
}
console.log("StarHopper smoke checks passed: DOM IDs, all portal views, A4 print styles, answer key, and workflow integrations.");
