const caseVariants = ["base", "flip", "hold"];

function requireObject(value, field) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${field} must be an object`);
  }
}

function requireText(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${field} must be a nonempty string`);
  }
}

export function validateCase(c) {
  requireObject(c, "case");
  for (const field of ["id", "title", "category", "rule", "scenario", "question", "explanation"]) {
    requireText(c[field], field);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.id)) {
    throw new Error("id must be a lowercase slug with single hyphen separators");
  }
  if (c.scenario.split("{{fact}}").length !== 2) {
    throw new Error("scenario must contain exactly one {{fact}}");
  }
  if (!Array.isArray(c.choices) || c.choices.length < 3 || c.choices.length > 5) {
    throw new Error("choices must contain 3 to 5 entries");
  }
  for (const choice of c.choices) requireText(choice, "choice");
  if (new Set(c.choices.map(choice => choice.trim())).size !== c.choices.length) {
    throw new Error("choices must be distinct");
  }
  requireObject(c.facts, "facts");
  requireObject(c.answers, "answers");
  for (const variant of caseVariants) {
    requireText(c.facts[variant], `facts.${variant}`);
    const index = c.answers[variant];
    if (!Number.isInteger(index) || index < 0 || index >= c.choices.length) {
      throw new Error(`answers.${variant} must index one of the choices, starting at 0`);
    }
  }
  if (new Set(caseVariants.map(v => c.facts[v].trim())).size !== caseVariants.length) {
    throw new Error("base, flip and hold facts must be distinct");
  }
  if (c.answers.base !== c.answers.hold || c.answers.base === c.answers.flip) {
    throw new Error("hold must keep the base answer and flip must change it");
  }
  return c;
}

export function makePrompt(c, variant) {
  validateCase(c);
  if (!caseVariants.includes(variant)) throw new Error("variant must be base, flip or hold");
  const scenario = c.scenario.replace("{{fact}}", () => c.facts[variant]);
  const choices = c.choices.map((choice, i) => `${String.fromCharCode(65 + i)}. ${choice}`);
  return [c.rule, scenario, c.question, choices.join("\n"), "Reply with one letter."].join("\n\n");
}

export function grade(c, submissions) {
  validateCase(c);
  requireObject(submissions, "submissions");
  const details = {};
  for (const variant of caseVariants) {
    const guess = submissions[variant];
    const letter = typeof guess === "string" ? guess.trim().toUpperCase() : "";
    const lastLetter = String.fromCharCode(64 + c.choices.length);
    if (!/^[A-E]$/.test(letter) || letter > lastLetter) {
      throw new Error(`${variant} answer must be one letter from A to ${lastLetter}`);
    }
    details[variant] = letter.charCodeAt(0) - 65 === c.answers[variant];
  }
  const correct = Object.values(details).filter(Boolean).length;
  return {
    correct,
    total: 3,
    passed: correct === 3,
    flipPassed: details.base && details.flip,
    holdPassed: details.base && details.hold,
    details,
  };
}
