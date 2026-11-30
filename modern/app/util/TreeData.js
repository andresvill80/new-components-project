/**
 * Demo data for the tree demos: product categories and a tree of regions (the same tree is in
 * `resources/data/regions.json`, which the demos load from a slow proxy).
 */
Ext.define('MyApp.util.TreeData', {
    singleton: true,

    /** Product categories: folders and leaves. */
    getCategories: function () {
        return [{
            id: 'electronics',
            text: 'Electronics',
            expanded: true,
            children: [
                { id: 'phones', text: 'Phones', leaf: true },
                { id: 'laptops', text: 'Laptops', leaf: true },
                {
                    id: 'audio',
                    text: 'Audio',
                    children: [
                        { id: 'headphones', text: 'Headphones', leaf: true },
                        { id: 'speakers', text: 'Speakers', leaf: true }
                    ]
                }
            ]
        }, {
            id: 'home',
            text: 'Home',
            children: [
                { id: 'kitchen', text: 'Kitchen', leaf: true },
                { id: 'garden', text: 'Garden', leaf: true }
            ]
        }, {
            id: 'books',
            text: 'Books',
            children: [
                { id: 'fiction', text: 'Fiction', leaf: true },
                { id: 'science', text: 'Science', leaf: true },
                { id: 'history', text: 'History', leaf: true }
            ]
        }];
    },

    /** Continents, countries and cities. */
    getRegions: function () {
        return [{
            id: 'europe',
            text: 'Europe',
            children: [{
                id: 'es',
                text: 'Spain',
                children: [
                    { id: 'es-madrid', text: 'Madrid', leaf: true },
                    { id: 'es-barcelona', text: 'Barcelona', leaf: true },
                    { id: 'es-valencia', text: 'Valencia', leaf: true }
                ]
            }, {
                id: 'fr',
                text: 'France',
                children: [
                    { id: 'fr-paris', text: 'Paris', leaf: true },
                    { id: 'fr-lyon', text: 'Lyon', leaf: true }
                ]
            }, {
                id: 'it',
                text: 'Italy',
                children: [
                    { id: 'it-rome', text: 'Rome', leaf: true },
                    { id: 'it-milan', text: 'Milan', leaf: true }
                ]
            }]
        }, {
            id: 'americas',
            text: 'Americas',
            children: [{
                id: 'us',
                text: 'United States',
                children: [
                    { id: 'us-newyork', text: 'New York', leaf: true },
                    { id: 'us-austin', text: 'Austin', leaf: true }
                ]
            }, {
                id: 'mx',
                text: 'Mexico',
                children: [
                    { id: 'mx-cdmx', text: 'Mexico City', leaf: true },
                    { id: 'mx-monterrey', text: 'Monterrey', leaf: true },
                    { id: 'mx-guadalajara', text: 'Guadalajara', leaf: true }
                ]
            }]
        }, {
            id: 'asia',
            text: 'Asia',
            children: [{
                id: 'jp',
                text: 'Japan',
                children: [
                    { id: 'jp-tokyo', text: 'Tokyo', leaf: true },
                    { id: 'jp-osaka', text: 'Osaka', leaf: true }
                ]
            }, {
                id: 'kr',
                text: 'South Korea',
                children: [
                    { id: 'kr-seoul', text: 'Seoul', leaf: true },
                    { id: 'kr-busan', text: 'Busan', leaf: true }
                ]
            }]
        }];
    }
});
