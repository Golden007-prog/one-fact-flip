import assert from "node:assert/strict";
import test from "node:test";
import { grade, makePrompt, validateCase } from "../core.mjs";

function example() {
  return {
    id: "test-ferry", title: "Catch the ferry", category: "Travel",
    rule: "The gate closes at 09:00, including exactly 09:00.",
    scenario: "Your ticket cost $12. {{fact}}",
    question: "Can you board?",
    choices: ["Yes", "No", "No information"],
    facts: { base: "You arrive at 08:59.", flip: "You arrive at 09:00.", hold: "You arrive at 08:58." },
    answers: { base: 0, flip: 1, hold: 0 },
    explanation: "Both earlier arrivals meet the deadline.",
  };
}

test("validation accepts a case without changing its data", () => {
  const c = example();
  const copy = structuredClone(c);
  assert.equal(validateCase(c), c);
  assert.deepEqual(c, copy);
});

test("invalid cases describe the relevant field", () => {
  const invalid = [
    [{ id: "bad--slug" }, /slug/], [{ id: "Upper" }, /slug/],
    [{ title: "   " }, /title/], [{ category: 7 }, /category/],
    [{ rule: null }, /rule/], [{ question: "" }, /question/], [{ explanation: [] }, /explanation/],
    [{ scenario: "Missing" }, /exactly one/], [{ scenario: "{{fact}}{{fact}}" }, /exactly one/],
    [{ choices: ["A", "B"] }, /3 to 5/], [{ choices: ["A", "B", "C", "D", "E", "F"] }, /3 to 5/],
    [{ choices: ["A", "B", "  "] }, /nonempty/], [{ choices: ["A", "B", "A "] }, /distinct/],
    [{ facts: null }, /facts/], [{ facts: { base: "One", flip: "Two" } }, /facts.hold/],
    [{ facts: { base: "One", flip: "Two", hold: " One" } }, /distinct/],
    [{ answers: [] }, /answers/], [{ answers: { base: 0, flip: 3, hold: 0 } }, /answers.flip/],
    [{ answers: { base: 0, flip: 1.5, hold: 0 } }, /answers.flip/],
    [{ answers: { base: 0, flip: 1, hold: 1 } }, /hold/],
    [{ answers: { base: 0, flip: 0, hold: 0 } }, /flip/],
  ];
  assert.throws(() => validateCase(null), /case/);
  assert.throws(() => validateCase({}), /id/);
  for (const [patch, message] of invalid) {
    assert.throws(() => validateCase({ ...example(), ...patch }), message);
  }
});

test("a prompt contains only the selected fact and gives no grading metadata", () => {
  const c = example();
  for (const [variant, fact] of Object.entries(c.facts)) {
    const prompt = makePrompt(c, variant);
    assert.ok(prompt.includes(c.rule) && prompt.includes(c.question) && prompt.includes(fact));
    assert.ok(prompt.includes("A. Yes\nB. No\nC. No information"));
    assert.match(prompt, /one letter/i);
    for (const [other, sibling] of Object.entries(c.facts)) {
      if (other !== variant) assert.ok(!prompt.includes(sibling));
    }
    for (const hidden of [c.id, c.title, c.explanation, "{{fact}}", "base", "hold", "flip"]) {
      assert.ok(!prompt.includes(hidden));
    }
  }
  assert.throws(() => makePrompt(c, "missing"), /variant/);
});

test("fact interpolation preserves dollar replacement markers verbatim", () => {
  const c = example();
  c.facts.base = "Your receipt displays $& and $$.";
  assert.ok(makePrompt(c, "base").includes(c.facts.base));
});

test("a passing grade accepts lowercase letters and surrounding whitespace", () => {
  assert.deepEqual(grade(example(), { base: " a ", flip: "b", hold: "A" }), {
    correct: 3, total: 3, passed: true, flipPassed: true, holdPassed: true,
    details: { base: true, flip: true, hold: true },
  });
});

test("each pair passes only when both answers are correct", () => {
  const c = example();
  for (const [base, flip, hold, count, changed, same] of [
    ["A", "B", "C", 2, true, false], ["A", "C", "A", 2, false, true],
    ["C", "B", "A", 2, false, false], ["C", "C", "C", 0, false, false],
  ]) {
    const result = grade(c, { base, flip, hold });
    assert.deepEqual([result.correct, result.passed, result.flipPassed, result.holdPassed], [count, false, changed, same]);
  }
});

test("grading rejects missing or invalid letters and supports five choices", () => {
  const c = example();
  for (const guess of [undefined, null, "", "AA", "D", "A.", 0]) {
    assert.throws(() => grade(c, { base: guess, flip: "B", hold: "A" }), /base answer/);
  }
  assert.throws(() => grade(c, null), /submissions/);
  c.choices.push("Other", "Undetermined");
  c.answers = { base: 4, flip: 3, hold: 4 };
  assert.equal(grade(c, { base: "E", flip: "d", hold: "E" }).passed, true);
});
