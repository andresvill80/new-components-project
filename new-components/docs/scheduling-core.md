# Scheduling core

The classes in `NC.schedule` calculate a project schedule: when each task can start and end, how much it can slip, and which tasks are critical (the critical path method, CPM). They have no user interface and use only core Ext JS, so they run the same in Classic and Modern. The PERT chart (Phase 13) and the Gantt chart (Phase 14) draw what they calculate.

| Class | What it is |
|---|---|
| `NC.schedule.Task` | The model of a task (a tree node). |
| `NC.schedule.Dependency` | The model of a link between two tasks. |
| `NC.schedule.TaskStore` | A tree store of tasks. |
| `NC.schedule.DependencyStore` | A store of links. |
| `NC.schedule.Calendar` | Working weekdays and holidays; all the date arithmetic. |
| `NC.schedule.Validator` | Finds problems in the tasks and links. |
| `NC.schedule.Scheduler` | Does the calculation and writes the results. |
| `NC.schedule.Fixtures` | Sample projects with answers worked out by hand. |
| `NC.schedule.SelfTest` | Runs the fixtures and more, and reports what passed. |

## Quick start

```javascript
// Classic and Modern are the same
var tasks = Ext.create('NC.schedule.TaskStore'),
    links = Ext.create('NC.schedule.DependencyStore'),
    result;

tasks.loadTasks([
    { id: 'a', name: 'Design', duration: 3, leaf: true },
    { id: 'b', name: 'Build', duration: 5, leaf: true },
    { id: 'c', name: 'Release', duration: 0, milestone: true, leaf: true }
]);

links.add([
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' }
]);

result = NC.schedule.Scheduler.schedule(tasks, links, {
    projectStart: '2026-01-05',
    calendar: { holidays: ['2026-01-14'] }
});

if (result.ok) {
    result.projectFinish;    // a Date
    result.criticalPath;     // ['a', 'b', 'c']
    tasks.getNodeById('b').get('start');   // a Date: written by the scheduler
} else {
    result.errors;           // [{ type, message, ids }]
}
```

## The model

### Task fields

You set these:

| Field | Type | Default | Description |
|---|---|---|---|
| `name` | String | | The name. |
| `duration` | Integer | `1` | Working days. A whole number, `0` or more. |
| `milestone` | Boolean | `false` | A milestone has no duration: it is scheduled as if `duration` were `0`. |
| `percentDone` | Number | `0` | Progress, 0 to 100. |
| `constraintType` | String | `null` | `null` or `'SNET'` (start no earlier than). |
| `constraintDate` | Date | `null` | The date of the constraint (a `Date` or `'Y-m-d'`). If it is not a working day, the next working day is used. |

The scheduler calculates these (`persist: false`, so they are never saved or marked as modified):

| Field | Description |
|---|---|
| `start` | The first working day of the task (the same as `earlyStart`). |
| `end` | The last working day worked, inclusive (the same as `earlyFinish`). A task of one day starts and ends on the same date. |
| `earlyStart`, `earlyFinish` | The earliest the task can start and end. |
| `lateStart`, `lateFinish` | The latest it can start and end without delaying the project. |
| `totalSlack` | Working days the task can slip without delaying the project. |
| `critical` | `true` when `totalSlack` is `0` or less. |

A task with children is a **summary**: it is not scheduled itself (see "Summaries"). A task with no children should have `leaf: true` in its data, or a tree shows it as a folder. `isSummary()` and `getEffectiveDuration()` are on the model.

### Dependency fields

| Field | Description |
|---|---|
| `from`, `to` | The ids of the tasks, of any type. |
| `type` | `'FS'` (finish to start). `'SS'`, `'FF'` and `'SF'` are accepted by the field and reported as not supported yet. |
| `lag` | Working days, negative allowed. |

With a lag of `0`, `to` starts on the working day after `from` ends. A lag of `2` makes it start two working days later. A lag of `-1` makes it start on the day `from` ends (they overlap by one day).

## The algorithm

Everything is counted in whole **working days** from the project start, which is day `0`. Only at the end is a day number turned into a date with the calendar. That is why weekends and holidays do not complicate the algorithm.

For each task (a milestone counts as `duration` of `0`):

1. **Forward pass**, tasks in dependency order (Kahn's algorithm):
   - `ES = max(0, SNET day, EF of each predecessor + lag)`
   - `EF = ES + duration`
2. **Project duration** = the biggest `EF`.
3. **Backward pass**, tasks in reverse order:
   - `LF = min(project duration, LS of each successor - lag)`
   - `LS = LF - duration`
4. **Slack** = `LS - ES` (the same as `LF - EF`). **Critical** when `slack <= 0`.

`EF` and `LF` are the day *after* the last day worked: a task of 3 days that starts on day 0 has `EF` of 3, and a successor can start on day 3.

Notes:

- `LF` is also limited by the project duration. Without this, a negative lag would give a task more slack than it has.
- A negative lag cannot put a task before the project start: `ES` is never below `0`.
- An `SNET` constraint only limits the forward pass. Slack never comes out negative, because the project duration already includes the delay.
- The critical path (`criticalPath`) is the list of ids of the critical tasks, not the summaries, ordered by early start and then by calculation order. Parallel paths of the same length are all critical.

### From days to dates

For day number `n`, the date is the `n`th working day counted from the project start (day `0` is the project start itself, or the next working day if it is not one).

| Value | Date |
|---|---|
| `start`, `earlyStart` | day `ES` |
| `end`, `earlyFinish` | day `EF - 1` (the last day worked) |
| `lateStart` | day `LS` |
| `lateFinish` | day `LF - 1` |

A **milestone** (duration `0`) happens at the *start* of its day: `start` and `end` are both day `ES`. So a milestone that follows a task that ends on a Friday is on the Monday. `projectFinish` is the latest `end` of all tasks, so a milestone at the very end makes the project finish on its date. `duration` of the result is the biggest `EF` (a count of working days).

### Summaries

A summary is not scheduled, and links to or from it are an error: link its subtasks instead.

| Field | Value |
|---|---|
| `start`, `earlyStart` | the earliest start of its subtasks |
| `end`, `earlyFinish` | the latest end of its subtasks |
| `lateStart`, `lateFinish` | the earliest late start and the latest late finish |
| `totalSlack` | the smallest slack of its subtasks |
| `critical` | `true` if any subtask is |
| `duration` | working days from its start to its end (`0` if all are milestones) |
| `percentDone` | the average of its subtasks, weighted by their duration |

## Calendar

```javascript
var calendar = Ext.create('NC.schedule.Calendar', {
    workingDays: [1, 2, 3, 4, 5],         // 0 is Sunday; this is the default
    holidays: ['2026-12-25', new Date(2026, 0, 1)]
});
```

| Method | Description |
|---|---|
| `isWorkingDay(date)` | Tells whether the date is worked. |
| `nextWorkingDay(date)` | The first working day on or after the date. |
| `previousWorkingDay(date)` | The last working day on or before the date. |
| `addWorkingDays(date, n)` | Moves `n` working days. With `n` of `0` or more the count starts at the first working day on or after the date; with a negative `n` at the last on or before it. Friday plus 1 is Monday; Saturday plus 0 is Monday; Saturday plus 1 is Tuesday. |
| `workingDaysBetween(a, b)` | Working days `d` with `a <= d < b`; negative if `b` is before `a`. |
| `getWorkingDays(start, count)` | `count` consecutive working days, starting at the first working day on or after `start`. |
| `toDate(value)` | Reads a `Date` or a `'Y-m-d'` text as a date at midnight. |

All dates are at day precision (midnight) and the methods never change the date they are given. A calendar with no working day, or whose holidays cover about ten years, raises an error.

## Validator and errors

The scheduler runs the validator first. With any error, **nothing is written** and the result has `ok: false`. Each error is `{ type, message, ids }` (`ids` are the task ids as text).

| `type` | Meaning |
|---|---|
| `duplicate-id` | Two tasks have the same id. |
| `bad-duration` | A duration that is not a whole number of days, or is negative. |
| `bad-constraint` | `SNET` without a date. |
| `unsupported-constraint` | A constraint other than `SNET`. |
| `unknown-task` | A link names a task that does not exist. |
| `self-link` | A task is linked to itself. |
| `summary-link` | A link goes to or from a summary. |
| `unsupported-type` | A link that is not `'FS'`. |
| `bad-lag` | A lag that is not a whole number. |
| `duplicate-link` | The same `from`, `to` and `type` twice. |
| `cycle` | The links make a loop. `ids` is the path, with the first task repeated at the end (`C, A, B, C`). |

The texts are in `NC.schedule.Validator.texts`, to translate.

## Scheduler API

`NC.schedule.Scheduler.schedule(taskStore, dependencyStore, options)`:

| Option | Default | Description |
|---|---|---|
| `projectStart` | today | A `Date` or `'Y-m-d'`. If it is not a working day, the next one is used. Pass it when you want the same result every day. |
| `calendar` | Monday to Friday | A `NC.schedule.Calendar`, or the config of one. |
| `write` | `true` | `false` calculates and returns the result without touching the records. |
| `silent` | `false` | `true` writes the records without firing events. |

The result:

| Property | Description |
|---|---|
| `ok` | `false` if there are errors. |
| `errors` | The problems (see above). |
| `projectStart`, `projectFinish` | Dates. |
| `duration` | Working days of the project. |
| `criticalPath` | Ids of the critical tasks, by early start. |
| `tasks` | By id as text: `start`, `end`, `earlyStart`, `earlyFinish`, `lateStart`, `lateFinish`, `totalSlack`, `critical`, `percentDone`, `summary`, and the day numbers `esIndex`, `efIndex`, `lsIndex`, `lfIndex` (and `startIndex`, `endIndex`, `lateStartIndex`, `lateEndIndex`). The PERT chart can use the day numbers. |
| `order` | The ids of the scheduled tasks in the order they were calculated (a task after all it depends on). |
| `elapsed` | Milliseconds taken. |

`scheduleData(tasks, links, options)` does the same on plain arrays with no stores and no records (see its comments for the shape). The scheduler holds no state: the same input always gives the same output, and scheduling twice is safe.

### What it writes

`start`, `end`, `earlyStart`, `earlyFinish`, `lateStart`, `lateFinish`, `totalSlack` and `critical` of every task, plus `percentDone` and `duration` of the summaries. They are written at the end, inside one `beginUpdate` / `endUpdate` of the task store, with `dirty: false`: no record shows as modified, and the calculated fields are never saved (`persist: false`). The dates are new `Date` objects for each record, so changing one does not change another.

Call `schedule` again after any change to a duration, a link, a constraint, the calendar or the project start. To recalculate on changes, listen to the stores yourself: the scheduler does not watch them.

## Fixtures and the self test

`NC.schedule.Fixtures` has nine sample projects whose answers were worked out by hand: the textbook example, parallel paths of the same length, positive and negative lags, an `SNET` constraint, weekends and a holiday, milestones, a summary, a loop, and links with problems. `Fixtures.generate(tasks, links, seed)` makes a big project for speed tests.

`NC.schedule.SelfTest.run()` returns `{ ok, total, passed, failed, elapsed, results, performance }`. It checks the calendar, every fixture, that the results are written and not marked as modified, that a loop writes nothing, and that 2,000 tasks and 3,000 links schedule in under a second. The "Scheduling core" page of both test apps shows it.

## Speed

Measured in a desktop browser: 2,000 tasks and 3,000 links in about 60 to 130 ms; 10,000 tasks and 15,000 links in under 300 ms. The calculation runs on plain arrays. The cost of making the records is higher than the scheduling.

## Known limitations

- Only finish to start (`FS`) links are calculated, and only the `SNET` constraint.
- No links to or from summary tasks.
- No resources, no partial days (the smallest unit is a working day), and no different calendars per task.
- Durations are whole days: a task of half a day is not possible.
- A task is scheduled as early as it can: there is no "as late as possible" mode.
- Tasks that are not loaded in a tree store (lazily loaded nodes) are not seen.
- Dates before the project start are not calculated: a negative lag cannot move a task before day `0`.
