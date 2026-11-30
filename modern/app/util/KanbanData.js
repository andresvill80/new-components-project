/**
 * Sample cards of the Kanban demo. The due dates are relative to today, so some are always overdue.
 */
Ext.define('MyApp.util.KanbanData', {
    singleton: true,

    requires: [
        'Ext.Date',
        'MyApp.model.KanbanCard'
    ],

    people: ['Ana López', 'Carlos Ruiz', 'María José López Hernández', 'Juan Pérez', 'Sam Lee',
        'Priya Patel', 'Ng Wei'],

    // [title, status, assignees, tags, days until due (or null), priority, description]
    cards: [
        ['Define the release scope', 'backlog', [], ['planning'], 14, 'medium', 'What goes in 2.0 and what waits.'],
        ['Research a new date picker', 'backlog', ['Sam Lee'], ['research'], null, 'low', ''],
        ['Dark theme', 'backlog', [], ['design', 'theme'], 30, 'low', 'Colors for the whole kit.'],
        ['Improve the login page', 'backlog', ['Ana López'], ['design'], 20, 'medium', ''],
        ['Fix the typo in the pricing table <b>', 'backlog', ['Juan Pérez'], ['bug'], 3, 'low', 'Text with <b>HTML</b> in it is shown as text.'],
        ['Write the migration guide', 'backlog', [], ['docs'], 25, 'medium', ''],
        ['Audit the accessibility of forms', 'backlog', ['Priya Patel'], ['a11y', 'research'], 18, 'high', 'Keyboard and screen readers.'],
        ['Archive the old branches', 'backlog', [], [], null, '', ''],

        ['Add export to CSV', 'todo', ['Carlos Ruiz'], ['feature'], 5, 'medium', 'From every grid.'],
        ['Slow search on large lists', 'todo', ['Ng Wei', 'Sam Lee'], ['bug', 'performance'], -2, 'high', 'Takes four seconds with 50 000 rows.'],
        ['Upload progress in the profile page', 'todo', ['Ana López'], ['feature'], 9, 'medium', ''],
        ['Update the dependencies', 'todo', ['Juan Pérez'], ['maintenance'], 12, 'low', ''],
        ['Onboarding emails', 'todo', ['María José López Hernández'], ['marketing'], 7, 'medium', 'Three emails, one a day.'],
        ['Review the pull request template', 'todo', [], ['process'], null, 'low', ''],

        ['Redesign the settings page', 'doing', ['Ana López', 'Priya Patel'], ['design', 'feature'], 2, 'high', 'Tabs instead of one long page.'],
        ['Fix the crash on Safari', 'doing', ['Carlos Ruiz'], ['bug'], -1, 'high', 'Only when the window is resized while loading.'],
        ['Cache the user permissions', 'doing', ['Ng Wei'], ['performance'], 4, 'medium', ''],
        ['Translate the app to Portuguese', 'doing', ['María José López Hernández', 'Juan Pérez', 'Sam Lee', 'Priya Patel'], ['i18n'], 15, 'low', 'Four people, so the avatars show "+1".'],

        ['Payment retries', 'review', ['Sam Lee'], ['feature'], 1, 'high', 'Retry three times, then email the customer.'],
        ['Rename the "Projects" menu', 'review', ['Juan Pérez'], ['ux'], 6, 'low', ''],
        ['Rate limit the public API', 'review', ['Ng Wei'], ['security'], -3, 'high', ''],
        ['Empty states for the dashboards', 'review', ['Ana López'], ['design'], 8, 'medium', ''],

        ['Set up the CI pipeline', 'done', ['Carlos Ruiz'], ['maintenance'], -10, 'medium', ''],
        ['Logo in SVG', 'done', ['Priya Patel'], ['design'], -12, 'low', ''],
        ['Fix the broken links in the footer', 'done', ['Juan Pérez'], ['bug'], -7, 'low', ''],
        ['Welcome screen', 'done', ['Ana López'], ['feature', 'design'], -15, 'medium', ''],
        ['Two-factor authentication', 'done', ['Sam Lee', 'Ng Wei'], ['security', 'feature'], -20, 'high', 'Done with a past due date: it is not shown as overdue.'],
        ['Update the privacy policy', 'done', ['María José López Hernández'], ['legal'], -5, 'medium', ''],
        ['Remove the unused icons', 'done', [], ['maintenance'], -30, '', ''],
        ['Monthly backup test', 'done', ['Carlos Ruiz'], ['process'], -2, 'low', '']
    ],

    columns: [
        { value: 'backlog', title: 'Backlog' },
        { value: 'todo', title: 'To do' },
        { value: 'doing', title: 'In progress', wipLimit: 3 },
        { value: 'review', title: 'Review', wipLimit: 5 },
        { value: 'done', title: 'Done', done: true }
    ],

    /**
     * Gets the data of every card (30), with `order` 1, 2, 3... in each column.
     * @return {Object[]}
     */
    getCards: function () {
        var counts = {},
            today = new Date();

        return Ext.Array.map(this.cards, function (card, index) {
            var status = card[1];

            counts[status] = (counts[status] || 0) + 1;

            return {
                id: index + 1,
                title: card[0],
                status: status,
                order: counts[status],
                assignee: card[2],
                tags: card[3],
                dueDate: card[4] === null ? null : Ext.Date.format(Ext.Date.add(today, Ext.Date.DAY, card[4]), 'Y-m-d'),
                priority: card[5],
                description: card[6]
            };
        });
    },

    /**
     * Gets a small set of cards for the board that has rules: some have no assignee.
     * @return {Object[]}
     */
    getRuleCards: function () {
        var cards = [
            ['Draft the newsletter', 'todo', ['Ana López']],
            ['Pick the topics', 'todo', []],
            ['Collect the screenshots', 'todo', []],
            ['Write the intro', 'doing', ['Juan Pérez']],
            ['Proofread', 'doing', ['Sam Lee']],
            ['Send to the list', 'done', ['Ana López']]
        ],
            counts = {};

        return Ext.Array.map(cards, function (card, index) {
            counts[card[1]] = (counts[card[1]] || 0) + 1;

            return {
                id: 100 + index,
                title: card[0],
                status: card[1],
                order: counts[card[1]],
                assignee: card[2],
                tags: [],
                dueDate: null,
                priority: '',
                description: card[2].length ? '' : 'Nobody is assigned: it cannot go to Done.'
            };
        });
    }
});
