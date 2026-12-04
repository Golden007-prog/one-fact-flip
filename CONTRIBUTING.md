# Contribute a case

A good case begins with a decision you know well. Think of a mistake someone could make by overlooking a detail, then find a second detail that changes the wording while preserving the answer.

You can [suggest a case in plain English](https://github.com/Golden007-prog/one-fact-flip/issues/new?template=case-idea.yml). Include the shared rule, the three facts and the reason for each answer. Fictional names and amounts work well.

## Submit a playable case

1. Copy [refund-window.json](cases/refund-window.json) into `cases/` under a new lowercase, hyphen-separated name. Use that same name for `id`.
2. Write a neutral title and a rule that supplies everything a reader needs. In `scenario`, replace exactly one piece of information with `{{fact}}`.
3. Write one question and three to five distinct choices. Keep their order the same in every version. Give the original fact in `base`, an answer-changing fact in `flip`, and a different fact with the original answer in `hold`.
4. Enter the zero-based index of each correct choice in `answers`. With choices A, B, C, the indexes are 0, 1, 2. Use `explanation` to show the decisive step and why the hold still works.
5. Ask a second reader to solve the three prompts before showing them the key. Update the rule if two answers could reasonably be correct.
6. Run `node cli.mjs check` and `node --test`. Open a pull request with the new JSON file. To preview your case locally, run `node build.mjs`, open `index.html`, and choose your case in the library.

## What makes a case worth playing?

- State the local policy when a rule varies by place. Specify the rounding rule, cutoff or tie-breaker if one can decide the result.
- Keep the question and the rest of the scenario identical. A single short substitution should account for every change.
- Give each distractor a plausible origin. An unchanged answer in all three versions should reveal a specific missed distinction.
- Use original text and fictional examples. Remove personal details and confidential material from examples inspired by work.
- Explain observations precisely. If a particular model actually missed the case, include the prompt, model version, settings if known, and its first reply when reporting the observation.

Small corrections to a case, its wording, the keyboard experience or the grader are welcome. Contributions are published under the [MIT license](LICENSE).
