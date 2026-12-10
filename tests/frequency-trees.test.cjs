const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/frequency-trees/trees.js');
const lesson = require('../content/frequency-trees/lesson.json');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const E = window.Maths1to9LessonEngine;
const order = ['tree-gap', 'count-not-prob', 'whole-prob', 'across', 'branch-prob', 'tree-gap', 'most-common', 'branch-prob', 'fraction-split', 'whole-prob'];
const numeric = text => {
    const raw = String(text);
    if (raw.endsWith('%')) return Number(raw.slice(0, -1)) / 100;
    const [a, b = 1] = raw.split('/').map(Number);
    return a / b;
};
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const simple = (text, a, b) => text + (gcd(a, b) > 1 ? ` In its simplest form that's ${a / gcd(a, b)}/${b / gcd(a, b)}.` : '');
function checkTree(node, minimum = 1) {
    assert.ok(Number.isInteger(node.value) && node.value >= minimum);
    if (node.children) {
        assert.ok(node.children.length === 2 || node.children.length === 3);
        assert.equal(node.children.reduce((sum, child) => sum + child.value, 0), node.value);
        node.children.forEach(child => checkTree(child, minimum));
    }
}
function find(node, id) { return node.id === id ? node : (node.children || []).map(child => find(child, id)).find(Boolean); }
function feedback(data, value, expected, correct = false) {
    assert.deepEqual(H.markPractice(data, String(value)), { correct, feedback: expected });
}

test('frequency trees: 200 full 32-bit seeds independently verify every split, answer, range, feedback and distinct option value', () => {
    const seen = new Set(), gaps = new Set();
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = H.pickPractice(E.seededRandom(seed), E);
        assert.deepEqual(items, H.pickPractice(E.seededRandom(seed), E));
        assert.deepEqual(items.map(item => item.type), order);
        assert.deepEqual(items.map(item => item.choice), [false, true, true, false, true, false, true, true, false, false]);
        for (const item of items) {
            const data = H.practiceData(item, E.seededRandom(item.seed), E);
            assert.deepEqual(data, H.practiceData(item, E.seededRandom(item.seed), E));
            seen.add(data.type);
            checkTree(data.tree, 3);
            assert.ok(data.a >= 3 && data.b >= 3);
            assert.ok(data.tree.value >= 40 && data.tree.value <= 200);
            const question = H.practiceQuestion(data);
            assert.equal(question.input, item.choice ? 'choice' : 'number');
            assert.equal(question.questionType, item.type);
            assert.equal(lesson.assessment.question_types[item.type], 'frequency-trees');
            let expected, right;
            const [one, two] = data.tree.children;
            if (data.type === 'tree-gap') {
                gaps.add(data.gap);
                expected = find(data.tree, data.gap).value;
                const parent = data.tree.children.find(node => node.children.some(child => child.id === data.gap));
                let left, rightNumber;
                if (data.gap === 'root') [left, rightNumber] = [one.value, two.value];
                else if (data.gap.startsWith('branch')) {
                    const branch = find(data.tree, data.gap);
                    [left, rightNumber] = data.operation === 'add' ? branch.children.map(node => node.value)
                        : [data.tree.value, data.tree.children.find(node => node.id !== data.gap).value];
                } else [left, rightNumber] = [parent.value, parent.children.find(node => node.id !== data.gap).value];
                right = `Yes. ${left} ${data.operation === 'add' ? '+' : '−'} ${rightNumber} = ${expected}.`;
                feedback(data, data.operation === 'add' ? Math.abs(left - rightNumber) : left + rightNumber,
                    data.operation === 'add' ? 'Add the two boxes underneath.' : 'Take away: the box it came from, minus the box next to it.');
                feedback(data, -1, 'The two boxes on each split add up to the box they came from.');
                assert.equal(find(data.figureTree, data.gap).value, '?');
            } else if (data.type === 'count-not-prob') {
                expected = one.value;
                right = 'Yes. A frequency tree shows how many.';
                assert.notEqual(one.value, two.value);
                feedback(data, `${one.value}/${data.tree.value}`, 'A frequency tree shows how many, not a probability.');
                feedback(data, data.rules[1].value, 'A frequency tree shows how many, not a probability.');
                assert.equal(numeric(data.rules[1].value), Number((one.value / data.tree.value * 100).toFixed(1)) / 100);
                feedback(data, two.value, "That's the visitors after noon.");
            } else if (data.type === 'whole-prob') {
                const a = one.children[data.last].value, b = two.children[data.last].value;
                const sum = a + b, total = data.tree.value;
                assert.ok(sum < Math.min(one.value, two.value));
                expected = sum / total;
                right = simple(`Yes. ${a} + ${b} = ${sum}, out of ${total}.`, sum, total);
                feedback(data, `${a}/${total}`, `Add the ${data.labels.last[data.last]} boxes from both branches.`);
                feedback(data, `${sum}/${data.tree.children[data.side].value}`, `You're picking from everyone, so the bottom number is ${total}.`);
                feedback(data, sum, `That's how many. Put it over ${total}.`);
                if (!item.choice) {
                    assert.equal(question.fractions, true);
                    feedback(data, `${sum * 2}/${total * 2}`, right, true);
                    feedback(data, -1, `Add the ${data.labels.last[data.last]} boxes, then put them over ${total}.`);
                }
            } else if (data.type === 'branch-prob') {
                const branch = data.tree.children[data.side], count = branch.children[data.last].value;
                assert.ok(count < branch.value - count);
                expected = count / branch.value;
                right = simple(`Yes. ${count} of the ${branch.value} ${data.labels.groups[data.side]} are ${data.labels.descriptions[data.last]}.`, count, branch.value);
                feedback(data, `${count}/${data.tree.value}`, `You're only picking from ${data.labels.groups[data.side]}, so the bottom number is ${branch.value}.`);
                feedback(data, `${branch.value}/${data.tree.value}`, `That's the chance of picking ${data.labels.groups[data.side]}, not of being ${data.labels.descriptions[data.last]}.`);
                feedback(data, `${count}/${branch.value - count}`, `Put it over all ${branch.value} ${data.labels.groups[data.side]}, not just the ones that aren't ${data.labels.descriptions[data.last]}.`);
            } else if (data.type === 'across') {
                const all = one.children[0].value + two.children[0].value;
                assert.ok(all >= 3 && one.children[0].value >= 3 && all - one.children[0].value >= 3);
                expected = all - one.children[0].value;
                right = `Yes. ${all} − ${one.children[0].value} = ${expected}.`;
                feedback(data, all + one.children[0].value, `Take away: ${all} − ${one.children[0].value}.`);
                assert.equal(numeric(data.rules[1].value), all);
                feedback(data, all, data.rules[1].feedback);
                feedback(data, -1, data.fallback);
            } else if (data.type === 'most-common') {
                const totals = [0, 1, 2].map(i => one.children[i].value + two.children[i].value);
                const largest = Math.max(...totals), best = totals.indexOf(largest);
                assert.ok(totals.filter(n => n !== largest).every(n => n <= largest - 2));
                const largestSingle = Math.max(...one.children.map(n => n.value), ...two.children.map(n => n.value));
                assert.notEqual(one.children[best].value, largestSingle);
                assert.notEqual(two.children[best].value, largestSingle);
                const title = label => label[0].toUpperCase() + label.slice(1);
                expected = `${title(one.children[best].label)}: ${largest} jobs`;
                right = `Yes. ${one.children[best].value} + ${two.children[best].value} = ${largest}, more than the others.`;
                totals.forEach((sum, i) => {
                    if (i !== best) feedback(data, `${title(one.children[i].label)}: ${sum} jobs`, `${title(one.children[i].label)} is ${one.children[i].value} + ${two.children[i].value} = ${sum}. Add both teams for every job.`);
                });
                feedback(data, "They're all the same", 'Add both teams for every job, then compare.');
            } else {
                assert.ok([4, 5, 8, 10].includes(data.q));
                assert.ok(data.p >= 1 && data.p < data.q);
                assert.equal(data.n % data.q, 0);
                const collected = data.n / data.q * data.p;
                expected = data.n - collected;
                right = `Yes. ${data.p}/${data.q} of ${data.n} is ${collected}, and ${data.n} − ${collected} = ${expected}.`;
                assert.equal(one.value, collected);
                feedback(data, collected, `That's how many are collected. Take it away from ${data.n}.`);
                feedback(data, -1, `Work out ${data.p}/${data.q} of ${data.n}, then take it away from ${data.n}.`);
            }
            if (typeof expected === 'number') assert.equal(numeric(data.answer), expected);
            else assert.equal(data.answer, expected);
            feedback(data, data.answer, right, true);
            const candidates = [data.answer, ...data.rules.map(rule => rule.value)];
            candidates.forEach((value, i) => candidates.slice(0, i).forEach(other => {
                assert.notEqual(value, other);
                if (Number.isFinite(numeric(value)) && Number.isFinite(numeric(other))) assert.notEqual(numeric(value), numeric(other));
            }));
            data.rules.forEach(rule => feedback(data, rule.value, rule.feedback));
            if (['whole-prob', 'branch-prob'].includes(data.type)) {
                for (const fraction of candidates.filter(value => String(value).includes('/'))) {
                    assert.ok(numeric(fraction) > 0 && numeric(fraction) < 1, `Probability option ${fraction} must be below 1`);
                }
            }
            if (data.type === 'most-common') {
                for (const option of question.options) {
                    assert.match(option.label, /^[A-Z]/);
                    assert.match(option.feedback, /^[A-Z]/);
                    if (/jobs$/.test(option.label)) assert.match(option.label, /^(Repair|Install|Inspect):/);
                    if (/ is /.test(option.feedback)) assert.match(option.feedback, /^(Repair|Install|Inspect) is /);
                }
            }
            if (item.choice) {
                assert.equal(question.options.length, 4);
                assert.equal(question.options.filter(option => option.correct).length, 1);
                assert.equal(new Set(question.options.map(option => option.label)).size, 4);
                question.options.forEach(option => feedback(data, option.label, option.feedback, option.correct));
            }
        }
    }
    assert.equal(seen.size, 7);
    assert.equal(gaps.size, 7);
});

test('frequency trees: sets never repeat a question across 200 full 32-bit seeds', () => {
    const seeds = [11, 222, 3333, ...Array.from({ length: 200 }, (_, index) => Math.imul(index + 1, 2654435761) >>> 0)];
    for (const seed of seeds) {
        const items = H.pickPractice(E.seededRandom(seed), E);
        const data = items.map(item => H.practiceData(item, E.seededRandom(item.seed), E));
        const keys = data.map(question => JSON.stringify([question.prompt, question.tree, question.answer]));
        const displayedKeys = data.map(question => JSON.stringify([question.prompt, question.figureTree || question.tree, question.answer]));
        assert.equal(new Set(keys).size, 10, `Repeated question for seed ${seed}`);
        assert.equal(new Set(displayedKeys).size, 10, `Repeated displayed question for seed ${seed}`);
        for (const [first, second] of [[0, 5], [2, 9], [4, 7]]) {
            assert.notEqual(data[first].tree.value, data[second].tree.value, `Repeated total for seed ${seed}, ${items[first].type}`);
            assert.notEqual(data[first].tree.label, data[second].tree.label, `Repeated labels for seed ${seed}, ${items[first].type}`);
        }
    }
});

const digitValue = groups => ({ digits: Object.fromEntries(Object.entries(groups).flatMap(([id, value]) =>
    [...String(value).padStart(2, '0')].map((digit, i) => [`${id}:${i ? 'right' : 'left'}`, digit]))) });
test('frequency trees: guided gaps mark together and preserve correct groups', () => {
    assert.equal(H.guidedWidget(0).isEmpty(null), true);
    assert.equal(H.guidedWidget(0).isEmpty({ digits: { 'pupils:left': '6' } }), true);
    assert.equal(H.markGaps(0, digitValue({ pupils: 60 })).feedback, 'Yes. 25 + 35 = 60.');
    assert.equal(H.markGaps(0, digitValue({ pupils: 60 })).correct, true);
    assert.equal(H.markGaps(0, digitValue({ pupils: 10 })).feedback, 'The two boxes add up to the one they came from. 25 + 35.');
    assert.equal(H.markGaps(0, digitValue({ pupils: 90 })).feedback, 'Add the two boxes underneath.');
    const value = digitValue({ bus: 35, 'walk-late': 4, 'bus-time': 26 });
    assert.equal(H.guidedWidget(1).isEmpty(value), false);
    assert.equal(H.markGaps(1, value).correct, true);
    assert.equal(H.markGaps(1, value).feedback, 'Yes. 60 − 25 = 35, 25 − 21 = 4 and 35 − 9 = 26.');
    for (const group of Object.keys(H.gapAnswers[1])) {
        const wrong = JSON.parse(JSON.stringify(value));
        wrong.digits[`${group}:right`] = '0';
        const result = H.markGaps(1, wrong);
        assert.equal(result.correct, false);
        assert.equal(result.feedback, 'Take away: the box it came from, minus the box next to it.');
        assert.ok(!result.value.lockedGroups.includes(group));
        assert.equal(result.value.lockedGroups.length, 2);
        assert.deepEqual(result.value.digits, wrong.digits);
        for (const [id, mark] of Object.entries(result.value.marks)) assert.equal(mark, id.startsWith(group + ':') ? 'wrong' : 'right');
    }
    checkTree(H.travelTree()); checkTree(H.pupilTree());
});
test('frequency trees: ring selection requires both Late boxes and removes other rings', () => {
    assert.equal(H.guidedWidget(2).isEmpty(null), true);
    assert.equal(H.markLate({ selected: ['walk-late', 'bus-late'] }).correct, true);
    assert.equal(H.markLate({ selected: ['bus-late', 'walk-late'] }).feedback, 'Yes. 4 + 9 = 13 late pupils out of 60, so P(late) = 13/60.');
    for (const id of ['walk-late', 'bus-late']) assert.equal(H.markLate({ selected: [id] }).feedback, 'Pupils who walk can be late too. Find both Late boxes.');
    const wrong = H.markLate({ selected: ['walk-late', 'bus-time'] });
    assert.equal(wrong.correct, false);
    assert.equal(wrong.feedback, 'Only tap the boxes that say Late.');
    assert.deepEqual(wrong.value, { selected: ['walk-late'], removed: ['bus-time'] });
});
test('frequency trees: guided fraction accepts equivalent fractions and gives the specified hints', () => {
    assert.equal(H.guidedWidget(3).isEmpty(null), true);
    for (const [top, bottom] of [[9, 35], [18, 70]]) {
        const value = digitValue({ top, bottom });
        assert.equal(H.guidedWidget(3).isEmpty(value), false);
        assert.equal(H.markFraction(value).correct, true);
        assert.equal(H.markFraction(value).feedback, 'Yes. 9 of the 35 bus pupils were late.');
    }
    assert.equal(H.markFraction(digitValue({ top: 9, bottom: 60 })).feedback, "You're only picking from bus pupils, so the bottom number is 35.");
    assert.equal(H.markFraction(digitValue({ top: 13, bottom: 60 })).feedback, "That's all the late pupils. Only count the bus ones.");
    assert.equal(H.markFraction(digitValue({ top: 35, bottom: 9 })).feedback, 'Put the late bus pupils over all the bus pupils.');
});
test('frequency trees: five Check ideas, distinct numeric values and the corrected 80-pupil tree', () => {
    checkTree(H.checkTree());
    assert.deepEqual(H.checkTree().children[1].children.map(node => node.value), [13, 22]);
    assert.equal(lesson.comparison.questions.length, 5);
    assert.deepEqual(lesson.comparison.questions.map(q => q.options[q.answer]), ['How many are in that group.', '20 + 30 = 50, not 45. The two boxes must add up to 45.', '35', '31/80', '13/35']);
    lesson.comparison.questions.forEach(q => {
        assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
        assert.equal(q.feedback.length, 4); assert.ok(q.feedback.every(Boolean));
        const values = q.options.map(numeric);
        if (values.every(Number.isFinite)) assert.equal(new Set(values).size, 4);
        assert.equal(lesson.assessment.question_types[q.type], 'frequency-trees');
    });
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.equal(lesson.comparison.summary.points.length, 5);
    assert.equal(lesson.score_activities.length, 4);
});
test('frequency trees: solver reconstructs missing tree counts from the displayed splits', () => {
    const { completeTree } = require('./ui/solvers/frequency-trees.cjs');
    const nodes = [
        { id: 'root', parent: '', value: 60 }, { id: 'walk', parent: 'root', value: 25 },
        { id: 'bus', parent: 'root', value: null }, { id: 'time', parent: 'bus', value: null }, { id: 'late', parent: 'bus', value: 9 }
    ];
    assert.equal(completeTree(nodes).bus, 35);
    assert.equal(completeTree(nodes).time, 26);
});
