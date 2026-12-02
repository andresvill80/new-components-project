# Gantt Chart

`nc-gantt` shows the tasks of a project as a tree on the left and a timeline on the right, with a bar for every task and the links between them. The two have the same rows and scroll together. It shows what the scheduling core (`NC.schedule`, see [scheduling-core.md](scheduling-core.md)) calculated, and it runs the scheduler itself when the tasks or the links change. Classic and Modern have the same configs, methods and events.

> **Stage 3 of 3: dependencies.** The chart draws and navigates the project, lets the user change tasks (drag a bar, its end or its progress handle, edit cells of the tree) and links (drag from the end of a bar to another bar, select, delete and change the lag of a link, or use the menu of a task).

Classes:

| Class | What it is |
|---|---|
| `NC.gantt.Gantt` (`nc-gantt`) | The chart: tree, splitter and timeline. One class per toolkit with the same API (a tree panel in Classic, a tree grid in Modern). |
| `NC.gantt.Timeline` (`nc-gantttimeline`) | The right half: header, bars and links, drawn with `Ext.draw`. The same class in both toolkits. |
| `NC.gantt.TimeAxis` | The time scale: pixels per day, date to x and back, the two rows of the header. Usable on its own. |
| `NC.gantt.Geometry` | Bar shapes, link routes and visible rows as plain numbers. Usable on its own. |

The package requires the `charts` package (for `Ext.draw`).

## Quick start

```javascript
// Classic and Modern are the same
var project = NC.schedule.Fixtures.createProject(NC.schedule.Fixtures.generateWbs(5, 5, 5, 4));

Ext.create('NC.gantt.Gantt', {
    renderTo: Ext.getBody(),
    height: 520,                               // the chart needs a height
    taskStore: project.taskStore,              // NC.schedule.TaskStore
    dependencyStore: project.dependencyStore,  // NC.schedule.DependencyStore
    projectStart: '2026-01-05',
    calendar: { holidays: ['2026-02-16'] },
    zoomLevel: 'week',
    listeners: {
        taskselect: function (gantt, task) { console.log(task.get('name')); }
    }
});
```

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `taskStore` | NC.schedule.TaskStore | `null` | The tasks. A task with subtasks is a summary. |
| `dependencyStore` | NC.schedule.DependencyStore | `null` | The links. Only `'FS'` links are drawn. |
| `calendar` | Calendar / Object | `null` | For the scheduler, and the days that are shaded (Monday to Friday by default). |
| `projectStart` | Date / String | `null` | For the scheduler (today by default: pass it for a result that is the same every day). |
| `rowHeight` | Number | `28` | Height of a row of the tree and of the timeline. |
| `zoomLevel` | String | `'week'` | `'day'`, `'week'`, `'month'` or `'quarter'`. |
| `columns` | Object[] | `null` | The columns of the tree. The default is the name, the start, the end, the duration and the progress. |
| `showCriticalPath` | Boolean | `true` | Draw the critical tasks and links in red. |
| `showToday` | Boolean | `true` | Draw a line at today. |
| `showNonWorkingTime` | Boolean | `true` | Shade the days that are not worked (when a day is at least 5 pixels wide). |
| `showLabels` | Boolean | `true` | Write the name of a task next to its bar when there is room. |
| `readOnly` | Boolean | `false` | The user cannot drag the bars or edit the cells. The methods (`applyTaskChanges`...) still work, as `setValue` does on a read-only field. |
| `snapToDay` | Boolean | `true` | A task that is moved starts on a working day (the nearest one in the direction of the move). With `false` it can be put on any day, though the scheduler never starts a task on a day that is not worked. |
| `showDependencyErrors` | Boolean | `true` | Show a message with the reason when a link cannot be made. The `dependencyreject` event fires either way. |
| `autoSchedule` | Boolean | `true` | Run the scheduler (and write the results to the records) when the tasks or the links change. With `false` the chart only draws what the records have. |
| `treeWidth` | Number | `540` | Width of the tree; the user can drag the splitter. |
| `styles` | Object | `{}` | The colors of the timeline (see "Styling"). |

## Methods

| Method | Description |
|---|---|
| `zoomIn()` / `zoomOut()` | A step: day, week, month, quarter. The date in the middle of the view stays there. |
| `zoomTo(level)` | Zoom to a level, keeping the date in the middle where it is. (`setZoomLevel(level)` is the config setter.) |
| `fitProject()` | Zoom and scroll so the whole project is in view. The zoom then is between the levels, and `zoomLevel` becomes the nearest one. |
| `scrollToDate(date, center)` | Scroll the timeline so the date is at the left edge, or in the middle. |
| `scrollToTask(id)` | Open the parents of a task, scroll the tree to it and the timeline to its start. |
| `selectTask(id)` / `getSelectedTask()` | Select a task (`null` clears it) and read the selection. |
| `applyTaskChanges(task, changes)` | Change a task (a record or its id): `beforetaskchange` fires (and can cancel), the fields are set, the project is scheduled again, and `taskchange` fires. Returns `false` if it was cancelled. |
| `moveTask(task, date)` | Make a task start on a date: it gets an `SNET` constraint (snapped to a working day with `snapToDay`). |
| `resizeTask(task, endDate)` | Change the duration so the task ends on that day (working days from its start). |
| `clearTaskConstraint(task)` | Take the `SNET` constraint away. |
| `addDependency(from, to, lag)` | Make a finish-to-start link (tasks or ids) if the project allows it. `beforedependencyadd` fires first. Returns the new record, or `null` if it was rejected or cancelled. |
| `removeDependency(dependency)` | Remove a link (record or id). Returns `true` if it was removed. |
| `removeTaskDependencies(task)` | Remove all the links that start or end at a task. Returns how many. |
| `validateDependency(from, to)` | The reason why a link cannot be made (`NC.schedule.Validator` on the project with the link added), or `null`. |
| `selectDependency(dependency)` / `getSelectedDependency()` | Select a link (`null` selects none) and read the selection. |
| `editDependencyLag(dependency)` | Ask for the lag of a link with a prompt and change it. |
| `startLinkFrom(task, role)` / `cancelLink()` | Ask the user to click the other task of a link (`role` is `'predecessor'` or `'successor'`), and give it up. |
| `refresh()` | Schedule and draw now. It happens by itself on changes; call it after a change the chart cannot see (a record changed with `silent: true`). |
| `getScheduleResult()` | The last result of `NC.schedule.Scheduler.schedule`. |
| `getTimeline()` | The timeline component. |

## Events

| Event | Arguments | Description |
|---|---|---|
| `taskselect` | `gantt, task` | A task was selected in the tree, by a click on its bar or row, or with `selectTask`. `task` is `null` when the selection is cleared. |
| `zoomchange` | `gantt, level` | The zoom changed. |
| `schedulechange` | `gantt, result` | The project was scheduled again. |
| `beforetaskchange` | `gantt, task, changes` | A task is going to change (a bar was dragged, a cell edited, or `applyTaskChanges` was called). Return `false` to cancel. The listener can adjust `changes`. |
| `taskchange` | `gantt, task, changes` | A task changed. It fires after the project was scheduled again, so the dates of the task are the new ones. |

`changes` has the fields that change: `name`, `duration`, `percentDone`, or `constraintType` and `constraintDate`.

| Event | Arguments | Description |
|---|---|---|
| `beforedependencyadd` | `gantt, from, to, data` | A link is going to be added (`data` is `{ from, to, type, lag }`; the lag can be changed). Return `false` to cancel. Only links that the validator accepts get here. |
| `dependencyadd` | `gantt, dependency` | A link was added. |
| `dependencyremove` | `gantt, dependency` | A link was removed. |
| `dependencychange` | `gantt, dependency, changes` | The lag of a link changed (`changes` is `{ lag }`). |
| `dependencyreject` | `gantt, from, to, message` | A link cannot be made: a loop, a repeated link, a summary. |
| `dependencyselect` | `gantt, dependency` | A link was selected (`null` when cleared). |

```javascript
listeners: {
    beforetaskchange: function (gantt, task, changes) {
        if (task.get('locked')) {
            return false;                  // the change is not made
        }
    },
    taskchange: function (gantt, task, changes) {
        console.log(task.get('name'), task.get('start'), task.get('end'));
    }
}
```

## Editing

- **Move.** Drag the body of a bar (or a milestone). The task gets a "start no earlier than" constraint (`constraintType: 'SNET'`, `constraintDate`) on the day it was let go; with `snapToDay` that is a working day. The scheduler still starts the task later if what it follows ends later, so a bar may not go where the mouse let it go. Moving a task earlier than it can start does nothing visible, but the constraint stays: clear it with the empty start cell or `clearTaskConstraint`.
- **Duration.** Drag the right end of a bar: the duration is the working days from the start to the day that the mouse is on, at least one.
- **Progress.** Drag the small triangle under the end of the filled part of a bar (it shows on the bar that is selected or under the mouse): `percentDone` from 0 to 100.
- A shadow of the bar and a tip with the new dates (or the progress) show while dragging; the task changes when the bar is let go. `Esc` gives the drag up.
- **Summary** bars cannot be dragged: their dates come from their children. The right end of a milestone does nothing.
- **Touch.** A bar has to be selected before it can be dragged, so a finger that scrolls over bars does not move them.
- **The tree.** Double click (Classic) or double tap (Modern) a cell of the default columns: the name, the start, the days, the % done. The start is not written to the record: it becomes the `SNET` constraint, and an empty start takes the constraint away. A summary can only change its name; a milestone cannot change its days or progress. The end cannot be edited. With your own `columns`, give a column an `editor` (and `editable: true` in Modern) and the edit goes through the chart in the same way.
- **Links.** A link is a finish-to-start record of the dependency store, drawn as an arrow from the end of a bar to the start of the next.
  - **Create.** The bar that is selected or under the mouse shows a small circle after its end. Drag from it to another bar (a milestone too). The bar under the pointer is framed green if the link can be made and red if not, with the reason in a tip ("The links make a loop: A > B > A", "There are two FS links...", "The task X has subtasks: link its subtasks instead"). Let go to make it; `Esc` gives it up. A rejected link fires `dependencyreject` and shows the reason in a message (unless `showDependencyErrors` is `false`).
  - **From the tree.** Right click a row (or use the context menu key): "Add predecessor...", "Add successor..." and "Remove all the links of this task". The first two ask for the other task: a message appears over the timeline, and the next click on a bar or a row of the tree makes the link (`Esc` cancels). This is also the way to link to a task inside a closed summary, or to use no mouse drag.
  - **Select, delete, lag.** Click an arrow to select it (it is thicker). `Delete` or `Backspace` removes it. A double click, or the right click menu ("Edit the lag...", "Delete the link"), asks for the lag in working days (a whole number, negative for an overlap).
  - **Rules.** The links are checked with `NC.schedule.Validator` on the project with the new link added: no loops, no link to itself, no link twice, no link to or from a summary (a summary takes the dates of its subtasks), FS only. Only a link that passes fires `beforedependencyadd`.
  - After any change to the links the project is scheduled again and the bars, the critical path and the PERT chart on the same stores follow. `readOnly` turns off all of it (the methods still work).
- Every change goes through `beforetaskchange`, then the record is updated, the scheduler runs again a moment later (changes that come together run it once), the bars and the tree are drawn again, and `taskchange` fires.

## How the tree and the timeline stay together

- **Same rows.** The rows of the tree are the nodes that its store keeps in its flat data (the ones whose parents are open), and the timeline reads the same list: row `i` is `taskStore.getAt(i)`.
- **Vertical scroll** belongs to the tree. The timeline is told how far it is scrolled, and the wheel or a vertical drag on the timeline is sent to the tree.
- **Horizontal scroll** belongs to the timeline, which has its own scrollbar under the bars. A drag on the background, holding the middle button and moving the mouse (this pans in both directions), `Shift` and the wheel, and the scrollbar move it; `Ctrl` and the wheel zoom.
- **Height of a row.** `rowHeight` is given to the tree with a style sheet, then the real height of a row and the distance from the top of the chart to the first row are measured, and the timeline uses what was measured. If the theme adds a border, the chart corrects the style sheet once so the rows get the height that was asked. This is why the bars are in line with the rows in any theme.

## What is drawn

Only what is in view: the rows between the top and the bottom, and the dates between the left and the right. It is drawn again, at most once every 16 ms, when the scroll or the data change, so a thousand tasks are as quick as ten (about 10 ms a drawing).

- **Bars** go from the `start` to the `end` of a task (the fields `NC.schedule.Scheduler` writes). The part that is done is darker. A **summary** is a bracket, and a **milestone** is a diamond in the middle of its day.
- **Critical** tasks and links are red. A link is critical when both tasks are and it decides when the second one starts.
- **Links** are arrows from the end of a task to the start of the next, with elbows that go around the bars. A link to a task that is inside a closed summary goes to the row of that summary, as in MS Project.
- **Header**: two rows, from the zoom level: days over weeks, weeks over months, months over years, quarters over years. A label is only written if it fits in its unit.
- **Shading** of weekends and the holidays of the calendar, and a line for today.

## Time scale

| Level | Pixels per day | Top row | Bottom row |
|---|---|---|---|
| `day` | 40 | weeks | days |
| `week` | 14 | months | weeks |
| `month` | 4 | years | months |
| `quarter` | 1.4 | years | quarters |

`NC.gantt.TimeAxis` can be used alone: `dateToX(date)`, `xToDate(x)`, `getTicks(fromX, toX)` and `getWidth()`. A date takes its whole day: it is at `dateToX(date)` and its day ends one `dayWidth` later, and the end of a task (its last day, inclusive) is drawn to the end of that day. The scale goes from a week before the start of the project to two weeks after its end.

## Styling

A canvas cannot read SASS variables: the colors of the bars are the `styles` config. Any of: `barFill`, `barStroke`, `progressFill`, `criticalFill`, `criticalStroke`, `criticalProgress`, `summaryFill`, `milestoneFill`, `link`, `criticalLink`, `nonWorking`, `today`, `gridLine`, `rowLine`, `selectedRow`, `selected`, `headerFill`, `headerText`, `headerLine`, `text`, `ghostFill` and `ghostStroke` (the shadow of a bar that is dragged), `tipFill` and `tipText` (the tip), `linkOk` and `linkBad` (the frame and tip of a link that is dragged) and `fontFamily`.

```javascript
styles: { barFill: '#81c784', barStroke: '#2e7d32', progressFill: '#1b5e20' }
```

SASS variables in `sass/etc/all.scss`: `$nc-gantt-border-color` and `$nc-gantt-background`. Classes: `.nc-gantt`, `.nc-gantt-tree`, `.nc-gantt-timeline`, `.nc-gantt-scroller`.

## Examples

```javascript
// Other columns in the tree
{
    xtype: 'nc-gantt',
    taskStore: tasks,
    dependencyStore: links,
    columns: [
        { xtype: 'treecolumn', text: 'Task', dataIndex: 'name', flex: 1 },
        { text: 'Slack', dataIndex: 'totalSlack', width: 70 }
    ]
}
```

```javascript
// Share the stores with a PERT chart: both follow any change
var tasks = project.taskStore, links = project.dependencyStore;

[{ xtype: 'nc-gantt', taskStore: tasks, dependencyStore: links },
 { xtype: 'nc-pertchart', taskStore: tasks, dependencyStore: links }]
```

## Known limitations

- Only finish-to-start links: no start-to-start, finish-to-finish or start-to-finish.
- A link cannot be dragged to a task that is inside a closed summary (it is not a row): open the summary, or use "Add predecessor..." / "Add successor..." from the tree.
- The timeline does not scroll by itself while a bar is dragged near its edge: scroll first, then drag.
- Only finish-to-start links; no resources, baselines, undo or printing.
- The scale is the project plus a margin: tasks that are scheduled outside of it (a constraint far away) are not seen.
- The tree needs real rows: a tree with `variableHeights`, grouping or filtering that hides rows the store still holds is not supported.
- Touch: a one-finger drag moves the timeline and a tap selects a row, but the pinch to zoom is not done (use the zoom buttons).
- A closed summary's links are drawn on its row, so two links that join the same pair of rows are drawn once.
