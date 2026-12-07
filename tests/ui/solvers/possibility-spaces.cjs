// Solve from displayed letters, table labels and prompts, independently of the generator.
const { optionLabels } = require('./common.cjs');
const fraction = text => {
    const [a, b = 1] = String(text).split('/').map(Number);
    return a / b;
};

async function fillSlot(page, name, digit) {
    const slot = page.getByRole('button', { name, exact: true });
    if (!await slot.isEnabled() || (await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    // Allow the shared digit flight to finish before selecting another slot.
    await page.waitForTimeout(230);
    return true;
}

async function tableData(page) {
    return page.locator('.spaces-grid__table:visible').evaluate(table => ({
        corner: table.tHead.rows[0].cells[0].textContent.trim(),
        columns: [...table.tHead.rows[0].cells].slice(1).map(cell => Number(cell.textContent.trim())),
        rows: [...table.tBodies[0].rows].map(row => Number(row.cells[0].textContent.trim())),
        cells: [...table.tBodies[0].rows].map(row => [...row.cells].slice(1).map(cell => cell.textContent.trim()))
    }));
}

module.exports = async function solve(page) {
    const letters = page.locator('.spaces-letters:visible button');
    if (await letters.count()) {
        if (!await letters.first().isEnabled()) return false;
        const found = await page.locator('.spaces-list:visible .spaces-list__results span').allTextContents();
        const labels = await letters.allTextContents();
        let changed = false;
        for (let a = 0; a < labels.length; a++) for (let b = a + 1; b < labels.length; b++) {
            if (found.includes(labels[a] + labels[b])) continue;
            const selected = await letters.evaluateAll(buttons => buttons.findIndex(button => button.getAttribute('aria-pressed') === 'true'));
            if (selected >= 0) await letters.nth(selected).click();
            await letters.nth(a).click();
            await letters.nth(b).click();
            changed = true;
        }
        return changed;
    }
    const slots = page.locator('.spaces-grid__table--slots:visible .digit-card-slot');
    if (await slots.count()) {
        let changed = false;
        const data = await tableData(page);
        for (const slot of await slots.all()) {
            const label = await slot.getAttribute('aria-label');
            const [r, c] = label.match(/\d+/g).map(Number);
            changed = await fillSlot(page, label, String(data.rows[r - 1] + data.columns[c - 1])) || changed;
        }
        return changed;
    }
    const resultSlots = page.locator('.spaces-number-entry:visible');
    if (await resultSlots.count()) {
        // The visible wheel has three sectors; a dice has six possible numbers.
        const sectors = await page.locator('.prob-wheel:visible .prob-slice').count();
        const [left, right] = String(sectors * 6).padStart(2, '0');
        const changed = await fillSlot(page, 'Results, left box', left);
        return await fillSlot(page, 'Results, right box', right) || changed;
    }
    const ringButtons = page.locator('.spaces-grid__tap:visible');
    if (await ringButtons.count()) {
        if (!await ringButtons.first().isEnabled()) return false;
        let changed = false;
        for (const button of await ringButtons.all()) {
            const wanted = (await button.innerText()).trim() === '7';
            if ((await button.getAttribute('aria-pressed') === 'true') !== wanted) {
                await button.click();
                changed = true;
            }
        }
        return changed;
    }
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (!await main.count() || (await main.innerText()).trim() !== 'Check') return false;
    const prompt = (await page.locator('.question-prompt:visible').innerText()).replace(/\s+/g, ' ').trim();
    const options = page.locator('.question-card-options:visible button');
    const labels = await optionLabels(options);
    let answer;
    if (prompt.startsWith('When you list')) answer = "So you don't miss a result or write one twice.";
    else if (prompt.includes('What does each square show')) answer = 'One result: what the coin shows and what the dice shows.';
    else if (prompt.includes('Which list has every pair once')) {
        const letters = prompt.match(/from (.+?)\./)[1].match(/[A-F]/g);
        const pairs = [];
        for (let a = 0; a < letters.length; a++) for (let b = a + 1; b < letters.length; b++) pairs.push(letters[a] + letters[b]);
        answer = pairs.join(' ');
    } else if (prompt.includes('different pairs')) {
        const n = prompt.startsWith('Pick two different ribbon') ? 4 : Number(prompt.match(/from (\d+) letters/)[1]);
        answer = String(n * (n - 1) / 2);
    } else if (prompt.startsWith('A badge')) {
        const [a, b] = prompt.match(/\d+/g).map(Number);
        answer = String(a * b);
    } else if (prompt.startsWith('What number goes')) {
        const grid = await tableData(page);
        for (let r = 0; r < grid.rows.length; r++) for (let c = 0; c < grid.columns.length; c++) if (grid.cells[r][c] === '?') {
            answer = String(grid.corner === '+' ? grid.rows[r] + grid.columns[c] : grid.rows[r] * grid.columns[c]);
        }
    } else if (prompt.startsWith('Two dice')) {
        const target = Number(prompt.match(/total of (\d+)/)[1]);
        let count = 0;
        for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (a + b === target) count++;
        answer = `${count}/36`;
    } else if (prompt.startsWith('What is the probability')) {
        const grid = await tableData(page);
        const target = Number(prompt.match(/(?:exactly|more than) (\d+)/)?.[1]);
        const values = grid.cells.flat().map(Number);
        const count = values.filter(n => prompt.includes('an even number') ? n % 2 === 0
            : prompt.includes('more than') ? n > target : n === target).length;
        answer = `${count}/${values.length}`;
    } else throw new Error(`Cannot solve: ${prompt}`);
    if (labels.length) {
        const i = labels.findIndex(label => label === answer || Number.isFinite(fraction(label)) && fraction(label) === fraction(answer));
        if (i < 0) throw new Error(`No correct choice for ${prompt}`);
        if (await options.nth(i).getAttribute('aria-pressed') === 'true') return false;
        await options.nth(i).click();
        return true;
    }
    const input = page.locator('.question-card:visible input[type=text]');
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
