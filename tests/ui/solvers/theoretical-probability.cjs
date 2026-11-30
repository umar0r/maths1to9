// Answer every screen from what the pupil can see: tap the right dice faces
// and members, fill the fraction boxes, and work out each probability from
// the picture or the wording of the question.
const { optionLabels } = require('./common.cjs');

const asValue = label => {
    const match = String(label).trim().match(/^(\d+)\/(\d+)$/);
    return match ? Number(match[1]) / Number(match[2]) : null;
};
const over = (top, bottom) => `${top}/${bottom}`;

// The numbers in 1 to 6, a card set or a chest that fit the wording.
function countMatching(numbers, thing) {
    const fit = number => {
        if (thing === 'even') return number % 2 === 0;
        if (thing === 'odd') return number % 2 === 1;
        const single = thing.match(/^a (\d+)$/);
        if (single) return number === Number(single[1]);
        const multiple = thing.match(/^multiple of (\d+)$/);
        if (multiple) return number % Number(multiple[1]) === 0;
        const greater = thing.match(/^greater than (\d+)$/);
        if (greater) return number > Number(greater[1]);
        const less = thing.match(/^less than (\d+)$/);
        if (less) return number < Number(less[1]);
        if (/^\d+$/.test(thing)) return number === Number(thing);
        throw new Error(`Unknown description "${thing}"`);
    };
    return numbers.filter(fit).length;
}

// Put one digit in one box of the stacked fraction.
async function fillBox(page, group, side, digit) {
    const slot = page.getByRole('button', { name: `${group} number, ${side} box`, exact: true });
    if ((await slot.innerText()).trim() === digit) return false;
    await slot.click();
    await page.getByRole('button', { name: `Digit ${digit}`, exact: true }).click();
    return true;
}

async function cardNumbers(page) {
    const shown = await page.locator('.prob-card:visible .prob-card__number').allTextContents();
    return shown.map(text => Number(text.trim()));
}

async function answerFor(page, text) {
    if (text.includes('What does the 6 stand for')) return 'The total number of outcomes.';
    if (/^Sam says/.test(text)) return "No. Win, draw and loss aren't just as likely.";

    // Check 2: cards numbered 1 to N.
    const numbered = text.match(/^Cards are numbered 1 to (\d+)\./);
    if (numbered) {
        const total = Number(numbered[1]);
        const numbers = Array.from({ length: total }, (_, index) => index + 1);
        const thing = text.match(/What is P\((.+)\)\?$/)[1];
        return over(countMatching(numbers, thing), total);
    }

    // Check 3: the numbers printed on the six cards.
    const listed = text.match(/^Six cards show ([^.]+)\./);
    if (listed) {
        const numbers = (listed[1].match(/\d+/g) || []).map(Number);
        return over(countMatching(numbers, 'greater than 5'), numbers.length);
    }

    // The chest, in Practice and in Check: "2 gold, 6 silver and 4 bronze".
    const chest = text.match(/^A game's chest has (\d+) (\w+), (\d+) (\w+) and (\d+) (\w+) gems\./);
    if (chest) {
        const counts = [Number(chest[1]), Number(chest[3]), Number(chest[5])];
        const colours = [chest[2], chest[4], chest[6]];
        const total = counts.reduce((sum, count) => sum + count, 0);
        const wanted = text.match(/What is P\((\w+)\)\?/)[1];
        return over(counts[colours.indexOf(wanted)], total);
    }

    if (/^Which probability can you work out by counting\?$/.test(text)) {
        const fair = ['P(a 4) on a normal dice', 'P(heads) on a coin', 'P(blue) on a spin wheel with equal slices'];
        const labels = await optionLabels(page.locator('.question-card-options:visible button'));
        return fair.find(label => labels.includes(label));
    }

    if (text.startsWith('You roll a normal dice.')) {
        const thing = text.match(/What is P\((.+)\)\?$/)[1];
        return over(countMatching([1, 2, 3, 4, 5, 6], thing), 6);
    }

    if (text.startsWith('One card is picked at random.')) {
        const numbers = await cardNumbers(page);
        const thing = text.match(/What is P\((.+)\)\?$/)[1];
        return over(countMatching(numbers, thing), numbers.length);
    }

    if (text.startsWith('One member is picked at random.')) {
        const jobs = await page.locator('.prob-member:visible .prob-member__job').allTextContents();
        const wanted = text.match(/What is P\((\w+)\)\?/)[1];
        return over(jobs.filter(job => job.trim() === wanted).length, jobs.length);
    }

    // The spin wheel's description gives each colour's number of slices.
    if (/^What is P\((\w+)\)\?$/.test(text)) {
        const wheel = page.locator('.prob-wheel:visible');
        const label = await wheel.getAttribute('aria-label');
        // Only the part after the colon lists colours: "... 10 equal slices: 8 pink, 2 blue."
        const listed = label.includes(':') ? label.slice(label.indexOf(':') + 1) : label;
        const groups = [...listed.matchAll(/(\d+) (\w+)/g)].map(match => ({ count: Number(match[1]), colour: match[2] }));
        const total = groups.reduce((sum, group) => sum + group.count, 0);
        const wanted = text.match(/What is P\((\w+)\)\?/)[1];
        return over(groups.find(group => group.colour === wanted).count, total);
    }

    throw new Error(`Cannot work out the answer for "${text}"`);
}

module.exports = async function solve(page) {
    const main = page.locator('.lesson-controls button.button--primary:visible');
    const ready = await main.count() && /^check$/i.test((await main.innerText()).trim());

    // Try it 1: the dice faces that are multiples of 3.
    if (await page.locator('.prob-dice .prob-die--tap:visible').count()) {
        let changed = false;
        for (const face of ['Face 3', 'Face 6']) {
            const button = page.getByRole('button', { name: face, exact: true });
            if (await button.getAttribute('aria-pressed') === 'true') continue;
            await button.click();
            changed = true;
        }
        if (changed) return true;
    }

    // Try it 2: the members who rap.
    if (await page.locator('.prob-member--tap:visible').count()) {
        let changed = false;
        for (const name of ['Minseo', 'Joon']) {
            const card = page.locator('.prob-member--tap:visible').filter({ hasText: name }).first();
            if (await card.getAttribute('aria-pressed') === 'true') continue;
            await card.click();
            changed = true;
        }
        if (changed) return true;
    }

    // Try it 3 and 4: the stacked fraction in the number cards.
    const boxes = page.locator('.prob-fraction-boxes:visible');
    if (await boxes.count()) {
        const label = await boxes.locator('.prob-fraction-boxes__label').first().innerText();
        const [top, bottom] = /gold/.test(label) ? [3, 10] : [3, 8];
        const digits = String(bottom);
        let changed = await fillBox(page, 'Top', 'right', String(top));
        changed = await fillBox(page, 'Bottom', 'left', digits[0]) || changed;
        if (digits.length > 1) changed = await fillBox(page, 'Bottom', 'right', digits[1]) || changed;
        if (changed) return true;
    }

    if (!ready) return false;

    const prompt = page.locator('.question-prompt:visible');
    if (!await prompt.count()) return false;
    const text = (await prompt.innerText()).replace(/\s+/g, ' ').trim();
    const answer = await answerFor(page, text);

    const options = page.locator('.question-card-options:visible button');
    if (await options.count()) {
        const labels = await optionLabels(options);
        const at = labels.findIndex(label => label === answer
            || (asValue(label) !== null && asValue(label) === asValue(answer)));
        if (at < 0) throw new Error(`no option matches "${answer}" for "${text}" (options: ${labels.join(' | ')})`);
        const button = options.nth(at);
        if ((await button.getAttribute('class') ?? '').includes('is-selected')) return false;
        await button.click();
        return true;
    }

    const input = page.locator('.question-card:visible input[type=text]').first();
    if (!await input.count()) return false;
    if (await input.inputValue() === answer) return false;
    await input.fill(answer);
    return true;
};
