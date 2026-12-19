# StarHopper lesson upload format

Use this when GPT, Claude or a script loads a textbook lesson into Supabase.
The Parent Centre no longer has forms for chapters, topics or lessons, so
everything below must be created by the upload.

## How the pieces fit

```
Subject → Chapter → Topic → Lesson (one per topic)
                          → Practice questions (question bank, many per topic)
```

- **The topic is the unit of understanding.** The weekly plan schedules topics,
  the student's practice questions are picked by topic, and progress
  (mastery, "needs revision") is tracked per topic in
  `starhopper_topic_performance`. The app creates and updates that table by
  itself when Harleen practises. **Never insert into it.**
- Each topic should have **exactly one lesson**. The Learning Centre shows the
  first lesson it finds for a topic.
- A topic with no practice questions can be read but cannot be checked for
  understanding.

## Rules that prevent confusion

1. **Look up before you insert.** Find the subject by `name`, the chapter by
   `subject_id` + `title`, and the topic by `chapter_id` + `title`. Only insert
   if no match exists. Never create a second chapter or topic with the same title.
2. **Use the exact existing subject names:** `English`, `Hindi`, `Mathematics`,
   `Science`, `EVS / Social Studies`, `Computer`. Do not create new subjects.
3. **Every row needs the same `family_id`** as the existing subjects.
4. **Never update or delete existing rows.** If something is wrong, tell the parent.
5. Keep the textbook's meaning, words and order. Do not add outside facts.
6. Her exams use the textbook exercises, so practice must not add extra written-answer work. Only multiple-choice questions may be written beyond the book.

## 1. Chapter (`starhopper_chapters`)

| column | value |
|---|---|
| `family_id` | the family id |
| `subject_id` | id of the existing subject |
| `title` | textbook chapter number and title, e.g. `13. Fire in the Stables` |
| `source_reference` | book and pages, e.g. `Cambridge Lens – Coursebook 3 (CISCE), pages 102–105` |
| `display_order` | chapter number (13) |

## 2. Topic (`starhopper_topics`)

| column | value |
|---|---|
| `family_id` | the family id |
| `chapter_id` | id of the chapter above |
| `title` | `<Chapter title> – <focus>`, e.g. `Fire in the Stables – Reading Comprehension` |
| `learning_objective` | **Required in practice.** One or two sentences: what Harleen should be able to do to show she has understood. |
| `prerequisite_topic_id` | optional: id of an earlier topic she must understand first. If she struggles, the app sends her back to it. Leave `null` if none. |
| `display_order` | order within the subject |

## 3. Lesson (`starhopper_lessons`)

| column | value |
|---|---|
| `family_id`, `topic_id` | ids from above |
| `title` | e.g. `Lesson 13 – Fire in the Stables` |
| `learning_objective` | same as the topic's |
| `explanation_en` | simple English explanation |
| `explanation_hi` | everyday Mumbai-style Hindi (Roman or Devanagari) |
| `vocabulary` | JSON array of `{"word": "...", "meaning_en": "...", "meaning_hi": "..."}` |
| `examples` | JSON array of `{"title": "...", "description": "..."}` |
| `oral_questions` | JSON array of `{"question": "...", "answer": "..."}`. Answers show only in the parent guide. |
| `independent_practice` | a short task she does alone |
| `parent_guidance` | English notes for the parent |
| `parent_guidance_hi` | Hindi teaching guide for the parent |
| `source_notes` | book and pages |
| `source_pages` | `[]` unless textbook page files were uploaded to storage |

Plain strings are also accepted in `vocabulary`, `examples` and
`oral_questions`, but the object shapes above display best.

## 4. Practice questions (`starhopper_question_bank`)

These are how the app checks understanding. There are two kinds, with
different rules:

**A. Textbook exercise questions: copy, never invent.**
Short answers, one-sentence answers, fill in the blanks, true or false and
match the pairs must come **only from the textbook's own exercises** for this
lesson, worded as the book words them, with the book's answer. Do not write
extra ones, and do not add questions from outside the textbook. If the book
has 5 such questions, upload 5. There is no minimum.

- Short answer / one-sentence answer → `short_answer`
- Fill in the blanks → `short_answer`, with the blank written as `____` in `prompt`
- True or false → `true_false`, with `expected_answer` `True` or `False`
- Match the pairs → one `multiple_choice` row per pair: the left item is the
  `prompt`, and the `options` are the right-hand items from the same exercise

**B. Multiple-choice questions: the more the better.**
These may be written from the lesson content (its text, vocabulary and
examples only, nothing from outside the lesson). Aim for **at least 12 per
topic** (about 4 at each difficulty 1, 2 and 3), each with 4 options. They feed
the Quiz Buddy subject rounds and the Learning Centre practice sets.

| column | value |
|---|---|
| `family_id`, `topic_id` | ids from above |
| `question_type` | `short_answer`, `multiple_choice` or `true_false` (use `multiple_choice`, not `mcq`) |
| `prompt` | the question |
| `options` | JSON array of choices for `multiple_choice`, otherwise `[]` |
| `expected_answer` | the correct answer; for multiple choice, exactly one of the `options` |
| `hint` | a gentle nudge, not the answer |
| `explanation` | why the answer is right |
| `difficulty` | 1 = easy, 2 = medium, 3 = harder (the app starts at 1) |
| `marks` | usually 1 |
| `active` | `true` |

How the check works: she starts at difficulty 1. Two independent correct
answers move her up a level. A wrong answer gives a hint and a retry. Repeated
difficulty moves her down, marks the topic **needs revision**, and points her
to the prerequisite topic if one is set.

## Quick check after uploading

```sql
select c.title chapter, t.title topic,
       (select count(*) from starhopper_lessons l where l.topic_id = t.id) lessons,
       (select count(*) from starhopper_question_bank q where q.topic_id = t.id) questions
from starhopper_topics t join starhopper_chapters c on c.id = t.chapter_id
order by c.display_order, t.display_order;
```

Every topic should show `lessons = 1`, at least 12 `multiple_choice` questions, and exactly as many other questions as the textbook exercises have.
