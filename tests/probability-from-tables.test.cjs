const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const H = require('../content/probability-from-tables/tables.js');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const shared = window.Maths1to9LessonEngine;
const lesson = require('../content/probability-from-tables/lesson.json');
const seeds = Array.from({ length: 200 }, (_, index) => Math.imul(index + 1, 2654435761) >>> 0);
const isChoice = type => ['which-fraction', 'simplest'].includes(type);
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const fraction = text => {
    const [top, bottom = 1] = String(text).split('/').map(Number);
    return { top, bottom, key: `${top / gcd(top, bottom)}/${bottom / gcd(top, bottom)}` };
};
const equal = (left, right) => fraction(left).key === fraction(right).key;
const digits = (top, bottom) => ({ digits: Object.fromEntries(
    [['top', top], ['bottom', bottom]].flatMap(([group, number]) => {
        const text = String(number).padStart(2, '0');
        return [[`${group}:tens`, text[0]], [`${group}:units`, text[1]]];
    })) });

function group(data) {
    const name = data.table.rows[data.target.row];
    if (['games', 'music'].includes(data.contextId)) return `${name} pupils`;
    if (data.contextId === 'snacks') return `pupils who drink ${name.toLowerCase()}`;
    return name.toLowerCase();
}

function expectedTarget(data) {
    const { cells } = data.table;
    const { row, col, kind } = data.target;
    const total = cells.flat().reduce((a, b) => a + b, 0);
    const top = kind === 'cell' ? cells[row][col]
        : kind === 'row' ? cells[row][0] + cells[row][1] : cells[0][col] + cells[1][col];
    return { top, total };
}

function assertRule(question, value, feedback) {
    assert.ok(question.rules.some(rule => equal(rule.value, value) && rule.feedback === feedback),
        `${question.questionType}: ${value}: ${feedback}`);
}

test('probability from tables: 200 full 32-bit seeds give repeatable ten-question sessions, seven typed and three choice', () => {
    for (const seed of seeds) {
        const items = H.pickPractice(shared.seededRandom(seed), shared);
        assert.equal(JSON.stringify(items), JSON.stringify(H.pickPractice(shared.seededRandom(seed), shared)));
        assert.equal(items.length, 10);
        assert.equal(items.filter(item => isChoice(item.type)).length, 3);
        assert.equal(items.filter(item => !isChoice(item.type)).length, 7);
        assert.equal(new Set(items.map(item => item.type)).size, H.practiceTypes.length);
        for (let index = 0; index < items.length; index++) {
            if (index) assert.notEqual(items[index].contextId, items[index - 1].contextId);
            if (index < 2) continue;
            const three = items.slice(index - 2, index + 1);
            assert.ok(!three.every(item => item.type === three[0].type));
            assert.ok(!three.every(item => isChoice(item.type)));
        }
        for (const item of items) {
            const data = H.practiceData(item, shared.seededRandom(item.seed), shared);
            const repeated = H.practiceData(item, shared.seededRandom(item.seed), shared);
            assert.equal(JSON.stringify(data), JSON.stringify(repeated));
            const q = H.practiceQuestion(data);
            const values = data.table.cells.flat();
            assert.equal(values.length, 4);
            assert.equal(new Set(values).size, 4);
            assert.ok(values.every(n => Number.isInteger(n) && n >= 3 && n <= 25));
            const { top, total } = expectedTarget(data);
            assert.ok(total >= 20 && total <= 80);
            assert.equal(data.target.top, top);
            const bottom = item.type === 'one-group' ? data.table.cells[data.target.row].reduce((a, b) => a + b, 0) : total;
            assert.equal(data.target.bottom, bottom);
            const totals = H.tableTotals(data.table);
            assert.deepEqual(totals.rows, data.table.cells.map(row => row[0] + row[1]));
            assert.deepEqual(totals.cols, [values[0] + values[2], values[1] + values[3]]);
            assert.equal(totals.total, total);
            if (item.type === 'total') assert.equal(data.table.totals, false);
            else if (item.contextId === 'fans' || item.type === 'totals-table') assert.equal(data.table.totals, true);
            assert.equal(lesson.assessment.question_types[item.type], 'probability-from-tables');
            assert.doesNotMatch(q.prompt, /given that|P\([^)]*\|/i);
            if (item.type === 'one-group') assert.match(q.prompt, /is picked at random\. What is the chance/);
            else assert.doesNotMatch(q.prompt, /(?:year 10|year 11|home|away) (?:pupil|fan) is picked/i);
            if (isChoice(item.type)) {
                assert.equal(q.input, 'choice');
                assert.equal(q.options.length, 4);
                assert.equal(q.options.filter(option => option.correct).length, 1);
                assert.equal(new Set(q.options.map(option => option.feedback)).size, 4);
                assert.ok(q.options.every(option => option.feedback));
                const correct = q.options.find(option => option.correct);
                assert.ok(equal(correct.label, `${top}/${total}`));
                if (item.type === 'simplest') {
                    const common = gcd(top, total);
                    assert.ok(common >= 4);
                    assert.ok(Array.from({ length: common - 2 }, (_, i) => i + 2).some(n => common % n === 0));
                    assert.equal(new Set(q.options.map(option => option.label)).size, 4);
                    // Two options have the right value, but only one is fully reduced.
                    assert.equal(q.options.filter(option => equal(option.label, correct.label)).length, 2);
                    const answer = fraction(correct.label);
                    assert.equal(gcd(answer.top, answer.bottom), 1);
                    assert.equal(correct.feedback, `Yes. Divide the top and bottom by ${common}.`);
                    const part = q.options.find(option => !option.correct && equal(option.label, correct.label));
                    const partFraction = fraction(part.label);
                    assert.equal(part.feedback, `That's simpler, but you can still divide both by ${gcd(partFraction.top, partFraction.bottom)}.`);
                    assert.ok(q.options.some(option => option.label === `${top / common}/${total}` && option.feedback === `Divide the bottom by ${common} too.`));
                    assert.ok(q.options.some(option => option.label === `${total}/${top}` && option.feedback === 'The number you want goes on top.'));
                } else {
                    assert.equal(new Set(q.options.map(option => fraction(option.label).key)).size, 4);
                    assert.ok(q.options.some(option => option.label === `1/${top}` && option.feedback === `Don't put 1 on top. The top is how many ${data.people} you want.`));
                    assert.ok(q.options.some(option => option.feedback === `Add the whole ${data.target.kind}, not just one number.`));
                    assert.ok(q.options.some(option => option.feedback === 'The bottom is the total for the whole table.'));
                }
            } else {
                assert.equal(q.input, 'number');
                assert.equal(q.fractions, item.type !== 'total');
                assert.equal(q.answer, item.type === 'total' ? String(total) : `${top}/${bottom}`);
                if (item.type === 'total') {
                    assert.equal(q.feedback, `Yes. ${total} ${data.people} altogether.`);
                    totals.rows.forEach(n => assertRule(q, n, "That's one row. Add all four numbers."));
                    totals.cols.forEach(n => assertRule(q, n, "That's one column. Add all four numbers."));
                    assert.equal(q.fallback, 'Add all four numbers.');
                } else {
                    const common = gcd(top, bottom);
                    assert.equal(q.feedback, `Yes. ${top} out of ${bottom} ${data.people}.` +
                        (common > 1 ? ` In its simplest form that's ${top / common}/${bottom / common}.` : ''));
                    assert.ok(q.rules.every(rule => !equal(rule.value, q.answer)));
                    if (item.type === 'one-group') {
                        assert.equal(data.target.kind, 'cell');
                        assertRule(q, `${top}/${total}`, `You're only picking from ${group(data)}. The bottom is how many ${group(data)} there are: ${bottom}.`);
                        assertRule(q, `${top}/${totals.cols[data.target.col]}`, `That's the ${data.table.cols[data.target.col]} total. You're picking from ${group(data)}, so add the ${data.table.rows[data.target.row]} row.`);
                        assertRule(q, `${data.table.cells[1 - data.target.row][data.target.col]}/${bottom}`, `That's the other row. Look in the ${data.table.rows[data.target.row]} row.`);
                        assert.equal(q.fallback, `Add up the ${data.table.rows[data.target.row]} row for the bottom. The top is where the ${data.table.rows[data.target.row]} row and the ${data.table.cols[data.target.col]} column meet.`);
                        continue;
                    }
                    const bottomHint = item.type === 'totals-table'
                        ? "The whole table's total is the number in the bottom right."
                        : 'The bottom is the total for the whole table.';
                    if (item.type === 'totals-table') [...totals.rows, ...totals.cols].forEach(n => assertRule(q, `${top}/${n}`, bottomHint));
                    if (data.target.kind === 'cell') {
                        [totals.rows[data.target.row], totals.cols[data.target.col]].forEach(n => assertRule(q, `${top}/${n}`, bottomHint));
                        assertRule(q, `1/${top}`, `The top is how many ${data.people} you want. The bottom is the total for the whole table.`);
                        assert.equal(q.fallback, `Find where the ${data.table.rows[data.target.row]} row and the ${data.table.cols[data.target.col]} column meet, then put it over the total for the whole table.`);
                    } else {
                        const kind = data.target.kind;
                        const cells = kind === 'row' ? data.table.cells[data.target.row] : data.table.cells.map(row => row[data.target.col]);
                        cells.forEach(n => assertRule(q, `${n}/${total}`, `That's only part of the ${kind}. Add the whole ${kind}.`));
                        assertRule(q, '1', 'The bottom is the total for the whole table.');
                        assert.equal(q.fallback, `Add up the ${kind}, then put it over the total for the whole table.`);
                    }
                }
            }
        }
    }
});

test('probability from tables: guided fraction marking accepts equivalent fractions and gives each named hint', () => {
    const cases = [
        [1, 9, 40, true, 'Yes. 9 out of 9 + 11 + 7 + 13 = 40 pupils.'],
        [1, 18, 80, true, 'Yes. 9 out of 9 + 11 + 7 + 13 = 40 pupils.'],
        [1, 9, 20, false, '20 is only Year 10. The bottom is the total for the whole table.'],
        [1, 9, 16, false, '16 is only the K-pop column. The bottom is the total for the whole table.'],
        [1, 9, 30, false, 'Add every number in the table.'],
        [1, 7, 40, false, 'Find where the Year 10 row and the K-pop column meet.'],
        [2, 16, 40, true, 'Yes. 9 + 7 = 16 pupils stream K-pop, out of 40. 16/40 is 2/5 in its simplest form.'],
        [2, 2, 5, true, 'Yes. 9 + 7 = 16 pupils stream K-pop, out of 40. 16/40 is 2/5 in its simplest form.'],
        [2, 9, 40, false, "That's only one year. Add the whole K-pop column."],
        [2, 7, 40, false, "That's only one year. Add the whole K-pop column."],
        [2, 20, 40, false, '20 is the Year 10 row. K-pop is the column.'],
        [2, 16, 20, false, 'The bottom is the total for the whole table, 40.'],
        [2, 12, 40, false, 'Add the whole K-pop column.'],
        [4, 7, 20, true, 'Yes. 7 of the 20 Year 11 pupils stream K-pop.'],
        [4, 14, 40, true, 'Yes. 7 of the 20 Year 11 pupils stream K-pop.'],
        [4, 7, 40, false, "You're only picking from Year 11, so the bottom is the Year 11 total: 7 + 13 = 20."],
        [4, 7, 16, false, "16 is the K-pop column. You're picking from Year 11, so add the Year 11 row."],
        [4, 7, 30, false, 'Add up the Year 11 row: 7 + 13.'],
        [4, 9, 20, false, '9 is in Year 10. Look in the Year 11 row.'],
        [4, 16, 20, false, '16 is everyone who streams K-pop. You only want Year 11: 7.'],
        [4, 8, 20, false, 'Find where the Year 11 row and the K-pop column meet.']
    ];
    for (const [screen, top, bottom, correct, feedback] of cases) {
        const value = digits(top, bottom);
        const saved = JSON.stringify(value);
        const result = H.markGuidedFraction(screen, value);
        assert.equal(result.correct, correct);
        assert.equal(result.feedback, feedback);
        assert.equal(result.topCorrect, correct || top === (screen === 1 ? 9 : screen === 4 ? 7 : 16));
        assert.equal(result.bottomCorrect, correct || bottom === (screen === 4 ? 20 : 40));
        assert.equal(JSON.stringify(value), saved);
    }
    assert.equal(H.markGuidedFraction(1, null).correct, false);
    assert.equal(H.markGuidedFraction(2, digits(16, 0)).correct, false);
});

test('probability from tables: every guided table tap has its own specified feedback', () => {
    const first = [
        ["That's Year 10. Look in the Year 11 row.", "That's Year 10 and Other music. Find where Year 11 and K-pop meet."],
        ['Yes. Go along the Year 11 row to the K-pop column.', "That's Year 11, but Other music. Look in the K-pop column."]
    ];
    first.forEach((row, r) => row.forEach((feedback, c) => assert.deepEqual(H.markGuidedTap(0, r, c), {
        correct: r === 1 && c === 0, feedback
    })));
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const correct = row === 2 && col === 2;
        assert.deepEqual(H.markGuidedTap(3, row, col), { correct,
            feedback: correct ? 'Yes. The number in the bottom right is the total for the whole table.'
                : col === 2 ? "That's the total for one row. The whole table's total is in the bottom right."
                    : row === 2 ? "That's the total for one column. The whole table's total is in the bottom right."
                        : "That's one group of fans. The whole table's total is in the bottom right."
        });
    }
});

test('probability from tables: Check covers five key points, with flat fractions, fixed pictures and distinct feedback', () => {
    const questions = lesson.comparison.questions;
    assert.deepEqual(questions.map(q => q.type), ['read-cell', 'over-everyone', 'whole-column', 'one-group', 'simplest-form']);
    assert.deepEqual(questions.map(q => q.options[q.answer]), ['8 pupils in Year 11 play on PC.', '13/40', '26/40', '12/30', '7/20']);
    assert.equal(lesson.comparison.summary.points.length, 6);
    for (const q of questions) {
        assert.ok(H.tables[q.table]);
        assert.equal(q.options.length, 4);
        assert.equal(q.feedback.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.equal(new Set(q.feedback).size, 4);
        assert.ok(q.feedback.every(Boolean));
        assert.doesNotMatch(JSON.stringify(q), /<[^>]+>/);
        if (q.type !== 'read-cell') assert.equal(new Set(q.options.map(text => fraction(text).key)).size, 4);
        assert.equal(lesson.assessment.question_types[q.type], 'probability-from-tables');
    }
});
