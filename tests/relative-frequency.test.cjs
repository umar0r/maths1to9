const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/relative-frequency/frequency.js');
const lesson = require('../content/relative-frequency/lesson.json');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const E = window.Maths1to9LessonEngine;
const number = text => {
    const [top, bottom = 1] = String(text).split('/').map(Number);
    return top / bottom;
};
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const simple = (text, a, b) => text + (gcd(a, b) > 1
    ? ` In its simplest form that's ${a / gcd(a, b)}/${b / gcd(a, b)}.` : '');
const order = ['rf-decimal', 'rf-table', 'rf-other', 'rf-fraction', 'bias', 'few-tries', 'rf-other', 'combine', 'bias', 'rf-decimal'];

function feedback(data, value, text, correct = false) {
    assert.deepEqual(H.markPractice(data, String(value)), { correct, feedback: text });
    if (!correct && !data.choice) {
        assert.equal(data.rules.find(rule => number(rule.value) === number(value))?.feedback || data.fallback, text);
    }
}

test('relative frequency: 200 full 32-bit seeds give the specified order, ranges, independent answers and misconception feedback', () => {
    const seen = new Set();
    const biasOrders = new Set();
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = H.pickPractice(E.seededRandom(seed), E);
        assert.equal(JSON.stringify(items), JSON.stringify(H.pickPractice(E.seededRandom(seed), E)));
        assert.deepEqual(items.map(item => item.type), order);
        assert.deepEqual(items.map(item => item.choice), [false, true, true, false, true, true, false, true, true, false]);
        assert.notEqual(items[4].far, items[8].far);
        biasOrders.add(items[4].far);
        for (const item of items) {
            const data = H.practiceData(item, E.seededRandom(item.seed), E);
            assert.equal(JSON.stringify(data), JSON.stringify(H.practiceData(item, E.seededRandom(item.seed), E)));
            const q = H.practiceQuestion(data);
            seen.add(item.type);
            assert.equal(q.questionType, item.type);
            assert.equal(q.input, item.choice ? 'choice' : 'number');
            const { n, k, a, b, c, d, m } = data;
            let expected;
            if (['rf-decimal', 'rf-fraction', 'rf-other'].includes(item.type)) {
                assert.ok(k >= 1 && k < n && k * 2 !== n);
                expected = item.type === 'rf-other' ? (n - k) / n : k / n;
            }
            if (item.type === 'rf-decimal') {
                assert.ok([20, 25, 40, 50, 80, 100, 200, 250].includes(n));
                assert.ok(!String(q.answer).includes('/'));
                const places = (q.answer.split('.')[1] || '').length;
                assert.equal(Math.round(number(q.answer) * 10 ** places) * n, k * 10 ** places);
                feedback(data, data.answer, `Yes. ${k} ÷ ${n} = ${data.answer}.`, true);
                feedback(data, (n - k) / n, "That's the relative frequency of it not happening.");
                if (n !== 100) feedback(data, k / 100, `Divide by ${n}, the number of tries, not 100.`);
                for (const factor of [10, 100]) feedback(data, Number((k / n * factor).toFixed(8)), `${k} out of ${n} is less than 1. Check the decimal point.`);
                feedback(data, -1, 'Divide how many times it happened by how many tries.');
            } else if (item.type === 'rf-fraction') {
                assert.ok(n >= 10 && n <= 60);
                assert.equal(q.fractions, true);
                feedback(data, `${k * 2}/${n * 2}`, simple(`Yes. ${k} out of ${n} drops is ${k}/${n}.`, k, n), true);
                feedback(data, `${n}/${k}`, 'The number of drops goes underneath.');
                feedback(data, `${n - k}/${n}`, "That's the drops that didn't land point up.");
                feedback(data, `${k}/${n - k}`, `Put it over all ${n} drops, not just the ones that didn't land point up.`);
                feedback(data, -1, 'Put the times it landed point up over all the drops.');
            } else if (item.type === 'rf-other') {
                assert.ok([20, 40, 50, 80, 100, 200].includes(n));
                feedback(data, data.answer, `Yes. ${n - k} tails out of ${n}, so ${n - k} ÷ ${n} = ${data.answer}.`, true);
                feedback(data, k / n, "That's heads.");
                feedback(data, 0.5, "That's what a fair coin would give. Use the results.");
                feedback(data, n - k, `That's how many tails. Divide by ${n}.`);
                if (!item.choice) feedback(data, -1, `Take the heads away from the flips, then divide by ${n}.`);
            } else if (item.type === 'rf-table') {
                assert.ok([40, 50, 100].includes(n));
                assert.equal(a + b + c + d, n);
                assert.ok([a, b, c, d].every(value => value >= 3));
                assert.notEqual(c, d);
                assert.notEqual(c + d, a + b);
                expected = (c + d) / n;
                assert.equal(data.answer, `${c + d}/${n}`);
                feedback(data, data.answer, simple(`Yes. 2 and 3 came up ${c} + ${d} = ${c + d} times, out of ${n}.`, c + d, n), true);
                feedback(data, `${a + b}/${n}`, "That's less than 2.");
                feedback(data, `${c}/${n}`, "That's only a score of 2. Add the 3s.");
                feedback(data, `${d}/${n}`, "That's only a score of 3. Add the 2s.");
            } else if (item.type === 'combine') {
                assert.ok([20, 25, 40].includes(m));
                assert.ok(a > 0 && a < m && b > 0 && b < 100 - m);
                assert.equal(a * 1000 % m, 0);
                assert.equal(b * 1000 % (100 - m), 0);
                assert.notEqual(a / m, b / (100 - m));
                expected = (a + b) / 100;
                feedback(data, data.answer, `Yes. Use all the results: ${a} + ${b} = ${a + b} wins in 100 tries.`, true);
                feedback(data, Number(((a / m + b / (100 - m)) / 2).toFixed(8)), "You've averaged the two, but the tests are different sizes. Put all the wins over all the tries.");
                feedback(data, a / m, "That's only Test A. Use all 100 tries.");
                feedback(data, b / (100 - m), "That's only Test B. Use all 100 tries.");
            } else if (item.type === 'bias') {
                assert.ok([300, 600, 1200].includes(n));
                assert.notEqual(k, n / 6);
                assert.ok(item.far ? k / n >= 0.3 && k / n <= 0.5 : Math.abs(k / n - 1 / 6) <= 0.02 + 1e-12);
                const far = 'Probably biased. The relative frequency is far from 1/6.';
                const close = 'Looks fair. The relative frequency is close to 1/6.';
                assert.equal(data.answer, item.far ? far : close);
                const reason = `${k} ÷ ${n} is about ${(k / n).toFixed(2)}. That's ${item.far ? 'far from' : 'close to'} 1/6, which is about 0.17.`;
                feedback(data, data.answer, 'Yes. ' + reason, true);
                feedback(data, item.far ? close : far, reason);
                feedback(data, `Biased, because a fair dice lands on 6 exactly ${n / 6} times.`, "A fair dice doesn't land on 6 exactly 1/6 of the time. Compare the relative frequency with 1/6.");
                feedback(data, 'Fair, because a dice can land on any number.', 'A biased dice can land on any number too. Compare the relative frequency with 1/6.');
            } else {
                assert.ok(n >= 4 && n <= 8 && [0, 1, n - 1, n].includes(k));
                assert.equal(data.answer, 'There are too few flips to tell.');
                feedback(data, data.answer, 'Yes. With so few flips, a fair coin can easily do that.', true);
                feedback(data, `It's biased. ${k} out of ${n} is far from half.`, `${n} flips is too few. A fair coin can do that.`);
                feedback(data, "It's fair, because a coin has two sides.", "A coin can be biased. You'd need lots more flips to tell.");
                feedback(data, "It's biased, because a fair coin gives exactly half heads.", "A fair coin doesn't give exactly half every time.");
            }
            if (expected !== undefined) assert.equal(number(data.answer), expected);
            assert.ok(data.rules.every(rule => !H.markPractice(data, rule.value).correct));
            const named = [data.answer, ...data.rules.map(rule => rule.value)];
            named.forEach((value, i) => named.slice(0, i).forEach(other => {
                assert.notEqual(value, other);
                if (Number.isFinite(number(value)) && Number.isFinite(number(other))) assert.notEqual(number(value), number(other));
            }));
            if (item.choice) {
                assert.equal(q.options.length, 4);
                assert.equal(new Set(q.options.map(option => option.label)).size, 4);
                const numeric = q.options.map(option => number(option.label));
                if (numeric.every(Number.isFinite)) assert.equal(new Set(numeric).size, 4);
                assert.equal(q.options.filter(option => option.correct).length, 1);
                for (const option of q.options) feedback(data, option.label, option.feedback, option.correct);
            }
        }
    }
    assert.equal(seen.size, 7);
    assert.equal(biasOrders.size, 2);
});

const digits = (top, bottom) => ({ digits: {
    'top:left': String(top).padStart(2, '0')[0], 'top:right': String(top).padStart(2, '0')[1],
    'bottom:left': String(bottom).padStart(2, '0')[0], 'bottom:right': String(bottom).padStart(2, '0')[1]
} });

test('relative frequency: sorts check all placements and preserve right cards on retry', () => {
    for (const index of [0, 4]) {
        const config = H.sorts[index];
        const placed = Object.fromEntries(config.slots.map(slot => [slot.id, config.items.filter(item => item.bin === slot.id).map(item => item.id)]));
        const widget = H.guidedWidget(index);
        assert.equal(widget.isEmpty(null), true);
        assert.equal(widget.isEmpty({ placed }), false);
        assert.equal(H.markSort(index, { placed }).correct, true);
        assert.equal(H.markSort(index, { placed }).feedback, config.right);
        for (const item of config.items) {
            const wrong = JSON.parse(JSON.stringify(placed));
            wrong[item.bin] = wrong[item.bin].filter(id => id !== item.id);
            const other = config.slots.find(slot => slot.id !== item.bin).id;
            wrong[other].push(item.id);
            const result = H.markSort(index, { placed: wrong });
            assert.equal(result.correct, false);
            assert.equal(result.feedback, config.wrong);
            assert.ok(!result.value.locked.includes(item.id));
            assert.equal(result.value.locked.length, 3);
            assert.equal(Object.values(result.value.placed).flat().length, 3);
        }
    }
});

test('relative frequency: fraction boxes accept equal fractions and give every specified hint', () => {
    assert.equal(H.guidedWidget(1).isEmpty(null), true);
    assert.equal(H.guidedWidget(1).isEmpty(digits(13, 20)), false);
    for (const [a, b] of [[13, 20], [26, 40], [39, 60]]) {
        assert.equal(H.markFraction(digits(a, b)).correct, true);
        assert.equal(H.markFraction(digits(a, b)).feedback, 'Yes. 13 ÷ 20 = 0.65.');
    }
    assert.equal(H.markFraction(digits(20, 13)).feedback, 'Point up goes on top. The number of drops goes underneath.');
    assert.equal(H.markFraction(digits(7, 20)).feedback, "That's the pins that didn't land point up.");
    assert.equal(H.markFraction(digits(13, 0)).feedback, 'Put the pins that landed point up over all the drops.');
});

test('relative frequency: all spin rows mark together and only six is the biased bar', () => {
    const value = { digits: { '0:0': '4', '1:0': '3', '2:0': '2', '2:1': '5', '2:2': '5' } };
    assert.equal(H.guidedWidget(2).isEmpty(null), true);
    assert.equal(H.guidedWidget(2).isEmpty(value), false);
    assert.equal(H.markSpins(value).correct, true);
    assert.equal(H.markSpins(value).feedback, 'Yes. 0.4, 0.3, 0.255. The more spins, the closer it gets to 0.25.');
    for (const key of Object.keys(value.digits)) {
        const wrong = H.markSpins({ digits: { ...value.digits, [key]: '9' } });
        assert.equal(wrong.correct, false);
        assert.equal(wrong.feedback, 'Divide the reds by the spins in that row.');
        for (const [id, mark] of Object.entries(wrong.value.marks)) assert.equal(mark, id[0] === key[0] ? 'wrong' : 'right');
    }
    for (let n = 1; n <= 6; n++) {
        assert.equal(H.markBar(n).correct, n === 6);
        assert.equal(H.markBar(n).feedback, n === 6
            ? 'Yes. 92 out of 300 is about 0.31. A fair dice gives about 0.17.'
            : 'That bar is about the same height as most of the others. Look for the one that sticks out.');
    }
});

test('relative frequency: five Check points, four distinct choices and five summary points', () => {
    assert.equal(lesson.comparison.questions.length, 5);
    assert.deepEqual(lesson.comparison.questions.map(q => q.options[q.answer]), [
        'A drawing pin landing point up.', '0.3', "Dev's, because he spun it more times.",
        "It's probably biased. 400 ÷ 800 = 0.5, far from 0.25.", 'No. 12 flips is too few to tell.'
    ]);
    for (const q of lesson.comparison.questions) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.equal(q.feedback.length, 4);
        assert.ok(q.feedback.every(Boolean));
        assert.ok(lesson.assessment.question_types[q.type]);
    }
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.equal(lesson.comparison.summary.points.length, 5);
    assert.equal(lesson.score_activities.length, 5);
    assert.equal(lesson.question_bank.session_length, 10);
    assert.equal(lesson.navigation.back_button, true);
    for (const key of ['explanation', 'interactive', 'question_bank', 'comparison']) {
        assert.equal(lesson[key].hide_heading, true);
        assert.equal(lesson[key].hide_eyebrow, true);
    }
});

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

test('relative frequency: tapping a card inside a box places the selected card without taking the old one back', () => {
    const oldDocument = global.document;
    global.document = { createElement: tag => new SortNode(tag) };
    try {
        for (const index of [0, 4]) {
            const config = H.sorts[index];
            const host = new SortNode('div');
            const [first, second] = config.items;
            let saved;
            const view = H.sortCards(host, {
                ...config, mode: 'check',
                accepts: (bin, id) => config.items.find(item => item.id === id).bin === bin,
                onChange(value) { saved = JSON.parse(JSON.stringify(value)); }
            });
            const nodes = () => descendants(host);
            const trayCard = item => nodes().find(node => node.textContent === item.label && node.parentNode?.className === 'best-fit-sort__tray');
            const placedCard = item => nodes().find(node => node.textContent === item.label && node.className.includes('best-fit-card--placed'));
            const drop = nodes().find(node => node.className.includes('best-fit-sort__drop'));
            trayCard(first).click();
            drop.click();
            assert.deepEqual(view.state.placed[first.bin], [first.id]);
            trayCard(second).click();
            assert.equal(saved.selected, second.id);
            placedCard(first).click();
            assert.deepEqual(view.state.placed[first.bin], [first.id, second.id]);
            assert.equal(view.state.selected, null);
            assert.deepEqual(saved.placed[first.bin], [first.id, second.id]);
            // With no card selected, the same tap deliberately returns that card.
            placedCard(first).click();
            assert.deepEqual(view.state.placed[first.bin], [second.id]);
            assert.equal(trayCard(first).hidden, false);
            // Right cards remain locked after a wrong sort. Their surface must
            // still let a selected card reach the box during the retry.
            const placed = Object.fromEntries(config.slots.map(slot => [slot.id, []]));
            placed[first.bin] = [first.id];
            view.update({ value: { placed, locked: [first.id], selected: null, hint: '' }, editable: true, marked: false });
            placedCard(first).click();
            assert.deepEqual(view.state.placed[first.bin], [first.id]);
            trayCard(second).click();
            placedCard(first).click();
            assert.deepEqual(view.state.placed[first.bin], [first.id, second.id]);
        }
    } finally {
        if (oldDocument === undefined) delete global.document;
        else global.document = oldDocument;
    }
});


test('relative frequency: solver reads every displayed sort card, including one head', () => {
    const { sortBin } = require('./ui/solvers/relative-frequency.cjs');
    for (const [label, bin] of [
        ['A fair dice lands on 6', 'Work it out'],
        ['A fair coin lands heads', 'Work it out'],
        ['A drawing pin lands point up', 'Try it and count'],
        ['A paper cup lands upside down', 'Try it and count'],
        ['4 heads in 5 flips', "Can't tell yet"],
        ['1 head in 3 flips', "Can't tell yet"],
        ['52 heads in 100 flips', 'Looks fair'],
        ['400 heads in 500 flips', 'Probably biased']
    ]) assert.equal(sortBin(label), bin);
});
