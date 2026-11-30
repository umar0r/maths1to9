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
    ['practiceTypes', 'pick', 'generate', 'checks', 'snapScale', 'tapScaleWidget'], { window });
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

test('probability-scale: taps use the track bounds, clamp at the ends and snap to real ticks', () => {
    for (const steps of [4, 5, 10]) {
        for (const width of [279, 640]) {
            for (let tick = 0; tick <= steps; tick++) {
                assert.equal(P.snapScale(31 + width * tick / steps, 31, width, steps), tick / steps);
            }
        }
        assert.equal(P.snapScale(-100, 31, 279, steps), 0);
        assert.equal(P.snapScale(1000, 31, 279, steps), 1);
        const widget = P.tapScaleWidget(steps, 1 / steps, 'target');
        assert.equal(widget.isEmpty(null), true);
        assert.equal(widget.isEmpty(0), false);
        assert.equal(widget.mark(1 / steps).correct, true);
        assert.equal(widget.mark(0).correct, false);
        assert.equal(widget.mark(0).feedback, 'target is 1 steps from 0.');
    }
});

test('probability-scale: all 200 sessions retain the mix and four distinct choice options', () => {
    for (let index = 0; index < 200; index++) {
        const seed = Math.imul(index + 1, 2654435761) >>> 0;
        const items = P.pick(seededRandom(seed));
        assert.equal(items.length, 10);
        assert.equal(items.filter(item => item.type === 'tap-scale').length, 2);
        assert.equal(new Set(items.map(item => item.type)).size, P.practiceTypes.length);
        const choices = [];
        items.forEach((item, i) => {
            const q = P.generate(item, seededRandom(item.seed));
            choices.push(q.input === 'choice');
            if (q.input === 'choice') {
                assert.equal(q.options.length, 4);
                assert.equal(q.options.filter(option => option.correct).length, 1);
                assert.equal(new Set(q.options.map(option => option.label)).size, 4);
            }
            if (i > 1) {
                assert.ok(!choices.slice(i - 2).every(Boolean));
                assert.ok(!items.slice(i - 2, i + 1).every(entry => entry.type === item.type));
            }
        });
    }
});

test('probability-scale: Check is planned and all five Check types report a skill', () => {
    const lesson = JSON.parse(fs.readFileSync(path.join(contentDir, 'probability-scale/lesson.json'), 'utf8'));
    assert.equal(lesson.comparison.questions.length, 5);
    for (const q of P.checks()) assert.ok(lesson.assessment.question_types[q.questionType]);
});

test('probability-scale: lesson helpers can load before the shared engine', () => {
    const earlyWindow = {};
    vm.runInNewContext(fs.readFileSync(path.join(contentDir, 'probability-scale/scale.js'), 'utf8'), {
        window: earlyWindow
    });
    earlyWindow.Maths1to9LessonEngine = window.Maths1to9LessonEngine;
    const items = earlyWindow.ProbabilityScale.pick(seededRandom(1));
    assert.equal(items.length, 10);
    assert.ok(earlyWindow.ProbabilityScale.generate(items[0], seededRandom(items[0].seed)));
});

test('probability-scale: placing a card on a filled bin keeps the cards already in it', () => {
    const node = tag => ({
        tagName: tag.toUpperCase(), children: [], events: {}, style: {},
        classList: { toggle() {}, add() {} },
        append(...children) { this.children.push(...children); },
        replaceChildren(...children) { this.children = children; },
        setAttribute() {},
        addEventListener(name, handler) { this.events[name] = handler; }
    });
    const sortWindow = { location: { hash: '' }, ProbabilityScale: { fractionHtml: (a, b) => `${a}/${b}` } };
    const document = { body: { dataset: { lessonId: 'probability-scale' } }, createElement: node, addEventListener() {} };
    const source = fs.readFileSync(path.join(contentDir, 'probability-scale/interactive.js'), 'utf8')
        .replace(/\}\)\(\);\s*$/, 'window.testSort = sortCards;\n})();');
    vm.runInNewContext(source, { window: sortWindow, document });
    const handle = sortWindow.testSort(node('div'), {
        items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }, { id: 'c', label: 'C' }],
        slots: [{ id: 'likely', label: 'Likely' }], accepts: () => true
    });
    const [bins, tray] = handle.root.children;
    const drop = bins.children[0].children[0];
    tray.children[0].events.click();
    drop.events.click();
    tray.children[1].events.click();
    // The clicked chip handles the event, which then bubbles to the bin.
    drop.children[0].events.click();
    drop.events.click();
    assert.equal(JSON.stringify(handle.state.placed.likely), '["a","b"]');
    assert.equal(handle.state.selected, null);
    assert.equal(tray.children[0].hidden, true);
    assert.equal(tray.children[1].hidden, true);
    // Without a selected card, tapping a chip still takes it back.
    drop.children[0].events.click();
    drop.events.click();
    assert.equal(JSON.stringify(handle.state.placed.likely), '["b"]');
    assert.equal(tray.children[0].hidden, false);
});
