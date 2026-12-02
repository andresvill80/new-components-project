---
name: component-review
description: Procedure and rubric for the professional-readiness review of one component (or the package) on the component-review branch. Use when the user starts a review phase (R00-R15), asks to review, tighten or harden a component, or asks what is left in the review. Argument is the phase, e.g. R03.
---

# Component review

Review phases R00-R15 are listed in `ROADMAP.md` (section "Component review"). All work happens on branch `component-review`, one commit per phase. Load the `extjs` skill first. Command rules are those of `CLAUDE.md` rule 5 (ask before any `sencha` command and before each git batch; never run `sencha app watch`).

## 1. Start
1. Read `ROADMAP.md` (review table and Notes). Confirm earlier review phases are `done`, or the user chose this order; otherwise tell the user and stop.
2. Check `.git/HEAD` / `git status`: you must be on `component-review` with a clean tree. If not, ask.
3. Mark the phase `in progress` in the review table.

## 2. Audit (no code changes)
Read every file of the component: `src/`, `classic/src/`, `modern/src/`, `sass/` (shared and toolkit), both demos, `docs/<slug>.md`, CHANGELOG entry. Apply the rubric below and check the SDK (`classic/ext/`, `modern/ext/`) for anything you are not certain exists. Where useful, run pure logic in Node.

Produce a findings list, ranked **High** (bug, API mismatch between toolkits, leak, broken a11y) / **Medium** (robustness, missing edge case, doc mismatch) / **Low** (naming, style, polish). For each: file:line, what is wrong, proposed fix, and whether it changes the public API (breaking or not).

## 3. Approval
Present the findings and wait. The user approves, drops or defers each item. Deferred items go to the phase notes in `ROADMAP.md`. Do not change code before this.

## 4. Fix
Apply approved fixes: shared layer first, then Classic, Modern, SASS, demos (add a demo case for every bug fixed), docs. Keep our public API identical in both toolkits. Add or extend Node self-tests for pure logic.

## 5. Verify
1. Ask to run `sencha app refresh` and `sencha app build development` in `classic/` and `modern/` (name the commands). Fix and repeat until clean.
2. Tell the user to start/restart `sencha app watch`, and give a numbered manual checklist per toolkit: the regression checks plus a step for each fix.

## 6. Document and finish
1. Update `docs/<slug>.md`, add a CHANGELOG entry (`fix`/`improve`), bump the package patch version (minor if new public API).
2. Mark the phase `done` in `ROADMAP.md`; record decisions and deferred items.
3. Ask once for the git batch (status, add, commit `review(<slug>): ...`, push to `component-review`) with the message shown.

## Rubric
1. **API**: configs, methods, events identical in both toolkits; consistent names and defaults; bad input validated; no config clashes with `Ext.Component` getters/setters; events named by intent; documented.
2. **Ext JS rules**: Ext classes/methods first; native calls commented `// native: <reason>`; nothing guessed; shared code uses no toolkit-only classes.
3. **Robustness**: `doDestroy` removes listeners, tasks, stores, DOM refs; handles empty / null / huge / rapid / repeated input; setters during construction guarded; works after hide/show, re-render, `reconfigure`, store replace; no errors in the console.
4. **Accessibility**: keyboard path for every action, ARIA roles/labels/live regions, visible focus, contrast, `prefers-reduced-motion`, touch targets.
5. **Look**: dark/alternate theme, RTL, any size, no hard-coded colors where a theme variable exists, only `nc-` classes and `$nc-` variables.
6. **Performance**: redraw coalescing, large data, timers stopped when hidden or destroyed.
7. **Tests**: pure logic covered by Node self-tests; demo covers edge cases and shows events in the log.
8. **Docs**: page matches code (every config, method, event), examples run, limitations listed.
9. **Build**: both development builds clean, no new warnings.

## Definition of done
- [ ] Findings approved and resolved or recorded as deferred.
- [ ] Both builds clean (user-confirmed run by me with approval).
- [ ] Manual checklist confirmed by the user in both apps.
- [ ] Docs, CHANGELOG, version, ROADMAP updated; phase committed on `component-review`.
