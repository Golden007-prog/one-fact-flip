# One Fact Flip

**Change one fact. Should your answer change?**

Play three versions of an everyday decision. In one, a small edit changes the right answer. In another, a different edit leaves it alone. Make all three calls before the game reveals which detail mattered.

**[Play in your browser](https://golden007-prog.github.io/one-fact-flip/)** · [Try the library puzzle](https://golden007-prog.github.io/one-fact-flip/#library-shelf) · [Contribute a case](CONTRIBUTING.md)

Looking for another task? [Browse the Open Toolbox](https://golden007-prog.github.io/one-fact-flip/toolbox/) for nine companion projects, from subtitle repair to prompt-cost estimates.

## Try one here

A shop charged 80 credits. A 20-credit refund reduces the charge as soon as it is posted. Reconciliation confirms a posted refund. Pending refunds are still waiting to post.

| The receipt says | What is the net charge? |
| --- | --- |
| Posted | 20, 60, or 80 credits? |
| Pending | 20, 60, or 80 credits? |
| Reconciled | 20, 60, or 80 credits? |

<details>
<summary>Reveal the three answers</summary>

**60 / 80 / 60.** Switching to pending restores the original 80-credit charge. Switching from posted to reconciled keeps the net at 60. Always subtracting the refund gets two out of three right and misses the decision that matters.

</details>

The case library also asks where to shelve a book, how early a recording session can start, which caption track a cinema should show, and how a revised sensor reading changes a total. Every rule needed to decide is on the card.

[![Play the museum shop receipt case, showing the ledger rule and three possible net charges](docs/game.png)](https://golden007-prog.github.io/one-fact-flip/#refund-window)

## Try your AI

Open a case, choose **Copy AI prompt**, and paste it into a fresh conversation. Select its first answer and repeat in two more fresh conversations with the same settings. Each prompt contains one scenario and its options. The answer key appears in the game after your third call.

The score is out of three. **Change** passes when both the original decision and the changed-outcome decision are correct. **Hold** passes when the original and the same-outcome decision are correct. Copy a spoiler-free result to invite someone else to try the same case.

### What happened in a real run?

Claude Opus 5.5 picked all **9 of 9** correct choices on three launch cases. Only **4 of 9** raw replies were the requested bare letter. For example, the library puzzle produced `**C**`, `A`, and `C`. A grader that accepted only the exact letter would count the first decision as a miss. The pilot records every first reply, including its formatting, along with settings, tokens and displayed costs. [Read the nine-response pilot](runs/playground-pilot.md)

The game runs entirely in your browser. Choose **Save offline** to download the whole game as a single HTML file. The CLI uses the same prompts and grading rules.

## Run locally

Use Node.js 18 or newer. The game and CLI have zero package dependencies.

```sh
git clone https://github.com/Golden007-prog/one-fact-flip.git
cd one-fact-flip
node cli.mjs list
node cli.mjs prompt library-shelf base
node cli.mjs prompt library-shelf flip
node cli.mjs prompt library-shelf hold
```

Record a letter for each prompt. For example, this intentionally mixed response scores 2/3 and exits with status 1.

```sh
node cli.mjs grade refund-window B A B
```

Run `node cli.mjs check` to validate the catalog, `node --test` to run the tests, or `node build.mjs` to generate a standalone `index.html` from the current sources.

An optional Claude trial sends the three prompts in separate API requests and saves first replies, grades, model ID and token counts to a local JSON Lines file. For usage and request limits, run `node scripts/claude-trial.mjs --help`. The browser game, CLI and test suite work without an API key.

## Add a decision from your world

What tiny detail changes an answer in your hobby or job? What other detail *looks* important but changes nothing? Describe both in the [case idea form](https://github.com/Golden007-prog/one-fact-flip/issues/new?template=case-idea.yml), or add one JSON file using the [contribution guide](CONTRIBUTING.md). A second reader should be able to derive every answer from the stated rule alone.

## Design notes

Small edits that move a decision across a boundary have a research history. Contrast sets evaluate such edits, and CheckList pairs behavioral tests with expectations about when outputs should stay stable. One Fact Flip brings those ideas into short public puzzles with one answer-changing edit and one answer-preserving edit in every case. [Gardner et al., 2020](https://aclanthology.org/2020.findings-emnlp.117/) · [Ribeiro et al., 2020](https://aclanthology.org/2020.acl-main.442/)

The one-file contribution format takes inspiration from community projects where a reader can improve a single example. The cases are fictional and the answer keys are public. A score describes the cases and responses tried. A comparison of models would also need independent held-out cases and a fixed sampling protocol. [tldr-pages](https://github.com/tldr-pages/tldr)

[MIT license](LICENSE)
