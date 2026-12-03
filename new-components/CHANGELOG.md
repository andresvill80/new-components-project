# Changelog

## 0.22.0
- Review R05 (Date Range Field / Range Calendar): fix: picking a range after another one showed the old and the new together (stale start, end and in-range days): the calendar wrote `className` behind Ext's back, so Ext's own list of the classes of a day was old and the hover preview brought them back; a range can be typed with a hyphen can be typed with a hyphen (with spaces), an en or em dash or "to" whatever the `separator` is (the default separator is an en dash, which nobody types, so `01/03/2026 - 15/03/2026` was refused); right to left works (the Left and Right keys follow the direction of the days, logical CSS properties, mirrored month arrows and range ends); colors can be set at run time with `--nc-daterange-background`, `-color`, `-muted`, `-disabled`, `-accent`, `-accent-text`, `-range`, `-hover`, `-border` and `-focus` (dark pages); the calendar is a `role="group"` named by the new `calendarText` property, and changing the months is announced by a hidden live region that is not rewritten with the days (the title's live region was); days, presets and month buttons are 44 px high on touch screens (`$nc-daterange-touch-size`), and `$nc-daterange-accent-text-color` is new; the number of months is decided again when the window is resized. Node tests (`07-daterange.js`) cover parsing, formatting, the rules, the month matrix and the presets of `NC.daterange.DateRangeUtil`. No existing config, method, event or default changed.

## 0.21.0
- Review R04 (OTP / PIN Field): fix (Modern): `getValue()` returned an empty string after `setValue()` or typing, and `getValues()` of a form lost the code, because `Ext.field.Field.updateValue` replaced the value with the raw value of a field that has no input; the boxes are now its raw value; `complete` now also fires when a digit of a finished code is corrected (it fired only when the code went from incomplete to complete, so a retry was missed); a required field sets `aria-required` and an invalid one `aria-invalid` on every box, and the new `accessibleLabel` config names the group of boxes when the field has no label; the boxes keep their left to right order on a right to left page and use the row's `gap`; colors can be set at run time with `--nc-otp-border`, `-color`, `-background`, `-focus`, `-invalid`, `-locked-background` and `-separator` (dark pages); a whole code pasted or autofilled into any box fills from the first box; changing `separatorAfter`, `length` or `charType` gives the focused box its focus back (and in Modern `setMasked()` no longer rebuilds the boxes); `autoFocus` tries again when a hidden field is shown. Node tests cover the `complete` rule and where a code goes. No existing config, method or default changed.

## 0.20.0
- Review R03 (Stepper / Step Indicator): the indicator is no longer rewritten when nothing in it changed, and a step button that had the keyboard focus keeps it after a change (before, Enter on a step dropped the focus); a change of step is read out by screen readers (hidden live region) and the description and error message of a step are linked to its button (`aria-describedby`); the indicator is a `role="group"` named by the new `accessibleLabel` config (indicator and stepper, default "Progress"); right to left works (logical CSS properties, the Left and Right keys swap); colors can be set at run time with `--nc-stepper-upcoming`, `-active`, `-complete`, `-error`, `-connector`, `-muted` and `-focus` (dark pages); the current step shows the check mark (in the active color) when it is complete, instead of its number; step buttons are 44 px high on touch screens (`$nc-stepper-touch-size`); `goTo` ignores an index that is not a step instead of jumping to the first one; the complete / error state now stays with its step when steps are added or removed, and the active step stays on the same item. Node tests cover the navigation rules, the state per step and the indicator data. No existing config, method, event or default changed.

## 0.19.0
- Review R02 (Skeleton Loader): the plugin no longer leaves the skeleton stuck when another `beforeload` listener cancels the load; a Modern grid or list that gets another store shows the skeleton while that store loads (it listened to `refresh`, which fires only after the load); the standalone skeleton has `role="status"` and a new `loadingText` config (default "Loading", `null` hides it from assistive technology) and the plugin's overlay is `aria-hidden`; changing `animated` or `loadingText` no longer rewrites the markup (the shimmer does not restart); colors can be set at run time with `--nc-skeleton-color`, `--nc-skeleton-highlight` and `--nc-skeleton-overlay-background` (dark pages); gaps use logical CSS properties (right to left); the radius and the space of the presets are SASS variables; a Classic data view keeps the skeleton over the visible part while it scrolls. Node tests cover the markup of the shapes and presets (`NC.skeleton.SkeletonTpl`). No existing config, method, event or default changed.

## 0.18.0
- Review R01 (Avatar / Avatar Group): the group updates its avatars in place when data changes (no flicker, pictures are not loaded again) instead of rebuilding them; initials keep emoji and other characters outside the BMP whole; a disabled selectable avatar no longer fires `select`, is dimmed and leaves the Tab order; new group configs `selectable` (default `true`) and `accessibleLabel`, `role="group"`, one Tab stop with Left / Right / Home / End between avatars; status dot and overlap use logical CSS properties (right to left); `--nc-avatar-ring` sets the ring color on dark backgrounds; the focus ring follows the shape of the avatar (circle, rounded, square), shows after a click as well as with the keyboard, and the focused avatar is raised above its overlapping neighbors; the numeric size font ratio is `NC.avatar.AvatarUtil.fontRatio`, checked against SASS by a Node test. No existing config, method, event or default changed.

## 0.17.1
- Review R00 (package): MIT `LICENSE`, `creator` set, stale template comments removed from `package.json`; the dual list's SASS variables moved under their own heading in `sass/etc/all.scss` (names unchanged); Readme gains requirements, quick start and license; Node tests in `tests/` (run `node tests/run.js`) check the versions agree, SASS values that must match code, the docs index, and the avatar, OTP and dual list utilities.

## 0.17.0
- Gantt Chart, stage 3 of 3 (dependencies): drag from the circle at the end of a bar to another bar to make a finish-to-start link, framed green or red with the reason while dragging (loops, repeated links and links to summaries are rejected by `NC.schedule.Validator`); click a link to select it, Delete to remove it, double click or the right click menu to change its lag; right click a task of the tree for "Add predecessor...", "Add successor..." and "Remove all the links of this task". New: `addDependency`, `removeDependency`, `removeTaskDependencies`, `validateDependency`, `selectDependency`, `getSelectedDependency`, `editDependencyLag`, `startLinkFrom`, `cancelLink`, `showDependencyErrors`, and the events `beforedependencyadd`, `dependencyadd`, `dependencyremove`, `dependencychange`, `dependencyreject`, `dependencyselect`. Same in Classic and Modern. Holding the middle button and moving the mouse pans the timeline in both directions.

## 0.16.0
- Gantt Chart, stage 2 of 3 (editing): drag a bar to move it (a "start no earlier than" constraint, on a working day), drag its end to change the duration, drag the handle under it to set the progress, with a shadow and a tip while dragging and Esc to give up; edit the name, start, days and % done in the tree (an empty start clears the constraint). Every change goes through the cancelable `beforetaskchange`, then the record, the scheduler and the drawing, and `taskchange` fires after the project was scheduled again. New: `readOnly`, `snapToDay`, `applyTaskChanges`, `moveTask`, `resizeTask`, `clearTaskConstraint`. Same in Classic and Modern.

## 0.15.0
- Gantt Chart, stage 1 of 3 (read-only): `nc-gantt`, the tasks of a project in a tree with a timeline of bars and links beside it, for Classic and Modern. The rows stay level while scrolling, opening and closing summaries; the timeline draws only the rows and dates in view; two-row header at four zoom levels (day, week, month, quarter) and a fit to the project; progress, summary and milestone shapes; critical path; weekends and holidays shaded; today line; selection shared with the tree; the project is scheduled by itself when tasks or links change. `NC.gantt.TimeAxis` and `NC.gantt.Geometry` hold the scale and the shapes; `NC.gantt.Timeline` is the same class in both toolkits. `NC.schedule.Fixtures.generateWbs` makes a project with three levels of summaries.

## 0.14.0
- PERT Chart: `nc-pertchart`, the tasks of a project as boxes (early start, duration, early finish, name, late start, slack, late finish) linked by arrows from left to right, with the critical path in red, milestones as diamonds, pan, wheel and pinch zoom, hover highlight, selection, keyboard and screen reader support, a message instead of the drawing when the scheduler finds a problem, and image export. It schedules the project by itself when the tasks or links change. One class for Classic and Modern, on `Ext.draw.Container`; `NC.pert.Layout` does the layering, the ordering of each layer to reduce crossings, and the routes of the arrows. The package now requires `charts`. `NC.schedule.Fixtures.generateStreams` makes a project of parallel streams for charts.

## 0.13.1
- Fix (Classic): the tree picker's dropdown kept the height it had when it opened, so a lazy tree (3 rows) or a node that was expanded later was cut off. It now follows its rows, up to `pickerHeight`.

## 0.13.0
- Scheduling core (`NC.schedule`, no user interface, same in Classic and Modern): `Task` and `Dependency` models with their stores, a working `Calendar` (weekdays and holidays), a `Validator` (self links, unknown ids, duplicates, loops with their path, summary links), and a `Scheduler` that does the forward and backward pass, slack, critical flags and summary roll-up, with `SNET` constraints, lags and milestones. `Fixtures` and `SelfTest` check it against answers worked out by hand. 2,000 tasks and 3,000 links schedule in well under a second.

## 0.12.0
- Kanban Board: `nc-kanban`, the cards of a store in columns by status, moved by dragging, a menu or the keyboard, with WIP limits (warning or enforced), a cancelable `beforecardmove`, collapsible columns, avatars, tags, due dates, a skeleton while loading, and a message for screen readers, for Classic and Modern. `NC.kanban.BoardUtil` and `NC.kanban.CardTpl` hold the shared move, order and markup logic. The board changes the records and never saves them.

## 0.11.0
- Site Map Builder: `nc-sitemapbuilder`, a tree of pages with a properties form and a toolbar: add, rename, delete, move, indent and outdent (buttons, keys and drag and drop), slugs that follow titles and stay unique per level, addresses that follow slugs and position, a depth limit, validation, JSON import and export (lossless) and sitemaps.org XML export, for Classic and Modern. `NC.sitemap.PageNode` and `NC.sitemap.SiteMapUtil` hold the model and the shared logic.

## 0.10.0
- File Drop Zone: `nc-filedropzone`, an area to drop or pick files with validation (type, size, count), a list with previews and progress, concurrent uploads with `Ext.Ajax` and `FormData`, retry, cancel, and a pluggable `uploader`, for Classic and Modern. `NC.filedrop.UploadQueue` and `NC.filedrop.FileModel` hold the shared logic.

## 0.9.0
- Dual List Selector: `nc-duallist`, a form field with an available and a selected list, move buttons, search, reorder, a selection limit, locked items, drag and drop and a full keyboard path, for Classic and Modern. `NC.duallist.SelectionManager` holds the shared add, remove, reorder and drop logic.

## 0.8.0
- Timeline: `nc-timeline`, the records of a store as a vertical line of events with markers, status colors, person avatars, group titles ("Today", "March 2026"), relative dates that refresh every minute, and a left or alternate layout, for Classic and Modern. `NC.timeline.TimelineUtil` holds the shared date, group and class-name helpers.

## 0.7.0
- Tree Picker Field: `nc-treepicker`, a field whose picker is a tree, with single or multiple (checkbox) selection, search, path text, lazy trees and `cascadeCheck`, for Classic and Modern. `NC.treepicker.TreePickerUtil` holds the shared path, value and search helpers.

## 0.6.0
- Date Range Field: `nc-daterangefield` (type or pick a range, presets, min / max, `maxSpan`, one or two submit parameters) and `nc-rangecalendar` (months side by side with keyboard navigation and range preview), for Classic and Modern. `NC.daterange.DateRangeUtil` holds the shared month matrix, range checks, parsing and presets.

## 0.5.0
- OTP / PIN Field: `nc-otpfield` form field with one box per character (numeric or alphanumeric, masked, separator), automatic advance, paste distribution, keyboard navigation and a `complete` event, for Classic and Modern. `NC.otp.OtpUtil` holds the shared character handling.

## 0.4.0
- Stepper / Wizard: `nc-stepper` (card layout of steps with Back / Next, form validation, linear rule, bindable `activeStep`) and `nc-stepindicator` (the step header, keyboard accessible, compact when narrow), for Classic and Modern.

## 0.3.0
- Skeleton Loader: `nc-skeleton` widget (text, circle, rect and list / card / form / table presets) and the `nc-skeleton` plugin that covers a grid, list or form while its store loads, for Classic and Modern.

## 0.2.0
- Avatar and Avatar Group (`nc-avatar`, `nc-avatargroup`) for Classic and Modern, with `NC.avatar.AvatarUtil` for initials and colors.

## 0.1.0
- Package foundation: `NC.Version`, shared SASS globals (`$nc-`), folder layout for shared, Classic and Modern code.
