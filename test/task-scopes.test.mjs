import { enrichGradeRows } from "../public/analytics.js";
import test from "node:test";
import assert from "node:assert/strict";
import { prepareTaskSelection } from "../lib/task-selection.mjs";
import { scopedTaskTitle, publishedTaskScope, withTaskSelection } from "../public/task-scopes.js";

const program = "UNSW 新南预科";
const subjectScopes = [
  { subject: "Mathematics", groups: ["Week 5", "Week 6", "Week 8"] },
  { subject: "English", groups: ["Week 3", "Week 4", "Week 5"] },
  { subject: "Economics", groups: ["Topic A", "Topic B"] },
  { subject: "Computer Science", groups: ["Week 6", "Week 7"] },
];
const words = subjectScopes.flatMap(({ subject, groups }) =>
  Array.from({ length: 16 }, (_, i) => ({
    subject, program, id: subject + i, term: subject + i, translation: "词" + i,
    groups: i ? [groups[i % groups.length]] : groups,
  })),
);
const context = {
  classes: [{ id: "a", program, courses: subjectScopes }],
  words: [...words, { ...words[0], id: "copy", term: " MATHEMATICS0 " },
    { ...words[1], id: "excluded", term: "excluded", groups: ["Week 7"] }],
};
const body = { program, subjectScopes, classIds: ["a"], wordCount: 50 };
test("nonconsecutive mixed ranges deduplicate before sampling and preserve ownership", () => {
  const selection = prepareTaskSelection(body, context);
  assert.equal(selection.metadata.candidateCount, 64);
  assert.equal(selection.words.length, 50);
  assert.equal(new Set(selection.words.map(w => w.id)).size, 50);
  const questions = selection.words.map(w => ({ wordId: w.id, groups: w.groups, subject: w.subject }));
  const scope = publishedTaskScope(null, withTaskSelection(questions, selection.metadata));
  for (const q of scope.questionScopes)
    assert.equal(q.subject, words.find(w => w.id === q.wordId).subject);
  assert.match(scopedTaskTitle(program, subjectScopes, 50), /W05、W06、W08.*W03、W04、W05.*Topic A、Topic B.*W06、W07/);
  assert.throws(() => prepareTaskSelection({...body, wordCount: 65}, context), /64/);
  assert.throws(() => prepareTaskSelection({...body, subjectScopes: [{subject:"English", groups:[]}]}, context), /周次/);
});


test("mixed results split by original subject and selected weeks", () => {
  const selection = prepareTaskSelection({ ...body, wordCount: 64 }, context);
  const questions = selection.words.map((w, i) => ({
    id: String(i), wordId: w.id, subject: w.subject, groups: w.groups,
  }));
  const task = { id: "mixed", ...publishedTaskScope(selection.metadata, questions) };
  const result = questions.map(q => ({
    questionId: q.id, correct: q.subject === "English",
  }));
  const rows = enrichGradeRows(
    [{ taskId: task.id, state: "submitted", result }], [task], [], [],
  );
  assert.equal(rows.length, 4);
  for (const row of rows) {
    assert.equal(row.score, row.subject === "English" ? 100 : 0);
    assert.equal(row.questionCount, 16);
  }
  assert.deepEqual(rows.find(r => r.subject === "Mathematics").groups,
    ["Week 05", "Week 06", "Week 08"]);
});
