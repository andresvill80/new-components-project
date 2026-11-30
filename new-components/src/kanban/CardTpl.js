/**
 * The markup of a card of the Kanban board, made from a record and the field mapping of the board.
 * Both toolkits draw the same HTML. {@link #getData} turns a record into plain data (everything in
 * it is text, encoded by the template) and {@link #getTpl} is the template that draws it; the
 * board's `cardTpl` config replaces the template and gets the same data.
 *
 * The data has: `id`, `title`, `description`, `assignees` (`{ name, initials, colorIndex }`, at
 * most {@link #maxAvatars}), `more` (how many assignees are not shown), `tags` (texts), `due`
 * (`{ text, overdue }` or `null`), `priority` (a class-name safe text or `''`), `selected`,
 * `label` (what a screen reader reads for the card) and `menuLabel`.
 *
 * The card element has the class `nc-kb-card` and the attribute `data-id`: the board finds the
 * record of a card by it.
 */
Ext.define('NC.kanban.CardTpl', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Date',
        'Ext.String',
        'Ext.XTemplate',
        'NC.avatar.AvatarUtil',
        'NC.kanban.BoardUtil'
    ],

    /**
     * @property {Number} maxAvatars
     * Most avatars on a card; the others are counted as "+N".
     */
    maxAvatars: 3,

    /**
     * Gets the data that the card template draws.
     * @param {Ext.data.Model} record
     * @param {NC.kanban.Board} board The board: its field mapping, texts and state.
     * @param {Boolean} [done] `true` if the card is in a column of finished work (never overdue).
     * @return {Object}
     */
    getData: function (record, board, done) {
        var me = this,
            util = NC.kanban.BoardUtil,
            avatars = NC.avatar.AvatarUtil,
            title = String(Ext.valueFrom(record.get(board.getTitleField()), '')),
            names = Ext.Array.clean(Ext.Array.map(Ext.Array.from(record.get(board.getAssigneeField())), function (name) {
                return Ext.String.trim(String(Ext.valueFrom(name, '')));
            })),
            tags = Ext.Array.clean(Ext.Array.map(Ext.Array.from(record.get(board.getTagsField())), function (tag) {
                return Ext.String.trim(String(Ext.valueFrom(tag, '')));
            })),
            priority = record.get(board.getPriorityField()),
            date = util.toDate(record.get(board.getDueDateField())),
            overdue = !done && util.isOverdue(date),
            due = null,
            label = [title];

        if (date) {
            due = {
                text: Ext.String.format(overdue ? board.overdueText : board.dueText,
                    Ext.Date.format(date, board.getDueFormat())),
                overdue: overdue
            };

            label.push(due.text);
        }

        if (!Ext.isEmpty(priority)) {
            label.push(Ext.String.format(board.priorityText, priority));
        }

        if (names.length) {
            label.push(names.join(', '));
        }

        return {
            id: String(record.getId()),
            title: title,
            description: String(Ext.valueFrom(record.get(board.getDescriptionField()), '')),
            assignees: Ext.Array.map(names.slice(0, me.maxAvatars), function (name) {
                return {
                    name: name,
                    initials: avatars.getInitials(name),
                    colorIndex: avatars.getColorIndex(name)
                };
            }),
            more: Math.max(0, names.length - me.maxAvatars),
            tags: tags,
            due: due,
            priority: Ext.isEmpty(priority) ? '' : util.toClassName(priority),
            selected: board.getSelectedId() === String(record.getId()),
            label: label.join(', '),
            menuLabel: Ext.String.format(board.menuLabel, title)
        };
    },

    /**
     * Gets the template of the cards (the default one).
     * @return {Ext.XTemplate}
     */
    getTpl: function () {
        var me = this;

        return me.tpl || (me.tpl = new Ext.XTemplate(
            '<div class="nc-kb-card<tpl if="priority"> nc-kb-p-{priority}</tpl><tpl if="selected"> nc-kb-selected</tpl>" ',
                'data-id="{id:htmlEncode}" tabindex="0" role="group" aria-label="{label:htmlEncode}">',
                '<div class="nc-kb-card-head">',
                    '<span class="nc-kb-card-title">{title:htmlEncode}</span>',
                    '<span class="nc-kb-menu" role="button" aria-haspopup="menu" ',
                        'aria-label="{menuLabel:htmlEncode}" title="{menuLabel:htmlEncode}">&#8942;</span>',
                '</div>',
                '<tpl if="description">',
                    '<div class="nc-kb-card-desc">{description:htmlEncode}</div>',
                '</tpl>',
                '<tpl if="tags.length">',
                    '<div class="nc-kb-tags">',
                        '<tpl for="tags"><span class="nc-kb-tag">{.:htmlEncode}</span></tpl>',
                    '</div>',
                '</tpl>',
                '<div class="nc-kb-card-foot">',
                    '<tpl if="due">',
                        '<span class="nc-kb-due<tpl if="due.overdue"> nc-kb-overdue</tpl>">',
                            '{due.text:htmlEncode}',
                        '</span>',
                    '</tpl>',
                    '<span class="nc-kb-assignees">',
                        '<tpl for="assignees">',
                            '<span class="nc-avatar nc-avatar-small nc-avatar-circle nc-avatar-color-{colorIndex}" ',
                                'title="{name:htmlEncode}"><span class="nc-avatar-inner">',
                                '<span class="nc-avatar-initials">{initials:htmlEncode}</span>',
                            '</span></span>',
                        '</tpl>',
                        '<tpl if="more"><span class="nc-kb-more">+{more}</span></tpl>',
                    '</span>',
                '</div>',
            '</div>',
            {
                compiled: true
            }
        ));
    }
});
