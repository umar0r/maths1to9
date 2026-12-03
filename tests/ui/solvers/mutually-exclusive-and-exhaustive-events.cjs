// Read the displayed numbers and choices independently of the lesson helpers.
const { optionLabels } = require('./common.cjs');
const value = text => {
    const [top, bottom = '1'] = text.split('/');
    return Number(top) / Number(bottom);
};
const sets = {
    'an odd number': [1, 3, 5], 'an even number': [2, 4, 6],
    'a 6': [6], 'a 1': [1], 'more than 3': [4, 5, 6], 'less than 3': [1, 2],
    'a multiple of 3': [3, 6], 'a prime number': [2, 3, 5]
};

async function fillSlot(page, name, digit) {
    const slot = page.getByRole('button', { name, exact: true });
    if (!await slot.isEnabled() || (await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    return true;
}

module.exports = async function solve(page) {
    const scale = page.locator('.exclusive-scale-tap:visible');
    if (await scale.count()) {
        if (await scale.getAttribute('aria-disabled') === 'true') return false;
        const track = scale.locator('.prob-track');
        const rect = await track.boundingBox();
        await track.click({ position: { x: rect.width * .8, y: 40 } });
        return true;
    }
    const boxes = page.locator('.prob-fraction-boxes:visible');
    if (await boxes.count()) {
        const label = await boxes.locator('.prob-fraction-boxes__label').innerText();
        const [top, bottom] = label.includes('bronze') ? [2, 10] : [5, 6];
        let changed = false;
        for (const [group, number] of [['Top', top], ['Bottom', bottom]]) {
            const digits = String(number).padStart(2, '0');
            for (const [index, side] of ['left', 'right'].entries()) {
                changed = await fillSlot(page, `${group} number, ${side} box`, digits[index]) || changed;
            }
        }
        return changed;
    }
    if (await page.locator('.exclusive-decimal-boxes:visible').count()) {
        let changed = await fillSlot(page, 'Tenths digit', '4');
        return await fillSlot(page, 'Hundredths digit', '5') || changed;
    }
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (!await main.count() || (await main.innerText()).trim() !== 'Check') return false;
    const prompt = (await page.locator('.question-prompt:visible').innerText()).replace(/\s+/g, ' ').trim();
    const options = page.locator('.question-card-options:visible button');
    const labels = await optionLabels(options);
    let answer;
    if (/Which two/.test(prompt)) {
        answer = labels.find(label => {
            const [a, b] = label.toLowerCase().split(' and ');
            return sets[a] && sets[b] && !sets[a].some(n => sets[b].includes(n));
        });
    } else if (prompt.includes('Which of these could')) {
        answer = labels.find(label => {
            const numbers = [...label.matchAll(/\d+(?:\.\d+)?/g)].map(match => Math.round(Number(match[0]) * 100));
            return numbers.reduce((a, b) => a + b, 0) === 100;
        });
    } else if (prompt.includes('Sam says')) answer = '0.38 + 0.67 is more than 1.';
    else if (prompt.includes('chance the bus is late')) answer = '0.82';
    else if (prompt.includes('chance a team wins')) answer = '5/7';
    else if (prompt.startsWith('What is the chance')) {
        const values = await page.locator('.exclusive-prob-table:visible tbody td').allTextContents();
        const known = values.filter(text => text.trim() !== '?').map(text => Math.round(value(text.trim()) * 100));
        answer = String((100 - known.reduce((sum, n) => sum + n, 0)) / 100);
    } else if (prompt.startsWith('The chance that')) {
        const chance = Number(prompt.match(/ is (0\.\d+)/)[1]);
        answer = String((100 - Math.round(chance * 100)) / 100);
    } else if (prompt.startsWith('A spin wheel lands on red')) {
        const [top, bottom] = prompt.match(/(\d+)\/(\d+)/).slice(1).map(Number);
        answer = `${bottom - top}/${bottom}`;
    } else throw new Error(`Cannot solve: ${prompt}`);
    if (labels.length) {
        const index = labels.findIndex(label => label === answer || Number.isFinite(value(label)) && value(label) === value(answer));
        if (index < 0) throw new Error(`No correct choice for ${prompt}`);
        if (await options.nth(index).getAttribute('aria-pressed') === 'true') return false;
        await options.nth(index).click();
        return true;
    }
    const input = page.locator('.question-card:visible input[type=text]');
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
