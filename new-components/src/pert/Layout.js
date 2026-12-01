/**
 * The layout of a PERT chart: where each task box goes and which way each link is drawn. It works
 * on plain data, with no drawing and no components, so it can be tested and used on its own.
 *
 *     var layout = NC.pert.Layout.compute({
 *         nodes: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
 *         edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }]
 *     }, { nodeWidth: 160, nodeHeight: 80 });
 *
 *     layout.nodes.b;      // { id: 'b', x: 220, y: 0, layer: 1, row: 0 }
 *     layout.edges[0];     // { from: 'a', to: 'b', points: [[160, 40], ...] }
 *
 * ## How it works
 *
 * 1. **Layers.** The layer of a task is the longest path from a task with no predecessors
 *    (those are in layer 0). So every link goes from a layer to a later one, and the chart reads
 *    left to right.
 * 2. **Long links.** A link that skips layers gets one hidden "dummy" node in each layer it
 *    crosses. They take a row like a real task would, so the link is drawn around the boxes
 *    and not over them.
 * 3. **Order.** The tasks of each layer are put in an order that reduces the crossings of the
 *    links: a few sweeps down and up, each time sorting a layer by the average place of the
 *    tasks it is linked to (the barycenter heuristic). Ties keep the order of the input, so the
 *    result is always the same for the same input.
 * 4. **Coordinates.** A layer is a column, a place in it is a row, and each layer is centered
 *    vertically against the tallest one.
 * 5. **Routes.** A link leaves the middle of the right side of a box, runs to the middle of the
 *    gap, goes up or down, and enters the middle of the left side of the next one. Links that
 *    share a gap are moved a little apart.
 */
Ext.define('NC.pert.Layout', {
    singleton: true,

    requires: [
        'Ext.Array',
        'Ext.Object'
    ],

    /**
     * @property {Object} defaults
     * The options of {@link #compute}.
     */
    defaults: {
        nodeWidth: 160,
        nodeHeight: 80,
        layerGap: 60,
        rowGap: 24,
        sweeps: 4
    },

    /**
     * Works out the layout.
     *
     * @param {Object} graph
     * @param {Object[]} graph.nodes `{ id }` of each task (the id is a text), in the order they
     * should be tried when there is no better one.
     * @param {Object[]} graph.edges `{ from, to }` of each link, with the ids of the tasks. A link
     * to a task that is not in `nodes`, to itself, or repeated, is ignored.
     * @param {Object} [options]
     * @param {Number} [options.nodeWidth=160]
     * @param {Number} [options.nodeHeight=80]
     * @param {Number} [options.layerGap=60] Space between two layers.
     * @param {Number} [options.rowGap=24] Space between two rows.
     * @param {Number} [options.sweeps=4] How many times the order is improved.
     * @return {Object} The layout:
     *
     * - `nodes`: by id, `{ id, x, y, layer, row }` (`x` and `y` are the top left corner).
     * - `layers`: the ids of each layer in order, top to bottom.
     * - `edges`: `{ from, to, points }` of every link that was kept, in the order of the input;
     *   `points` is the route as `[x, y]` pairs, always going right.
     * - `width`, `height`: the size of the whole layout.
     * - `crossings`: how many pairs of links cross between two layers.
     * - `neighbors`: by id, `{ predecessors: [ids], successors: [ids] }`.
     */
    compute: function (graph, options) {
        var me = this,
            opts = Ext.apply({}, options, me.defaults),
            model = me.buildModel(graph),
            layers;

        me.assignLayers(model);
        me.addDummies(model);

        layers = me.orderLayers(model, opts.sweeps);

        return me.place(model, layers, opts);
    },

    // The nodes (real and dummy) by id, and the links between them.
    buildModel: function (graph) {
        var nodes = {},
            order = [],
            edges = [],
            seen = {};

        Ext.Array.each(graph.nodes, function (node) {
            if (!nodes[node.id]) {
                nodes[node.id] = { id: node.id, dummy: false, layer: 0, preds: [], succs: [] };
                order.push(node.id);
            }
        });

        Ext.Array.each(graph.edges, function (edge) {
            var key = edge.from + '\u0000' + edge.to;

            if (nodes[edge.from] && nodes[edge.to] && edge.from !== edge.to && !seen[key]) {
                seen[key] = true;
                edges.push({ from: edge.from, to: edge.to });
                nodes[edge.from].succs.push(edge.to);
                nodes[edge.to].preds.push(edge.from);
            }
        });

        return { nodes: nodes, order: order, edges: edges, chains: [] };
    },

    // The layer of a task: the longest path to it (Kahn's algorithm).
    assignLayers: function (model) {
        var nodes = model.nodes,
            degree = {},
            queue = [],
            head = 0;

        Ext.Array.each(model.order, function (id) {
            degree[id] = nodes[id].preds.length;

            if (!degree[id]) {
                queue.push(id);
            }
        });

        while (head < queue.length) {
            Ext.Array.each(nodes[queue[head]].succs, function (next) {
                nodes[next].layer = Math.max(nodes[next].layer, nodes[queue[head]].layer + 1);

                if (--degree[next] === 0) {
                    queue.push(next);
                }
            });

            head++;
        }
    },

    // A link that crosses layers gets a dummy node in each layer between. The result of this is that
    // every link goes from a layer to the next one. `chains[i]` is the list of nodes of link `i`.
    addDummies: function (model) {
        var nodes = model.nodes,
            count = 0;

        Ext.Array.each(model.edges, function (edge, index) {
            var from = nodes[edge.from],
                to = nodes[edge.to],
                chain = [edge.from],
                previous = from,
                layer, dummy;

            if (to.layer - from.layer > 1) {
                // The direct link is replaced by a path through the dummies.
                from.succs = Ext.Array.remove(from.succs, edge.to);
                to.preds = Ext.Array.remove(to.preds, edge.from);

                for (layer = from.layer + 1; layer < to.layer; layer++) {
                    dummy = { id: '~' + (count++), dummy: true, layer: layer, preds: [previous.id], succs: [] };
                    nodes[dummy.id] = dummy;
                    previous.succs.push(dummy.id);
                    model.order.push(dummy.id);
                    chain.push(dummy.id);
                    previous = dummy;
                }

                previous.succs.push(edge.to);
                to.preds.push(previous.id);
            }

            chain.push(edge.to);
            model.chains[index] = chain;
        });
    },

    // Puts the nodes of every layer in an order with few crossings.
    orderLayers: function (model, sweeps) {
        var me = this,
            nodes = model.nodes,
            layers = [],
            position = {},
            i;

        Ext.Array.each(model.order, function (id) {
            var layer = nodes[id].layer;

            layers[layer] = layers[layer] || [];
            layers[layer].push(id);
        });

        // A layer that no node is in (it cannot be, but a loop in the input could leave one).
        for (i = 0; i < layers.length; i++) {
            layers[i] = layers[i] || [];
            me.numberLayer(layers[i], position);
        }

        for (i = 0; i < sweeps; i++) {
            me.sweep(layers, nodes, position, true);
            me.sweep(layers, nodes, position, false);
        }

        return layers;
    },

    numberLayer: function (layer, position) {
        Ext.Array.each(layer, function (id, index) {
            position[id] = index;
        });
    },

    // One pass over the layers: each is sorted by the average place of the nodes it is linked to in
    // the layer before (going down) or after (going up).
    sweep: function (layers, nodes, position, down) {
        var me = this,
            step = down ? 1 : -1,
            i;

        // Down: from the second layer to the last. Up: from the one before the last to the first.
        for (i = down ? 1 : layers.length - 2; down ? i < layers.length : i >= 0; i += step) {
            me.sortLayer(layers[i], nodes, position, down);
            me.numberLayer(layers[i], position);
        }
    },

    sortLayer: function (layer, nodes, position, down) {
        var keyed = Ext.Array.map(layer, function (id, index) {
            var linked = down ? nodes[id].preds : nodes[id].succs,
                total = 0;

            Ext.Array.each(linked, function (other) {
                total += position[other];
            });

            // A node with nothing to be near keeps the place it has.
            return { id: id, index: index, key: linked.length ? total / linked.length : index };
        });

        keyed.sort(function (a, b) {
            return a.key === b.key ? a.index - b.index : a.key - b.key;
        });

        Ext.Array.each(keyed, function (item, index) {
            layer[index] = item.id;
        });
    },

    // Coordinates, routes and the numbers about the result.
    place: function (model, layers, opts) {
        var me = this,
            nodes = model.nodes,
            pitchX = opts.nodeWidth + opts.layerGap,
            pitchY = opts.nodeHeight + opts.rowGap,
            rows = 0,
            result = { nodes: {}, layers: [], edges: [], neighbors: {} },
            placed = {};

        Ext.Array.each(layers, function (layer) {
            rows = Math.max(rows, layer.length);
        });

        Ext.Array.each(layers, function (layer, index) {
            var offset = (rows - layer.length) / 2;

            result.layers[index] = [];

            Ext.Array.each(layer, function (id, row) {
                var spot = { id: id, layer: index, row: row, x: index * pitchX, y: (row + offset) * pitchY };

                placed[id] = spot;

                if (!nodes[id].dummy) {
                    result.nodes[id] = spot;
                    result.layers[index].push(id);
                }
            });
        });

        Ext.Array.each(model.order, function (id) {
            if (!nodes[id].dummy) {
                result.neighbors[id] = { predecessors: [], successors: [] };
            }
        });

        Ext.Array.each(model.edges, function (edge, index) {
            result.neighbors[edge.from].successors.push(edge.to);
            result.neighbors[edge.to].predecessors.push(edge.from);
            result.edges.push({
                from: edge.from,
                to: edge.to,
                points: me.route(model.chains[index], placed, nodes, index, opts)
            });
        });

        result.width = layers.length ? layers.length * opts.nodeWidth + (layers.length - 1) * opts.layerGap : 0;
        result.height = rows ? rows * pitchY - opts.rowGap : 0;
        result.crossings = me.countCrossings(model.chains, placed);

        return result;
    },

    // The route of a link: leave the right side, run to the middle of the gap, go up or down, and
    // go on (through the dummies, which are boxes with nothing in them) to the left side of the end.
    route: function (chain, placed, nodes, index, opts) {
        var width = opts.nodeWidth,
            height = opts.nodeHeight,
            // Links that share a gap are moved apart a little.
            lane = ((index % 5) - 2) * 5,
            first = placed[chain[0]],
            points = [[first.x + width, first.y + height / 2]],
            i, previous, current, middle;

        for (i = 1; i < chain.length; i++) {
            previous = placed[chain[i - 1]];
            current = placed[chain[i]];
            middle = previous.x + width + opts.layerGap / 2 + lane;

            points.push([middle, previous.y + height / 2], [middle, current.y + height / 2]);
            points.push(nodes[chain[i]].dummy
                ? [current.x + width, current.y + height / 2]
                : [current.x, current.y + height / 2]);
        }

        return points;
    },

    // How many pairs of links between the same two layers cross: they do when one starts higher and
    // ends lower than the other.
    countCrossings: function (chains, placed) {
        var gaps = {},
            crossings = 0;

        Ext.Array.each(chains, function (chain) {
            var i, from, to;

            for (i = 1; i < chain.length; i++) {
                from = placed[chain[i - 1]];
                to = placed[chain[i]];
                (gaps[from.layer] = gaps[from.layer] || []).push([from.row, to.row]);
            }
        });

        Ext.Object.each(gaps, function (layer, links) {
            var i, j;

            for (i = 0; i < links.length; i++) {
                for (j = i + 1; j < links.length; j++) {
                    if ((links[i][0] - links[j][0]) * (links[i][1] - links[j][1]) < 0) {
                        crossings++;
                    }
                }
            }
        });

        return crossings;
    }
});
