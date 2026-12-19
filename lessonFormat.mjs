// Turns lesson list fields (vocabulary, examples, oral questions) into readable text.
// Entries may be plain strings (typed in the Parent Centre) or structured objects
// (for example {word, meaning_en, meaning_hi}, {title, description}, {question, answer}).
// Nothing here changes stored data; it only decides how each entry is shown.

const pick = (obj, keys) => {
  for (const key of keys) {
    const value = obj[key];
    if (value != null && String(value).trim() !== "") return String(value).trim();
  }
  return "";
};

const WORD_KEYS = ["word", "term", "vocabulary"];
const MEANING_KEYS = ["meaning_en", "meaning", "definition", "english", "en"];
const HINDI_KEYS = ["meaning_hi", "hindi", "hi"];
const TITLE_KEYS = ["title", "heading", "label", "name"];
const BODY_KEYS = ["description", "text", "example", "content", "details", "explanation"];
const QUESTION_KEYS = ["question", "prompt", "q"];
const ANSWER_KEYS = ["answer", "expected_answer", "a"];

const KNOWN = new Set([...WORD_KEYS, ...MEANING_KEYS, ...HINDI_KEYS, ...TITLE_KEYS, ...BODY_KEYS, ...QUESTION_KEYS, ...ANSWER_KEYS]);

const labelFor = key => key
  .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
  .replace(/[_-]+/g, " ")
  .replace(/\s+/g, " ")
  .trim()
  .replace(/\b(en|eng)\b/gi, "English")
  .replace(/\b(hi|hin)\b/gi, "Hindi")
  .replace(/\b\w/g, c => c.toUpperCase()) || "Detail";

// Any leftover fields we don't recognise are still shown, so no content is hidden.
function extras(obj, used) {
  return Object.entries(obj)
    .filter(([key, value]) => !used.has(key) && value != null && String(value).trim() !== "")
    .map(([key, value]) => labelFor(key) + ": " + (typeof value === "object" ? formatEntry(value) : String(value).trim()));
}

function usedKeys(obj, ...groups) {
  const used = new Set();
  for (const group of groups) {
    const hit = group.find(key => obj[key] != null && String(obj[key]).trim() !== "");
    if (hit) used.add(hit);
  }
  return used;
}

/**
 * Format one entry as plain text.
 * options.showAnswers: include answers for question entries (parent view only).
 */
export function formatEntry(entry, options = {}) {
  if (entry == null) return "";
  if (Array.isArray(entry)) return entry.map(e => formatEntry(e, options)).filter(Boolean).join("; ");
  if (typeof entry !== "object") return String(entry).trim();

  const word = pick(entry, WORD_KEYS);
  const question = pick(entry, QUESTION_KEYS);

  if (word) {
    const meaning = pick(entry, MEANING_KEYS);
    const hindi = pick(entry, HINDI_KEYS);
    let text = word;
    if (meaning) text += " — " + meaning;
    if (hindi) text += " (Hindi: " + hindi + ")";
    const rest = extras(entry, usedKeys(entry, WORD_KEYS, MEANING_KEYS, HINDI_KEYS));
    return [text, ...rest].join(" · ");
  }

  if (question) {
    const answer = pick(entry, ANSWER_KEYS);
    let text = question;
    if (options.showAnswers && answer) text += " → Answer: " + answer;
    const hidden = options.showAnswers ? [] : ANSWER_KEYS;
    const used = usedKeys(entry, QUESTION_KEYS, ANSWER_KEYS);
    hidden.forEach(k => used.add(k));
    const rest = extras(entry, used);
    return [text, ...rest].join(" · ");
  }

  const title = pick(entry, TITLE_KEYS);
  const body = pick(entry, BODY_KEYS);
  if (title || body) {
    const text = title && body ? title + ": " + body : title || body;
    const rest = extras(entry, usedKeys(entry, TITLE_KEYS, BODY_KEYS));
    return [text, ...rest].join(" · ");
  }

  return extras(entry, new Set()).join(" · ");
}

/** Normalise a lesson field (array, single value, or JSON text) into a list of readable strings. */
export function lessonItems(value, options = {}) {
  if (value == null || value === "") return [];
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^[\[{]/.test(trimmed)) {
      try { return lessonItems(JSON.parse(trimmed), options); } catch { /* plain text */ }
    }
    return trimmed.split("\n").map(s => s.trim()).filter(Boolean);
  }
  const list = Array.isArray(value) ? value : [value];
  return list.map(e => formatEntry(e, options)).filter(Boolean);
}

/** Plain-text block for the parent's lesson guide. */
export function formatLessonText(value, options = { showAnswers: true }) {
  return lessonItems(value, options).map(item => "• " + item).join("\n");
}
