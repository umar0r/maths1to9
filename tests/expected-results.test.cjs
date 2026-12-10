const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/expected-results/expected.js');
const lesson = require('../content/expected-results/lesson.json');
const { answerFromDisplay } = require('./ui/solvers/expected-results.cjs');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const E = window.Maths1to9LessonEngine;
const order = ['spinner', 'decimal', 'table', 'not', 'decimal', 'fair', 'round', 'table', 'spinner', 'not'];
const choices = [false, true, false, true, false, true, false, true, true, false];
const numeric = text => {
    const [a, b = 1] = String(text).split('/').map(Number);
    return a / b;
};
const tidy = number => Number(number.toFixed(8));
const numbers = prompt => prompt.match(/\d+(?:\.\d+)?/g).map(Number);
function mark(data, value, correct, feedback) {
    assert.deepEqual(H.markPractice(data, String(value)), { correct, feedback });
}
function independentAnswer(data) {
    const values = numbers(data.prompt);
    let answer, right, fallback, mistakes;
    if (data.type === 'spinner') {
        const [q, k, n] = values;
        assert.ok([4, 5, 6, 8, 10].includes(q));
        assert.ok(k >= 2 && k < q);
        assert.equal(n % q, 0);
        assert.ok(n / q >= 10 && n / q <= 60);
        assert.match(data.colour, /^(red|blue|green|yellow)$/);
        answer = n / q * k;
        right = `Yes. ${n} ÷ ${q} = ${n / q}, and ${n / q} × ${k} = ${answer}.`;
        fallback = `Divide ${n} by ${q}, then multiply by ${k}.`;
        mistakes = [[n / q, `That's for one part. Multiply by ${k}.`],
            [n * k, `You also need to divide by the ${q} parts.`],
            [n - answer, `That's how many don't land on ${data.colour}.`]];
    } else if (data.type === 'decimal') {
        const [p, n] = values;
        assert.ok([.1, .2, .3, .4, .5, .6, .7, .8, .9, .25, .75].includes(p));
        assert.ok(n >= 40 && n <= 500 && n % 20 === 0);
        answer = tidy(p * n);
        right = `Yes. ${p} × ${n} = ${answer}.`;
        fallback = `Work out ${p} × ${n}.`;
        mistakes = [[p, `That's the probability. Multiply it by ${n}.`],
            [n - answer, "That's how many times it doesn't happen."],
            [answer * 10, `Check the size. ${p} is less than 1, so the answer is less than ${n}.`]];
    } else if (data.type === 'table') {
        const n = values[0], total = data.rows.reduce((sum, row) => sum + row.count, 0);
        assert.ok([50, 100].includes(total));
        assert.equal(data.total, total);
        assert.equal(data.rows.length, 3);
        data.rows.forEach(row => assert.ok(Number.isInteger(row.count) && row.count >= 3));
        assert.ok(n >= total * 2 && n <= 1000 && n % total === 0);
        const colour = data.prompt.match(/land on (\w+)/)?.[1];
        const row = data.rows.find(row => row.name.toLowerCase() === (colour || 'bought a drink'));
        const count = row.count, lots = n / total;
        answer = n * count / total;
        right = `Yes. ${n} ÷ ${total} = ${lots}, and ${lots} × ${count} = ${answer}.`;
        fallback = `Divide ${n} by ${total}, then multiply by ${count}.`;
        mistakes = [[count, `That's for the first ${total}. You need ${n}.`],
            [lots, `${n} ÷ ${total} = ${lots}. Now multiply by ${count}.`],
            [n - answer, colour ? `That's how many times it won't land on ${colour}.` : "That's how many won't buy a drink."]];
    } else if (data.type === 'not') {
        const [n, p] = values;
        assert.ok(n >= 100 && n <= 1000 && n % 50 === 0);
        assert.ok([.12, .16, .24, .28, .32, .36, .44, .48, .2, .3, .4, .6, .7].includes(p));
        const x = tidy(p * n);
        const ticket = data.prompt.includes('tickets'), bulb = data.prompt.includes('bulbs');
        const singular = ticket ? 'a winner' : bulb ? 'faulty' : 'square';
        const plural = ticket ? 'winners' : singular;
        const ones = ticket ? 'winning tickets' : `${singular} ones`;
        answer = n - x;
        right = `Yes. ${p} × ${n} = ${x}, and ${n} − ${x} = ${answer}.`;
        fallback = `Work out how many are ${plural}, then take that away from ${n}.`;
        mistakes = [[x, `That's the ${ones}. Take them away from ${n}.`],
            [tidy(1 - p), `That's the probability it's not ${singular}. Multiply it by ${n}.`],
            [tidy(n - p), `You took the probability away from ${n}. Work out how many are ${plural} first.`]];
    } else if (data.type === 'fair') {
        const [n] = values;
        assert.ok(n >= 30 && n <= 120 && n % 6 === 0);
        answer = n / 6;
        right = `Yes. A six is 1/6, so you'd expect about ${n} ÷ 6 = ${answer}. Expected means about, not exactly.`;
        mistakes = [[`You will get exactly ${answer} sixes.`, 'Expected means about, not exactly. Chance makes the real count go up and down.'],
            [`You'd expect about ${n / 2} sixes.`, `A dice has 6 sides, so a six is 1/6, not 1/2. ${n} ÷ 6 = ${answer}.`],
            ["If there's been no six for a while, a six is more likely next.", "A dice doesn't remember. Every roll is still 1/6."]];
    } else {
        assert.equal(data.type, 'round');
        const [p, n] = values;
        assert.ok(p >= .01 && p <= .15 && Math.abs(p * 100 - Math.round(p * 100)) < 1e-8);
        assert.ok(Number.isInteger(n) && n >= 100 && n <= 999);
        const raw = tidy(p * n);
        assert.ok(!Number.isInteger(raw));
        assert.notEqual(Math.round(raw * 100) % 100, 50);
        answer = Math.round(raw);
        const unit = data.prompt.includes('packs') ? 'pack' : data.prompt.includes('pupils') ? 'pupil' : 'egg';
        right = `Yes. ${p} × ${n} = ${raw}, which rounds to ${answer}.`;
        fallback = `Work out ${p} × ${n}, then round to a whole number.`;
        mistakes = [[raw, `You can't have part of a ${unit}. Round to the nearest whole number.`],
            [raw < answer ? Math.floor(raw) : Math.ceil(raw), `Round to the nearest whole number. ${raw} rounds to ${answer}.`]];
    }
    assert.ok(Number.isInteger(answer));
    assert.equal(data.expected, answer);
    const answerText = data.type === 'fair'
        ? `You'd expect about ${answer} sixes, but you might get a few more or fewer.` : String(answer);
    assert.equal(data.answer, answerText);
    mark(data, answerText, true, right);
    assert.equal(data.rules.length, mistakes.length);
    mistakes.forEach(([value, feedback], index) => {
        assert.equal(data.rules[index].value, String(value));
        assert.equal(data.rules[index].feedback, feedback);
        mark(data, value, false, feedback);
    });
    if (fallback) mark(data, -999, false, fallback);
    return answerText;
}

test('expected outcomes: 200 full 32-bit seeds verify order, ranges, independent maths, marking, distinct options and no repeats', () => {
    const contexts = new Map();
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = H.pickPractice(E.seededRandom(seed), E);
        assert.deepEqual(items, H.pickPractice(E.seededRandom(seed), E));
        assert.equal(items.length, 10);
        assert.deepEqual(items.map(item => item.type), order);
        assert.deepEqual(items.map(item => item.choice), choices);
        const keys = [];
        items.forEach(item => {
            assert.ok(Number.isInteger(item.seed) && item.seed >= 0 && item.seed <= 4294967295);
            const data = H.practiceData(item, E.seededRandom(item.seed), E);
            assert.deepEqual(data, H.practiceData(item, E.seededRandom(item.seed), E));
            const answer = independentAnswer(data);
            contexts.set(data.type, new Set([...(contexts.get(data.type) || []), data.context]));
            keys.push(JSON.stringify([data.prompt, data.rows || null]));
            const candidates = [data.answer, ...data.rules.map(rule => rule.value)];
            candidates.forEach((value, position) => candidates.slice(0, position).forEach(other => {
                assert.notEqual(value, other);
                if (Number.isFinite(numeric(value)) && Number.isFinite(numeric(other))) assert.notEqual(numeric(value), numeric(other));
            }));
            const question = H.practiceQuestion(data);
            assert.equal(question.input, item.choice ? 'choice' : 'number');
            assert.equal(question.prompt, data.prompt);
            if (item.choice) {
                assert.equal(question.options.length, 4);
                assert.equal(question.options.filter(option => option.correct).length, 1);
                question.options.forEach(option => mark(data, option.label, option.correct, option.feedback));
            } else {
                assert.equal(question.answer, answer);
                assert.notEqual(question.fractions, true);
                assert.ok(!question.answer.includes('/'));
            }
            // The CI solver must reach the same answer using displayed text/table only.
            const rows = data.rows ? [...data.rows, { name: 'Total', count: data.total }] : [];
            assert.equal(answerFromDisplay(data.prompt, rows), answer);
        });
        assert.equal(new Set(keys).size, 10, `Repeated question for seed ${seed}`);
    }
    assert.equal(contexts.size, 6);
    for (const [type, count] of [['spinner', 4], ['decimal', 4], ['table', 2], ['not', 3], ['round', 3]]) {
        assert.equal(contexts.get(type).size, count);
    }
});

function digits(values, rowCorrect = false) {
    return { rowCorrect, digits: Object.fromEntries(values.flatMap((value, group) =>
        [...String(value)].map((digit, position) => [`${group}:${position}`, digit]))) };
}
test('expected outcomes: Try it marks gaps together, preserves right groups and gives every specified hint', () => {
    const examples = [[20, 20, 40], [90], [4, 4, 128]];
    const right = [
        'Right. 100 ÷ 5 = 20, and 20 × 2 = 40. You would expect it to land on blue about 40 times.',
        'Right. 0.3 × 300 = 90 late buses.',
        'Right. Green came up 32 times in 100 spins. 400 spins is 4 lots of 100, so 4 × 32 = 128. You would expect green about 128 times.'
    ];
    examples.forEach((values, index) => {
        const value = digits(values, index === 2), before = JSON.stringify(value);
        assert.equal(H.guidedWidget(index).isEmpty(null), true);
        assert.equal(H.guidedWidget(index).isEmpty(value), false);
        const marked = H.markTry(index, value);
        assert.equal(marked.correct, true);
        assert.equal(marked.feedback, right[index]);
        assert.ok(Object.values(marked.value.marks).every(mark => mark === 'right'));
        assert.equal(JSON.stringify(value), before);
        for (let group = 0; group < values.length; group++) {
            const incomplete = digits(values, index === 2);
            for (const id of Object.keys(incomplete.digits)) if (id.startsWith(`${group}:`)) delete incomplete.digits[id];
            assert.equal(H.guidedWidget(index).isEmpty(incomplete), true);
            const wrong = digits(values.map((value, position) => position === group ? 1 : value), index === 2);
            const result = H.markTry(index, wrong);
            assert.equal(result.correct, false);
            assert.equal(result.value.lockedGroups.length, values.length - 1);
            assert.ok(!result.value.lockedGroups.includes(String(group)));
            assert.deepEqual(result.value.digits, wrong.digits);
            for (const [id, mark] of Object.entries(result.value.marks)) assert.equal(mark, id.startsWith(`${group}:`) ? 'wrong' : 'right');
        }
    });
    const cases = [
        [0, [50, 20, 40], 'Divide by the 5 parts, not by 2.'],
        [0, [20, 20, 20], '20 is for one part. Blue has 2 parts, so multiply by 2.'],
        [0, [1, 1, 1], 'Divide 100 by the 5 parts, then multiply by the 2 blue parts.'],
        [1, [30], '30 is one tenth of 300. 0.3 is three tenths, so work out 3 × 30.'],
        [1, [900], 'Check the size. 0.3 is less than a half, so the answer is less than 150.'],
        [1, [9], 'Check the size. 0.3 is less than a half, so the answer is less than 150.'],
        [1, [1], '0.3 is 3 tenths. Find one tenth of 300, then multiply by 3.'],
        [2, [4, 4, 32], "That's from 100 spins. You need 400 spins."],
        [2, [1, 1, 1], 'Divide 400 by 100, then multiply by 32.']
    ];
    cases.forEach(([index, values, feedback]) => {
        const result = H.markTry(index, digits(values, index === 2));
        assert.equal(result.correct, false);
        assert.equal(result.feedback, feedback);
    });
});

test('expected outcomes: Try it 3 accepts only Green and retains its row feedback', () => {
    assert.deepEqual(H.markRow(2), { correct: true, feedback: '' });
    assert.deepEqual(H.markRow(0), { correct: false, feedback: "That's red. Tap how many times green came up." });
    assert.deepEqual(H.markRow(1), { correct: false, feedback: "That's blue. Tap how many times green came up." });
    assert.deepEqual(H.markRow(3), { correct: false, feedback: "That's all the spins. Tap how many times green came up." });
    assert.equal(H.guidedWidget(2).isEmpty(digits([4, 4, 128])), true);
    assert.equal(H.markTry(2, digits([4, 4, 128])).correct, false);
});

test('expected outcomes: five Check ideas, full feedback, summary, skills and CI section registration', () => {
    const questions = lesson.comparison.questions;
    assert.equal(questions.length, 5);
    assert.deepEqual(questions.map(question => question.options[question.answer]), [
        'About 25 spins should land on red.', '3/5 × 40', '90', '12/50 × 200',
        "That's fine. You'd expect about 32, but chance means the real count can be a bit different."
    ]);
    questions.forEach(question => {
        assert.equal(question.options.length, 4);
        assert.equal(new Set(question.options).size, 4);
        assert.equal(question.feedback.length, 4);
        assert.ok(question.feedback.every(Boolean));
        assert.equal(new Set(question.feedback).size, 4);
        assert.ok(['expected-frequency', 'randomness-and-fairness'].includes(lesson.assessment.question_types[question.type]));
        assert.equal(answerFromDisplay(question.prompt), question.options[question.answer]);
    });
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.deepEqual(lesson.comparison.summary.points.map(point => point.text), [
        'An expected outcome is about how many times something will happen.',
        'Multiply the probability by the number of tries.',
        'The answer is a number of times, not a probability.',
        'You can use the results of an experiment as the probability.',
        "Expected doesn't mean exactly. Chance makes it go up and down."
    ]);
    assert.deepEqual(require('./fixtures/section-plans.json')['expected-results'], ['explanation', 'interactive', 'question-bank', 'comparison']);
    assert.equal(lesson.score_activities.length, 3);
});
