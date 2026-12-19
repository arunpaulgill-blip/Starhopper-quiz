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

These are how the app checks understanding, and the multiple-choice ones also
feed the Quiz Buddy subject rounds. For each topic aim for:

- **at least 12 `multiple_choice` questions** (4 at each difficulty 1, 2 and 3),
  each with 4 options, so the Quiz Buddy has plenty to rotate through, and
- **6 or more `short_answer` questions** (2 at each difficulty) for recall in
  the Learning Centre.

Only `multiple_choice` questions appear in the Quiz Buddy.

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

Every topic should show `lessons = 1` and `questions >= 18`, with at least 12 of them `multiple_choice`.
