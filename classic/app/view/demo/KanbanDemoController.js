/**
 * Handlers of the Kanban demo: print the events to the event log, show what changed in the store
 * (what an application would save), add cards, switch the board's options, apply the rule of the
 * second board, and reload the board with the skeleton.
 */
Ext.define('MyApp.view.demo.KanbanDemoController', {
    extend: 'Ext.app.ViewController',

    alias: 'controller.kanbandemo',

    requires: [
        'Ext.Date',
        'Ext.String',
        'Ext.window.MessageBox',
        'MyApp.view.demo.EventLog'
    ],

    nextId: 1000,

    onCardMove: function (board, record, from, to, index) {
        MyApp.view.demo.EventLog.log('cardmove', [board, record.get('title'), from + ' > ' + to, index]);
        this.refreshChanges();
    },

    onCardSelect: function (board, record) {
        MyApp.view.demo.EventLog.log('cardselect', [board, record.get('title')]);
    },

    // The rule of the second board: a card with nobody assigned cannot go to Done.
    onRuleMove: function (board, record, from, to, index) {
        var allowed = to !== 'done' || !Ext.isEmpty(record.get('assignee'));

        MyApp.view.demo.EventLog.log('beforecardmove', [board, record.get('title'),
            from + ' > ' + to, allowed ? 'allowed' : 'cancelled']);

        if (!allowed) {
            Ext.Msg.alert('Not allowed', Ext.String.htmlEncode('"' + record.get('title') +
                '" has nobody assigned: assign someone before it goes to Done.'));
        }

        return allowed;
    },

    onRuleCardMove: function (board, record, from, to, index) {
        MyApp.view.demo.EventLog.log('cardmove', [board, record.get('title'), from + ' > ' + to, index]);
    },

    onToggleWip: function () {
        var board = this.lookup('team');

        board.setEnforceWipLimit(!board.getEnforceWipLimit());
        this.lookup('wipState').setText(board.getEnforceWipLimit() ? 'The limit blocks the move' : 'The limit only warns');
    },

    onToggleDrag: function () {
        var board = this.lookup('team');

        board.setAllowDrag(!board.getAllowDrag());
        this.lookup('dragState').setText(board.getAllowDrag() ? 'Dragging on' : 'Dragging off: use the menu or the keys');
    },

    onAddCard: function () {
        var store = this.lookup('team').getStore(),
            count = store.queryBy(function (record) {
                return record.get('status') === 'backlog';
            }).getCount();

        store.add({
            id: this.nextId++,
            title: 'New card ' + (this.nextId - 1000),
            status: 'backlog',
            order: count + 1,
            assignee: [],
            tags: ['new'],
            priority: 'medium',
            description: ''
        });

        this.refreshChanges();
    },

    // What an application would save: the records that changed, and what they were.
    onCommit: function () {
        this.lookup('team').getStore().commitChanges();
        this.refreshChanges();
    },

    refreshChanges: function () {
        var rows = Ext.Array.map(this.lookup('team').getStore().getModifiedRecords(), function (record) {
            var old = record.modified || {};

            return '<tr><td>' + Ext.String.htmlEncode(record.get('title')) + '</td><td>' +
                Ext.String.htmlEncode(Ext.valueFrom(old.status, record.get('status')) + ' > ' + record.get('status')) +
                '</td><td>' +
                Ext.String.htmlEncode(Ext.valueFrom(old.order, record.get('order')) + ' > ' + record.get('order')) +
                '</td></tr>';
        });

        this.lookup('changes').update(rows.length
            ? '<table class="kanban-demo-table"><tr><th>Card</th><th>Status</th><th>Order</th></tr>' +
                rows.join('') + '</table>'
            : 'No card has changed yet.');
    },

    onReloadSkeleton: function () {
        this.lookup('skeletonBoard').getStore().load();
    }
});
