// Solve from displayed words, counts and gaps. Never load generator answers.
const { optionLabels } = require('./common.cjs');

function answerFromDisplay(prompt, counts = {}) {
    if (prompt.includes('Who goes in the overlap?')) return 'Pupils who play both.';
    if (prompt.includes('What should Sam write first?')) {
        return `${prompt.match(/and (\d+) have both/)[1]} in the overlap.`;
    }
    if (prompt.includes('only on Nintendo Switch')) return 'Outside the circles, but inside the box.';
    if (prompt.includes('Which working gives how many use only Spotify?')) {
        const [, total, both] = prompt.match(/^(\d+) pupils.*?, and (\d+) of them/);
        return `${total} − ${both}`;
    }
    if (prompt.includes('Which working gives how many play neither?')) {
        const [, total, left, both, right] = prompt.match(/^(\d+) pupils were asked\. (\d+) .*?, (\d+) .*? and (\d+) /);
        return `${total} − ${left} − ${both} − ${right}`;
    }
    if (prompt.startsWith('The numbers 1 to')) {
        const [, end, parity, multiple] = prompt.match(/numbers 1 to (\d+).*?: (odd|even) numbers and multiples of (\d+)/);
        const matches = [];
        for (let number = 1; number <= Number(end); number++) {
            if (number % 2 === (parity === 'odd' ? 1 : 0) && number % Number(multiple) === 0) matches.push(number);
        }
        return matches.join(', ');
    }
    if (prompt.includes('Where does it go?')) {
        let left, right, first, second;
        if (prompt.startsWith('Films')) {
            const detail = prompt.slice(prompt.indexOf('One film'));
            left = detail.includes('is a comedy');
            right = detail.includes('and an action film') || detail.includes('is an action film');
            first = 'comedy'; second = 'action';
        } else if (prompt.startsWith('A shop')) {
            const detail = prompt.slice(prompt.indexOf('One pair'));
            left = detail.includes('is white'); right = detail.includes('and on sale');
            first = 'white'; second = 'sale';
        } else {
            const detail = prompt.slice(prompt.indexOf('One game'));
            left = detail.includes('is free'); right = detail.includes('you can play it online');
            first = 'free'; second = 'online';
        }
        return left && right ? 'In the overlap' : left ? `In the ${first} circle only`
            : right ? `In the ${second} circle only` : 'Outside both circles';
    }
    if (prompt.startsWith('How many')) {
        if (!Number.isFinite(counts.left)) throw new Error(`Missing diagram counts for ${prompt}`);
        return String(counts.left);
    }
    if (prompt.includes('were asked.')) {
        const [, total, left, both, right] = prompt.match(/^(\d+) pupils were asked\. (\d+) .*?, (\d+) .*? and (\d+) /);
        return String(Number(total) - Number(left) - Number(both) - Number(right));
    }
    const match = prompt.match(/^(\d+) pupils.*?, and (\d+) of them/);
    if (match) return String(Number(match[1]) - Number(match[2]));
    throw new Error(`No Venn diagrams solver for: ${prompt}`);
}

async function fillSlot(page, slot, digit) {
    if (!await slot.isEnabled() || (await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    await page.waitForTimeout(230);
    return true;
}

// The generic phone runner detects unchanged visible text across turns.
// Moving a clothing card changes its position, not its words, so finish the
// sort in one solver call rather than spending one runner turn on each card.
async function sortClothing(root) {
    const cards = root.locator('.venn-word-card');
    let changed = false;
    for (let action = 0; action < 48; action++) {
        const details = await cards.evaluateAll(nodes => nodes.map(node => ({
            label: [...node.children].map(span => span.textContent).join(' '),
            selected: node.getAttribute('aria-pressed') === 'true',
            part: ['left', 'both', 'right', 'outside'].find(part => node.parentElement.classList.contains(`venn-sort-part--${part}`))
        })));
        const expected = label => label.startsWith('black ') ? (label.endsWith('hoodie') ? 'both' : 'left')
            : label.endsWith('hoodie') ? 'right' : 'outside';
        const selected = details.findIndex(card => card.selected);
        if (selected >= 0) { await cards.nth(selected).click(); changed = true; continue; }
        const wrong = details.findIndex(card => card.part !== expected(card.label));
        if (wrong < 0) return changed;
        const card = details[wrong], target = expected(card.label);
        if (card.part) { await cards.nth(wrong).click(); changed = true; continue; }
        const occupants = details.map((entry, index) => ({ ...entry, index })).filter(entry => entry.part === target);
        if (occupants.length === 4) {
            const misplaced = occupants.find(entry => expected(entry.label) !== target);
            if (!misplaced) throw new Error('Full Venn part has no card that can move out.');
            await cards.nth(misplaced.index).click();
            changed = true; continue;
        }
        await cards.nth(wrong).click();
        // A placed card is also a destination; use it when it covers the part button.
        if (occupants.length) await cards.nth(occupants[0].index).click();
        else await root.getByRole('button', { name: { left: 'Black only', both: 'Both circles',
            right: 'Hoodies only', outside: 'Outside both circles' }[target], exact: true }).click();
        changed = true;
    }
    throw new Error('Venn clothing solver could not finish the sort.');
}

module.exports = async function solve(page) {
    const main = page.locator('.lesson-controls button.button--primary:visible');
    if (!await main.count() || (await main.innerText()).trim() !== 'Check') return false;
    const root = page.locator('.question-card:visible');
    const prompt = (await root.locator('.question-prompt').innerText()).replace(/\s+/g, ' ').trim();
    const cards = root.locator('.venn-word-card');
    if (await cards.count()) return sortClothing(root);
    if (prompt.startsWith('Tap the part for pupils')) {
        const left = root.getByRole('button', { name: 'PS5 only', exact: true });
        if (await left.getAttribute('aria-pressed') === 'true') return false;
        await left.click();
        return true;
    }
    const counts = await root.locator('.venn-picture .venn-count').evaluateAll(nodes => Object.fromEntries(nodes.map(node => [
        Number(node.getAttribute('y')) > 252 ? 'outside' : Number(node.getAttribute('x')) < 100 ? 'left'
            : Number(node.getAttribute('x')) < 200 ? 'both' : 'right', Number(node.textContent)
    ])));
    const gaps = root.locator('.venn-number-gap');
    if (await gaps.count()) {
        const facts = await root.locator('.venn-facts p').allTextContents();
        const values = facts.map(line => Number(line.match(/^\d+/)[0]));
        const totalInside = counts.left + counts.both + counts.right;
        const answers = facts.length ? { 'PS5 only': values[0] - values[2], 'Both circles': values[2], 'Xbox only': values[1] - values[2] }
            : { 'Outside both circles': Number(prompt.match(/^\d+/)[0]) - totalInside };
        let changed = false;
        for (const gap of await gaps.all()) {
            const label = await gap.getAttribute('aria-label');
            const answer = facts.length || label === 'Outside both circles' ? answers[label] : totalInside;
            if (!Number.isFinite(answer)) throw new Error(`Cannot solve Venn gap ${label}`);
            const slots = gap.locator('.digit-card-slot');
            const digits = String(answer).padStart(await slots.count(), '0');
            for (let digit = 0; digit < await slots.count(); digit++) {
                changed = await fillSlot(page, slots.nth(digit), digits[digit]) || changed;
            }
        }
        return changed;
    }
    const answer = answerFromDisplay(prompt, counts);
    const options = root.locator('.question-card-options button');
    const labels = await optionLabels(options);
    if (labels.length) {
        const index = labels.findIndex(label => label === answer);
        if (index < 0) throw new Error(`No correct choice for ${prompt}: ${answer}`);
        if (await options.nth(index).getAttribute('aria-pressed') === 'true') return false;
        await options.nth(index).click();
        return true;
    }
    const input = root.locator('input[type=text]');
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
module.exports.answerFromDisplay = answerFromDisplay;
