# PERT Chart

`nc-pertchart` draws a project as a PERT chart: a box for every task, linked by arrows from left to right, with the critical path in red. It shows what the scheduling core (`NC.schedule`, see [scheduling-core.md](scheduling-core.md)) calculated, and it runs the scheduler itself when the tasks or links change. It is **one class** for Classic and Modern: it extends `Ext.draw.Container`, which both toolkits have, and uses only core events.

Classes: `NC.pert.PertChart` (`nc-pertchart`) and `NC.pert.Layout` (where the boxes and the arrows go: plain data in, plain data out, usable on its own).

The package requires the `charts` package of the SDK (for `Ext.draw`). It is in the `requires` of the package, so an app that requires `new-components` gets it.

## Quick start

```javascript
// Classic and Modern are the same
var project = NC.schedule.Fixtures.createProject(NC.schedule.Fixtures.get('textbook'));

Ext.create('NC.pert.PertChart', {
    renderTo: Ext.getBody(),
    width: 900,
    height: 400,
    taskStore: project.taskStore,              // NC.schedule.TaskStore
    dependencyStore: project.dependencyStore,  // NC.schedule.DependencyStore
    projectStart: '2026-01-05',
    listeners: {
        taskselect: function (chart, task) { console.log(task.get('name')); }
    }
});
```

The chart needs a size (`width` and `height`, or a layout that gives it one).

## What is in a box

```
 Jan 8 |  4  | Jan 13      early start | duration | early finish
-----------------------
          B                 the name
-----------------------
 Jan 8 |  0  | Jan 13      late start  | slack    | late finish
```

Every value is a field of the task record that the scheduler wrote, so the chart always agrees with `NC.schedule.Scheduler`. `nodeFields` says which field goes where. A **milestone** is a diamond with its name and its date. **Summary** tasks (the ones that have subtasks) are not drawn, only their subtasks.

A box and a link are **red** when they are on the critical path. A link is critical when both its tasks are and it is the one that decides when the second task starts.

## Configs

| Config | Type | Default | Description |
|---|---|---|---|
| `taskStore` | NC.schedule.TaskStore | `null` | The tasks. |
| `dependencyStore` | NC.schedule.DependencyStore | `null` | The links. Only `'FS'` links are drawn. |
| `calendar` | Calendar / Object | `null` | For the scheduler (Monday to Friday by default). |
| `projectStart` | Date / String | `null` | For the scheduler (today by default: pass it for a result that is the same every day). |
| `nodeWidth` | Number | `160` | Width of a box, in pixels at a zoom of 1. |
| `nodeHeight` | Number | `80` | Height of a box. |
| `layerGap` | Number | `60` | Space between two columns of boxes. |
| `rowGap` | Number | `24` | Space between two boxes of a column. |
| `showCriticalPath` | Boolean | `true` | Draw the critical tasks and links in red. |
| `showSlack` | Boolean | `true` | Show the slack in the box. |
| `autoSchedule` | Boolean | `true` | Run the scheduler (and write the records) when the stores change. With `false` the chart only draws what the records have; your application must schedule them. |
| `nodeFields` | Object | `{}` | Which task field goes in each place: `start`, `duration`, `finish` (top), `title` (middle), `lateStart`, `slack`, `lateFinish` (bottom). The defaults are `earlyStart`, `duration`, `earlyFinish`, `name`, `lateStart`, `totalSlack` and `lateFinish`. Only the places you give are changed. |
| `dateFormat` | String | `'M j'` | `Ext.Date` format of the dates in the boxes. |
| `styles` | Object | `{}` | Colors and font (see "Styling"). |

## Methods

| Method | Description |
|---|---|
| `fit()` | Zoom and move so all of the chart is in view. |
| `zoomIn()` / `zoomOut()` | A step, around the center. |
| `setZoom(scale)` / `getZoom()` | The scale, from `0.1` to `3`. `1` is the size of the configs. |
| `scrollToTask(id)` | Put a task in the middle of the view. |
| `selectTask(id)` / `getSelectedTask()` | Select a task (`null` clears it) and read the selection. |
| `refresh()` | Schedule, lay out and draw now. It happens by itself on changes; call it after a change the chart cannot see (a record changed with `silent: true`). |
| `getScheduleResult()` | The last result of `NC.schedule.Scheduler.schedule`. |
| `getPertLayout()` | The last layout of `NC.pert.Layout` (`null` while a message is shown). |
| `exportImage(config)` | Saves the view as an image with `download` (see "Saving an image"). |

## Events

| Event | Arguments | Description |
|---|---|---|
| `taskselect` | `chart, task` | A task was selected (a click, a tap, the keyboard or `selectTask`). `task` is `null` when the selection is cleared. |
| `layoutchange` | `chart` | The chart was scheduled and drawn again, or shows a message. |

## Behavior

- **Changes:** a change to the name, duration, milestone, constraint or progress of a task, to a link, or to the structure of the tasks, makes the chart schedule, lay out and draw again about 60 ms later (changes that come together make one). The fields that the scheduler writes do not start another round.
- **Errors:** if the scheduler reports a problem (a loop, a link to an unknown task...), the chart shows the messages in place of the drawing. The selection is cleared. It comes back by itself when the problem is gone.
- **Pan and zoom:** drag the background to pan; turn the wheel to zoom around the pointer, or pinch; `fit()` shows everything. The view stays where the user put it when the chart is redrawn; it fits again after `fit()` or while the user has not moved it.
- **Hover and select:** hovering a box highlights it and the tasks before and after it, and dims the rest; a click or tap selects it, with a blue border.
- **Far away:** below a zoom of `0.35` the texts are not drawn, only the boxes and the links, which keeps big charts quick.
- **Keyboard:** the chart can be focused (Tab). Right goes to the next task along a link, left to the previous one, up and down to the task above or below in the same column; `Enter` centers the selected task; `+` and `-` zoom; `0` fits. The selected task is read by screen readers: "B: starts Jan 8, ends Jan 13, 0 days of slack, on the critical path".
- **Hit testing:** the chart finds the box under the pointer itself, with the zoom and the pan taken into account (the one of the draw package does not).

## The layout

`NC.pert.Layout.compute(graph, options)` takes `{ nodes: [{ id }], edges: [{ from, to }] }` and returns the position of every box and the route of every arrow, the layers, the number of crossings and the neighbors of each task. It does this:

1. **Layers:** the layer of a task is the longest path from a task with no predecessors, so every link goes to a later layer and the chart reads left to right.
2. **Long links:** a link that skips layers gets a hidden "dummy" node in each layer it crosses, so it is drawn around the boxes.
3. **Order:** the tasks of each layer are sorted by the average place of their neighbors (the barycenter heuristic), a few sweeps down and up, to reduce the crossings. Ties keep the order of the input, so the same input always gives the same drawing.
4. **Coordinates:** each layer is centered against the tallest one.
5. **Routes:** orthogonal: out of the right side of a box, to the middle of the gap, up or down, into the left side of the next one; links that share a gap are moved a little apart.

It takes under half a second for 2,000 tasks and 3,000 links.

## Styling

A canvas cannot read SASS variables, so the colors are in the `styles` config. Any of: `nodeFill`, `nodeStroke`, `criticalFill`, `criticalStroke`, `milestoneFill`, `milestoneStroke`, `text`, `mutedText`, `lines`, `edge`, `criticalEdge`, `highlight`, `selected`, `errorFill`, `errorStroke` and `fontFamily`.

```javascript
styles: { criticalFill: '#fff3e0', criticalStroke: '#e65100', criticalEdge: '#e65100' }
```

The background of the chart is the CSS of the component: give it a `cls` and style it.

## Saving an image

`exportImage(config)` calls `download` of `Ext.draw.Container`, so it saves **what is in view**: call `fit()` first to save all of it. `png` (the default) is saved by the browser. `svg` needs `engine: 'Ext.draw.engine.Svg'`. `pdf`, `jpeg` and `gif` need a server of yours (`downloadServerUrl`). `getImage()` gives the image as a data URI, and `preview()` shows it in a window.

## Examples

```javascript
// Show the dates of the tasks, not the early ones, and no slack
{
    xtype: 'nc-pertchart',
    taskStore: tasks,
    dependencyStore: links,
    nodeFields: { start: 'start', finish: 'end' },
    showSlack: false
}
```

```javascript
// The application schedules, the chart only draws
{
    xtype: 'nc-pertchart',
    taskStore: tasks,
    dependencyStore: links,
    autoSchedule: false
}
// ... NC.schedule.Scheduler.schedule(tasks, links, { projectStart: '2026-01-05' });
// ... chart.refresh();
```

## Known limitations

- It draws leaf tasks and finish-to-start links only (the scheduler has the same limits).
- The text is not selectable and the chart cannot be edited by dragging: it is a view of the schedule. Edit the records and the chart follows.
- A very big chart (thousands of boxes) draws every box; only the texts are skipped when it is zoomed out.
- Links that share a gap are spread, not routed around each other, so in a busy gap two arrows can touch.
- Export saves the current view, with a transparent background.
- On a touch screen the browser's own scroll is turned off inside the chart: use the chart's pan to move.
