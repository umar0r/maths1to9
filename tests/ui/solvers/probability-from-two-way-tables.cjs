// Work from the visible table and question, independently of lesson helpers.
const gcd = (a, b) => b ? gcd(b, a % b) : a;
const normalise = text => text.trim().toLowerCase().replace(/fans\b/g, 'fan');

module.exports = async function solve(page) {
    const table = page.locator('.prob-table:visible');
    if (!await table.count()) return false;
    const data = await table.first().evaluate(table => ({
        cols: [...table.tHead.rows[0].cells].slice(1, 3).map(cell => cell.textContent.trim()),
        rows: [...table.tBodies[0].rows].slice(0, 2).map(row => row.cells[0].textContent.trim()),
        cells: [...table.tBodies[0].rows].slice(0, 2).map(row =>
            [...row.cells].slice(1, 3).map(cell => Number(cell.textContent.trim())))
    }));
    const total = data.cells.flat().reduce((a, b) => a + b, 0);
    const taps = table.locator('.prob-table-tap:enabled');
    if (await taps.count()) {
        const heading = await page.locator('[data-screen-heading]:visible').innerText();
        if (heading.includes('total number')) {
            await table.locator('tbody tr').last().locator('td button').last().click();
        } else {
            const row = data.rows.indexOf('Year 11');
            const col = data.cols.indexOf('K-pop');
            await table.locator('tbody tr').nth(row).locator('td button').nth(col).click();
        }
        return true;
    }
    const boxes = page.locator('.prob-fraction-boxes:visible');
    if (await boxes.count()) {
        if (!await boxes.locator('button:enabled').count()) return false;
        const expression = await page.locator('.prob-fraction-work .prob-sum:visible').innerText();
        const heading = await page.locator('[data-screen-heading]:visible').innerText();
        const oneGroup = heading.startsWith('A Year 11 pupil');
        const bottom = oneGroup ? data.cells[1][0] + data.cells[1][1] : total;
        const top = oneGroup ? data.cells[1][0] : expression.includes('Year 10') ? data.cells[0][0] : data.cells[0][0] + data.cells[1][0];
        let changed = false;
        for (const [group, number] of [['top', top], ['bottom', bottom]]) {
            const text = String(number).padStart(2, '0');
            for (const [index, column] of ['tens', 'units'].entries()) {
                const slot = boxes.locator(`[data-slot="${group}:${column}"]`);
                if (!await slot.isEnabled() || await slot.innerText() === text[index]) continue;
                await slot.click();
                await page.getByRole('button', { name: `Digit ${text[index]}`, exact: true }).click();
                changed = true;
            }
        }
        return changed;
    }
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (await main.innerText() !== 'Check') return false;
    const text = await page.locator('.question-prompt:visible').innerText();
    let answer;
    if (text.startsWith('What does the 8')) answer = '8 pupils in Year 11 play on PC.';
    else if (text.startsWith('How many')) answer = String(total);
    else {
        let top, bottom = total;
        if (text.includes('simplest form')) {
            const match = text.match(/=\s*(\d+)\/(\d+)/);
            if (!match) throw new Error(`Missing fraction: ${text}`);
            top = Number(match[1]);
            bottom = Number(match[2]);
            const common = gcd(top, bottom);
            top /= common;
            bottom /= common;
        } else if (text.includes('What is the chance')) {
            const lower = text.toLowerCase();
            const row = data.rows.findIndex(name => {
                const label = name.toLowerCase();
                if (label === 'boys' || label === 'girls') return lower.startsWith(`a ${label.slice(0, -1)} `);
                if (label === 'water' || label === 'juice') return lower.includes(`drinks ${label}`);
                return lower.includes(label.replace(/fans$/, 'fan'));
            });
            const col = data.cols.findIndex(name => {
                const label = name.toLowerCase();
                if (label === 'adults') return lower.includes('an adult');
                if (label === 'children') return lower.includes('a child');
                return lower.includes(label);
            });
            if (row < 0 || col < 0) throw new Error(`Cannot read group from table: ${text}`);
            top = data.cells[row][col];
            bottom = data.cells[row][0] + data.cells[row][1];
        } else {
            const label = normalise(text.match(/P\(([^)]+)\)/)?.[1] || '');
            const names = label.split(' and ');
            const row = data.rows.findIndex(name => normalise(name) === names[0]);
            const col = data.cols.findIndex(name => normalise(name) === names.at(-1));
            if (names.length === 2 && row >= 0 && col >= 0) top = data.cells[row][col];
            else if (row >= 0) top = data.cells[row][0] + data.cells[row][1];
            else if (col >= 0) top = data.cells[0][col] + data.cells[1][col];
            else throw new Error(`Cannot read event from table: ${text}`);
        }
        answer = `${top}/${bottom}`;
    }
    const options = page.locator('.question-card-options:visible button');
    if (await options.count()) {
        // Match exact notation: the part-way reduction deliberately has the same value.
        const choice = options.filter({ hasText: new RegExp(`^${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) });
        if (await choice.count() !== 1) throw new Error(`No unique option for ${answer}: ${text}`);
        if (await choice.getAttribute('aria-pressed') === 'true') return false;
        await choice.click();
        return true;
    }
    const input = page.locator('.question-card:visible input[type=text]');
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
