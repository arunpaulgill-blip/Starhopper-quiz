export function parseDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function formatDateOnly(date) {
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

export function availableStudyWeeks(startDate, examEndDate) {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(examEndDate);
  if (!start || !end || end < start) return 0;
  return Math.ceil((end.getTime() - start.getTime() + 86400000) / (7 * 86400000));
}

export function studyWeekRange(startDate, examEndDate, weekNumber) {
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(examEndDate);
  if (!start || !end || !Number.isInteger(weekNumber) || weekNumber < 1) return null;
  const weekStart = new Date(start.getTime() + (weekNumber - 1) * 7 * 86400000);
  if (weekStart > end) return null;
  const weekEnd = new Date(Math.min(weekStart.getTime() + 6 * 86400000, end.getTime()));
  return { startsOn: formatDateOnly(weekStart), endsOn: formatDateOnly(weekEnd) };
}

export function dateForStudyDay(weekStart, dayNumber) {
  const start = parseDateOnly(weekStart);
  if (!start || !Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 6) return null;
  return formatDateOnly(new Date(start.getTime() + (dayNumber - 1) * 86400000));
}

export function nextAdaptiveState(current = {}, isCorrect, hintUsed = false) {
  const level = Math.min(3, Math.max(1, Number(current.difficulty) || 1));
  let correctStreak = Math.max(0, Number(current.correctStreak) || 0);
  let incorrectStreak = Math.max(0, Number(current.incorrectStreak) || 0);
  let needsRevision = Boolean(current.needsRevision);
  let action = "continue";

  if (isCorrect && hintUsed) {
    correctStreak = 0;
    incorrectStreak = 0;
    action = "correct_with_hint";
  } else if (isCorrect) {
    correctStreak += 1;
    incorrectStreak = 0;
    if (correctStreak >= 2) {
      const movedUp = level < 3;
      correctStreak = 0;
      needsRevision = false;
      action = movedUp ? "move_up" : "steady";
    }
  } else {
    incorrectStreak += 1;
    correctStreak = 0;
    if (incorrectStreak >= 2) {
      const movedDown = level > 1;
      incorrectStreak = 0;
      needsRevision = true;
      action = movedDown ? "move_down" : "review_prerequisite";
    } else {
      action = "hint_and_retry";
    }
  }

  const difficulty = action === "move_up" ? level + 1 : action === "move_down" ? level - 1 : level;
  return { difficulty, correctStreak, incorrectStreak, needsRevision, action };
}
