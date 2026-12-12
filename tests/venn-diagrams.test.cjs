const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../content/venn-diagrams/venn.js');
const lesson = require('../content/venn-diagrams/lesson.json');
const { answerFromDisplay } = require('./ui/solvers/venn-diagrams.cjs');
const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const E = window.Maths1to9LessonEngine;
const order = ['where', 'only', 'overlap', 'neither', 'read', 'only', 'overlap', 'where', 'neither', 'read'];
const choicePositions = [0, 2, 4, 6, 7];
const within = (value, low, high) => assert.ok(Number.isInteger(value) && value >= low && value <= high);
const whereParts = ['both', 'left', 'right', 'outside'];
const whereWords = [
    {
        names: ['comedy', 'action'],
        right: ["Yes. It's a comedy and an action film.", "Yes. It's a comedy, but it isn't an action film.", "Yes. It's an action film, but it isn't a comedy.", "Yes. It isn't a comedy or an action film."],
        wrong: ['The overlap is for films that are a comedy and an action film.', "That part is for comedies that aren't action films.", "That part is for action films that aren't comedies.", "Outside is for films that aren't a comedy or an action film."]
    },
    {
        names: ['white', 'sale'],
        right: ["Yes. It's white and it's on sale.", "Yes. It's white, but it isn't on sale.", "Yes. It's on sale, but it isn't white.", "Yes. It isn't white and it isn't on sale."],
        wrong: ['The overlap is for trainers that are white and on sale.', "That part is for white trainers that aren't on sale.", "That part is for trainers on sale that aren't white.", "Outside is for trainers that aren't white and aren't on sale."]
    },
    {
        names: ['free', 'online'],
        right: ["Yes. It's free and you can play it online.", "Yes. It's free, but you can't play it online.", "Yes. You can play it online, but it isn't free.", "Yes. It isn't free and you can't play it online."],
        wrong: ['The overlap is for free games that you can play online.', "That part is for free games that you can't play online.", "That part is for online games that aren't free.", "Outside is for games that aren't free and that you can't play online."]
    }
];

function independentPractice(data) {
    const prompt = data.prompt;
    let answer, feedback, mistakes, fallback, context;
    if (data.type === 'where') {
        context = prompt.startsWith('Films') ? 0 : prompt.startsWith('A shop') ? 1 : 2;
        const first = [/One film is a comedy/, /One pair is white/, /One game is free/][context].test(prompt);
        const second = [/One film is an action film|One film is a comedy and an action film/, /One pair is (?:white|black) and on sale/, /, and you can play it online/][context].test(prompt);
        const part = first && second ? 'both' : first ? 'left' : second ? 'right' : 'outside';
        assert.equal(data.part, part);
        const words = whereWords[context];
        const labels = ['In the overlap', `In the ${words.names[0]} circle only`, `In the ${words.names[1]} circle only`, 'Outside both circles'];
        answer = labels[whereParts.indexOf(part)];
        feedback = words.right[whereParts.indexOf(part)];
        mistakes = whereParts.flatMap((candidate, index) => candidate === part ? [] : [[labels[index], words.wrong[index]]]);
    } else if (data.type === 'overlap') {
        const [, end, parity, multiple] = prompt.match(/^The numbers 1 to (\d+) are sorted into two circles: (odd|even) numbers and multiples of (\d+)\./);
        const n = Number(end), factor = Number(multiple);
        context = parity === 'even' ? 2 : factor === 5 ? 1 : 0;
        within(n, context === 1 ? 15 : 12, 20);
        assert.ok(parity === 'odd' && [3, 5].includes(factor) || parity === 'even' && factor === 3);
        assert.ok(prompt.includes(`Multiples of ${factor} are the numbers in the ${factor} times table.`));
        const overlap = [], first = [], second = [], secondOnly = [];
        // Re-sort every number ourselves; never read data.lists or the generator's answer.
        for (let number = 1; number <= n; number++) {
            const a = number % 2 === (parity === 'odd' ? 1 : 0), b = number % factor === 0;
            if (a) first.push(number);
            if (b) second.push(number);
            if (a && b) overlap.push(number);
            if (!a && b) secondOnly.push(number);
        }
        answer = overlap.join(', ');
        feedback = `Yes. They're ${parity} and they're multiples of ${factor}.`;
        mistakes = [[first.join(', '), `Those are all the ${parity} numbers. They have to be multiples of ${factor} too.`],
            [second.join(', '), `Those are all the multiples of ${factor}. They have to be ${parity} too.`],
            [secondOnly.join(', '), `Those are multiples of ${factor}, but they aren't ${parity}.`]];
    } else if (data.type === 'only') {
        const [, total, both] = prompt.match(/^(\d+) pupils.*?, and (\d+) of them/);
        const t = Number(total), b = Number(both);
        within(t, 15, 60); within(b, 4, t - 4);
        context = prompt.includes('use TikTok') ? 0 : prompt.includes('bought trainers') ? 1 : 2;
        answer = String(t - b);
        feedback = `Yes. ${t} − ${b} = ${answer}.`;
        mistakes = [[String(t + b), `The ${b} are already part of the ${t}. Take them away.`],
            [String(t), [`That's everyone who uses TikTok. Take away the ${b} who use Snapchat too.`,
                `That's everyone who bought trainers. Take away the ${b} who bought a hoodie too.`,
                `That's everyone who listens to K-pop. Take away the ${b} who listen to rap too.`][context]],
            [String(b), ["That's how many use both.", "That's how many bought both.", "That's how many listen to both."][context]]];
        fallback = `Take the ${b} away from the ${t}.`;
    } else if (data.type === 'neither') {
        const [, total, left, both, right] = prompt.match(/^(\d+) pupils were asked\. (\d+) .*?, (\d+) .*? and (\d+) /);
        const n = Number(total), a = Number(left), b = Number(both), c = Number(right), sum = a + b + c;
        answer = String(n - sum);
        [a, b, c].forEach(value => within(value, 5, 25)); within(Number(answer), 4, 25);
        assert.notDeepEqual([a, b, c, n], [18, 21, 16, 75]);
        context = prompt.includes('Netflix') ? 0 : prompt.includes('football') ? 1 : 2;
        assert.deepEqual(data.names, [['Netflix', 'Disney+'], ['Football', 'Basketball'], ['PS5', 'Xbox']][context]);
        assert.deepEqual([data.a, data.b, data.c, data.d, data.n], [a, b, c, Number(answer), n]);
        feedback = `Yes. ${a} + ${b} + ${c} = ${sum}, and ${n} − ${sum} = ${answer}.`;
        mistakes = [[String(sum), `That's how many are in the circles. Take it away from ${n}.`],
            [String(n - a - c), `You left out the ${b} who ${context === 1 ? 'play' : 'have'} both.`]];
        fallback = `Add the three numbers, then take the answer away from ${n}.`;
    } else {
        assert.equal(data.type, 'read');
        // These four counts are the given diagram data, not a computed generator answer.
        const { a, b, c, d } = data;
        [a, b, c, d].forEach(value => within(value, 3, 30));
        assert.equal(new Set([a, b, c, d]).size, 4);
        context = prompt.includes('popcorn') ? 0 : prompt.includes('Marvel') ? 1 : 2;
        assert.deepEqual(data.names, [['Popcorn', 'Drink'], ['Marvel', 'Star Wars'], ['Boxing', 'Football']][context]);
        const circle = ['popcorn', 'Marvel', 'boxing'][context];
        answer = String(a);
        feedback = `Yes. They're in the ${circle} circle, but not in the overlap.`;
        mistakes = [[String(b), ['Those people bought both.', 'Those pupils have seen both.', 'Those pupils watch both.'][context]],
            [String(a + b), [`That includes the ${b} who bought a drink too.`, `That includes the ${b} who have seen a Star Wars film too.`, `That includes the ${b} who watch football too.`][context]],
            [String(c), ['Those people bought a drink but not popcorn.', 'Those pupils have seen a Star Wars film but not a Marvel film.', 'Those pupils watch football but not boxing.'][context]]];
        fallback = `Find the part of the ${circle} circle that isn't in the overlap.`;
    }
    assert.equal(data.context, context);
    assert.equal(data.answer, answer);
    assert.equal(data.feedback, feedback);
    assert.equal(data.rules.length, mistakes.length);
    assert.deepEqual(H.markPractice(data, answer), { correct: true, feedback });
    for (const [value, wrongFeedback] of mistakes) {
        const rule = data.rules.find(rule => rule.value === value);
        assert.ok(rule, `Missing named mistake ${value}`);
        assert.equal(rule.feedback, wrongFeedback);
        assert.deepEqual(H.markPractice(data, value), { correct: false, feedback: wrongFeedback });
    }
    if (fallback) assert.deepEqual(H.markPractice(data, '-999'), { correct: false, feedback: fallback });
    const candidates = [answer, ...mistakes.map(mistake => mistake[0])];
    assert.equal(new Set(candidates).size, candidates.length);
    return answer;
}

test('Venn Practice: 200 full 32-bit seeds, independent answers and every named feedback', () => {
    const contexts = new Map();
    const whereAnswers = new Set();
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = H.pickPractice(E.seededRandom(seed), E);
        assert.deepEqual(items, H.pickPractice(E.seededRandom(seed), E));
        assert.equal(items.length, 10);
        assert.deepEqual(items.map(item => item.type), order);
        assert.deepEqual(items.map(item => item.choice), order.map((_, position) => choicePositions.includes(position)));
        const previous = new Map(), keys = [], where = [];
        items.forEach(item => {
            within(item.seed, 0, 4294967295);
            const data = H.practiceData(item, E.seededRandom(item.seed), E);
            assert.deepEqual(data, H.practiceData(item, E.seededRandom(item.seed), E));
            const answer = independentPractice(data);
            if (previous.has(item.type)) assert.notEqual(data.context, previous.get(item.type));
            previous.set(item.type, data.context);
            contexts.set(item.type, new Set([...(contexts.get(item.type) || []), data.context]));
            if (item.type === 'where') { where.push(data.part); whereAnswers.add(data.part); }
            keys.push(JSON.stringify([data.prompt, data.names, data.type === 'read' ? [data.a, data.b, data.c, data.d] : null]));
            const question = H.practiceQuestion(data);
            assert.equal(question.input, item.choice ? 'choice' : 'number');
            assert.equal(question.prompt, data.prompt);
            assert.equal(Boolean(question.figure), ['read', 'neither'].includes(item.type));
            if (item.choice) {
                assert.equal(question.options.length, 4);
                assert.equal(new Set(question.options.map(option => option.label)).size, 4);
                assert.equal(question.options.filter(option => option.correct).length, 1);
                assert.equal(question.options.find(option => option.correct).label, answer);
                for (const option of question.options) {
                    assert.deepEqual(H.markPractice(data, option.label), { correct: option.correct, feedback: option.feedback });
                }
            } else {
                assert.equal(question.answer, answer);
                assert.ok(Number.isInteger(Number(question.answer)));
                assert.notEqual(question.fractions, true);
                assert.equal(question.widget, undefined);
            }
            assert.equal(answerFromDisplay(data.prompt, { left: data.a, both: data.b, right: data.c, outside: data.d }), answer);
        });
        assert.equal(new Set(keys).size, 10);
        assert.equal(new Set(where).size, 2);
    }
    for (const type of new Set(order)) assert.equal(contexts.get(type).size, 3);
    assert.equal(whereAnswers.size, 4);
});

test('Venn partAt matches independent circle sums, including edges and outside the box', () => {
    for (const [x, y, expected] of [[60, 153, 'left'], [153, 153, 'both'], [246, 153, 'right'], [246, 290, 'outside'], [6, 153, 'left'], [-1, 20, null], [306, 20, null], [20, 321, null], [NaN, 10, null]]) {
        assert.equal(H.partAt(x, y), expected);
    }
    for (let x = 1; x <= 305; x += 3) for (let y = 1; y <= 319; y += 3) {
        const left = (x - 105) ** 2 + (y - 153) ** 2 <= 99 ** 2;
        const right = (x - 201) ** 2 + (y - 153) ** 2 <= 99 ** 2;
        assert.equal(H.partAt(x, y), left && right ? 'both' : left ? 'left' : right ? 'right' : 'outside');
    }
});

const clothing = ['grey-hoodie', 'black-trainers', 'blue-jeans', 'black-hoodie', 'black-cap', 'white-hoodie', 'white-trainers', 'black-jeans'];
const clothingParts = ['right', 'left', 'outside', 'both', 'left', 'right', 'outside', 'left'];
const sortedClothes = () => ({ placed: Object.fromEntries(clothing.map((id, index) => [id, clothingParts[index]])) });
test('Venn clothing: only the right sort passes, first wrong feedback, green locks and no mutation', () => {
    let passing = 0;
    for (let sort = 0; sort < 4 ** 8; sort++) {
        const placed = Object.fromEntries(clothing.map((id, index) => [id, ['left', 'right', 'both', 'outside'][(sort >>> (index * 2)) & 3]]));
        if (H.markSort({ placed }).correct) passing++;
    }
    assert.equal(passing, 1);
    const correct = sortedClothes(), before = JSON.stringify(correct), marked = H.markSort(correct);
    assert.equal(JSON.stringify(correct), before);
    assert.equal(marked.feedback, "Yes. The black hoodie is black and it's a hoodie, so it goes in the overlap.");
    assert.equal(marked.value.locked.length, 8);
    assert.ok(Object.values(marked.value.marks).every(mark => mark === 'right'));
    assert.equal(H.guidedWidget(0).isEmpty(correct), false);
    assert.equal(H.guidedWidget(0).isEmpty(null), true);
    clothing.forEach((id, index) => {
        for (const part of ['left', 'both', 'right', 'outside'].filter(part => part !== clothingParts[index])) {
            const wrong = sortedClothes(); wrong.placed[id] = part;
            const result = H.markSort(wrong), label = id.replaceAll('-', ' ');
            assert.equal(result.correct, false);
            assert.equal(result.value.locked.length, 7);
            assert.equal(result.value.marks[id], 'wrong');
            assert.equal(result.feedback, `Look at the ${label} again. ${/trainers|jeans/.test(id) ? 'Are they black? Are they hoodies?' : 'Is it black? Is it a hoodie?'}`);
        }
    });
    const multiple = sortedClothes(); multiple.placed['grey-hoodie'] = 'left'; multiple.placed['black-trainers'] = 'both';
    assert.equal(H.markSort(multiple).feedback, 'Look at the grey hoodie again. Is it black? Is it a hoodie?');
});

test('Venn clothing: a fifth card stays in its tray or old part, no eviction, and next move clears the hint', () => {
    for (const part of ['left', 'both', 'right', 'outside']) {
        let current = null;
        for (const id of clothing.slice(0, 4)) current = H.placeSort({ ...current, selected: id }, part);
        const before = JSON.stringify(current), fifth = clothing[4];
        const full = H.placeSort({ ...current, selected: fifth }, part);
        assert.equal(JSON.stringify(current), before);
        assert.deepEqual(full.placed, current.placed);
        assert.equal(full.placed[fifth], undefined);
        assert.equal(full.hint, 'Only four cards fit in one part. Move one out first.');
        assert.deepEqual(full.marks, {});
        const other = part === 'left' ? 'right' : 'left';
        const moved = H.placeSort(full, other);
        assert.equal(moved.placed[fifth], other);
        assert.equal(moved.hint, '');
        const refused = H.placeSort({ ...moved, selected: fifth }, part);
        assert.deepEqual(refused.placed, moved.placed);
        assert.equal(refused.placed[fifth], other);
        const locked = H.placeSort({ ...moved, selected: fifth, locked: [fifth] }, 'both');
        assert.deepEqual(locked.placed, moved.placed);
    }
});

test('Venn tapped part: PS5 only is right and every other part has its own feedback', () => {
    for (const [part, feedback] of Object.entries({ left: "Yes. They're in the PS5 circle, but not in the overlap.", both: 'Those pupils have a PS5 and an Xbox.', right: 'Those pupils have an Xbox but not a PS5.', outside: "Those pupils don't have a PS5 or an Xbox." })) {
        const result = H.markPart({ part });
        assert.equal(result.correct, part === 'left'); assert.equal(result.feedback, feedback);
        assert.equal(H.guidedWidget(1).isEmpty({ part }), false);
    }
    assert.equal(H.guidedWidget(1).isEmpty(null), true);
});

function gapDigits(groups, singleRight = false) {
    return { digits: Object.fromEntries(Object.entries(groups).flatMap(([group, number]) => [...String(number)].map((digit, index) =>
        [`${group}:${singleRight && number < 10 ? 1 : index}`, digit]))) };
}
test('Venn number gaps: one digit in either box, all hints, priority and partial green locks', () => {
    for (const singleRight of [false, true]) {
        const values = gapDigits({ both: 9, left: 19, right: 8 }, singleRight), before = JSON.stringify(values);
        assert.equal(H.markGaps(2, values).correct, true);
        assert.equal(H.guidedWidget(2).isEmpty(values), false);
        assert.equal(JSON.stringify(values), before);
    }
    const examples = [[2, { both: 9, left: 19, right: 8 }, 'Yes. 9 have both, 28 − 9 = 19 have only a PS5, and 17 − 9 = 8 have only an Xbox.'],
        [3, { working: 36, outside: 24 }, 'Yes. 36 pupils are in the circles, and 60 − 36 = 24.']];
    for (const [index, answers, feedback] of examples) {
        const result = H.markGaps(index, gapDigits(answers));
        assert.equal(result.feedback, feedback); assert.equal(result.correct, true);
        assert.equal(result.value.lockedGroups.length, Object.keys(answers).length);
        assert.ok(Object.values(result.value.marks).every(mark => mark === 'right'));
        assert.equal(H.guidedWidget(index).isEmpty(null), true);
        for (const group of Object.keys(answers)) {
            const incomplete = { ...answers }; delete incomplete[group];
            assert.equal(H.guidedWidget(index).isEmpty(gapDigits(incomplete)), true);
            const wrong = gapDigits({ ...answers, [group]: 1 }), before = JSON.stringify(wrong);
            const marked = H.markGaps(index, wrong);
            assert.equal(marked.correct, false);
            assert.equal(JSON.stringify(wrong), before);
            assert.ok(!marked.value.lockedGroups.includes(group));
            assert.equal(marked.value.lockedGroups.length, Object.keys(answers).length - 1);
            for (const [id, mark] of Object.entries(marked.value.marks)) assert.equal(mark, id.startsWith(group + ':') ? 'wrong' : 'right');
        }
    }
    for (const [index, answers, feedback] of [
        [2, { both: 9, left: 28, right: 17 }, '28 is everyone with a PS5. Take away the 9 who have an Xbox too.'],
        [2, { both: 9, left: 19, right: 17 }, '17 is everyone with an Xbox. Take away the 9 who have a PS5 too.'],
        [2, { both: 1, left: 1, right: 1 }, "Put the 9 in the overlap first. Then take 9 away from each circle's total."],
        [3, { working: 36, outside: 36 }, "36 is how many are in the circles. Take it away from 60."],
        [3, { working: 1, outside: 1 }, 'Add the three numbers in the circles, then take the answer away from 60.']
    ]) assert.equal(H.markGaps(index, gapDigits(answers)).feedback, feedback);
});

test('Venn Check and summary: five ideas, four options with individual feedback, skill and CI registration', () => {
    assert.equal(lesson.comparison.questions.length, 5);
    const answers = ['Pupils who play both.', '6 in the overlap.', 'Outside the circles, but inside the box.', '25 − 9', '40 − 10 − 5 − 12'];
    lesson.comparison.questions.forEach((question, index) => {
        assert.equal(question.options.length, 4); assert.equal(new Set(question.options).size, 4);
        assert.equal(question.feedback.length, 4); assert.equal(new Set(question.feedback).size, 4);
        assert.ok(question.feedback.every(Boolean));
        assert.equal(question.options[question.answer], answers[index]);
        assert.equal(answerFromDisplay(question.prompt), answers[index]);
        assert.equal(lesson.assessment.question_types[question.type], 'venn-diagrams');
        assert.equal(question.figure, undefined);
    });
    assert.deepEqual(lesson.comparison.summary.points.map(point => point.text), [
        'A Venn diagram sorts things into two circles that overlap.', 'Fill in the overlap first.',
        "Anything that isn't in either circle goes outside them, but inside the box.",
        'Take the overlap away to find how many are in one circle only.',
        'Take everything in the circles away from the total to find how many are in neither.'
    ]);
    assert.equal(lesson.comparison.summary.title, "What you've learned");
    assert.deepEqual(require('./fixtures/section-plans.json')['venn-diagrams'], ['explanation', 'interactive', 'question-bank', 'comparison']);
    assert.equal(lesson.score_activities.length, 4);
    assert.ok(Object.values(lesson.assessment.question_types).every(skill => skill === 'venn-diagrams'));
    const source = fs.readFileSync(require.resolve('../content/venn-diagrams/questions.js'), 'utf8');
    assert.match(source, /lockedReview:\s*true/);
});
