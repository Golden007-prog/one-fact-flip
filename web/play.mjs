// The standalone build places the shared engine and this block in one module.
{
  const publicGame = 'https://golden007-prog.github.io/one-fact-flip/';
  const byId = (id) => document.getElementById(id);
  // Keep a clean copy before the first round changes the page. A blob download
  // works both on the hosted site and when the game is opened from disk.
  const offlineCopy = new Blob(['<!doctype html>\n', document.documentElement.outerHTML], {
    type: 'text/html;charset=utf-8',
  });
  document.querySelector('a[download]').href = URL.createObjectURL(offlineCopy);
  const node = (tag, value) => {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    return element;
  };
  const letterFor = (index) => String.fromCharCode(65 + index);
  const catalog = JSON.parse(byId('case-data').textContent).map((entry) => validateCase(entry));
  const featured = catalog.find((entry) => entry.id === 'refund-window') ?? catalog[0];
  const collection = [featured, ...catalog.filter((entry) => entry !== featured)];
  const casesById = new Map(collection.map((entry) => [entry.id, entry]));
  let active;
  let order;
  let step;
  let responses;
  let result;
  let noticeTimer;

  function shuffleVersions() {
    const versions = ['base', 'flip', 'hold'];
    for (let i = versions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [versions[i], versions[j]] = [versions[j], versions[i]];
    }
    return versions;
  }

  function copyTextFallback(title, value) {
    byId('copy-title').textContent = title;
    byId('copy-value').value = value;
    byId('manual-copy').showModal();
    byId('copy-value').focus();
    byId('copy-value').select();
  }

  async function copyText(title, value, message) {
    try {
      await navigator.clipboard.writeText(value);
      clearTimeout(noticeTimer);
      byId('notice').textContent = message;
      noticeTimer = setTimeout(() => { byId('notice').textContent = ''; }, 3000);
    } catch {
      copyTextFallback(title, value);
    }
  }

  function renderChoices() {
    const labels = active.choices.map((choice, index) => {
      const letter = letterFor(index);
      const label = node('label');
      label.className = 'option';
      const input = node('input');
      input.type = 'radio';
      input.name = 'answer';
      input.value = letter;
      input.required = true;
      const badge = node('span', letter);
      badge.className = 'letter';
      label.append(input, badge, node('span', choice));
      return label;
    });
    byId('choices').replaceChildren(...labels);
    byId('lock').disabled = true;
  }

  function renderVersion(moveFocus) {
    const position = step + 1;
    byId('case-info').hidden = false;
    byId('reveal').hidden = true;
    byId('turn').hidden = false;
    byId('result').hidden = true;
    byId('version').textContent = 'Version ' + position + ' of 3';
    document.querySelectorAll('#turn .meter i').forEach((segment, index) => {
      segment.className = index === step ? 'current' : index < step ? 'done' : '';
    });
    const scenario = byId('scenario');
    scenario.textContent = active.scenario.replace('{{fact}}', () => active.facts[order[step]]);
    byId('question').textContent = active.question;
    byId('lock-text').textContent = position === 3 ? 'See results' : 'Lock answer';
    renderChoices();
    if (moveFocus) {
      scenario.tabIndex = -1;
      scenario.setAttribute('aria-describedby', 'version');
      scenario.focus();
    }
  }

  function startCase(entry, moveFocus) {
    active = entry;
    order = shuffleVersions();
    responses = {};
    result = null;
    step = 0;
    byId('case-number').textContent = 'Case ' + String(collection.indexOf(entry) + 1).padStart(2, '0');
    byId('category').textContent = entry.category;
    byId('case-title').textContent = entry.title;
    byId('case-rule').textContent = entry.rule;
    document.title = entry.title + ' · One Fact Flip';
    renderVersion(false);
    if (moveFocus) byId('game').focus();
  }

  function selectCase(id) {
    if (location.hash.slice(1) === id) {
      if (active.id !== id) startCase(casesById.get(id), true);
      return;
    }
    location.hash = id;
  }

  function renderLibrary() {
    const rows = collection.map((entry) => {
      const item = node('li');
      const button = node('button');
      button.type = 'button';
      button.append(node('strong', entry.title), node('small', entry.category));
      if (entry.id === active.id) button.setAttribute('aria-current', 'true');
      button.addEventListener('click', () => {
        byId('library').close();
        if (entry.id !== active.id) selectCase(entry.id);
      });
      item.append(button);
      return item;
    });
    byId('case-list').replaceChildren(...rows);
  }

  function pairCheck(label, passed, detail) {
    const row = node('li');
    row.append(node('strong', label + ' · ' + (passed ? 'Passed' : 'Missed')), node('p', detail));
    return row;
  }

  function renderResult() {
    result = grade(active, responses);
    byId('case-info').hidden = true;
    byId('turn').hidden = true;
    byId('reveal').hidden = false;
    byId('result').hidden = false;
    byId('score-title').textContent = result.correct + ' of 3 correct.';
    byId('explanation').textContent = active.explanation;
    byId('pair-checks').replaceChildren(
      pairCheck('Change', result.flipPassed, 'A pass requires correct calls on the original and the version that changes the answer.'),
      pairCheck('Hold', result.holdPassed, 'A pass requires correct calls on both versions that share an answer.'),
    );
    const rows = order.map((variant, index) => {
      const row = node('li');
      const chosen = responses[variant].charCodeAt(0) - 65;
      const expected = active.answers[variant];
      row.append(
        node('strong', 'Version ' + (index + 1) + ' · ' + (result.details[variant] ? 'Correct' : 'Missed')),
        node('small', 'Fact: ' + active.facts[variant]),
        node('p', 'Your call: ' + responses[variant] + ' · ' + active.choices[chosen]),
      );
      if (!result.details[variant]) {
        row.append(node('p', 'Expected: ' + letterFor(expected) + ' · ' + active.choices[expected]));
      }
      return row;
    });
    byId('breakdown').replaceChildren(...rows);
    byId('score-title').focus();
  }

  function shareResult() {
    const gameUrl = /^https?:$/.test(location.protocol) ? new URL(location.href) : new URL(publicGame);
    gameUrl.search = '';
    gameUrl.hash = active.id;
    const score = 'One Fact Flip · ' + active.title + '\n' + result.correct + '/3 correct';
    const pairs = 'Change ' + (result.flipPassed ? '✓' : '✗') + ' · Hold ' + (result.holdPassed ? '✓' : '✗');
    return score + '\n' + pairs + '\n' + gameUrl.href;
  }

  byId('answer-form').addEventListener('change', () => {
    byId('lock').disabled = !document.querySelector('input[name="answer"]:checked');
  });
  byId('answer-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const selected = document.querySelector('input[name="answer"]:checked');
    if (!selected || step >= order.length) return;
    responses[order[step]] = selected.value;
    step++;
    if (step === order.length) renderResult();
    else renderVersion(true);
  });
  byId('copy-prompt').addEventListener('click', () => {
    copyText('Copy AI prompt', makePrompt(active, order[step]), 'Prompt copied');
  });
  byId('copy-result').addEventListener('click', () => copyText('Copy result', shareResult(), 'Result copied'));
  byId('next-case').addEventListener('click', () => {
    const next = collection[(collection.indexOf(active) + 1) % collection.length];
    if (next === active) startCase(active, true);
    else selectCase(next.id);
  });
  byId('replay').addEventListener('click', () => startCase(active, true));
  byId('open-library').addEventListener('click', () => {
    renderLibrary();
    byId('library').showModal();
  });
  byId('close-library').addEventListener('click', () => byId('library').close());
  byId('close-copy').addEventListener('click', () => byId('manual-copy').close());
  document.querySelector('.skip').addEventListener('click', (event) => {
    event.preventDefault();
    byId('game').focus();
  });
  window.addEventListener('hashchange', () => {
    const target = casesById.get(location.hash.slice(1)) ?? featured;
    if (target.id !== active.id) startCase(target, true);
  });
  byId('case-count').textContent = String(collection.length);
  startCase(casesById.get(location.hash.slice(1)) ?? featured, false);
}
