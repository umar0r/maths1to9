// Read lesson text that has KaTeX maths in it as the plain sentence a pupil
// sees: "Work out 5 − (−3)." rather than KaTeX's own layout text.
const { expect } = require('@playwright/test');

const NAMED = {
    times: '×', div: '÷', approx: '≈', le: '≤', ge: '≥', pounds: '£', square: '□', allowbreak: ''
};

// Undo what each lesson's math-text.js does when it turns text into LaTeX.
function plainMaths(latex) {
    // Words first, so a hyphen inside a word is never read as a minus sign.
    return latex.split(/(\\text\{(?:\\.|[^{}\\])*\})/).map(piece => {
        const words = piece.match(/^\\text\{(.*)\}$/s);
        if (words) return words[1].replace(/\\([{}$&#_%])/g, '$1');
        return piece
            .replace(/(\d*)\\frac\{(\d+)\}\{(\d+)\}/g, (_, whole, top, bottom) => `${whole ? `${whole} ` : ''}${top}/${bottom}`)
            .replace(/\{,\}/g, ',')
            .replace(/\\ /g, ' ')
            .replace(/\\([a-z]+) ?/g, (command, name) => {
                if (!(name in NAMED)) throw new Error(`No plain text for ${command} in ${latex}`);
                return NAMED[name];
            })
            .replace(/-/g, '−');
    }).join('');
}

const tidy = text => text.replace(/[\s\u200b]+/g, ' ').trim();

// Runs in the page. Maths drawn by the lesson carries its plain text as a
// label; maths drawn by the engine carries the LaTeX it was made from.
function collectParts(nodes) {
    const walk = (node, parts) => {
        if (node.nodeType === Node.TEXT_NODE) parts.push({ text: node.textContent });
        else if (node.nodeType !== Node.ELEMENT_NODE) return parts;
        else if (node.getAttribute('role') === 'img' && node.firstElementChild?.classList.contains('katex')) {
            parts.push({ text: node.getAttribute('aria-label') });
        } else if (node.classList.contains('katex')) {
            const source = node.querySelector('annotation');
            parts.push(source ? { latex: source.textContent } : { text: node.textContent });
        } else for (const child of node.childNodes) walk(child, parts);
        return parts;
    };
    return nodes.map(node => walk(node, []));
}

const join = parts => tidy(parts.map(part => part.latex === undefined ? part.text : plainMaths(part.latex)).join(''));

// The plain text of every element the locator finds, now.
async function readAll(locator) {
    return (await locator.evaluateAll(collectParts)).map(join);
}

// The plain text of one element. Waits for it, like innerText() does.
async function read(locator) {
    await locator.waitFor({ state: 'attached' });
    const texts = await readAll(locator);
    if (texts.length !== 1) throw new Error(`Expected one element to read, found ${texts.length}: ${locator}`);
    return texts[0];
}

// The same as toHaveText: the whole text must match, exactly. Give a list to
// check every element the locator finds.
async function expectText(locator, expected) {
    const wanted = Array.isArray(expected) ? expected : [expected];
    await expect.poll(() => readAll(locator), { message: `text of ${locator}` }).toEqual(wanted.map(tidy));
}

// The same as toContainText for one element.
async function expectContains(locator, expected) {
    await expect.poll(async () => {
        const texts = await readAll(locator);
        return texts.length === 1 ? texts[0] : `(${texts.length} elements)`;
    }, { message: `text of ${locator}` }).toContain(tidy(expected));
}

// The one element in the list with exactly this text. Waits for it to appear.
async function withText(locator, wanted) {
    let index = -1;
    await expect.poll(async () => {
        const texts = await readAll(locator);
        index = texts.indexOf(tidy(wanted));
        return texts;
    }, { message: `one of ${locator} should say "${wanted}"` }).toContain(tidy(wanted));
    return locator.nth(index);
}

module.exports = { plainMaths, read, readAll, expectText, expectContains, withText };
