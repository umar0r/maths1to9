// The first four lessons turn their text into KaTeX. Every sentence must draw
// without an error, and must read back as exactly the words that were written.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { contentDir, loadScript } = require('./helpers/lessons.cjs');
const katex = require('../vendor/katex/katex.min.js');
const { plainMaths } = require('./ui/maths-text.cjs');

const folders = ['place-value', 'negative-numbers', 'rounding-and-significant-figures', 'adding-decimal-numbers'];
const helper = folder => fs.readFileSync(path.join(contentDir, folder, 'math-text.js'), 'utf8');
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/lesson-engine.js'), 'utf8'), {
    window, document: { body: { dataset: { lessonRenderer: 'custom' } } }
});
vm.runInNewContext(helper(folders[0]), { window });
const { seededRandom } = window.Maths1to9LessonEngine;
const seeds = Array.from({ length: 100 }, (_, index) => Math.imul(index + 1, 2654435761) >>> 0);

// Every piece of text inside a question, a screen or a lesson file, but not ids.
function strings(value) {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(strings);
    return value && typeof value === 'object' ? Object.entries(value).flatMap(([key, item]) => ['id', 'slug'].includes(key) ? [] : strings(item)) : [];
}

function sources(folder) {
    const file = name => path.join(contentDir, folder, name);
    const lesson = JSON.parse(fs.readFileSync(file('lesson.json')));
    if (folder === 'adding-decimal-numbers') {
        vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/digit-cards.js'), 'utf8'), { window });
        const Q = loadScript(file('decimal-addition.js'), ['checks', 'pickSteps', 'generateStep'], { window });
        const learn = loadScript(file('interactive.js'), ['screens', 'tryItProblems'], { window });
        loadScript(file('build-it.js'), ['buildProblem'], { window });
        return [lesson, learn, Q.checks(), seeds.map(seed => Q.pickSteps(seededRandom(seed)).map(item => Q.generateStep(item)))];
    }
    const script = { 'place-value': 'place-value.js', 'negative-numbers': 'negative-numbers.js',
        'rounding-and-significant-figures': 'rounding.js' }[folder];
    const Q = loadScript(file(script), ['pick', 'generate'], { window });
    return [lesson, seeds.map(seed => Q.pick(seededRandom(seed)).map(item => Q.generate(item, seededRandom(item.seed))))];
}

test('every lesson uses the same maths text helper', () => {
    for (const folder of folders) assert.equal(helper(folder), helper(folders[0]), folder);
});

for (const folder of folders) {
    test(`${folder}: maths draws and reads back as the text that was written`, () => {
        let drawn = 0;
        for (const text of new Set(strings(sources(folder)).filter(text => !/[<][a-z/]/i.test(text)))) {
            const value = window.LessonMath.engine(text);
            if (typeof value === 'string') continue;
            drawn++;
            assert.doesNotThrow(() => katex.renderToString(value.latex, { throwOnError: true, strict: 'ignore' }), text);
            assert.equal(plainMaths(value.latex).replace(/\s+/g, ' '), text.replace(/\s+/g, ' ').replace(/(^|[\s(])-(?=\d)/g, '$1−'));
        }
        assert.ok(drawn > 0, 'some of the text has maths in it');
    });
}
