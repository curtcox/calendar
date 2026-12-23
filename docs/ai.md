# Optional AI

AI is off until you turn it on, and nothing is sent to a model when a link opens.
The **Ask** tab (from Fragment Kit's AI entry point) proposes changes to the
current calendar; you review them and accept or reject.

## Connecting

- **Paste** needs no account: **Copy prompt**, paste it into any chat, then paste
  the JSON reply back and choose **Review pasted reply**.
- **Your own key or account** (OpenAI, OpenRouter, Anthropic, Gemini or a local
  server) is connected under **More → AI settings**. Keys stay in memory for the
  tab only. You set the spending limits; the site supplies no keys.

## What the model is told

The prompt describes calendar documents and gives a short syntax guide for each
format (`src/ai-type.js`). It asks the model to keep the document's language and
leave unrelated lines alone, and to use https pictures in the format's own way.
Proposals are text edits to the source, plus optionally the calendar settings
(format, layout, anchor month, week start).

## Reviewing a proposal

Before you accept anything, the Ask panel shows the edits and the proposed
calendar as an agenda of the shown month, with its number of events and
problems. Pictures in a proposal are counted but not loaded until you accept, so
model output never makes the browser fetch anything. A proposal whose text is
plainly in another language than the one the document names (iCalendar text in
a Remind document, say) is refused. Accepting is one edit in the editor, so Undo
works as usual.

**Ask** also suggests gallery examples: it searches each example's title,
description, tags and use cases, and with a model connected asks it to pick.

## Evaluation

`ai-suite.json` (written by `npm run ai:suite` from `scripts/ai-suite.mjs`) holds
change cases for each format and a gallery choice. Each change case has a good
and a bad reference, and site checks from `src/ai-type.js`: `parses`,
`sameFormat`, `occurs`, `count`, `marked` and `keepsOthers`. `npm test` checks
that every good reference passes and every bad one fails.

`npm run ai:eval` runs the suite against mock responses. A live comparison is a
manual step with your own keys and a budget:

```bash
TZ=America/Chicago node vendor/fragment-kit-v0.12.1/tools/ai-eval.mjs --adapter scripts/ai-adapter.mjs --suite ai-suite.json --models openai:gpt-4.1-mini-2025-04-14 --output .ai-local/report.json --live --budget 1
```
