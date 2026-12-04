import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const fixture = {
  id: "parcel", title: "Missing parcel", category: "Everyday",
  rule: "Use the declared destination code.",
  scenario: "The parcel says {{fact}}.",
  question: "Which bin is correct?",
  choices: ["North", "South", "Unknown"],
  facts: { base: "N, north district", flip: "S, south district", hold: "N, northern district" },
  answers: { base: 0, flip: 1, hold: 0 },
  explanation: "The first letter gives the district.",
};

function sandbox(t) {
  const dir = mkdtempSync(join(tmpdir(), "one-fact-flip-cli-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "cases"));
  for (const name of ["core.mjs", "catalog.mjs", "cli.mjs"]) {
    copyFileSync(new URL(`../${name}`, import.meta.url), join(dir, name));
  }
  return {
    add(file, data) {
      writeFileSync(join(dir, "cases", file), data);
    },
    run(...args) {
      const result = spawnSync(process.execPath, [join(dir, "cli.mjs"), ...args], {
        cwd: tmpdir(),
        encoding: "utf8",
      });
      if (result.error) throw result.error;
      return result;
    },
  };
}

test("the CLI lists, validates, prompts and grades from another working directory", t => {
  const cli = sandbox(t);
  cli.add("parcel.json", JSON.stringify(fixture));
  const list = cli.run("list");
  assert.equal(list.status, 0);
  assert.match(list.stdout, /parcel\s+Missing parcel\s+Everyday/);
  const check = cli.run("check");
  assert.equal(check.status, 0);
  assert.match(check.stdout, /Validated 1 case\./);
  const prompt = cli.run("prompt", "parcel", "flip");
  assert.equal(prompt.status, 0);
  assert.ok(prompt.stdout.includes(fixture.facts.flip));
  assert.ok(!prompt.stdout.includes(fixture.facts.base));
  assert.ok(!prompt.stdout.includes(fixture.explanation));
  const pass = cli.run("grade", "parcel", "a", "b", "a");
  assert.equal(pass.status, 0);
  assert.match(pass.stdout, /3\/3 correct\. PASS/);
  const fail = cli.run("grade", "parcel", "A", "A", "A");
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /2\/3 correct\. FAIL/);
  assert.match(fail.stdout, /flip: incorrect/);
  assert.match(fail.stdout, /base \+ hold\): PASS/);
});

test("usage and malformed arguments exit 2", t => {
  const cli = sandbox(t);
  cli.add("parcel.json", JSON.stringify(fixture));
  for (const [args, message] of [
    [[], /Usage/], [["typo"], /Usage/], [["list", "extra"], /Usage/],
    [["prompt", "parcel"], /Usage/], [["grade", "parcel", "A", "B"], /Usage/],
    [["prompt", "missing", "base"], /Unknown case/], [["prompt", "parcel", "wrong"], /variant/],
    [["grade", "parcel", "A", "Z", "A"], /flip answer/],
  ]) {
    const result = cli.run(...args);
    assert.equal(result.status, 2);
    assert.match(result.stderr, message);
  }
});

test("check detects empty catalogs, filename mismatches, invalid JSON and invalid cases", t => {
  const cli = sandbox(t);
  const empty = cli.run("check");
  assert.equal(empty.status, 2);
  assert.match(empty.stderr, /at least one/i);
  for (const [data, message] of [
    [JSON.stringify({ ...fixture, id: "another" }), /must match.*filename/i],
    ["{", /parcel\.json/],
    [JSON.stringify({ ...fixture, answers: { base: 1, flip: 1, hold: 1 } }), /flip/],
  ]) {
    cli.add("parcel.json", data);
    const result = cli.run("check");
    assert.equal(result.status, 2);
    assert.match(result.stderr, message);
  }
});
