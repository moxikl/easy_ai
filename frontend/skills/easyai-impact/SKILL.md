---
name: easyai-impact
description: Report token usage and estimate electricity, cooling water, CO₂, electricity cost and equivalent Google searches for a selected Codex CLI, Claude Code or OpenCode v2 export. Optionally share token counts with EasyAI Community Impact.
---

Run `python3 scripts/impact.py AGENT EXPORT` relative to this skill directory. Use the user's chosen export. Avoid opening its transcript in chat. Present the reported token counts alongside the five local estimates in the user’s language. It needs Python 3.8+ and no packages.

Supported exports:

- `codex` — output of one fresh `codex exec --json` invocation, with its thread start and completed turn. Use a separate export for each new task. Resumed or interactive Codex histories are outside this format.
- `claude-code` — the JSON result of `claude -p --output-format json`.
- `opencode` — `opencode session export SESSION_ID --sanitize` from OpenCode v2. Each assistant message with reported usage is counted once across repeat exports.

The UTC reporting day defaults to the file modification day. Pass `--day YYYY-MM-DD` for the intended reporting day when importing a copied or historical export. For sessions spanning days the report groups the selected export under that day.

The estimates apply EasyAI’s short-context text profile to the reported counts. The calculation treats all input as uncached, including any reused context. Agent sessions with a long context, cache hits or tool execution can differ substantially. The model covers text inference and the euro figure covers electricity only.

For methodology questions, use the same benchmarks as the web analyzer. The input and output rates are a linear approximation of [Epoch AI’s GPT-4o scenarios](https://epoch.ai/gradient-updates/how-much-energy-does-chatgpt-use). Cooling uses the ratio in [Google’s Gemini study, table 2](https://arxiv.org/html/2508.15734v1). Electricity emissions use the [EPA US delivered-grid factor for 2022](https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references). Keep the year with the [Google Search comparison](https://googleblog.blogspot.com/2009/01/powering-google-search.html).

Only when the user requests publication to a specific EasyAI deployment, rerun with `--share API_BASE`. Each receipt includes a derived deduplication ID, agent name, UTC day, input tokens and output tokens. Repeat delivery of the same records is safe.

The downloadable package includes the school's privacy notice in `legal/privacy.html` and an explanation of the estimates in `legal/disclaimer.html`.
The English and German EU funding emblems and disclaimers are in the funding sections of the same packaged disclaimer.
