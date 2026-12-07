const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/possibility-spaces/spaces.js');
const lesson = require('../content/possibility-spaces/lesson.json');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const E = window.Maths1to9LessonEngine;
const fraction = text => {
    const [a, b = 1] = String(text).split('/').map(Number);
    return a / b;
};
const gcd = (a, b) => b ? gcd(b, a % b) : a;

function assertFeedback(data, question, value, expected) {
    const result = H.markPractice(data, String(value));
    assert.equal(result.correct, false);
    assert.equal(result.feedback, expected);
    const rule = question.rules.find(rule => fraction(rule.value) === fraction(value));
    assert.equal(rule?.feedback || question.fallback, expected);
}

test('possibility spaces: 200 full 32-bit seeds give ten repeatable questions, each type twice, with mixed inputs and correct maths', () => {
    const seen = new Set();
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = H.pickPractice(E.seededRandom(seed), E);
        assert.equal(JSON.stringify(items), JSON.stringify(H.pickPractice(E.seededRandom(seed), E)));
        assert.equal(items.length, 10);
        for (const type of ['pairs', 'which-pairs', 'badges', 'grid-cell', 'grid-chance']) {
            assert.equal(items.filter(item => item.type === type).length, 2);
        }
        assert.equal(items.filter(item => item.choice).length, 3);
        assert.deepEqual(Array.from(items.filter(item => item.type === 'grid-chance'), item => item.choice), [false, true]);
        items.forEach((item, i) => {
            if (i > 1) {
                const three = items.slice(i - 2, i + 1);
                assert.ok(!three.every(other => other.type === item.type));
                assert.ok(!three.every(other => other.choice));
            }
            const data = H.practiceData(item, E.seededRandom(item.seed), E);
            assert.equal(JSON.stringify(data), JSON.stringify(H.practiceData(item, E.seededRandom(item.seed), E)));
            const question = H.practiceQuestion(data);
            assert.equal(question.questionType, item.type);
            assert.equal(question.input, item.choice ? 'choice' : 'number');
            assert.equal(lesson.assessment.question_types[item.type], ['pairs', 'which-pairs', 'badges'].includes(item.type)
                ? 'systematic-outcomes' : 'possibility-spaces');
            seen.add(item.type);
            if (data.cells) data.cells.forEach((row, r) => row.forEach((value, c) => {
                assert.equal(value, data.corner === '+' ? data.rowLabels[r] + data.colLabels[c] : data.rowLabels[r] * data.colLabels[c]);
            }));
            if (data.type === 'pairs') {
                assert.ok(data.n >= 3 && data.n <= 6);
                assert.equal(data.answer, data.n * (data.n - 1) / 2);
                assert.equal(H.markPractice(data, data.answer).feedback,
                    `Yes. ${Array.from({ length: data.n - 1 }, (_, i) => data.n - i - 1).join(' + ')} = ${data.answer} pairs.`);
                assertFeedback(data, question, data.n * (data.n - 1), 'That counts AB and BA as different pairs. Halve it.');
                if (data.n !== data.answer) assertFeedback(data, question, data.n,
                    `There are ${data.n} letters, but more pairs. Start with every pair that has A.`);
                assertFeedback(data, question, -1, 'Pair A with every other letter, then B with the ones after it, and so on. Count them all.');
                assert.ok(question.prompt.includes(data.letters.join(', ').replace(/, ([^,]+)$/, ' and $1')));
            } else if (data.type === 'badges') {
                assert.ok(data.a >= 2 && data.a <= 6 && data.b >= 2 && data.b <= 6 && data.a !== data.b);
                assert.equal(data.answer, data.a * data.b);
                assert.equal(H.markPractice(data, data.answer).feedback, `Yes. ${data.a} × ${data.b} = ${data.answer}.`);
                assertFeedback(data, question, data.a + data.b, "Times them, don't add. Each shape can go with every colour.");
                for (const value of [data.a, data.b]) assertFeedback(data, question, value,
                    `Each of the ${data.a} shapes can have ${data.b} different colours.`);
                assertFeedback(data, question, -1, 'Times the number of shapes by the number of colours.');
            } else if (data.type === 'grid-cell') {
                assert.equal(data.rowLabels.length, 3);
                assert.equal(data.colLabels.length, 3);
                for (const value of [...data.rowLabels, ...data.colLabels]) assert.ok(value >= 1 && value <= 9);
                const r = data.rowLabels[data.r], c = data.colLabels[data.c];
                assert.equal(data.answer, data.corner === '+' ? r + c : r * c);
                assert.equal(H.markPractice(data, data.answer).feedback, `Yes. ${r} ${data.corner} ${c} = ${data.answer}.`);
                assertFeedback(data, question, data.corner === '+' ? r * c : r + c, data.corner === '+'
                    ? `This grid adds the numbers. Work out ${r} + ${c}.` : `This grid times the numbers. Work out ${r} × ${c}.`);
                assertFeedback(data, question, -1, 'Use the number at the start of the row and the one at the top of the column.');
            } else if (data.type === 'grid-chance') {
                const values = data.cells.flat();
                const count = values.filter(n => data.condition.kind === 'even' ? n % 2 === 0
                    : data.condition.kind === 'exactly' ? n === data.condition.number : n > data.condition.number).length;
                assert.equal(data.count, count);
                assert.equal(data.total, data.rowLabels.length * data.colLabels.length);
                assert.ok(count > 0 && count < values.length);
                assert.equal(fraction(data.answer), count / values.length);
                const r = data.rowLabels.length, c = data.colLabels.length;
                assert.ok(r >= 3 && r <= 6 && c >= 3 && c <= 6);
                const expected = `Yes. ${count} squares fit, out of ${values.length}.` + (gcd(count, values.length) > 1
                    ? ` In its simplest form that's ${count / gcd(count, values.length)}/${values.length / gcd(count, values.length)}.` : '');
                assert.equal(H.markPractice(data, data.answer).feedback, expected);
                assert.ok(H.markPractice(data, `${2 * count}/${2 * values.length}`).correct);
                if (!item.choice) {
                    assert.equal(question.fractions, true);
                    assert.equal(question.feedback, expected);
                    assertFeedback(data, question, `${count}/${r + c}`, `There are ${r} × ${c} = ${values.length} squares, not ${r + c}.`);
                    assertFeedback(data, question, `${values.length - count}/${values.length}`, "That's the squares that don't fit. Count the ones that do.");
                    if (count > 1) assertFeedback(data, question, `1/${values.length}`, `Count every square that fits: there are ${count}.`);
                    assertFeedback(data, question, '-1', `Count the squares that fit. Put that over all ${values.length} squares.`);
                }
            }
            if (item.choice) {
                assert.equal(question.options.length, 4);
                assert.equal(new Set(question.options.map(option => option.label)).size, 4);
                assert.equal(question.options.filter(option => option.correct).length, 1);
                assert.equal(new Set(question.options.map(option => option.feedback)).size, 4);
                if (data.type === 'which-pairs') {
                    const expected = [];
                    for (let a = 0; a < data.n; a++) for (let b = a + 1; b < data.n; b++) expected.push(data.letters[a] + data.letters[b]);
                    assert.equal(question.options.find(option => option.correct).label, expected.join(' '));
                    assert.ok(question.options.some(option => option.feedback === `${data.missing} is missing.`));
                    assert.ok(question.options.some(option => option.feedback === `${data.reversed} is the same pair as ${data.reversed.split('').reverse().join('')}. It's in twice.`));
                    assert.ok(question.options.some(option => option.feedback.endsWith("aren't allowed.")));
                } else question.options.forEach(option => {
                    assert.equal(option.correct, fraction(option.label) === fraction(data.answer));
                    assert.equal(H.markPractice(data, option.label).feedback, option.feedback);
                });
            } else {
                assert.ok(question.rules.every(rule => fraction(rule.value) !== fraction(question.answer)));
                assert.ok(H.markPractice(data, question.answer).correct);
            }
        });
    }
    assert.equal(seen.size, 5);
});

test('possibility spaces: guided pairs include ten unique pairs, reject a repeat and clear a repeated letter', () => {
    let state = { found: [] };
    const pairs = [];
    for (const a of 'ABCDE') for (const b of 'ABCDE') if (a < b) pairs.push(a + b);
    assert.deepEqual(H.pairsFor([...'ABCDE']), pairs);
    for (const pair of pairs) state = H.addPair(state.found, pair[1], pair[0]);
    assert.equal(state.correct, true);
    assert.deepEqual(state.found, pairs);
    assert.equal(state.feedback, "Yes. That's all 10 pairs: 4 with A, 3 more with B, 2 more with C and 1 more with D.");
    const repeat = H.addPair(state.found, 'B', 'A');
    assert.deepEqual(repeat.found, pairs);
    assert.equal(repeat.feedback, "You've already got AB. BA and AB are the same pair.");
    assert.equal(H.addPair([], 'A', 'A').selected, null);
    assert.deepEqual(H.addPair([], 'A', 'A').found, []);
});

test('possibility spaces: totals require four filled boxes and mark every slot together', () => {
    const digits = { 'cell:0': '4', 'cell:1': '5', 'cell:2': '4', 'cell:3': '5' };
    const value = { digits };
    assert.equal(H.guidedWidget(1).isEmpty(value), false);
    assert.equal(H.guidedWidget(1).isEmpty({ digits: { ...digits, 'cell:3': undefined } }), true);
    const right = H.markTotals(value);
    assert.equal(right.correct, true);
    assert.deepEqual(Object.values(right.marks), ['right', 'right', 'right', 'right']);
    assert.equal(right.feedback, 'Yes. Each square is its row number add its column number.');
    const wrong = H.markTotals({ digits: { ...digits, 'cell:2': '7' } });
    assert.deepEqual(Object.values(wrong.marks), ['right', 'right', 'wrong', 'right']);
    assert.equal(wrong.feedback, 'Add the number at the start of the row to the number at the top of the column.');
});

test('possibility spaces: results and every ringed square give the specified hints', () => {
    assert.deepEqual(H.markResults(18), { correct: true, feedback: 'Yes. 3 colours × 6 numbers = 18.' });
    assert.equal(H.markResults(9).feedback, "Times them, don't add. 3 × 6.");
    for (const n of [3, 6]) assert.equal(H.markResults(n).feedback, 'Each colour can go with any of the 6 numbers. 3 × 6.');
    assert.equal(H.markResults(15).feedback, 'Times the number of colours by the number of dice numbers.');
    const sevens = Array.from({ length: 6 }, (_, r) => [r, 5 - r]);
    assert.equal(H.markSevens(sevens).correct, true);
    assert.equal(H.markSevens(sevens).feedback, 'Yes. 6 squares make 7, so P(total of 7) = 6/36.');
    assert.equal(H.markSevens(sevens.slice(1)).feedback, 'Good so far. There are more 7s. Look along the diagonal.');
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if (r + c !== 5) {
        const result = H.markSevens([...sevens, [r, c]]);
        assert.equal(result.correct, false);
        assert.deepEqual(result.rings, sevens);
        assert.deepEqual(result.wrong, [[r, c]]);
        assert.equal(result.feedback, "That square isn't 7. Only ring the 7s.");
    }
});

test('possibility spaces: Check covers five key points and retains the five summary points', () => {
    assert.equal(lesson.comparison.questions.length, 5);
    assert.deepEqual(lesson.comparison.questions.map(q => q.options[q.answer]), [
        "So you don't miss a result or write one twice.", '6',
        'One result: what the coin shows and what the dice shows.', '12', '3/36'
    ]);
    for (const q of lesson.comparison.questions) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.equal(new Set(q.feedback).size, 4);
        assert.ok(q.feedback.every(Boolean));
    }
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.equal(lesson.comparison.summary.points.length, 5);
    assert.equal(lesson.score_activities.length, 4);
    assert.equal(lesson.question_bank.session_length, 10);
    assert.equal(lesson.navigation.back_button, true);
    for (const key of ['explanation', 'interactive', 'question_bank', 'comparison']) {
        assert.equal(lesson[key].hide_heading, true);
        assert.equal(lesson[key].hide_eyebrow, true);
    }
});
