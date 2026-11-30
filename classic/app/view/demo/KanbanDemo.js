/**
 * Demo page of NC.kanban.Board (Classic). The Modern app has the same sections so both toolkits can
 * be compared side by side. The cards are in memory: the board changes `status` and `order` of the
 * records and the page shows which records changed, as an application would before saving them.
 */
Ext.define('MyApp.view.demo.KanbanDemo', {
    extend: 'Ext.panel.Panel',
    xtype: 'demo-kanban',

    requires: [
        'Ext.button.Button',
        'Ext.data.Store',
        'Ext.toolbar.TextItem',
        'Ext.toolbar.Toolbar',
        'NC.kanban.Board',

        'MyApp.model.KanbanCard',
        'MyApp.util.KanbanData',
        'MyApp.util.SlowProxy',
        'MyApp.view.demo.KanbanDemoController'
    ],

    controller: 'kanbandemo',

    title: 'Kanban Board',
    scrollable: true,
    bodyPadding: 16,

    initComponent: function () {
        var me = this;

        me.items = [
            me.section('A software team board (30 cards, In progress has a limit of 3)', me.team()),
            me.section('What changed in the store', me.changes()),
            me.section('A rule and a limit that is enforced', me.rules()),
            me.section('A skeleton while the cards load', me.skeleton())
        ];

        me.callParent();
    },

    section: function (title, items) {
        return {
            xtype: 'panel',
            title: title,
            userCls: 'kanban-demo-section',
            bodyPadding: 12,
            items: items
        };
    },

    hint: function (text) {
        return {
            xtype: 'component',
            cls: 'kanban-demo-hint',
            html: text
        };
    },

    team: function () {
        var me = this;

        return [
            me.hint('Drag a card to another column or to another place in its column. Or press the ' +
                'three dots of a card (or M with a card focused) for its menu. With a card focused: ' +
                'arrows move the focus, Alt + arrows move the card, Enter selects it. Click the ' +
                'arrow of a header to collapse a column. In progress has more cards than its limit.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Enforce the limit on / off',
                    handler: 'onToggleWip'
                }, {
                    xtype: 'tbtext',
                    reference: 'wipState',
                    text: 'The limit only warns'
                }, '-', {
                    text: 'Dragging on / off',
                    handler: 'onToggleDrag'
                }, {
                    xtype: 'tbtext',
                    reference: 'dragState',
                    text: 'Dragging on'
                }, '-', {
                    text: 'Add a card',
                    handler: 'onAddCard'
                }]
            },
            {
                xtype: 'nc-kanban',
                reference: 'team',
                height: 560,
                store: Ext.create('Ext.data.Store', {
                    model: 'MyApp.model.KanbanCard',
                    data: MyApp.util.KanbanData.getCards()
                }),
                columns: MyApp.util.KanbanData.columns,
                listeners: {
                    cardmove: 'onCardMove',
                    cardselect: 'onCardSelect'
                }
            }
        ];
    },

    changes: function () {
        var me = this;

        return [
            me.hint('The board changes the records and never saves them. These are the records that ' +
                'have changed, with what they were. "Commit" is what a save does when it succeeds.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Commit the changes',
                    handler: 'onCommit'
                }]
            },
            {
                xtype: 'component',
                reference: 'changes',
                padding: '8 0',
                html: 'No card has changed yet.'
            }
        ];
    },

    rules: function () {
        var me = this;

        return [
            me.hint('A card with nobody assigned cannot go to Done (a beforecardmove rule: the card ' +
                'stays where it was). In progress allows two cards and this board enforces it: ' +
                'the column shows a red outline when it would not take the card.'),
            {
                xtype: 'nc-kanban',
                height: 340,
                enforceWipLimit: true,
                collapsibleColumns: false,
                store: Ext.create('Ext.data.Store', {
                    model: 'MyApp.model.KanbanCard',
                    data: MyApp.util.KanbanData.getRuleCards()
                }),
                columns: [
                    { value: 'todo', title: 'To do' },
                    { value: 'doing', title: 'In progress', wipLimit: 2 },
                    { value: 'done', title: 'Done', done: true }
                ],
                listeners: {
                    beforecardmove: 'onRuleMove',
                    cardmove: 'onRuleCardMove'
                }
            }
        ];
    },

    skeleton: function () {
        var me = this;

        return [
            me.hint('The cards come from a store that answers after one and a half seconds. While ' +
                'it loads every column shows a skeleton.'),
            {
                xtype: 'toolbar',
                items: [{
                    text: 'Reload the cards',
                    handler: 'onReloadSkeleton'
                }]
            },
            {
                xtype: 'nc-kanban',
                reference: 'skeletonBoard',
                height: 340,
                skeleton: true,
                store: Ext.create('Ext.data.Store', {
                    model: 'MyApp.model.KanbanCard',
                    autoLoad: true,
                    proxy: {
                        type: 'slowmemory',
                        data: MyApp.util.KanbanData.getRuleCards(),
                        delay: 1500
                    }
                }),
                columns: [
                    { value: 'todo', title: 'To do' },
                    { value: 'doing', title: 'In progress' },
                    { value: 'done', title: 'Done', done: true }
                ]
            }
        ];
    }
});
