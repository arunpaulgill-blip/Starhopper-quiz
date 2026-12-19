import assert from "node:assert/strict";
import { lessonItems, formatLessonText, formatEntry } from "./lessonFormat.mjs";

// Plain-text entries typed in the Parent Centre stay as they are.
assert.deepEqual(lessonItems(["poem", "pocket"]), ["poem", "pocket"]);
assert.deepEqual(lessonItems("line one\nline two"), ["line one", "line two"]);
assert.deepEqual(lessonItems(null), []);
assert.deepEqual(lessonItems([]), []);

// Vocabulary in both stored shapes.
assert.equal(formatEntry({ word: "poem", meaning_en: "A piece of writing with rhythm", meaning_hi: "कविता" }),
  "poem — A piece of writing with rhythm (Hindi: कविता)");
assert.equal(formatEntry({ word: "Squire", hindi: "Zameen-jaydaad wala ameer aadmi.", meaning: "A landowner." }),
  "Squire — A landowner. (Hindi: Zameen-jaydaad wala ameer aadmi.)");
assert.equal(formatEntry({ word: "dozen", meaning_en: "Twelve" }), "dozen — Twelve");

// Examples with description or text.
assert.equal(formatEntry({ title: "Poem imagery", description: "Memory and imagination." }), "Poem imagery: Memory and imagination.");
assert.equal(formatEntry({ text: "Anna Sewell wrote Black Beauty.", title: "Know the author" }), "Know the author: Anna Sewell wrote Black Beauty.");

// Oral questions: answers hidden for the student, shown for the parent.
const oral = [{ answer: "Black Beauty, the horse.", question: "Who is telling the story?" }, "What should we keep in our head?"];
assert.deepEqual(lessonItems(oral, { showAnswers: false }), ["Who is telling the story?", "What should we keep in our head?"]);
assert.equal(formatLessonText(oral), "• Who is telling the story? → Answer: Black Beauty, the horse.\n• What should we keep in our head?");

// Unknown fields are still shown, never [object Object].
assert.equal(formatEntry({ note: "Read slowly", page_no: 12 }), "Note: Read slowly · Page No: 12");
assert.ok(!formatLessonText([{ a: { b: 1 } }, { word: "x", extra: { y: 2 } }]).includes("[object Object]"));

// JSON stored as text is read as structured data.
assert.deepEqual(lessonItems('[{"word":"poem","meaning_en":"rhyme"}]'), ["poem — rhyme"]);

console.log("StarHopper lesson format checks passed.");
