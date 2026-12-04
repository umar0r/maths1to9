const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/mutually-exclusive-and-exhaustive-events/exclusive.js');
const lesson = require('../content/mutually-exclusive-and-exhaustive-events/lesson.json');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const shared = window.Maths1to9LessonEngine;
const seeds = Array.from({ length: 200 }, (_, i) => Math.imul(i + 1, 2654435761) >>> 0);
const choice = type => ['can-both', 'adds-to-1', 'three-times'].includes(type);
const eq = (a, b) => {
    const first = H.fractionValue(a), second = H.fractionValue(b);
    return first && second && first.top * second.bottom === second.top * first.bottom;
};
const slots = (top, bottom) => ({ digits: Object.fromEntries([['top', top], ['bottom', bottom]].flatMap(([group, n]) => {
    const [left, right] = String(n).padStart(2, '0');
    return [[`${group}:left`, left], [`${group}:right`, right]];
})) });

const words = text => text && typeof text === 'object' ? text.text : text;

function feedback(question, answer) {
    if (question.fractions ? eq(question.answer, answer) : Number(question.answer) === Number(answer)) return words(question.feedback);
    return words(question.rules.find(rule => question.fractions ? eq(rule.value, answer) : Number(rule.value) === Number(answer))?.feedback || question.fallback);
}

test('mutually exclusive: 200 full 32-bit seeds rebuild ten mixed questions with the exact Stage 6 mix, seven typed and three choices', () => {
    const contexts = new Set(), bothFractionHalves = new Set(), xTables = new Set();
    for (const seed of seeds) {
        const items = H.pickPractice(shared.seededRandom(seed), shared);
        assert.equal(JSON.stringify(items), JSON.stringify(H.pickPractice(shared.seededRandom(seed), shared)));
        assert.equal(items.length, 10);
        assert.equal(new Set(items.map(item => item.type)).size, 8);
        for (const type of H.practiceTypes) assert.equal(items.filter(item => item.type === type).length,
            ['equal', 'x-table'].includes(type) ? 2 : 1);
        assert.equal(items.filter(item => !choice(item.type)).length, 7);
        assert.equal(items.filter(item => choice(item.type)).length, 3);
        for (let i = 0; i < items.length; i++) {
            if (i >= 2) {
                const types = items.slice(i - 2, i + 1).map(item => item.type);
                assert.ok(!types.every(type => type === types[0]));
                assert.ok(!types.every(choice));
            }
            const item = items[i];
            const data = H.practiceData(item, shared.seededRandom(item.seed), shared);
            assert.equal(JSON.stringify(data), JSON.stringify(H.practiceData(item, shared.seededRandom(item.seed), shared)));
            const q = H.practiceQuestion(data);
            if (item.type === 'x-table') xTables.add(`${data.names.length}:${data.k}`);
            assert.equal(q.questionType, item.type);
            assert.equal(lesson.assessment.question_types[item.type], ['not', 'not-fraction'].includes(item.type)
                ? 'probability-complement' : 'mutually-exclusive-events');
            if (choice(item.type)) {
                assert.equal(q.input, 'choice');
                assert.equal(q.options.length, 4);
                assert.equal(new Set(q.options.map(option => option.label)).size, 4);
                assert.equal(q.options.filter(option => option.correct).length, 1);
                assert.equal(new Set(q.options.map(option => words(option.feedback))).size, 4);
                if (item.type === 'can-both') {
                    q.options.forEach(option => {
                        const [a, b] = option.pair.map(index => H.diceEvents[index]);
                        const common = a.numbers.filter(n => b.numbers.includes(n));
                        assert.deepEqual(option.common, common);
                        assert.equal(option.correct, common.length === 0);
                        assert.equal(option.feedback, common.length
                            ? `Both can happen: ${Math.min(...common)} is ${a.name} and ${b.name}.`
                            : `Yes. No number is both ${a.name} and ${b.name}.`);
                        if (!option.correct) {
                            const n = Number(option.feedback.match(/: (\d+)/)[1]);
                            assert.ok(a.numbers.includes(n) && b.numbers.includes(n));
                        }
                    });
                } else if (item.type === 'three-times') {
                    assert.ok([6, 9, 12, 15].includes(data.x));
                    assert.equal(data.left, 4 * data.x);
                    assert.equal(data.answer, 3 * data.x);
                    assert.ok(data.a >= 5 && data.b >= 5);
                    assert.equal(data.a + data.b + data.left, 100);
                    assert.equal(new Set(q.options.map(option => Number(option.label))).size, 4);
                    assert.equal(Number(q.options.find(option => option.correct).label), data.answer / 100);
                    const expected = new Map([
                        [3 * data.x, `Yes. D is x and C is 3x, so 4x = ${data.left / 100}. x = ${data.x / 100}, and C is 3 × ${data.x / 100} = ${data.answer / 100}.`],
                        [data.x, "That's P(D). There are three times as many C counters, so C is 3x."],
                        [4 * data.x, `That's C and D together. D is x and C is 3x, so 4x = ${data.left / 100}.`],
                        [4 * data.x / 3, 'C and D together are x + 3x = 4x. Divide by 4, not 3.']
                    ]);
                    q.options.forEach(option => {
                        assert.ok(Number.isInteger(option.cents) && option.cents > 0 && option.cents < 100);
                        assert.equal(option.label, String(option.cents / 100));
                        assert.equal(option.correct, option.cents === data.answer);
                        assert.equal(words(option.feedback), expected.get(option.cents));
                        assert.equal(typeof option.feedback.latex, 'string');
                    });
                } else {
                    assert.deepEqual(Array.from(q.options, option => option.sum).sort((a, b) => a - b), [90, 100, 110, 120]);
                    q.options.forEach(option => {
                        assert.ok(option.values.every(n => Number.isInteger(n) && n >= 0 && n <= 100));
                        const sum = option.values.reduce((a, b) => a + b, 0);
                        assert.equal(sum, option.sum);
                        assert.equal(option.correct, sum === 100);
                        const [x, y, z] = option.values.map(n => String(n / 100));
                        assert.equal(option.label, `Red ${x}, Blue ${y}, Green ${z}`);
                        assert.equal(option.feedback, sum === 100 ? `Yes. ${x} + ${y} + ${z} = 1.`
                            : `These add up to ${sum / 100}. They must add up to 1.`);
                    });
                }
                continue;
            }
            assert.equal(q.input, 'number');
            assert.ok(q.rules.every(rule => !eq(rule.value, q.answer)));
            assert.equal(Boolean(q.fractions), item.type === 'not-fraction');
            assert.equal(H.markPractice(data, q.answer).correct, true);
            assert.equal(feedback(q, q.answer), H.markPractice(data, q.answer).feedback);
            if (item.type === 'not') {
                assert.ok(data.p >= 5 && data.p <= 95 && Number.isInteger(data.p) && data.p !== 50);
                assert.equal(data.p + data.answer, 100);
                assert.equal(q.answer, String((100 - data.p) / 100));
                assert.equal(q.prompt, `The chance that ${data.event[0]} is ${data.p / 100}. What is the chance that ${data.event[1]}?`);
                for (const [value, expected] of [
                    [data.p / 100, "That's the chance it happens. Take it away from 1."],
                    [(100 + data.p) / 100, "Take it away from 1, don't add it."],
                    [data.slip / 100, `Line up the decimal points: 1.00 − ${data.p / 100} = ${data.answer / 100}.`],
                    [-1, `Work out 1 − ${data.p / 100}.`]
                ]) {
                    assert.equal(H.markPractice(data, value).correct, false);
                    assert.equal(H.markPractice(data, value).feedback, expected);
                    assert.equal(feedback(q, value), expected);
                }
            } else if (item.type === 'not-fraction') {
                const { top: a, bottom: b, answerTop } = data;
                assert.ok(Number.isInteger(b) && b >= 3 && b <= 12);
                assert.ok(Number.isInteger(a) && a >= 1 && a < b);
                assert.equal(answerTop, b - a);
                assert.equal(q.answer, `${b - a}/${b}`);
                assert.ok(eq(q.answer, `${(b - a) * 2}/${b * 2}`));
                assert.equal(H.markPractice(data, `${(b - a) * 2}/${b * 2}`).correct, true);
                bothFractionHalves.add(a * 2 === b);
                if (a * 2 !== b) {
                    const expected = "That's the chance of red. Take it away from 1.";
                    assert.equal(H.markPractice(data, `${a}/${b}`).feedback, expected);
                    assert.equal(feedback(q, `${a}/${b}`), expected);
                }
                for (const [value, expected] of [
                    [`${b - a}/${b + 1}`, `Keep the same bottom number: ${b}/${b} − ${a}/${b}.`],
                    [`0/${b}`, `Write 1 as ${b}/${b}, then take away ${a}/${b}.`]
                ]) {
                    assert.equal(H.markPractice(data, value).feedback, expected);
                    assert.equal(feedback(q, value), expected);
                }
                assert.ok(q.rules.every(rule => !eq(rule.value, q.answer)));
                assert.equal(H.markPractice(data, '1/0').correct, false);
            } else if (item.type === 'missing') {
                contexts.add(data.title);
                assert.ok([3, 4].includes(data.names.length));
                assert.equal(data.values.length, data.names.length);
                assert.equal(data.values.reduce((sum, n) => sum + n, 0), 100);
                assert.equal(data.values[data.missing], data.answer);
                assert.ok(data.answer >= 5 && data.answer <= 100);
                const known = data.values.map((n, index) => ({ n, index })).filter(item => item.index !== data.missing);
                assert.ok(known.every(item => Number.isInteger(item.n) && item.n >= 5 && item.n <= 60));
                const sum = known.reduce((s, item) => s + item.n, 0);
                if (sum !== data.answer) {
                    const expected = "That's the ones you know added. Now take it away from 1.";
                    assert.equal(H.markPractice(data, sum / 100).feedback, expected);
                    assert.equal(feedback(q, sum / 100), expected);
                }
                if (known.length === 2) {
                    for (const item of known) {
                        const value = (100 - item.n) / 100;
                        const first = known.find(other => other.n === item.n);
                        const other = known.find(other => other !== first);
                        const expected = `You've only taken away ${data.names[first.index].toLowerCase()}. Take away ${data.names[other.index].toLowerCase()} too.`;
                        if (100 - item.n !== sum) {
                            assert.equal(H.markPractice(data, value).feedback, expected);
                            assert.equal(feedback(q, value), expected);
                        }
                    }
                }
                assert.equal(H.markPractice(data, -1).feedback, 'Add the ones you know, then take that away from 1.');
            } else {
                assertTwoMissing(data, q);
            }
        }
    }
    assert.deepEqual([...xTables].sort(), ['3:2', '3:3', '3:4', '4:2', '4:3', '4:4']);
    assert.equal(contexts.size, 4);
    assert.deepEqual([...bothFractionHalves].sort(), [false, true]);
});

test('mutually exclusive: all guided answers, equivalent fractions and named mistakes keep the specified feedback', () => {
    assert.deepEqual(H.markSnow(.8), { correct: true, feedback: 'Yes. 1 − 0.2 = 0.8.' });
    for (let tick = 0; tick <= 10; tick++) {
        const value = tick / 10;
        const result = H.markSnow(value);
        assert.equal(result.correct, tick === 8);
        if (tick === 8) continue;
        assert.equal(result.feedback, tick === 2 ? "That's the chance it snows. The chance it doesn't is 1 − 0.2."
            : tick === 0 || tick === 10 ? "It might snow or it might not, so the chance isn't 0 or 1. Work out 1 − 0.2."
                : "Count the steps from 0.2 up to 1. That's the chance it doesn't snow.");
    }
    for (const [screen, a, b, correct, text] of [
        [1, 5, 6, true, 'Yes. 6/6 − 1/6 = 5/6.'],
        [1, 10, 12, true, 'Yes. 6/6 − 1/6 = 5/6.'],
        [1, 1, 6, false, "That's the chance of a 6. Take it away from 1."],
        [1, 5, 5, false, 'Keep the same bottom number: 6/6 − 1/6.'],
        [1, 4, 6, false, 'Write 1 as 6/6, then take away 1/6.'],
        [3, 2, 10, true, 'Yes. 3/10 + 5/10 = 8/10, and 10/10 − 8/10 = 2/10.'],
        [3, 1, 5, true, 'Yes. 3/10 + 5/10 = 8/10, and 10/10 − 8/10 = 2/10.'],
        [3, 8, 10, false, "That's gold and silver added. Take it away from 10/10."],
        [3, 7, 10, false, "You've taken away gold. Take away silver too."],
        [3, 5, 10, false, "You've taken away silver. Take away gold too."],
        [3, 2, 8, false, 'Keep the same bottom number: 10.'],
        [3, 1, 10, false, 'Add the ones you know, then take that away from 1.']
    ]) {
        const input = slots(a, b), before = JSON.stringify(input);
        assert.deepEqual(H.markGuidedFraction(screen, input), { correct, feedback: text });
        assert.equal(JSON.stringify(input), before);
    }
    assert.equal(H.markGuidedFraction(3, slots(0, 0)).correct, false);
    for (const [value, correct, text] of [
        [.45, true, 'Yes. 0.35 + 0.2 = 0.55, and 1 − 0.55 = 0.45.'],
        [.65, false, "You've taken away the win. Take away the draw too."],
        [.8, false, "You've taken away the draw. Take away the win too."],
        [.55, false, "That's the win and the draw added. Now take it away from 1."],
        [.2, false, 'Add the win and the draw, then take that away from 1.']
    ]) assert.deepEqual(H.markGuidedDecimal(value), { correct, feedback: text });
    assert.equal(H.decimalNumber({ digits: { 'decimal:0': '4', 'decimal:1': '5' } }), .45);
    assert.equal(H.decimalNumber({ digits: { 'decimal:0': '4' } }), null);
});

test('mutually exclusive: Check has five key points, four distinct choices each and the exact summary', () => {
    const questions = lesson.comparison.questions;
    assert.deepEqual(questions.map(q => q.type), ['can-both', 'equal', 'not', 'not-fraction', 'x-table']);
    assert.deepEqual(questions.map(q => q.options[q.answer]), ['An odd number and an even number', '0.28', '0.82', '5/7', '0.6']);
    for (const q of questions) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.equal(q.feedback.length, 4);
        assert.ok(q.feedback.every(Boolean));
        assert.equal(new Set(q.feedback).size, 4);
    }
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.equal(lesson.comparison.summary.points.length, 7);
    assert.equal(lesson.score_activities.length, 6);
    assert.equal(lesson.question_bank.session_length, 10);
    assert.equal(lesson.navigation.back_button, true);
    for (const name of ['explanation', 'interactive', 'question_bank', 'comparison']) {
        assert.equal(lesson[name].hide_heading, true);
        assert.equal(lesson[name].hide_eyebrow, true);
    }
});

function assertTwoMissing(data, q) {
    assert.ok(data.values.every(n => Number.isInteger(n) && n >= 5 && n < 100));
    assert.equal(data.values.reduce((sum, n) => sum + n, 0), 100);
    assert.equal(data.unknown.length, 2);
    assert.equal(new Set(data.unknown).size, 2);
    assert.equal(q.answer, String(data.answer / 100));
    assert.ok(q.rules.every(rule => !eq(rule.value, q.answer)));
    assert.equal(new Set(q.rules.map(rule => Number(rule.value))).size, q.rules.length);
    const table = H.twoMissingTable(data);
    assert.equal(table.title, 'Where a spin wheel lands');
    data.known.forEach(i => assert.equal(table.values[i], String(data.values[i] / 100)));
    let mistakes, correct, fallback;
    if (data.type === 'equal') {
        assert.equal(data.names.length, 4);
        assert.ok(data.known.every(i => data.values[i] >= 5 && data.values[i] <= 60));
        assert.ok(data.left >= 10 && data.left % 2 === 0);
        assert.equal(data.answer * 2, data.left);
        assert.equal(data.sum + data.left, 100);
        assert.ok(data.unknown.every(i => data.values[i] === data.answer && table.values[i] === null));
        const a = data.names[data.unknown[0]].toLowerCase(), b = data.names[data.unknown[1]].toLowerCase();
        const known = data.known.map(i => data.values[i] / 100);
        correct = `Yes. ${known[0]} + ${known[1]} = ${data.sum / 100}, 1 − ${data.sum / 100} = ${data.left / 100}, and ${data.left / 100} ÷ 2 = ${data.answer / 100}.`;
        mistakes = [
            [data.left, `That's what's left for ${a} and ${b} together. Halve it.`],
            [data.sum, "That's the ones you know added. Take it away from 1, then halve it."],
            [data.sum / 2, "You've halved the ones you know. Take them away from 1 first, then halve what's left."]
        ];
        fallback = "Take the ones you know away from 1, then halve what's left.";
        assert.equal(q.prompt, `${data.names[data.unknown[0]]} and ${b} are just as likely. What is the chance of ${a}?`);
    } else {
        assert.ok([3, 4].includes(data.names.length));
        assert.ok([2, 3, 4].includes(data.k));
        assert.ok(data.x >= 5 && data.x <= 20 && Number.isInteger(data.x));
        assert.equal(data.left, (data.k + 1) * data.x);
        assert.ok(data.left <= 80);
        assert.equal(data.answer, data.k * data.x);
        assert.equal(data.values[data.unknown[0]], data.x);
        assert.equal(data.values[data.unknown[1]], data.answer);
        assert.equal(table.values[data.unknown[0]], 'x');
        assert.equal(table.values[data.unknown[1]], `${data.k}x`);
        const colour = data.names[data.unknown[1]], lower = colour.toLowerCase();
        correct = `Yes. ${data.k + 1}x = ${data.left / 100}, so x = ${data.x / 100}. ${colour} is ${data.k}x = ${data.answer / 100}.`;
        mistakes = [
            [data.x, `That's x. ${colour} is ${data.k}x.`],
            [data.left, `That's ${data.k + 1}x, both together. Find x, then ${lower} is ${data.k}x.`]
        ];
        if (data.left % data.k === 0) mistakes.push([
            data.left / data.k, `x + ${data.k}x is ${data.k + 1}x, not ${data.k}x. Divide ${data.left / 100} by ${data.k + 1} to find x.`
        ]);
        fallback = `Write the equation and solve it. Then ${lower} is ${data.k}x.`;
        assert.equal(q.prompt, `What is the chance of ${lower}?`);
        assert.ok(q.feedback.latex.includes('x'));
    }
    assert.equal(H.markPractice(data, q.answer).correct, true);
    assert.equal(H.markPractice(data, q.answer).feedback, correct);
    assert.equal(words(q.feedback), correct);
    assert.equal(q.rules.length, mistakes.length);
    for (const [cents, expected] of mistakes) {
        const answer = String(cents / 100);
        assert.equal(H.markPractice(data, answer).correct, false);
        assert.equal(H.markPractice(data, answer).feedback, expected);
        assert.equal(feedback(q, answer), expected);
    }
    assert.equal(H.markPractice(data, '-1').feedback, fallback);
    assert.equal(words(q.fallback), fallback);
}

test('mutually exclusive: Stage 6 guided decimals give every specified hint and accept trailing zeroes', () => {
    const cases = [
        [4, .15, true, 'Yes. 0.3 + 0.4 = 0.7, 1 − 0.7 = 0.3, and 0.3 ÷ 2 = 0.15.'],
        [4, .30, false, "That's what's left for green and yellow together. Halve it."],
        [4, .70, false, "That's red and blue added. Take it away from 1, then halve it."],
        [4, .35, false, "You've halved red and blue. Take them away from 1 first, then halve what's left."],
        [4, .2, false, "Take red and blue away from 1, then halve what's left."],
        [5, .45, true, 'Yes. 0.4 + x + 3x = 1, so 4x = 0.6 and x = 0.15. Yellow is 3x = 0.45.'],
        [5, .15, false, "That's x. Yellow is 3x."],
        [5, .60, false, "That's 4x, blue and yellow together. Find x, then yellow is 3x."],
        [5, .20, false, 'x + 3x is 4x, not 3x. Divide 0.6 by 4 to find x.'],
        [5, .1, false, 'Write 0.4 + x + 3x = 1 and solve it. Then yellow is 3x.']
    ];
    for (const [screen, value, correct, text] of cases) {
        assert.deepEqual(H.markGuidedDecimal(value, screen), { correct, feedback: text });
    }
    assert.equal(H.hundredths('0.30'), 30);
    assert.equal(H.hundredths('0.1500'), 15);
    assert.equal(H.hundredths('.15'), 15);
    assert.equal(H.hundredths('0.151'), null);
});

test('mutually exclusive: italic x feedback uses the supported rich format with word-break opportunities', () => {
    const katex = require('../vendor/katex/katex.min.js');
    const texts = [
        'If one is twice as likely as another, call them x and 2x, then solve.',
        ...lesson.comparison.questions[4].feedback,
        H.markGuidedDecimal(.45, 5).feedback,
        ...H.practiceData({ type: 'three-times' }, shared.seededRandom(123), shared).options.map(option => option.feedback)
    ];
    for (const text of texts) {
        const rich = H.richMath(text);
        assert.equal(rich.text, text);
        assert.match(rich.latex, /\\allowbreak/);
        const html = katex.renderToString(rich.latex, { throwOnError: true, strict: 'error' });
        assert.match(html, /mathnormal/);
        assert.match(html, /allowbreak/);
    }
    assert.equal(H.richMath('Box and example.'), 'Box and example.');
});
