// Read only the displayed question, labels and tree counts. No generator answers.
const { optionLabels } = require('./common.cjs');
const number = text => {
    const raw = String(text).trim();
    if (raw.endsWith('%')) return Number(raw.slice(0, -1)) / 100;
    const [a, b = 1] = raw.split('/').map(Number);
    return a / b;
};
function completeTree(nodes) {
    const values = Object.fromEntries(nodes.map(node => [node.id, node.value]));
    for (let pass = 0; pass < nodes.length; pass++) {
        for (const parent of nodes) {
            const children = nodes.filter(node => node.parent === parent.id);
            if (!children.length) continue;
            const missing = children.filter(node => values[node.id] === null);
            const sum = children.reduce((total, node) => total + (values[node.id] || 0), 0);
            if (!missing.length) values[parent.id] = sum;
            else if (missing.length === 1 && values[parent.id] !== null) values[missing[0].id] = values[parent.id] - sum;
        }
    }
    return values;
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
    const nodes = await page.locator('.freq-tree:visible .freq-tree-node').evaluateAll(nodes => nodes.map(node => {
        const text = node.querySelector('.freq-tree-value')?.textContent.trim();
        return { id: node.dataset.nodeId, parent: node.dataset.parentId,
            question: text === '?', label: node.querySelector('.freq-tree-label').textContent.trim(), value: text && text !== '?' ? Number(text) : null };
    }));
    const values = completeTree(nodes);
    const gaps = page.locator('.freq-tree-gaps:visible');
    if (await gaps.count()) {
        let changed = false;
        for (const box of await gaps.all()) {
            const id = await box.locator('..').getAttribute('data-node-id');
            const slots = box.locator('.digit-card-slot');
            const digits = String(values[id]).padStart(await slots.count(), '0');
            for (let i = 0; i < await slots.count(); i++) changed = await fillSlot(page, slots.nth(i), digits[i]) || changed;
        }
        return changed;
    }
    const picks = page.locator('button.freq-tree-box:visible');
    if (await picks.count()) {
        let changed = false;
        for (const node of nodes.filter(node => node.label === 'Late')) {
            const box = page.locator(`.freq-tree:visible [data-node-id="${node.id}"] button.freq-tree-box`);
            if (await box.getAttribute('aria-pressed') !== 'true') { await box.click(); changed = true; }
        }
        return changed;
    }
    const fraction = page.locator('.prob-fraction-boxes:visible');
    if (await fraction.count()) {
        const bus = nodes.find(node => node.label === 'Bus');
        const late = nodes.find(node => node.parent === bus.id && node.label === 'Late');
        let changed = false;
        for (const [name, value] of [['Top', values[late.id]], ['Bottom', values[bus.id]]]) {
            const digits = String(value).padStart(2, '0');
            for (const [i, side] of ['left', 'right'].entries()) changed = await fillSlot(page, page.getByRole('button', { name: `${name} number, ${side} box`, exact: true }), digits[i]) || changed;
        }
        return changed;
    }
    const prompt = (await page.locator('.question-prompt:visible').innerText()).replace(/\s+/g, ' ').trim();
    const nums = (prompt.match(/\d+/g) || []).map(Number);
    let answer;
    if (prompt.startsWith('What does each box')) answer = 'How many are in that group.';
    else if (prompt.startsWith('A box shows')) answer = '20 + 30 = 50, not 45. The two boxes must add up to 45.';
    else if (prompt.startsWith('A library')) answer = String(nums[0] - nums[1]);
    else if (prompt.includes('before-noon box')) answer = String(nums[1]);
    else if (prompt.startsWith('What number goes')) answer = String(values[nodes.find(node => node.question).id]);
    else if (prompt.startsWith('Two teams')) {
        const sums = [0, 1, 2].map(i => nums[i] + nums[i + 3]);
        const best = sums.indexOf(Math.max(...sums));
        answer = `${['repair', 'install', 'inspect'][best]}: ${sums[best]} jobs`;
    } else if (prompt.startsWith('A tree records')) answer = String(nums[0] - nums[0] * nums[1] / nums[2]);
    else if (prompt.startsWith('One ') || prompt.startsWith('A pupil is picked')) {
        const roots = nodes.filter(node => !node.parent);
        const root = roots[0];
        const leaves = nodes.filter(node => node.parent && !nodes.some(child => child.parent === node.id));
        let matching;
        if (prompt.includes('club')) matching = leaves.filter(node => node.label === 'Club');
        else {
            const phrase = prompt.split("probability it's ")[1].replace(/\?$/, '');
            const name = ({ 'on a tour': 'Tour', 'not on a tour': 'No tour', 'on time': 'On time', late: 'Late', fragile: 'Fragile', 'not fragile': 'Not fragile', collected: 'Collected', delivered: 'Delivered' })[phrase];
            matching = leaves.filter(node => node.label === name);
        }
        let bottom = values[root.id];
        if (prompt.includes(' only.')) {
            const branch = nodes.find(node => node.parent === root.id && (prompt.toLowerCase().includes(node.label.toLowerCase()) || node.label === 'Walk' && prompt.includes('who walk')));
            matching = matching.filter(node => node.parent === branch.id);
            bottom = values[branch.id];
        }
        answer = `${matching.reduce((sum, node) => sum + values[node.id], 0)}/${bottom}`;
    } else {
        // Across question: total in the last category minus those in branch one.
        answer = String(nums[1] - nums[2]);
    }
    const options = page.locator('.question-card-options:visible button');
    const labels = await optionLabels(options);
    if (labels.length) {
        const index = labels.findIndex(label => label === answer || Number.isFinite(number(label)) && number(label) === number(answer));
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
module.exports.completeTree = completeTree;
