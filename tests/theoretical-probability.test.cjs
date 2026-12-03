const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { root } = require('./helpers/lessons.cjs');

const folder = path.join(root, 'content', 'theoretical-probability');
const lesson = JSON.parse(fs.readFileSync(path.join(folder, 'lesson.json'), 'utf8'));
const window = { location: { hash: '' } };
const document = { body: { dataset: { lessonId: 'theoretical-probability' } }, addEventListener() {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
vm.runInNewContext(fs.readFileSync(path.join(folder, 'counting.js'), 'utf8'), { window, document });
vm.runInNewContext(fs.readFileSync(path.join(folder, 'questions.js'), 'utf8'), { window, document });
const { seededRandom } = window.Maths1to9LessonEngine;
const P = window.TheoreticalProbability;
const Q = window.TheoreticalProbabilityQuestions;

const seedFor = index => Math.imul(index + 1, 2654435761) >>> 0;
const sessions = Array.from({ length: 200 }, (_, index) => Q.pickItems(10, seededRandom(seedFor(index))));
const questions = sessions.flatMap(items => items.map(item => ({ type: item.type, question: Q.build(item.type, seededRandom(item.seed)) })));
const typed = questions.filter(entry => entry.question.input === 'number');
const choice = questions.filter(entry => entry.question.input === 'choice');
const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
const value = label => {
    const match = String(label).trim().match(/^(\d+)\/(\d+)$/);
    return match ? Number(match[1]) / Number(match[2]) : null;
};

test('theoretical probability: every session has ten questions, all seven types and the order rules', () => {
    sessions.forEach((items, index) => {
        assert.equal(items.length, 10);
        const order = items.map(item => item.type);
        assert.ok(Q.allowedOrder(order), order.join(','));
        assert.equal(JSON.stringify(Q.pickItems(10, seededRandom(seedFor(index)))), JSON.stringify(items),
            'the same seed must give the same ten questions');
        for (const type of Q.TYPES) assert.ok(order.includes(type), `${type} is missing from ${order.join(',')}`);
        assert.ok(order.filter(type => !Q.CHOICE_TYPES.includes(type)).length >= 4, order.join(','));
        for (let at = 2; at < order.length; at++) {
            const three = order.slice(at - 2, at + 1);
            assert.ok(!(three[0] === three[1] && three[1] === three[2]), `three ${three[0]} in a row: ${order.join(',')}`);
            assert.ok(!three.every(type => Q.CHOICE_TYPES.includes(type)), `three choice questions in a row: ${order.join(',')}`);
        }
    });
});

test('theoretical probability: typed questions answer 0 to 1, with right-answer feedback and a fallback', () => {
    assert.ok(typed.length > 0);
    for (const { type, question } of typed) {
        const answer = value(question.answer);
        assert.ok(answer !== null && answer >= 0 && answer <= 1, `${type}: ${question.answer}`);
        assert.match(question.feedback, /^Yes\. P\(.+\) = (\d+\/\d+(, which is the same as \d+\/\d+)?|0)\.$/, question.feedback);
        assert.ok(question.fallback, type);
        const [top, bottom] = question.answer.split('/').map(Number);
        assert.equal(/which is the same as/.test(question.feedback), top !== 0 && gcd(top, bottom) > 1, question.feedback);
        if (top !== 0) assert.ok(question.rules.length > 0, type);
        for (const rule of question.rules) {
            assert.notEqual(rule.value, question.answer, `${type} has a rule that repeats the answer`);
            assert.ok(rule.feedback, type);
        }
    }
});

test('theoretical probability: choice questions have four different options, one right and its own feedback', () => {
    assert.ok(choice.length > 0);
    for (const { type, question } of choice) {
        assert.equal(question.options.length, 4, type);
        const distinct = question.options.map(option => value(option.label) ?? option.label);
        assert.equal(new Set(distinct).size, 4, `${type}: ${question.options.map(option => option.label).join(' | ')}`);
        assert.equal(question.options.filter(option => option.correct).length, 1, type);
        assert.ok(question.options.every(option => option.feedback), `${type} gives an option no feedback`);
        if (type !== 'fair-or-not') {
            for (const option of question.options) assert.ok(value(option.label) !== null, `${type}: ${option.label}`);
        }
        if (type === 'spin-wheel' || type === 'chest') {
            for (const option of question.options) {
                const share = value(option.label);
                assert.ok(share > 0 && share < 1, `${type} has an option over 1: ${option.label}`);
            }
        }
    }
});

test('theoretical probability: every repeated-card set has six to eight cards and at least two pairs', () => {
    const sets = questions.filter(entry => entry.type === 'repeat-cards').map(entry => entry.question.numbers);
    assert.ok(sets.length > 0);
    for (const numbers of sets) {
        assert.ok(numbers.length >= 6 && numbers.length <= 8, numbers.join(','));
        for (const number of numbers) assert.ok(Number.isInteger(number) && number >= 1 && number <= 9, numbers.join(','));
        const repeated = new Set(numbers.filter((number, index) => numbers.indexOf(number) !== index));
        assert.ok(repeated.size >= 2, `only ${repeated.size} pair(s) in ${numbers.join(',')}`);
    }
});

test('theoretical probability: the marking functions accept the right answer and name each mistake', () => {
    const boxes = (top, bottom) => ({ digits: { 'top:right': String(top), 'bottom:right': String(bottom) } });

    assert.equal(P.markMultipleOfThree([3, 6]).correct, true);
    assert.match(P.markMultipleOfThree([3]).feedback, /Is there another multiple of 3 on a dice\?/);
    assert.match(P.markMultipleOfThree([6]).feedback, /Is there another multiple of 3 on a dice\?/);
    assert.equal(P.markMultipleOfThree([3, 4]).correct, false);
    assert.match(P.markMultipleOfThree([3, 4]).feedback, /^4 isn't in the 3 times table: 3, 6, 9 …$/);
    assert.equal(P.markMultipleOfThree([6, 3]).correct, true, 'the order faces are tapped in must not matter');

    assert.equal(P.markRaps(['Minseo', 'Joon']).correct, true);
    assert.equal(P.markRaps(['Jiwoo', 'Minseo']).correct, false);
    assert.equal(P.markRaps(['Minseo']).correct, false);
    assert.equal(P.markRaps(['Jiwoo', 'Ravi']).feedback, 'Look at the job under each name.');

    assert.equal(P.markWheelGreaterThanFive(boxes(3, 8)).correct, true);
    assert.equal(P.markWheelGreaterThanFive({ digits: { 'bottom:left': '1', 'bottom:right': '6', 'top:right': '6' } }).correct, true,
        '6 over 16 is the same probability as 3 over 8');
    assert.equal(P.markWheelGreaterThanFive(boxes(4, 8)).feedback, "Greater than 5 doesn't include 5.");
    assert.equal(P.markWheelGreaterThanFive(boxes(2, 8)).feedback, 'Count the slices with a number bigger than 5.');
    assert.equal(P.markWheelGreaterThanFive(boxes(3, 7)).feedback, 'The bottom is the total number of slices.');
    assert.equal(P.markWheelGreaterThanFive(boxes(3, 8)).groups.top, 'right');

    assert.equal(P.markChestGold({ digits: { 'top:right': '3', 'bottom:left': '1', 'bottom:right': '0' } }).correct, true);
    assert.equal(P.markChestGold({ digits: { 'top:right': '3', 'bottom:right': '7' } }).feedback,
        "7 is only the gems that aren't gold. The bottom is the total number of gems.");
    assert.equal(P.markChestGold({ digits: { 'top:right': '7', 'bottom:left': '1', 'bottom:right': '0' } }).feedback,
        "That's the gems that aren't gold. The top is the number of gold gems.");
    assert.equal(P.markChestGold({ digits: { 'top:right': '2', 'bottom:right': '9' } }).feedback, 'Add every gem: 3 + 5 + 2.');
    assert.equal(P.markChestGold({ digits: { 'top:right': '2', 'bottom:right': '9' } }).correct, false);
});

test('theoretical probability: the Check has five questions, four options each and one right answer', () => {
    const { questions: checks, summary } = lesson.comparison;
    assert.equal(checks.length, 5);
    assert.deepEqual(checks.map(question => question.options.find(option => option.correct).label), [
        'The total number of outcomes.',
        '3/10',
        '3/6',
        '2/12',
        "No. Win, draw and loss aren't just as likely."
    ]);
    for (const question of checks) {
        assert.equal(question.options.length, 4, question.prompt);
        assert.equal(question.options.filter(option => option.correct).length, 1, question.prompt);
        assert.equal(new Set(question.options.map(option => option.label)).size, 4, question.prompt);
        assert.ok(question.options.every(option => option.feedback), question.prompt);
        assert.ok(question.options.find(option => option.correct).feedback.startsWith('Yes.'), question.prompt);
        assert.ok(!/[<>]/.test(JSON.stringify(question)), `${question.type} must stay plain text, with flat fractions`);
    }
    assert.equal(value(checks[1].options[0].label), 3 / 10);
    assert.equal(value(checks[2].options[0].label), 3 / 6);
    assert.equal(value(checks[3].options[0].label), 2 / 12);
    assert.equal(summary.title, "What you've learned");
    assert.equal(summary.points.length, 5);
});

test('theoretical probability: every Practice and Check question type is mapped to a skill in lesson.json', () => {
    const types = [...Q.TYPES, ...lesson.comparison.questions.map(question => question.type)];
    assert.equal(new Set(types).size, types.length, 'a type is listed twice');
    for (const type of types) {
        assert.ok(Object.hasOwn(lesson.assessment.question_types, type), `${type} has no skill mapping`);
        assert.equal(lesson.assessment.question_types[type], 'theoretical-probability');
    }
});
