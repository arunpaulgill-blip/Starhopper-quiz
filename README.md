# StarHopper — Std 3 ICSE Calm Quiz Buddy

An interactive, zero-pressure clickable quiz web app built for an 8-year-old in **3rd Standard (ICSE)**.

## Features
- **No scary countdown timers** — calm progress dots and encouraging study buddies (Pip, Bella, Coco, Leo).
- **Daily 5-Min Math Warm-Up (3 Levels):**
  - *Level 1 (Gentle Start):* 2, 5, 10 tables, easy sharing division, skip counting, and 2-digit add/sub without carry/borrow.
  - *Level 2 (Growing Strong):* 2–5 & 10 tables, missing-number puzzles, and 2-digit add/sub.
  - *Level 3 (ICSE Explorer):* Word problems, fractions, time, money (₹), place value, and 2–9 tables.
- **Built-in Visual Aids ("See Picture" & "Tables Helper"):**
  - Dot-grouping diagrams for division & multiplication (`10 ÷ 2` shown as 2 groups of 5 dots).
  - Skip-counting strips, Hundreds-Tens-Ones (H-T-O) boxes, and fraction bars.
  - Clickable **2–10 Times Tables Helper** accessible anytime.
- **Subject Quizzes (Std 3 ICSE):** Science, EVS & SST, English, Hindi (हिंदी), Marathi (मराठी), plus **Add Questions (Parent Mode)** to add questions directly from yesterday's school textbook chapter.
- **Optional Supabase Cloud Sync:** Sign in under **☁️ Cloud Sync** on your phone and her tablet to sync stars, stickers, practice history, and parent-added school questions across devices.
- **Parent Control Centre:** Set the official start date, build a flexible timetable, upload source pages, worksheets, question papers and private answer sheets, review workbook submissions, and approve each week manually.
- **Student Learning Centre:** Open short English and everyday Mumbai-style Hindi lessons, oral questions and independent practice. The student page requests question papers and worksheets only; it does not request answer sheets.
- **Adaptive practice:** Begin at Easy, use gentle hints and retries, move up after two independent correct answers, and return to easier questions or a parent-selected prerequisite after repeated difficulty.
- **100% Static:** Works offline by opening `index.html`, or hosted free on **GitHub Pages**.

Lesson text and the Hindi parent guide are entered by the family from uploaded textbook pages. The app does not invent lesson content or generate a final question bank.

The additional centre pages are `family.html` and `learning.html`; their styles and scripts are in `family.css`, `learning.css`, `family.js`, `learning.js`, and `learningRules.mjs`. Database changes are additive migrations under `supabase/migrations/`. Chapters, topics, lessons and practice questions are loaded into Supabase directly; see `docs/LESSON_UPLOAD_FORMAT.md` for the exact format.

Run the dependency-free checks with `node smoke-test.mjs`, `node learning-rules.test.mjs` and `node lesson-format.test.mjs`. Lesson words, examples and oral questions are formatted for display by `lessonFormat.mjs`, which accepts plain text or structured entries. The browser end-to-end check uses Playwright, as configured in the existing GitHub Actions workflow.

## Host on GitHub Pages (Free)
1. Create a new repository on GitHub (for example, `starhopper-quiz`).
2. Upload all files from this folder (`index.html`, `styles.css`, `data.js`, `mathGenerator.js`, `app.js`, `README.md`) — or push via `git`:
   ```bash
   git init
   git add .
   git commit -m "Add StarHopper Std 3 ICSE quiz app"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/starhopper-quiz.git
   git push -u origin main
   ```
3. On GitHub, open **Settings -> Pages**:
   - Under **Build and deployment -> Source**, choose **Deploy from a branch**.
   - Select **main** and **/ (root)**, then click **Save**.
4. In ~1 minute, your live link will appear at `https://YOUR_USERNAME.github.io/starhopper-quiz/`, ready for any tablet, phone, or laptop!

