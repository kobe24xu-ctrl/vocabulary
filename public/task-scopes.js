import { automaticTaskTitle, taskGroupLabel } from "./scheduling.js";

export const MIXED_SUBJECT = "Mixed";
export const taskSubjects = (task) =>
  task.subjectScopes?.length
    ? task.subjectScopes.map((s) => s.subject)
    : [task.subject];
export function scopedTaskTitle(program, scopes, count, names = {}) {
  if (scopes.length === 1 && scopes[0].groups.length === 1)
    return automaticTaskTitle(
      program,
      scopes[0].subject,
      scopes[0].groups[0],
      names,
    );
  const title = (compact) => {
    const ranges = scopes.map(({subject, groups}) => {
      const label = groups.includes("all") ? "全部" : compact
        ? groups.length + "组"
        : groups.map(taskGroupLabel).join("、");
      return (names[subject] || subject) + " " + label;
    });
    return `${String(program).split(" ")[0]} · ${ranges.join("＋")} · ${count}词`;
  };
  const full = title(false);
  if (full.length <= 120) return full;
  const short = title(true);
  return short.length <= 120 ? short : `${scopes.length}科综合听写 · ${count}词`;
}

// Keep the first matching course and source ID for grading and review.
export function uniqueTaskWords(words) {
  const seen = new Set();
  const normalize = s => s.trim().replace(/\s+/g, " ").toLowerCase();
  return words.filter(w => {
    const key = w.term && w.translation
      ? JSON.stringify([normalize(w.term), normalize(w.translation)])
      : w.id;
    if (seen.has(key) || seen.has(w.id)) return false;
    seen.add(key);
    seen.add(w.id);
    return true;
  });
}

// Published metadata contains scope and question ownership, never answers.
// Keep scope inside the immutable question snapshot; no database migration.
export function withTaskSelection(questions, selection) {
  if (selection?.scopes?.length) questions[0].taskSelection = selection;
  return questions;
}
export function publishedTaskScope(selection, questions) {
  selection = questions[0]?.taskSelection || selection;
  if (!selection?.scopes?.length) return {};
  return {
    subjectScopes: selection.scopes,
    subjects: selection.scopes.map((s) => s.subject),
    candidateCount: selection.candidateCount,
    randomized: !!selection.randomized,
    questionScopes: questions.map((q) => ({
      id: q.id,
      wordId: q.wordId,
      subject: q.subject,
      groups: q.groups || [],
    })),
  };
}
