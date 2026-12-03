// Solve from the visible scale, cards and question, never the generator's answers.
const number = text => {
    const cleaned = text.trim().replace(/−/g, '-');
    if (cleaned.endsWith('%')) return Number(cleaned.slice(0, -1)) / 100;
    if (cleaned.includes('/')) {
        const [top, bottom] = cleaned.split('/').map(Number);
        return top / bottom;
    }
    return Number(cleaned);
};
const word = value => value === 0 ? 'Impossible' : value === 1 ? 'Certain'
    : value === .5 ? 'Even chance' : value < .5 ? 'Unlikely' : 'Likely';

module.exports = async function solve(page) {
    const sort = page.locator('.correlation-sort:visible');
    if (await sort.count()) {
        const card = sort.locator('.correlation-sort__tray .correlation-card:visible:enabled').first();
        if (!await card.count()) return false;
        const fraction = card.locator('.prob-frac');
        const text = await fraction.count()
            ? `${await fraction.locator('.prob-frac-top').innerText()}/${await fraction.locator('.prob-frac-bottom').innerText()}`
            : await card.innerText();
        const heading = await page.locator('[data-screen-heading]:visible').innerText();
        let bin;
        if (heading.startsWith('Put these in order')) bin = { '0.7': 0, '72%': 1, '3/4': 2 }[text];
        else if (heading.startsWith('Is each')) bin = /1 is gold|snows/.test(text) ? 0 : 1;
        else bin = text.includes('less than 7') ? 2 : text.includes('coin') ? 1 : 0;
        await card.click();
        await sort.locator('.correlation-sort__drop').nth(bin).click({ position: { x: 3, y: 3 } });
        return true;
    }
    const slider = page.locator('.prob-line[role=slider]:visible');
    const prompt = page.locator('.question-prompt:visible');
    if (await slider.count()) {
        if (await slider.getAttribute('aria-disabled') === 'true') return false;
        const text = await prompt.count() ? await prompt.innerText()
            : await page.locator('[data-screen-heading]:visible').innerText();
        const target = number(text.match(/Tap where (.+) goes\./)[1]);
        if (Number(await slider.getAttribute('aria-valuenow')) === target && await slider.getAttribute('aria-valuenow') !== null) return false;
        const track = await slider.locator('.prob-track').boundingBox();
        await page.mouse.click(track.x + target * track.width, track.y + 40);
        return true;
    }
    if (!await prompt.count()) return false;
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (await main.innerText() !== 'Check') return false;
    const text = await prompt.innerText();
    const options = page.locator('.question-card-options:visible button');
    let answer;
    if (text.startsWith('A probability is')) answer = word(number(text.match(/^A probability is (.+)\. Which/)[1]));
    else if (text.startsWith('How likely is this?')) {
        answer = /roll a 0/.test(text) ? 'Impossible'
            : /coin lands|even number/.test(text) ? 'Even chance'
                : /All 8/.test(text) ? 'Certain'
                    : /9 are blue|won every game/.test(text) ? 'Likely' : 'Unlikely';
    } else if (text.startsWith('What probability does A')) {
        answer = String(parseFloat(await page.locator('.prob-dot-value:visible').evaluate(node => node.style.left)) / 100);
    } else if (text.includes('Which letter shows') || text.startsWith('Which letter shows')) {
        const p = text.match(/Which letter shows ([\d./%]+)\?/)[1];
        const target = number(p);
        const dots = await page.locator('.prob-dot-value:visible').evaluateAll(nodes => nodes.map(node => ({
            label: node.textContent, value: parseFloat(node.style.left) / 100
        })));
        answer = dots.find(dot => Math.abs(dot.value - target) < 1e-9).label;
    } else if (text.startsWith('Write ')) {
        const value = text.match(/^Write (.+) as a/)[1];
        answer = String(text.includes('percentage') ? Math.round(number(value) * 100) : number(value));
    } else if (text.startsWith('Which list goes') || text.startsWith('Put these in order')) {
        for (const option of await options.all()) {
            const label = await option.innerText();
            const values = label.split(',').map(number);
            if (values.every((value, i) => !i || value > values[i - 1])) { answer = label; break; }
        }
    } else if (text.startsWith("Which of these can't")) {
        for (const option of await options.all()) {
            const label = await option.innerText();
            if (number(label) < 0 || number(label) > 1) { answer = label; break; }
        }
    } else if (text.startsWith("A game's prize chest")) answer = '0';
    else if (text === 'Which of these probabilities is unlikely?') answer = '0.3';
    else if (text === 'Which of these is the same as 0.4?') answer = '40%';
    else throw new Error(`Cannot solve probability question: ${text}`);
    if (answer === undefined) throw new Error(`No answer for ${text}`);
    if (await options.count()) {
        const choice = page.getByRole('button', { name: answer, exact: true });
        if (await choice.getAttribute('aria-pressed') === 'true') return false;
        await choice.click();
    } else {
        const input = page.locator('.question-card:visible input[type=text]');
        if (await input.inputValue() === answer) return false;
        await input.fill(answer);
    }
    return true;
};
