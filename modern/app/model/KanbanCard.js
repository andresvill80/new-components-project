/**
 * A card of the Kanban demo: what the board needs (`status`, `order`) and what it shows.
 */
Ext.define('MyApp.model.KanbanCard', {
    extend: 'MyApp.model.Base',

    fields: [
        { name: 'id', type: 'int' },
        'title',
        'description',
        'status',
        { name: 'order', type: 'int' },
        // A list of names and a list of tags.
        { name: 'assignee', type: 'auto' },
        { name: 'tags', type: 'auto' },
        { name: 'dueDate', type: 'date', dateFormat: 'Y-m-d' },
        'priority'
    ]
});
