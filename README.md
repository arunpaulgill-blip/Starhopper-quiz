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
- **100% Static:** Works offline by opening `index.html`, or hosted free on **GitHub Pages**.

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
