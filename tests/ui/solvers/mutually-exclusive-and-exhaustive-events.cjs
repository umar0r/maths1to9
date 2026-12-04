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

// The seven Learn screens are still pictures. The shared walker uses Next.
// Solve from the visible table, including two equal gaps or x and kx.
async function tableAnswer(page, target) {
    const data = await page.locator('.exclusive-prob-table:visible').evaluate(table => ({
        names: [...table.tHead.rows[0].cells].slice(1).map(cell => cell.textContent.trim().toLowerCase()),
        values: [...table.tBodies[0].rows[0].cells].slice(1).map(cell => cell.textContent.trim())
    }));
    const unknown = data.values.map((text, index) => ({ text, index }))
        .filter(item => item.text === '' || item.text === '?' || /^\d*x$/.test(item.text));
    const known = data.values.filter(text => text !== '' && text !== '?' && !/^\d*x$/.test(text))
        .map(text => Math.round(value(text) * 100));
    const left = 100 - known.reduce((sum, n) => sum + n, 0);
    const symbolic = unknown.filter(item => /^\d*x$/.test(item.text));
    if (symbolic.length) {
        const coefficient = text => Number(text.slice(0, -1) || '1');
        const total = symbolic.reduce((sum, item) => sum + coefficient(item.text), 0);
        const wanted = data.names.indexOf(target.toLowerCase());
        if (wanted < 0 || !/^\d*x$/.test(data.values[wanted])) throw new Error(`No symbolic colour ${target}`);
        return left / total * coefficient(data.values[wanted]);
    }
    return left / unknown.length;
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
        const expression = await page.locator('.prob-sum-line:visible').innerText();
        const target = expression.match(/P\(([^)]+)\)/)[1];
        const cents = await tableAnswer(page, target);
        if (!Number.isInteger(cents)) throw new Error(`Answer is not whole hundredths: ${cents}`);
        const digits = String(cents).padStart(2, '0');
        let changed = await fillSlot(page, 'Tenths digit', digits[0]);
        return await fillSlot(page, 'Hundredths digit', digits[1]) || changed;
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
    } else if (prompt.includes('three times as many C counters')) {
        const known = [...prompt.matchAll(/P\([AB]\) = (0\.\d+)/g)].map(match => Math.round(Number(match[1]) * 100));
        answer = String((100 - known.reduce((sum, n) => sum + n, 0)) * 3 / 4 / 100);
    } else if (prompt.includes('just as likely')) {
        if (await page.locator('.exclusive-prob-table:visible').count()) answer = String(await tableAnswer(page, '') / 100);
        else {
            const known = [...prompt.matchAll(/P\([AB]\) = (0\.\d+)/g)].map(match => Math.round(Number(match[1]) * 100));
            answer = String((100 - known.reduce((sum, n) => sum + n, 0)) / 2 / 100);
        }
    } else if (prompt.includes('Sam says')) answer = '0.38 + 0.67 is more than 1.';
    else if (prompt.includes('chance the bus is late')) answer = '0.82';
    else if (prompt.includes('chance a team wins')) answer = '5/7';
    else if (prompt.startsWith('What is the chance')) {
        const target = prompt.match(/chance of (\w+)\?/)?.[1] || '';
        answer = String(await tableAnswer(page, target) / 100);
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
