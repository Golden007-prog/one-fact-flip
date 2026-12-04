import { createHash } from 'node:crypto';
import { open } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { loadCatalog } from '../catalog.mjs';
import { makePrompt } from '../core.mjs';

const variants = ['base', 'flip', 'hold'];
const endpoint = 'https://api.anthropic.com/v1/messages';
const version = '2023-06-01';
const settings = { model: 'claude-haiku-4-5-20251001', temperature: 0, max_tokens: 16 };
const help = `Run a first-response trial using the official Anthropic Messages API.

  node scripts/claude-trial.mjs --run report.jsonl [--case refund-window]

Set ANTHROPIC_API_KEY in your environment. Supply a new output filename.
Each case makes three independent, billable requests. By default, run the first
12 cases in catalog filename order (up to 36 calls). Use --case for any single
case. Each call allows a 4 KiB prompt and 16 output tokens. No retries.
The exact-format score requires a single letter. The choice score also accepts
a single letter in Markdown bold or inline code. Both ignore case and trim
surrounding whitespace. Prose and ambiguous answers fail both scores.
The JSON Lines report records each prompt, raw reply, grade, token counts,
model ID and time. An interrupted trial retains the completed attempts.
Running without --run displays this help and makes no calls.`;

export function scoreReply(text, entry, variant) {
  const normalized = text.trim().toUpperCase();
  const match = /^(?:([A-E])|\*\*([A-E])\*\*|\x60([A-E])\x60)$/.exec(normalized);
  const letter = match && (match[1] || match[2] || match[3]);
  const choice = letter && 'ABCDE'.indexOf(letter) < entry.choices.length ? letter : null;
  const guess = choice === normalized ? choice : null;
  const expected = 'ABCDE'[entry.answers[variant]];
  return { guess, choice, expected, formatValid: guess !== null,
    correct: guess === expected, choiceCorrect: choice === expected };
}

export function selectCases(catalog, id) {
  if (id === undefined) return catalog.slice(0, 12);
  const entry = catalog.find(item => item.id === id);
  if (!entry) throw new Error('Unknown case ' + id);
  return [entry];
}

async function sendPrompt(prompt, key) {
  const response = await fetch(endpoint, {
    method: 'POST',
    redirect: 'error',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': version },
    body: JSON.stringify({ ...settings, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`Anthropic returned HTTP ${response.status}`);
  return response.json();
}

export async function runTrial(entries, send, write) {
  if (entries.length < 1 || entries.length > 12) throw new Error('Select 1 to 12 cases. Use --case for a single case.');
  const questions = entries.flatMap(entry => variants.map(variant => {
    const prompt = makePrompt(entry, variant);
    if (Buffer.byteLength(prompt) > 4096) throw new Error(`${entry.id} exceeds the 4 KiB prompt budget`);
    return { entry, variant, prompt };
  }));
  const timestamp = () => new Date().toISOString();
  const summary = { attempts: 0, correct: 0, choicesCorrect: 0, cases: entries.length,
    casesPassed: 0, flipPassed: 0, holdPassed: 0, choiceCasesPassed: 0, choiceFlipPassed: 0,
    choiceHoldPassed: 0, invalidReplies: 0, inputTokens: 0, outputTokens: 0 };
  const hash = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
  await write({ type: 'start', timestamp: timestamp(), endpoint, apiVersion: version,
    settings, caseIds: entries.map(entry => entry.id), catalogSHA256: hash });
  let results = {};
  for (const { entry, variant, prompt } of questions) {
    const response = await send(prompt);
    const raw = response.content.filter(block => block.type === 'text').map(block => block.text).join('\n');
    const score = scoreReply(raw, entry, variant);
    const { input_tokens, output_tokens } = response.usage;
    await write({ type: 'attempt', timestamp: timestamp(), id: entry.id, variant, prompt,
      raw, ...score, model: response.model, messageId: response.id,
      stopReason: response.stop_reason, usage: response.usage });
    summary.attempts++;
    summary.correct += Number(score.correct);
    summary.choicesCorrect += Number(score.choiceCorrect);
    summary.invalidReplies += Number(score.guess === null);
    summary.inputTokens += input_tokens;
    summary.outputTokens += output_tokens;
    results[variant] = score;
    if (variant === 'hold') {
      const { base, flip, hold } = results;
      summary.casesPassed += Number(base.correct && flip.correct && hold.correct);
      summary.flipPassed += Number(base.correct && flip.correct);
      summary.holdPassed += Number(base.correct && hold.correct);
      summary.choiceCasesPassed += Number(base.choiceCorrect && flip.choiceCorrect && hold.choiceCorrect);
      summary.choiceFlipPassed += Number(base.choiceCorrect && flip.choiceCorrect);
      summary.choiceHoldPassed += Number(base.choiceCorrect && hold.choiceCorrect);
      results = {};
    }
  }
  await write({ type: 'complete', timestamp: timestamp(), ...summary });
  return summary;
}

async function main(args) {
  if (!args.length || (args.length === 1 && args[0] === '--help')) {
    console.log(help);
    return;
  }
  const [flag, file, selector, id] = args;
  if (flag !== '--run' || !file?.endsWith('.jsonl') ||
      !(args.length === 2 || (args.length === 4 && selector === '--case'))) throw new Error(help);
  const entries = selectCases(await loadCatalog(), id);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Set ANTHROPIC_API_KEY before running a trial.');
  const output = await open(file, 'wx');
  const write = item => output.writeFile(JSON.stringify(item) + '\n');
  try {
    const result = await runTrial(entries, prompt => sendPrompt(prompt, key), write);
    console.log(`Choices correct: ${result.choicesCorrect}/${result.attempts} (${result.choiceCasesPassed}/${result.cases} full cases).`);
    console.log(`Correct in exact format: ${result.correct}/${result.attempts} (${result.casesPassed}/${result.cases} full cases). ${file}`);
  } catch (error) {
    const reason = error.cause?.code || error.message;
    await write({ type: 'stopped', timestamp: new Date().toISOString(), reason });
    throw new Error(`Trial stopped; partial report: ${file} (${reason})`);
  } finally {
    await output.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
