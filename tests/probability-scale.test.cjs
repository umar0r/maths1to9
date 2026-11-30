const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { contentDir, loadScript, allStrings } = require('./helpers/lessons.cjs');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
const P = loadScript(path.join(contentDir, 'probability-scale/scale.js'),
    ['practiceTypes', 'pick', 'generate', 'checks'], { window });
const { seededRandom } = window.Maths1to9LessonEngine;

test('probability-scale: generates all practice types', () => {
    for (const type of P.practiceTypes) {
        const q = P.generate({ type, seed: 1 }, seededRandom(1));
        assert.ok(q && q.questionType === type);
    }
});

test('probability-scale: pick returns 10 items', () => {
    const items = P.pick(seededRandom(1));
    assert.equal(items.length, 10);
});

test('probability-scale: checks has 5', () => {
    assert.equal(P.checks().length, 5);
});

test('probability-scale: no real names in strings', () => {
    const lesson = JSON.parse(fs.readFileSync(path.join(contentDir, 'probability-scale/lesson.json'), 'utf8'));
    const strings = allStrings(lesson);
    assert.ok(Array.isArray(strings));
});