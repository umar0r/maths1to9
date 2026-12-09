const { test } = require('node:test');
const assert = require('node:assert/strict');
const B = require('../content/lines-of-best-fit/best-fit.js');

// Only the DOM operations used by sortCards, with real event bubbling order.
class SortNode {
    constructor(tag) {
        this.tagName = tag;
        this.children = [];
        this.parentNode = null;
        this.className = '';
        this.attributes = {};
        this.handlers = {};
        this.classList = {
            toggle: (name, enabled) => {
                const names = new Set(this.className.split(' ').filter(Boolean));
                if (enabled) names.add(name);
                else names.delete(name);
                this.className = [...names].join(' ');
            },
            add: name => this.classList.toggle(name, true)
        };
    }
    append(...nodes) {
        for (const node of nodes) {
            node.parentNode = this;
            this.children.push(node);
        }
    }
    replaceChildren(...nodes) {
        this.children.forEach(node => { node.parentNode = null; });
        this.children = [];
        this.append(...nodes);
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, handler) { (this.handlers[name] ??= []).push(handler); }
    click() {
        if (this.disabled) return;
        const path = [];
        for (let node = this; node; node = node.parentNode) path.push(node);
        let stopped = false;
        const event = { stopPropagation() { stopped = true; } };
        for (const node of path) {
            for (const handler of node.handlers.click || []) handler(event);
            if (stopped) break;
        }
    }
}
const descendants = root => [root, ...root.children.flatMap(descendants)];

test('lines of best fit: occupied boxes accept a selected card and keep locked cards in place', () => {
    const oldDocument = global.document;
    global.document = { createElement: tag => new SortNode(tag) };
    try {
        for (const mode of ['try', 'check']) {
            const host = new SortNode('div');
            const items = ['a', 'b', 'c', 'd'].map(id => ({ id, label: id.toUpperCase() }));
            const view = B.sortCards(host, {
                items, slots: [{ id: 'inside', capacity: 2 }, { id: 'outside', capacity: 2 }],
                mode, accepts: (slot, id) => slot === (id < 'c' ? 'inside' : 'outside')
            });
            const nodes = () => descendants(host);
            const tray = id => nodes().find(node => node.textContent === id.toUpperCase() && node.parentNode?.className === 'best-fit-sort__tray');
            const placed = id => nodes().find(node => node.textContent === id.toUpperCase() && node.className.includes('best-fit-card--placed'));
            const drop = nodes().find(node => node.className.includes('best-fit-sort__drop'));
            tray('a').click();
            drop.click();
            tray('b').click();
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['a', 'b'], mode);
            assert.equal(view.state.selected, null);
            // No selected card: return the tapped card without adding it again.
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['b']);
            assert.equal(tray('a').hidden, false);
            // A correct card from an earlier attempt stays locked during retry.
            view.update({ value: { placed: { inside: ['a'], outside: [] }, locked: ['a'], selected: null, hint: '' }, editable: true, marked: false });
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['a']);
            tray('b').click();
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['a', 'b']);
            assert.deepEqual(view.state.locked, ['a']);
            // A full box with even one locked card refuses the new card.
            tray('c').click();
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['a', 'b']);
            assert.equal(view.state.selected, 'c');
            assert.equal(tray('c').hidden, false);
            // Reject before removing a selected card from another box, too.
            view.update({ value: { placed: { inside: ['a', 'b'], outside: ['c'] }, locked: ['a'], selected: 'c', hint: '' }, editable: true, marked: false });
            placed('a').click();
            assert.deepEqual(view.state.placed, { inside: ['a', 'b'], outside: ['c'] });
            assert.equal(view.state.selected, 'c');
            // A full unlocked box still sends its old cards back to the tray.
            view.update({ value: { placed: { inside: ['a', 'b'], outside: [] }, locked: [], selected: 'c', hint: '' }, editable: true, marked: false });
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['c']);
            assert.equal(view.state.selected, null);
            assert.equal(tray('a').hidden, false);
            assert.equal(tray('b').hidden, false);
            // Finished and read-only cards cannot change their saved placement.
            view.update({ value: { placed: { inside: ['a'], outside: [] }, locked: ['a'], selected: 'b', hint: '' }, editable: false, marked: true });
            placed('a').click();
            assert.deepEqual(view.state.placed.inside, ['a']);
        }
    } finally {
        if (oldDocument === undefined) delete global.document;
        else global.document = oldDocument;
    }
});
