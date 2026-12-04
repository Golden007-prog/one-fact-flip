import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { makePrompt } from '../core.mjs';
import { runTrial, scoreReply, selectCases } from '../scripts/claude-trial.mjs';

const entry = JSON.parse(await readFile(new URL('../cases/refund-window.json', import.meta.url), 'utf8'));
const expected = variant => 'ABCDE'[entry.answers[variant]];

test('only a single in-range response letter is accepted', () => {
  for (const reply of ['', 'A.', 'AB', 'E', 'Answer: A', 'ß', 'A\nB', '**A** or B',
    '**E**', '** A **', '\x60\x60A\x60\x60', '\x60\x60\x60A\x60\x60\x60', '**\x60A\x60**', '_B_', '**B*']) {
    const score = scoreReply(reply, entry, 'base');
    assert.equal(score.guess, null);
    assert.equal(score.choice, null);
    assert.equal(score.correct || score.choiceCorrect || score.formatValid, false);
  }
  assert.equal(scoreReply('  ' + expected('base').toLowerCase() + '\n', entry, 'base').correct, true);
});

test('a wrapped choice earns choice credit independently of format', () => {
  const letter = expected('base');
  for (const raw of ['**' + letter + '**', ' \x60' + letter.toLowerCase() + '\x60\n']) {
    assert.deepEqual(scoreReply(raw, entry, 'base'), {
      guess: null, choice: letter, expected: letter, formatValid: false, correct: false, choiceCorrect: true,
    });
  }
  const wrong = expected('flip');
  assert.equal(scoreReply(wrong, entry, 'base').formatValid, true);
  assert.equal(scoreReply(wrong, entry, 'base').correct, false);
  assert.equal(scoreReply('**' + wrong + '**', entry, 'base').choiceCorrect, false);
});

test('an invalid first response is scored without retrying and both pair scores use base', async () => {
  const prompts = [], lines = [];
  const replies = ['My answer is B', expected('flip'), expected('hold')];
  const send = async prompt => {
    prompts.push(prompt);
    return { model: 'fixture', id: String(prompts.length), stop_reason: 'end_turn',
      content: [{ type: 'text', text: replies.shift() }], usage: { input_tokens: 12, output_tokens: 3 } };
  };
  const totals = await runTrial([entry], send, line => lines.push(line));
  assert.deepEqual(prompts, ['base', 'flip', 'hold'].map(v => makePrompt(entry, v)));
  assert.deepEqual(totals, { attempts: 3, correct: 2, choicesCorrect: 2, cases: 1, casesPassed: 0,
    flipPassed: 0, holdPassed: 0, choiceCasesPassed: 0, choiceFlipPassed: 0, choiceHoldPassed: 0,
    invalidReplies: 1, inputTokens: 36, outputTokens: 9 });
  assert.deepEqual(lines.map(l => l.type), ['start', 'attempt', 'attempt', 'attempt', 'complete']);
  assert.equal(lines[1].raw, 'My answer is B');
});

test('choice-pair scores distinguish a wrong flip, a wrong hold, and a complete case', async () => {
  const asBold = letter => '**' + letter + '**';
  const base = expected('base'), flip = expected('flip');
  for (const [letters, full, changed, held] of [
    [[asBold(base), flip, base], 1, 1, 1],
    [[asBold(base), base, base], 0, 0, 1],
    [[asBold(base), flip, flip], 0, 1, 0],
  ]) {
    const records = [];
    const totals = await runTrial([entry], async () => ({
      content: [{ type: 'text', text: letters.shift() }], usage: { input_tokens: 1, output_tokens: 1 },
    }), line => records.push(line));
    assert.equal(records[1].raw, asBold(base));
    assert.equal(records[1].choice, base);
    assert.equal(records[1].guess, null);
    assert.equal(totals.choiceCasesPassed, full);
    assert.equal(totals.choiceFlipPassed, changed);
    assert.equal(totals.choiceHoldPassed, held);
    assert.equal(totals.casesPassed + totals.flipPassed + totals.holdPassed, 0);
  }
});

test('the default selects the first twelve catalog entries and --case can select later ones', () => {
  const catalog = Array.from({ length: 15 }, (_, i) => ({ id: 'case-' + i }));
  assert.deepEqual(selectCases(catalog), catalog.slice(0, 12));
  assert.deepEqual(selectCases(catalog, 'case-14'), [catalog[14]]);
  assert.throws(() => selectCases(catalog, 'missing'), /Unknown case/);
});

test('scope and size limits are checked before requests', async () => {
  const shouldNotRun = () => assert.fail('Unexpected request or write');
  await assert.rejects(runTrial(Array(13).fill(entry), shouldNotRun, shouldNotRun), /12 cases/);
  await assert.rejects(runTrial([entry, { ...entry, rule: 'x'.repeat(5000) }], shouldNotRun, shouldNotRun), /4 KiB/);
});
