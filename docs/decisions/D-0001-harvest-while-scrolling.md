---
id: D-0001
title: Harvest messages incrementally while scrolling up instead of exporting the settled DOM
date: 2026-12-13
status: accepted
session: ses_d8f9c399effejQaWcEJOe7frE7
supersedes: none
superseded_by: none
scope: [geminy_chat_exporter.js]
revisit_if: "Gemini again renders the full conversation into the DOM on load (message-loop-item count equals total turns without any scrolling), or DOM harvesting repeatedly loses chunks on real chats"
---

## Context

The exporter saved only the last part of a chat and did not visibly scroll:
"він не прокручує вміст, і зберігає лише останню частину" (user, 2026-12-13).
The v2.1 code (commit `bbbc061`) picked the scroll container with
`querySelector('main, ...')`, i.e. the first match — `<main>`, not the nested
scroller — so `scrollTop = 0` was a no-op and the height-stability check
passed after ~2 s. Gemini also materially renders only the window of turns
near the viewport and unmounts the rest, so a single settled-DOM query
cannot see the whole conversation.

## Decision

Scroll to the top incrementally (viewport-sized steps, `behavior: 'instant'`)
and, at every step, clone-harvest the currently rendered message turns,
merging batches by text fingerprint in chronological order
(`mergeMessageBatch`). Export uses the harvested clones, not a final DOM
query. Completion requires being at the very top with scroll height and
harvested count stable across 5 checks (counted only at the top); safety
timeout is 120 s. The real scroller is found by walking ancestors of the
first message (`findScrollContainer`), not by a guessed selector list.

## Alternatives

### Jump to top, then export the DOM (pre-fix v2.1 behaviour)

**Rejected because:** the container pick made the jump a no-op, and even with
the right container the settled DOM only holds the top window — the tail is
unmounted by then. This is exactly the reported "only the last part" symptom
inverted.

**Revisit if:** Gemini stops unmounting off-screen turns (verified by
exporting a long chat after a settle at the top and matching turn count).

### No-scroll instant export (original May 2026 version)

The first version (`374f0d6`, 2026-05-28) queried
`.conversation-container, message-loop-item` directly with no scrolling and
worked instantly — evidence that Gemini then rendered the full chat in the
DOM. Scrolling was only added in `bbbc061` (2026-06-09).

**Rejected because:** under the current rendering the nodes for off-screen
turns do not exist in the DOM, so there is nothing to query until they are
scrolled into the window.

**Revisit if:** `document.querySelectorAll('message-loop-item').length`
equals the real number of turns on a long chat without scrolling.

### Intercept Gemini's network/API responses instead of scraping the DOM

**Rejected because:** relies on unofficial endpoints, auth/session details
and response shapes that change without notice; DOM harvesting works with
the structure the page already exposes to the user.

**Revisit if:** DOM harvesting repeatedly loses chunks on real chats despite
stepped scrolling, making the DOM an unreliable source.

## Consequences

- Export visibly scrolls through the whole chat and takes seconds on long
  chats; this is accepted as the price of completeness.
- Known limitation: two turns with identical full text share a fingerprint
  and may be merged into one in the export.
- Tests cover container detection, wrapper filtering and batch merging in
  `test/geminy_chat_exporter.test.js`.

## Evidence (path:line / commit / quote)

- User report: "він не прокручує вміст, і зберігає лише останню частину"
- `geminy_chat_exporter.js:106` `MESSAGE_SELECTOR`; `:128` `findScrollContainer`; `:160` `mergeMessageBatch`; `:177` `scrollToTopAndLoad`
- Commit `17f633f` — fix landed
- `git show 374f0d6` — original no-scroll exporter; `bbbc061` — scrolling added
