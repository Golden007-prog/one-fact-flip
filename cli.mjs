import { loadCatalog } from "./catalog.mjs";
import { grade, makePrompt } from "./core.mjs";

const usage = [
  "Usage",
  "  node cli.mjs list",
  "  node cli.mjs prompt <id> <base|flip|hold>",
  "  node cli.mjs grade <id> <base-letter> <flip-letter> <hold-letter>",
  "  node cli.mjs check",
].join("\n");

async function run(args) {
  const [command, id, ...rest] = args;
  const arity = new Map([["list", 1], ["prompt", 3], ["grade", 5], ["check", 1]]);
  if (arity.get(command) !== args.length) throw new Error(usage);
  const cases = await loadCatalog();
  if (command === "check") {
    console.log(`Validated ${cases.length} ${cases.length === 1 ? "case" : "cases"}.`);
    return 0;
  }
  if (command === "list") {
    for (const c of cases) console.log(`${c.id}\t${c.title}\t${c.category}`);
    return 0;
  }
  const c = cases.find(entry => entry.id === id);
  if (!c) throw new Error(`Unknown case "${id}". Run node cli.mjs list to see the catalog.`);
  if (command === "prompt") {
    console.log(makePrompt(c, rest[0]));
    return 0;
  }
  const [base, flip, hold] = rest;
  const result = grade(c, { base, flip, hold });
  console.log(`${result.correct}/${result.total} correct. ${result.passed ? "PASS" : "FAIL"}`);
  for (const [variant, correct] of Object.entries(result.details)) {
    console.log(`${variant}: ${correct ? "correct" : "incorrect"}`);
  }
  console.log(`Changed outcome (base + flip): ${result.flipPassed ? "PASS" : "FAIL"}`);
  console.log(`Same outcome (base + hold): ${result.holdPassed ? "PASS" : "FAIL"}`);
  console.log(c.explanation);
  return result.passed ? 0 : 1;
}

try {
  process.exitCode = await run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
