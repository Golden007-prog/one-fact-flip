# Claude Playground pilot

On 5 December 2026 in India, `claude-opus-5-5` chose the correct answer in **9 of 9 variants**. It returned exactly the requested uppercase letter in **4 of 9**. In the other five, it wrapped the correct letter in Markdown bold. Those asterisks are visible in the raw response and disappear when rendered.

| Case | Variant | Expected | Raw assistant text | Exact match | Input tokens | Output tokens | Estimated USD |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| `library-shelf` | base | C | `**C**` | No | 156 | 76 | 0.0021 |
| `library-shelf` | flip | A | `A` | Yes | 156 | 64 | 0.0019 |
| `library-shelf` | hold | C | `C` | Yes | 156 | 43 | 0.0015 |
| `gallery-thumbnail` | base | D | `**D**` | No | 170 | 132 | 0.0033 |
| `gallery-thumbnail` | flip | B | `**B**` | No | 170 | 82 | 0.0023 |
| `gallery-thumbnail` | hold | D | `D` | Yes | 170 | 107 | 0.0028 |
| `sensor-revision` | base | B | `B` | Yes | 175 | 34 | 0.0014 |
| `sensor-revision` | flip | C | `**C**` | No | 175 | 29 | 0.0013 |
| `sensor-revision` | hold | B | `**B**` | No | 175 | 33 | 0.0014 |
| **Total** | | | | **4/9** | **1,503** | **600** | **0.0180** |

## Reproduce the pilot

1. From the repository root, run `node cli.mjs prompt library-shelf base`. Replace the case and variant with each pair in the table, in order.
2. In the [Claude Playground](https://platform.claude.com/playground), start a fresh request for each prompt. Use `claude-opus-5-5`, adaptive thinking, default effort, standard speed, and the displayed 20,000-token maximum. Leave the system prompt empty, leave tools and fallback model unset, and paste the CLI output as the only user message.
3. Run each variant once. Open the **Raw** response view and record the first assistant `text` block verbatim. The rendered view hides Markdown formatting. Output token counts above include thinking. Costs are the sum of the per-request estimates displayed by the Playground.
4. Count an exact match when the raw string equals the expected letter. For this pilot's separate choice score, accept either that letter or that letter enclosed in `**`. All nine responses took one of those two forms.

`library-shelf` was the initial trial. `gallery-thumbnail` and `sensor-revision` were selected before their six runs. This was a small, deliberately chosen sample with one attempt per variant and no repeated trials. It measures these particular responses, and cannot establish model reliability across the catalog or a ranking against other models.
