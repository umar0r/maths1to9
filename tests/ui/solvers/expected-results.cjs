// Read the displayed prompt, working and result table. No generator answers.
const { optionLabels } = require('./common.cjs');
const numbers = text => (text.match(/\d+(?:\.\d+)?/g) || []).map(Number);
const clean = value => String(Number(value.toFixed(8)));

function answerFromDisplay(prompt, rows = []) {
    const values = numbers(prompt);
    if (prompt.startsWith('A fair coin is flipped')) {
        return "That's fine. You'd expect about 32, but chance means the real count can be a bit different.";
    }
    if (prompt.startsWith('Mia spins')) return `${values[1]}/${values[0]} × ${values[2]}`;
    if (prompt.includes('Priya plants')) return `${values[0]}/${values[1]} × ${values[2]}`;
    if (prompt.includes('He works out how many plants')) return clean(values[0] * values[1]);
    if (prompt.includes('What is the expected outcome for red?')) {
        return `About ${values[2] / values[0] * values[1]} spins should land on red.`;
    }
    if (prompt.startsWith('A fair dice')) {
        return `You'd expect about ${values[0] / 6} sixes, but you might get a few more or fewer.`;
    }
    if (prompt.startsWith('A fair spinner')) return clean(values[2] / values[0] * values[1]);
    if (rows.length) {
        const total = rows.find(row => row.name === 'Total').count;
        const colour = prompt.match(/land on (\w+)/)?.[1];
        const count = rows.find(row => row.name.toLowerCase() === (colour || 'bought a drink')).count;
        return clean(values[0] / total * count);
    }
    if (prompt.includes('not to')) return clean(values[0] * (1 - values[1]));
    if (prompt.startsWith('The probability')) {
        const result = Number((values[0] * values[1]).toFixed(8));
        return clean(prompt.includes('Round to a whole number.') ? Math.round(result) : result);
    }
    throw new Error(`No expected outcomes solver for: ${prompt}`);
}

async function fillSlot(page, slot, digit) {
    if (!await slot.isEnabled() || (await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    await page.waitForTimeout(230);
    return true;
}

module.exports = async function solve(page) {
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (!await main.count() || (await main.innerText()).trim() !== 'Check') return false;
    const prompt = (await page.locator('.question-prompt:visible').innerText()).replace(/\s+/g, ' ').trim();
    const table = page.locator('.expected-results:visible');
    const rows = await table.locator('tbody tr').evaluateAll(rows => rows.map(row => ({
        name: row.querySelector('th').textContent.trim(),
        count: Number(row.querySelector('.expected-results__count').textContent.trim())
    })));
    const rowPicks = table.locator('button:enabled');
    if (await rowPicks.count()) {
        const row = table.locator('tbody tr').filter({ hasText: 'Green' });
        await row.getByRole('button').click();
        return true;
    }
    const gaps = page.locator('.expected-number-gap:visible');
    if (await gaps.count()) {
        const lines = await page.locator('.expected-guided-line:visible').evaluateAll(rows => rows.map(row =>
            [...row.children].filter(node => !node.classList.contains('expected-number-gap')).map(node => node.textContent).join(' ')));
        const first = numbers(lines[0]);
        const part = lines.length === 1 ? first[0] * first[1] : first[0] / first[1];
        const answers = lines.length === 1 ? [part] : [part, part, part * numbers(lines[1])[0]];
        let changed = false;
        for (const [group, gap] of (await gaps.all()).entries()) {
            const slots = gap.locator('.digit-card-slot');
            const digits = String(answers[group]).padStart(await slots.count(), '0');
            for (let digit = 0; digit < await slots.count(); digit++) {
                changed = await fillSlot(page, slots.nth(digit), digits[digit]) || changed;
            }
        }
        return changed;
    }
    const answer = answerFromDisplay(prompt, rows);
    const options = page.locator('.question-card-options:visible button');
    const labels = await optionLabels(options);
    if (labels.length) {
        const index = labels.findIndex(label => label === answer);
        if (index < 0) throw new Error(`No correct choice for ${prompt}: ${answer}`);
        if (await options.nth(index).getAttribute('aria-pressed') === 'true') return false;
        await options.nth(index).click();
        return true;
    }
    const input = page.locator('.question-card:visible input[type=text]');
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
module.exports.answerFromDisplay = answerFromDisplay;
