(() => {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function pupilTree() {
        return {
            id: 'pupils', label: 'Pupils', value: 40, children: [
                { id: 'year-10', label: 'Year 10', value: 20, children: [
                    { id: 'year-10-console', label: 'Console', value: 14 },
                    { id: 'year-10-pc', label: 'PC', value: 6 }
                ] },
                { id: 'year-11', label: 'Year 11', value: 20, children: [
                    { id: 'year-11-console', label: 'Console', value: 12 },
                    { id: 'year-11-pc', label: 'PC', value: 8 }
                ] }
            ]
        };
    }

    // Each leaf owns a row. Parents sit halfway between their outer children.
    // The columns use percentages, while boxes and labels keep readable sizes.
    function drawFreqTree(host, tree, options = {}) {
        const figure = element('div', '', 'freq-tree');
        figure.setAttribute('role', 'group');
        figure.setAttribute('aria-label', 'Frequency tree');
        const connections = document.createElementNS(SVG_NS, 'svg');
        connections.setAttribute('class', 'freq-tree-lines');
        connections.setAttribute('aria-hidden', 'true');
        figure.append(connections);
        const nodes = new Map();
        const boxes = new Map();
        const entries = [];
        const slots = [];
        let leaves = 0;
        let depth = 0;

        function place(node, level, parent, shaded, path) {
            const entry = { node, level, parent, id: node.id || path };
            entry.shaded = shaded || entry.id === options.shade;
            entries.push(entry);
            const children = (node.children || []).map((child, index) =>
                place(child, level + 1, entry, entry.shaded, `${path}-${index}`));
            entry.row = children.length ? (children[0].row + children.at(-1).row) / 2 : leaves++;
            depth = Math.max(depth, level);
            return entry;
        }
        place(tree, 0, null, false, 'root');
        figure.style.height = `${leaves * 80 + 24}px`;
        entries.forEach(entry => {
            const node = element('div', '', 'freq-tree-node');
            node.dataset.nodeId = entry.id;
            node.dataset.parentId = entry.parent?.id || '';
            const column = depth ? entry.level / depth : .5;
            node.style.left = `calc(${column * 100}% + ${32 - column * 64}px)`;
            node.style.top = `${44 + entry.row * 80}px`;
            const label = element('span', entry.node.label, 'freq-tree-label');
            const box = element(options.onTap ? 'button' : 'div', '', 'freq-tree-box');
            if (options.onTap) {
                box.type = 'button';
                box.setAttribute('aria-label', `${entry.parent ? entry.parent.node.label + ', ' : ''}${entry.node.label}: ${entry.node.value}`);
                box.setAttribute('aria-pressed', 'false');
                box.addEventListener('click', () => options.onTap(entry.id));
            }
            if (entry.shaded) box.classList.add('is-shaded');
            const value = element('span', entry.node.value === null ? '' : String(entry.node.value), 'freq-tree-value');
            if ((options.ring || []).includes(entry.id)) value.classList.add('is-ringed');
            if ((options.gaps || []).includes(entry.id)) {
                box.classList.add('freq-tree-gaps');
                (options.gapWidths?.[entry.id] === 1 ? ['right'] : ['left', 'right']).forEach(side => {
                    const button = element('button', '', 'digit-card-slot');
                    button.type = 'button';
                    button.setAttribute('aria-label', `${entry.parent ? entry.parent.node.label + ', ' : ''}${entry.node.label}, ${side} box`);
                    box.append(button);
                    slots.push({ id: `${entry.id}:${side}`, group: entry.id, element: button });
                });
            } else box.append(value);
            node.append(label, box);
            figure.append(node);
            nodes.set(entry.id, node);
            boxes.set(entry.id, box);
        });
        host.append(figure);

        function drawLines() {
            if (!figure.isConnected) { observer.disconnect(); return; }
            const origin = figure.getBoundingClientRect();
            if (!origin.width) return;
            connections.setAttribute('viewBox', `0 0 ${origin.width} ${origin.height}`);
            connections.replaceChildren();
            entries.filter(entry => entry.parent).forEach(entry => {
                const from = boxes.get(entry.parent.id).getBoundingClientRect();
                const to = boxes.get(entry.id).getBoundingClientRect();
                const line = document.createElementNS(SVG_NS, 'line');
                line.setAttribute('x1', from.right - origin.left);
                line.setAttribute('y1', from.top + from.height / 2 - origin.top);
                line.setAttribute('x2', to.left - origin.left);
                line.setAttribute('y2', to.top + to.height / 2 - origin.top);
                connections.append(line);
            });
        }
        const observer = new ResizeObserver(drawLines);
        observer.observe(figure);
        requestAnimationFrame(drawLines);
        document.fonts.ready.then(drawLines);
        return { figure, nodes, boxes, slots, dispose: () => observer.disconnect() };
    }

    // Place value's thin curved arrow and open head, aimed at a measured box.
    function treeNote(host, view, text, targetId, side) {
        host.classList.add('freq-tree-annotation', `freq-tree-annotation--${side}`);
        const note = element('span', text, 'freq-tree-note');
        const arrow = document.createElementNS(SVG_NS, 'svg');
        arrow.setAttribute('class', 'freq-tree-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        host.append(note, arrow);
        function draw() {
            if (!host.isConnected) { observer.disconnect(); return; }
            const origin = host.getBoundingClientRect();
            if (!origin.width) return;
            const label = note.getBoundingClientRect();
            const box = view.boxes.get(targetId).getBoundingClientRect();
            const sx = label.right - origin.left + 5;
            const sy = label.top + label.height / 2 - origin.top;
            let line;
            let head;
            if (side === 'top') {
                const tx = box.left - origin.left - 3;
                const ty = box.top + box.height / 2 - origin.top;
                line = `M ${sx} ${sy} C ${sx + 12} ${sy + 12}, ${tx - 24} ${ty - 12}, ${tx} ${ty}`;
                head = `M ${tx - 8} ${ty - 7} L ${tx} ${ty} L ${tx - 10} ${ty + 3}`;
            } else {
                const tx = box.left + box.width / 2 - origin.left;
                const ty = box.bottom - origin.top + 3;
                line = `M ${sx} ${sy} C ${sx + 28} ${sy}, ${tx - 5} ${sy + 5}, ${tx} ${ty}`;
                head = `M ${tx - 6} ${ty + 8} L ${tx} ${ty} L ${tx + 4} ${ty + 9}`;
            }
            arrow.setAttribute('viewBox', `0 0 ${origin.width} ${origin.height}`);
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', `${line} ${head}`);
            arrow.replaceChildren(path);
        }
        const observer = new ResizeObserver(draw);
        observer.observe(host);
        requestAnimationFrame(draw);
        document.fonts.ready.then(draw);
        return () => observer.disconnect();
    }

    const tryTitles = [
        'Fill in the top box.',
        'Fill in the empty boxes.',
        "Tap the boxes you'd add to find how many pupils were late.",
        'A bus pupil is picked. Use the number cards to write the chance they were late.'
    ];

    function travelTree() {
        return { id: 'pupils', label: 'Pupils', value: 60, children: [
            { id: 'walk', label: 'Walk', value: 25, children: [
                { id: 'walk-time', label: 'On time', value: 21 },
                { id: 'walk-late', label: 'Late', value: 4 }
            ] },
            { id: 'bus', label: 'Bus', value: 35, children: [
                { id: 'bus-time', label: 'On time', value: 26 },
                { id: 'bus-late', label: 'Late', value: 9 }
            ] }
        ] };
    }

    function boxNumber(value, group) {
        const text = `${value?.digits?.[`${group}:left`] ?? ''}${value?.digits?.[`${group}:right`] ?? ''}`;
        return text === '' ? null : Number(text);
    }

    function fractionBoxes(host, { value = null, editable = true, onChange = () => {} } = {}) {
        const wrap = element('div', '', 'prob-fraction-boxes');
        const stack = element('div', '', 'prob-fraction-boxes__stack');
        const slots = [];
        [['top', 'Top'], ['bottom', 'Bottom']].forEach(([group, label]) => {
            const row = element('div', '', `prob-fraction-box${group === 'bottom' ? ' prob-fraction-box--bottom' : ''}`);
            ['left', 'right'].forEach(side => {
                const button = element('button', '', 'digit-card-slot');
                button.type = 'button';
                button.setAttribute('aria-label', `${label} number, ${side} box`);
                row.append(button);
                slots.push({ id: `${group}:${side}`, group, element: button });
            });
            stack.append(row);
        });
        wrap.append(stack);
        host.append(wrap);
        const view = window.Maths1to9DigitCards.create(wrap, {
            slots, groups: { top: { advance: 'right', wrap: false, next: 'bottom' }, bottom: { advance: 'right', wrap: false } },
            active: 'top:left', value, editable, onChange
        });
        return { wrap, view, slots };
    }

    function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
    function rational(text) {
        const raw = String(text).trim();
        if (raw.endsWith('%')) {
            const parsed = rational(raw.slice(0, -1));
            return parsed ? [parsed[0], parsed[1] * 100] : null;
        }
        const parts = raw.split('/');
        if (parts.length > 2 || parts.some(part => !/^-?\d+(\.\d+)?$/.test(part))) return null;
        const pairs = parts.map(part => [Number(part.replace('.', '')), 10 ** ((part.split('.')[1] || '').length)]);
        const [a, b] = pairs[0], [c, d] = pairs[1] || [1, 1];
        return c === 0 ? null : [a * d, b * c];
    }
    function sameFraction(a, b) {
        const left = rational(a), right = rational(b);
        return Boolean(left && right && left[0] * right[1] === right[0] * left[1]);
    }

    const gapAnswers = [{ pupils: 60 }, { bus: 35, 'walk-late': 4, 'bus-time': 26 }];
    function markGaps(index, value) {
        const answers = gapAnswers[index];
        const lockedGroups = Object.keys(answers).filter(id => boxNumber(value, id) === answers[id]);
        const correct = lockedGroups.length === Object.keys(answers).length;
        const marks = {};
        Object.keys(answers).forEach(id => ['left', 'right'].forEach(side => {
            if (value?.digits?.[`${id}:${side}`] !== undefined) marks[`${id}:${side}`] = lockedGroups.includes(id) ? 'right' : 'wrong';
        }));
        const feedback = correct ? (index === 0 ? 'Yes. 25 + 35 = 60.' : 'Yes. 60 − 25 = 35, 25 − 21 = 4 and 35 − 9 = 26.')
            : index === 1 ? 'Take away: the box it came from, minus the box next to it.'
            : boxNumber(value, 'pupils') === 10 ? 'The two boxes add up to the one they came from. 25 + 35.' : 'Add the two boxes underneath.';
        return { correct, feedback, value: { ...value, digits: { ...value?.digits }, marks, lockedGroups } };
    }
    const lateIds = ['walk-late', 'bus-late'];
    function markLate(value) {
        const selected = [...new Set(value?.selected || [])];
        const removed = selected.filter(id => !lateIds.includes(id));
        const kept = selected.filter(id => lateIds.includes(id));
        const correct = removed.length === 0 && kept.length === 2;
        return { correct, feedback: correct ? 'Yes. 4 + 9 = 13 late pupils out of 60, so P(late) = 13/60.'
            : removed.length ? 'Only tap the boxes that say Late.' : 'Pupils who walk can be late too. Find both Late boxes.',
            value: { selected: kept, removed } };
    }
    function markFraction(value) {
        const text = `${boxNumber(value, 'top')}/${boxNumber(value, 'bottom')}`;
        const correct = sameFraction(text, '9/35');
        const feedback = correct ? 'Yes. 9 of the 35 bus pupils were late.'
            : sameFraction(text, '9/60') ? "You're only picking from bus pupils, so the bottom number is 35."
            : sameFraction(text, '13/60') ? "That's all the late pupils. Only count the bus ones."
            : 'Put the late bus pupils over all the bus pupils.';
        const marks = Object.fromEntries(Object.keys(value?.digits || {}).map(id => [id, correct ? 'right' : 'wrong']));
        return { correct, feedback, value: { ...value, digits: { ...value?.digits }, marks } };
    }

    function guidedWidget(index) {
        if (index < 2) return {
            keepValueOnRetry: true,
            isEmpty(value) {
                return Object.entries(gapAnswers[index]).some(([id, answer]) =>
                    (answer < 10 ? ['right'] : ['left', 'right']).some(side => value?.digits?.[`${id}:${side}`] === undefined));
            },
            mark: value => markGaps(index, value),
            answerText: value => Object.keys(gapAnswers[index]).map(id => boxNumber(value, id)).join(', '),
            render(host, options) {
                const tree = travelTree();
                if (index === 0) tree.children.forEach(child => { delete child.children; });
                const picture = element('div', '', 'freq-tree-picture');
                host.append(picture);
                const built = drawFreqTree(picture, tree, { gaps: Object.keys(gapAnswers[index]), gapWidths: { 'walk-late': 1 } });
                const groups = Object.keys(gapAnswers[index]);
                const slots = built.slots.map(slot => ({ ...slot, allowed: value => !value?.lockedGroups?.includes(slot.group) }));
                const view = window.Maths1to9DigitCards.create(host, {
                    ...options, slots, active: `${groups[0]}:left`,
                    groups: Object.fromEntries(groups.map((id, i) => [id, { advance: 'right', wrap: false, next: groups[i + 1] }]))
                });
                return { update: next => view.update(next), focus: () => view.focus(),
                    destroy() { view.destroy(); built.dispose(); } };
            }
        };
        if (index === 2) return {
            keepValueOnRetry: true,
            isEmpty: value => !value?.selected?.length,
            mark: markLate,
            answerText: value => (value?.selected || []).join(', '),
            render(host, { value, editable, onChange }) {
                let current = value || { selected: [] }, canEdit = editable;
                let timer;
                const picture = element('div', '', 'freq-tree-picture');
                host.append(picture);
                const view = drawFreqTree(picture, travelTree(), { onTap(id) {
                    if (!canEdit) return;
                    const selected = current.selected || [];
                    current = { selected: selected.includes(id) ? selected.filter(key => key !== id) : [...selected, id] };
                    paint('answer');
                    onChange(current);
                } });
                function paint(phase) {
                    view.boxes.forEach((box, id) => {
                        box.disabled = !canEdit;
                        box.setAttribute('aria-pressed', String(current.selected?.includes(id) || false));
                        const number = box.querySelector('.freq-tree-value');
                        number.classList.toggle('is-ringed', current.selected?.includes(id) || false);
                        number.classList.toggle('is-correct-ring', phase === 'correct' && current.selected?.includes(id));
                        box.classList.toggle('is-wrong-flash', phase === 'wrong' && current.removed?.includes(id));
                    });
                }
                return {
                    update(next) {
                        clearTimeout(timer);
                        current = next.value || { selected: [] };
                        canEdit = next.editable;
                        paint(next.phase);
                        timer = setTimeout(() => view.boxes.forEach(box => box.classList.remove('is-wrong-flash')), 650);
                    },
                    focus() { [...view.boxes.values()].find(box => !box.disabled)?.focus(); },
                    destroy() { clearTimeout(timer); view.dispose(); }
                };
            }
        };
        return {
            keepValueOnRetry: true,
            isEmpty: value => boxNumber(value, 'top') === null || boxNumber(value, 'bottom') === null,
            mark: markFraction,
            answerText: value => `${boxNumber(value, 'top')}/${boxNumber(value, 'bottom')}`,
            render(host, options) {
                const picture = element('div', '', 'freq-tree-picture');
                host.append(picture);
                const tree = drawFreqTree(picture, travelTree(), { shade: 'bus' });
                const built = fractionBoxes(host, options);
                return { update: next => built.view.update(next), focus: () => built.view.focus(),
                    destroy() { built.view.destroy(); tree.dispose(); } };
            }
        };
    }

    const practiceOrder = ['tree-gap', 'count-not-prob', 'whole-prob', 'across', 'branch-prob', 'tree-gap', 'most-common', 'branch-prob', 'fraction-split', 'whole-prob'];
    const labelSets = [
        { root: 'Visitors', unit: 'visitor', branches: ['Adult', 'Child'], groups: ['adult visitors', 'child visitors'], split: 'are adults or children', last: ['Tour', 'No tour'], descriptions: ['on a tour', 'not on a tour'] },
        { root: 'Orders', unit: 'order', branches: ['Small', 'Large'], groups: ['small orders', 'large orders'], split: 'are small or large', last: ['Collected', 'Delivered'], descriptions: ['collected', 'delivered'] },
        { root: 'Parcels', unit: 'parcel', branches: ['Van', 'Bike'], groups: ['van parcels', 'bike parcels'], split: 'go by van or by bike', last: ['Fragile', 'Not fragile'], descriptions: ['fragile', 'not fragile'] },
        { root: 'Pupils', unit: 'pupil', branches: ['Walk', 'Bus'], groups: ['pupils who walk', 'bus pupils'], split: 'walk or take the bus', last: ['On time', 'Late'], descriptions: ['on time', 'late'] }
    ];
    function pickPractice(random, shared) {
        const previous = new Map();
        const repeatedTypes = new Set(['tree-gap', 'whole-prob', 'branch-prob']);
        return practiceOrder.map((type, index) => {
            const item = { type, choice: [1, 2, 4, 6, 7].includes(index), seed: shared.randomInt(0, 4294967295, random) };
            if (repeatedTypes.has(type)) {
                const earlier = previous.get(type);
                const labels = labelSets.map((_, i) => i).filter(i => i !== earlier?.labelIndex);
                item.labelIndex = labels[shared.randomInt(0, labels.length - 1, random)];
                const total = shared.randomInt(40, earlier ? 199 : 200, random);
                item.total = earlier && total >= earlier.total ? total + 1 : total;
                previous.set(type, item);
            }
            return item;
        });
    }
    function simplest(feedback, top, bottom) {
        const common = gcd(top, bottom);
        return feedback + (common > 1 ? ` In its simplest form that's ${top / common}/${bottom / common}.` : '');
    }
    function makeTree(labels, n, branch, a, b) {
        return { id: 'root', label: labels.root, value: n, children: [branch, n - branch].map((total, i) => ({
            id: `branch-${i}`, label: labels.branches[i], value: total, children: [
                { id: `leaf-${i}-0`, label: labels.last[0], value: i ? b : a },
                { id: `leaf-${i}-1`, label: labels.last[1], value: total - (i ? b : a) }
            ]
        })) };
    }
    function walkTree(tree, visit) {
        visit(tree);
        (tree.children || []).forEach(child => walkTree(child, visit));
    }
    function practiceData(item, random, shared) {
        const int = (min, max) => shared.randomInt(min, max, random);
        const pick = values => values[int(0, values.length - 1)];
        for (let attempt = 0; attempt < 1000; attempt++) {
            // Keep the planned labels and total even if a retry consumes more
            // random values, or the engine changes a seed used in an earlier set.
            const labels = item.labelIndex === undefined ? pick(labelSets) : labelSets[item.labelIndex];
            const n = item.total ?? int(40, 200), branch = int(6, n - 6);
            const a = int(3, branch - 3), b = int(3, n - branch - 3);
            const data = { type: item.type, choice: item.choice, labels, n, branch, a, b, rules: [] };
            data.tree = makeTree(labels, n, branch, a, b);
            const rule = (value, feedback) => data.rules.push({ value: String(value), feedback });
            if (item.type === 'tree-gap') {
                data.gap = pick(['root', 'branch-0', 'branch-1', 'leaf-0-0', 'leaf-0-1', 'leaf-1-0', 'leaf-1-1']);
                const branchIndex = data.gap.includes('-1') && data.gap.startsWith('branch') ? 1
                    : data.gap.startsWith('leaf') ? Number(data.gap.split('-')[1]) : 0;
                const parent = data.tree.children[branchIndex];
                const leafIndex = data.gap.startsWith('leaf') ? Number(data.gap.split('-')[2]) : 0;
                data.operation = data.gap === 'root' || data.gap.startsWith('branch') && random() < .5 ? 'add' : 'subtract';
                const left = data.gap === 'root' ? branch : data.operation === 'add' ? parent.children[0].value : data.gap.startsWith('branch') ? n : parent.value;
                const right = data.gap === 'root' ? n - branch : data.operation === 'add' ? parent.children[1].value
                    : data.gap.startsWith('branch') ? data.tree.children[1 - branchIndex].value : parent.children[1 - leafIndex].value;
                data.left = left; data.right = right;
                data.answer = String(data.operation === 'add' ? left + right : left - right);
                data.prompt = 'What number goes where the ? is?';
                data.feedback = `Yes. ${left} ${data.operation === 'add' ? '+' : '−'} ${right} = ${data.answer}.`;
                rule(data.operation === 'add' ? Math.abs(left - right) : left + right, data.operation === 'add' ? 'Add the two boxes underneath.' : 'Take away: the box it came from, minus the box next to it.');
                data.fallback = 'The two boxes on each split add up to the box they came from.';
                data.figureTree = JSON.parse(JSON.stringify(data.tree));
                walkTree(data.figureTree, node => {
                    if (node.id === data.gap) node.value = '?';
                    else if (data.gap.startsWith('branch')) {
                        if (data.operation === 'add' && (node.id === 'root' || node.id === `branch-${1 - branchIndex}`)) node.value = null;
                        if (data.operation === 'subtract' && node.id.startsWith(`leaf-${branchIndex}-`)) node.value = null;
                    }
                });
            } else if (item.type === 'count-not-prob') {
                data.count = int(3, n - 3);
                if (data.count * 2 === n) continue;
                data.prompt = `A frequency tree records ${n} visitors. ${data.count} arrive before noon. What goes in the before-noon box?`;
                data.answer = String(data.count);
                data.feedback = 'Yes. A frequency tree shows how many.';
                rule(`${data.count}/${n}`, 'A frequency tree shows how many, not a probability.');
                const rounded = Number((data.count / n).toFixed(3));
                const exact = rounded * n === data.count;
                rule(exact ? String(rounded) : `${(data.count / n * 100).toFixed(1)}%`, 'A frequency tree shows how many, not a probability.');
                rule(n - data.count, "That's the visitors after noon.");
                data.tree = { id: 'root', label: 'Visitors', value: n, children: [
                    { id: 'before', label: 'Before noon', value: data.count }, { id: 'after', label: 'After noon', value: n - data.count }
                ] };
                data.figureTree = JSON.parse(JSON.stringify(data.tree));
                data.figureTree.children[0].value = '?';
            } else if (item.type === 'whole-prob' || item.type === 'branch-prob') {
                data.last = int(0, 1); data.side = int(0, 1);
                const one = data.tree.children[0].children[data.last].value;
                const two = data.tree.children[1].children[data.last].value;
                const total = data.tree.children[data.side].value;
                const count = data.tree.children[data.side].children[data.last].value;
                const name = labels.descriptions[data.last];
                if (item.type === 'whole-prob') {
                    if (one + two >= Math.min(branch, n - branch)) continue;
                    data.answer = `${one + two}/${n}`;
                    data.prompt = `One ${labels.unit} is picked at random. What's the probability it's ${name}?`;
                    data.feedback = simplest(`Yes. ${one} + ${two} = ${one + two}, out of ${n}.`, one + two, n);
                    rule(`${one}/${n}`, `Add the ${labels.last[data.last]} boxes from both branches.`);
                    rule(`${one + two}/${total}`, `You're picking from everyone, so the bottom number is ${n}.`);
                    rule(one + two, `That's how many. Put it over ${n}.`);
                    data.fallback = `Add the ${labels.last[data.last]} boxes, then put them over ${n}.`;
                } else {
                    if (count >= total - count) continue;
                    data.answer = `${count}/${total}`;
                    data.prompt = `One is picked from the ${labels.groups[data.side]} only. What's the probability it's ${name}?`;
                    data.feedback = simplest(`Yes. ${count} of the ${total} ${labels.groups[data.side]} are ${name}.`, count, total);
                    rule(`${count}/${n}`, `You're only picking from ${labels.groups[data.side]}, so the bottom number is ${total}.`);
                    rule(`${total}/${n}`, `That's the chance of picking ${labels.groups[data.side]}, not of being ${name}.`);
                    rule(`${count}/${total - count}`, `Put it over all ${total} ${labels.groups[data.side]}, not just the ones that aren't ${name}.`);
                }
                data.fractions = true;
            } else if (item.type === 'across') {
                data.totalSelected = a + b;
                const selectedGroup = labels.root === 'Visitors' ? 'visitors on a tour' : labels.root === 'Pupils' ? 'pupils who were on time' : `${labels.descriptions[0]} ${labels.root.toLowerCase()}`;
                data.prompt = `${n} ${labels.root.toLowerCase()} ${labels.split}. ${a + b} are ${labels.descriptions[0]}. ${a} of the ${labels.groups[0]} are ${labels.descriptions[0]}. How many ${labels.groups[1]} are ${labels.descriptions[0]}?`;
                data.answer = String(b);
                data.feedback = `Yes. ${a + b} − ${a} = ${b}.`;
                rule(a + b + a, `Take away: ${a + b} − ${a}.`);
                rule(a + b, `That's all the ${selectedGroup}. Take away the ${labels.branches[0].toLowerCase()} ones.`);
                data.fallback = labels.root === 'Visitors' || labels.root === 'Pupils' ? `Take the ${labels.branches[0].toLowerCase()} ones away from all the ${selectedGroup}.` : `Take the ${labels.branches[0].toLowerCase()} ones away from all the ${labels.descriptions[0]} ones.`;
                data.figureTree = JSON.parse(JSON.stringify(data.tree));
                data.figureTree.children.forEach(child => { child.children[0].value = '?'; });
            } else if (item.type === 'most-common') {
                data.jobs = ['repair', 'install', 'inspect'];
                data.teams = [Array.from({ length: 3 }, () => int(3, 28)), Array.from({ length: 3 }, () => int(3, 28))];
                const sums = data.jobs.map((_, i) => data.teams[0][i] + data.teams[1][i]);
                const sorted = [...sums].sort((x, y) => y - x);
                const best = sums.indexOf(sorted[0]);
                const largest = Math.max(...data.teams.flat());
                const singleJobs = data.jobs.filter((_, i) => data.teams.some(team => team[i] === largest));
                if (new Set(sums).size !== 3 || sorted[0] - sorted[1] < 2 || singleJobs.includes(data.jobs[best])) continue;
                data.best = best;
                data.prompt = `Two teams record their jobs. Team A: repair ${data.teams[0][0]}, install ${data.teams[0][1]}, inspect ${data.teams[0][2]}. Team B: repair ${data.teams[1][0]}, install ${data.teams[1][1]}, inspect ${data.teams[1][2]}. Which job is most common overall?`;
                const jobTitles = ['Repair', 'Install', 'Inspect'];
                data.answer = `${jobTitles[best]}: ${sums[best]} jobs`;
                data.feedback = `Yes. ${data.teams[0][best]} + ${data.teams[1][best]} = ${sums[best]}, more than the others.`;
                data.jobs.forEach((job, i) => {
                    if (i !== best) rule(`${jobTitles[i]}: ${sums[i]} jobs`, `${jobTitles[i]} is ${data.teams[0][i]} + ${data.teams[1][i]} = ${sums[i]}. Add both teams for every job.`);
                });
                rule("They're all the same", 'Add both teams for every job, then compare.');
                data.tree = { id: 'root', label: 'Jobs', value: sums.reduce((x, y) => x + y), children: data.teams.map((team, i) => ({
                    id: `team-${i}`, label: `Team ${i ? 'B' : 'A'}`, value: team.reduce((x, y) => x + y), children: team.map((count, j) => ({ id: `job-${i}-${j}`, label: data.jobs[j], value: count }))
                })) };
                data.n = data.tree.value;
                if (data.n < 40 || data.n > 200) continue;
            } else if (item.type === 'fraction-split') {
                data.q = pick([4, 5, 8, 10]); data.p = int(1, data.q - 1);
                data.n = int(Math.ceil(40 / data.q), Math.floor(200 / data.q)) * data.q;
                const collected = data.n * data.p / data.q;
                data.answer = String(data.n - collected);
                data.prompt = `A tree records ${data.n} orders. ${data.p}/${data.q} are collected from the shop. The rest are delivered. How many are delivered?`;
                data.feedback = `Yes. ${data.p}/${data.q} of ${data.n} is ${collected}, and ${data.n} − ${collected} = ${data.answer}.`;
                rule(collected, `That's how many are collected. Take it away from ${data.n}.`);
                data.fallback = `Work out ${data.p}/${data.q} of ${data.n}, then take it away from ${data.n}.`;
                data.tree = { id: 'root', label: 'Orders', value: data.n, children: [
                    { id: 'collected', label: 'Collected', value: collected }, { id: 'delivered', label: 'Delivered', value: data.n - collected }
                ] };
                data.figureTree = JSON.parse(JSON.stringify(data.tree));
                data.figureTree.children.forEach(child => { child.value = '?'; });
            } else throw new Error(`Unknown frequency tree type: ${item.type}`);
            const candidates = [data.answer, ...data.rules.map(rule => rule.value)];
            if (candidates.some((value, i) => candidates.slice(0, i).some(other => value === other || sameFraction(value, other)))) continue;
            if (data.choice) data.options = shared.shuffle([
                { label: data.answer, correct: true, feedback: data.feedback },
                ...data.rules.map(({ value, feedback }) => ({ label: value, correct: false, feedback }))
            ], random);
            return data;
        }
        throw new Error(`Could not make distinct answers for ${item.type}.`);
    }
    function markPractice(data, value) {
        const matches = (a, b) => a === b || sameFraction(a, b);
        const correct = matches(String(value), data.answer);
        return { correct, feedback: correct ? data.feedback : data.rules.find(rule => matches(String(value), rule.value))?.feedback || data.fallback };
    }
    function practiceQuestion(data) {
        const config = { questionType: data.type, prompt: data.prompt,
            figure(host) {
                const picture = element('div', '', 'freq-tree-picture');
                host.append(picture);
                drawFreqTree(picture, data.figureTree || data.tree);
            }
        };
        return data.choice ? { ...config, input: 'choice', options: data.options }
            : { ...config, input: 'number', fractions: Boolean(data.fractions), answer: data.answer,
                feedback: data.feedback, rules: data.rules, fallback: data.fallback };
    }

    function checkTree() {
        return { id: 'pupils', label: 'Pupils', value: 80, children: [
            { id: 'year-10', label: 'Year 10', value: 45, children: [
                { id: 'year-10-club', label: 'Club', value: 18 },
                { id: 'year-10-no-club', label: 'No club', value: 27 }
            ] },
            { id: 'year-11', label: 'Year 11', value: 35, children: [
                { id: 'year-11-club', label: 'Club', value: 13 },
                { id: 'year-11-no-club', label: 'No club', value: 22 }
            ] }
        ] };
    }

    const helpers = { element, fractionHtml, pupilTree, drawFreqTree, treeNote,
        travelTree, fractionBoxes, boxNumber, sameFraction, tryTitles, gapAnswers,
        markGaps, markLate, markFraction, guidedWidget,
        checkTree, labelSets, practiceOrder, pickPractice, practiceData, practiceQuestion, markPractice };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else window.FrequencyTrees = helpers;
})();
