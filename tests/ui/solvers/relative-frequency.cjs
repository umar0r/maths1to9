// Read the displayed results and solve independently of the lesson generator.
const { optionLabels } = require('./common.cjs');
const number = text => {
    const [a, b = 1] = String(text).split('/').map(Number);
    return a / b;
};
function sortBin(text) {
    if (/heads? in/.test(text)) {
        const [heads, flips] = text.match(/\d+/g).map(Number);
        return flips < 20 ? "Can't tell yet" : Math.abs(heads / flips - 0.5) < 0.1 ? 'Looks fair' : 'Probably biased';
    }
    return text.includes('fair') ? 'Work it out' : 'Try it and count';
}
async function fillSlot(page, name, digit) {
    const slot = page.getByRole('button', { name, exact: true });
    if (!await slot.isEnabled() || (await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    await page.waitForTimeout(230);
    return true;
}

module.exports = async function solve(page) {
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (!await main.count() || (await main.innerText()).trim() !== 'Check') return false;
    const sort = page.locator('.best-fit-sort:visible');
    if (await sort.count()) {
        const cards = sort.locator('.best-fit-sort__tray .best-fit-card:visible');
        let changed = false;
        for (const text of await cards.allTextContents()) {
            const card = sort.locator('.best-fit-sort__tray').getByRole('button', { name: text, exact: true });
            if (!await card.isEnabled()) continue;
            const bin = sortBin(text);
            if (await card.getAttribute('aria-pressed') !== 'true') await card.click();
            await sort.getByRole('button', { name: bin, exact: true }).click();
            changed = true;
        }
        return changed;
    }
    const fraction = page.locator('.prob-fraction-boxes:visible');
    if (await fraction.count()) {
        // Count the displayed pin poses, then put that count over all pins.
        const pins = page.locator('.frequency-pins:visible .frequency-pin');
        const total = await pins.count();
        const up = await pins.evaluateAll(nodes => nodes.filter(node => node.getAttribute('aria-label') === 'Point up').length);
        let changed = false;
        for (const [word, value] of [['Top', up], ['Bottom', total]]) {
            const [left, right] = String(value).padStart(2, '0');
            changed = await fillSlot(page, `${word} number, left box`, left) || changed;
            changed = await fillSlot(page, `${word} number, right box`, right) || changed;
        }
        return changed;
    }
    const spinTable = page.locator('.frequency-spin-table:visible');
    if (await spinTable.count()) {
        let changed = false;
        for (const row of await spinTable.locator('tr').all()) {
            const spins = Number((await row.locator('th').innerText()).replace(/[^\d]/g, ''));
            const red = Number((await row.locator('td').first().innerText()).replace(/[^\d]/g, ''));
            const digits = String(red / spins).split('.')[1];
            for (let i = 0; i < digits.length; i++) changed = await fillSlot(page, `${spins} spins, decimal digit ${i + 1}`, digits[i]) || changed;
        }
        return changed;
    }
    const bars = page.locator('.frequency-bar-picks:visible');
    if (await bars.count()) {
        const values = await page.locator('.scatter-bar-chart:visible .scatter-bar-chart__bar').evaluateAll(nodes => nodes.map(node => Number(node.getAttribute('height'))));
        const index = values.indexOf(Math.max(...values));
        const button = bars.getByRole('button', { name: `Dice number ${index + 1}`, exact: true });
        if (await button.getAttribute('aria-pressed') === 'true') return false;
        await button.click();
        return true;
    }
    const prompt = (await page.locator('.question-prompt:visible').innerText()).replace(/\s+/g, ' ').trim();
    let answer;
    if (prompt.startsWith('Which of these')) answer = 'A drawing pin landing point up.';
    else if (prompt.startsWith('Ari spins')) answer = "Dev's, because he spun it more times.";
    else if (prompt.includes('Does that prove')) answer = 'No. 12 flips is too few to tell.';
    else if (prompt.startsWith('A spin wheel has')) answer = "It's probably biased. 400 ÷ 800 = 0.5, far from 0.25.";
    else if (prompt.startsWith('A dice was rolled')) {
        const [n, , k] = prompt.match(/\d+/g).map(Number);
        answer = Math.abs(k / n - 1 / 6) > 0.1
            ? 'Probably biased. The relative frequency is far from 1/6.'
            : 'Looks fair. The relative frequency is close to 1/6.';
    } else if (prompt.startsWith('A coin was flipped')) answer = 'There are too few flips to tell.';
    else if (prompt.startsWith('Test A')) {
        const [a, m, b, n] = prompt.match(/\d+/g).map(Number);
        answer = String((a + b) / (m + n));
    } else if (prompt.startsWith('Scores of')) {
        const [, , , , a, b, c, d, n] = prompt.match(/\d+/g).map(Number);
        answer = `${c + d}/${n}`;
    } else {
        const [k, n] = prompt.match(/\d+/g).map(Number);
        answer = prompt.includes('of tails') ? String((n - k) / n)
            : prompt.includes('as a fraction') ? `${k}/${n}` : String(k / n);
    }
    const options = page.locator('.question-card-options:visible button');
    const labels = await optionLabels(options);
    if (labels.length) {
        const index = labels.findIndex(label => label === answer || Number.isFinite(number(label)) && number(label) === number(answer));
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

module.exports.sortBin = sortBin;
