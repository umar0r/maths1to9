(() => {
    'use strict';

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    function textLatex(text) {
        const escaped = text.replace(/[\\{}$&#_%^~]/g, character => ({
            '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '$': '\\$',
            '&': '\\&', '#': '\\#', '_': '\\_', '%': '\\%', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}'
        })[character]);
        // Each word can wrap, including feedback on a narrow phone screen.
        return escaped.split(/(\s+)/).filter(Boolean).map(part => /\s/.test(part)
            ? '\\ \\allowbreak ' : `\\text{${part}}`).join('');
    }

    function mathsParts(text) {
        const atom = '(?:(?:\\d+ )?\\d+/\\d+|\\d+(?:\\.\\d+)?)';
        const maths = new RegExp(`${atom}(?:\\s*[×÷=+−-]\\s*${atom})+(?:\\s+remainder\\s+\\d+)?(?:\\s*=)?|(?:\\d+ )?\\d+/\\d+|${atom}\\s*=`, 'g');
        const parts = [];
        let offset = 0;
        for (const match of text.matchAll(maths)) {
            if (match.index > offset) parts.push({ text: text.slice(offset, match.index) });
            // \dfrac keeps the digits the size of the words; \frac shrinks them to 70%.
            const latex = match[0].replace(/(?:(\d+) )?(\d+)\/(\d+)/g,
                (_, whole, top, bottom) => `${whole || ''}\\dfrac{${top}}{${bottom}}`)
                .replace(/×/g, '\\times ').replace(/÷/g, '\\div ').replace(/−/g, '-')
                .replace(/remainder/g, '\\text{ remainder }');
            parts.push({ latex, source: match[0] });
            offset = match.index + match[0].length;
        }
        if (offset < text.length) parts.push({ text: text.slice(offset) });
        return parts;
    }

    function engineText(text) {
        if (typeof text !== 'string') return text;
        const parts = mathsParts(text);
        return parts.some(part => part.latex) ? {
            latex: parts.map(part => part.latex || textLatex(part.text)).join('')
        } : text;
    }

    function renderMath(node, latex, source = latex) {
        node.replaceChildren();
        node.setAttribute('role', 'img');
        node.setAttribute('aria-label', source);
        const output = document.createElement('span');
        output.setAttribute('aria-hidden', 'true');
        node.append(output);
        window.katex.render(latex, output, {
            throwOnError: false,
            // Only our fixed top/bottom number classes need this command.
            trust: context => context.command === '\\htmlClass'
        });
    }

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.className = className;
        for (const part of mathsParts(String(text))) {
            if (part.latex) {
                const maths = document.createElement('span');
                renderMath(maths, part.latex, part.source);
                node.append(maths);
            } else node.append(document.createTextNode(part.text));
        }
        return node;
    }

    function svgNode(tag, attributes = {}) {
        const node = document.createElementNS(SVG_NAMESPACE, tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
        return node;
    }

    function pictureSvg(width, height, label, className = '') {
        return svgNode('svg', {
            viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label,
            class: `fi-svg ${className}`.trim()
        });
    }

    function healthBar(host, { parts, full, label = '' }) {
        const figure = element('figure', '', 'fi-health');
        const gap = 4;
        const width = 400;
        const block = (width - 4 - gap * (parts - 1)) / parts;
        const svg = pictureSvg(width, 48, `Health bar: ${full} of ${parts} equal parts full.`);
        for (let index = 0; index < parts; index++) {
            svg.append(svgNode('rect', {
                x: 2 + index * (block + gap), y: 2, width: block, height: 44, rx: 2,
                fill: index < full ? '#22c55e' : '#e2e8f0', class: 'fi-outline'
            }));
        }
        figure.append(svg);
        if (label) figure.append(element('figcaption', label, 'fi-caption'));
        host.append(figure);
        return figure;
    }

    const RIM = '#f9a8d4';
    const FILLING = '#f5c97a';

    // Every cake and pizza is drawn here, so they all share one style: soft
    // yellow slices, a pink rim, thin dark lines, and dashes for slices
    // that have gone.
    function roundFood(svg, { x, y, radius, sizes, isLeft, dashes = true, start = -Math.PI / 2 }) {
        const total = sizes.reduce((sum, size) => sum + size, 0);
        const rimWidth = radius / 16;
        const point = (turn, distance) => `${x + distance * Math.cos(turn)} ${y + distance * Math.sin(turn)}`;
        let turn = start;
        const slices = sizes.map((size, index) => {
            const from = turn, to = turn += size / total * 2 * Math.PI;
            const arc = distance => `A ${distance} ${distance} 0 ${to - from > Math.PI ? 1 : 0} 1 ${point(to, distance)}`;
            return {
                left: isLeft(index),
                outline: `M ${x} ${y} L ${point(from, radius)} ${arc(radius)} Z`,
                rim: `M ${point(from, radius - rimWidth / 2)} ${arc(radius - rimWidth / 2)}`
            };
        });
        const draw = (d, attributes) => svg.append(svgNode('path', { d, fill: 'none', ...attributes }));
        // Dashes go down first, so a slice that is left keeps a solid edge.
        if (dashes) for (const slice of slices) if (!slice.left) draw(slice.outline, { class: 'fi-gone' });
        for (const slice of slices) {
            if (!slice.left) continue;
            draw(slice.outline, { fill: FILLING });
            draw(slice.rim, { stroke: RIM, 'stroke-width': rimWidth });
        }
        for (const slice of slices) if (slice.left) draw(slice.outline, { class: 'fi-outline' });
    }

    function cake(host, { slices, left, sliceSizes = null }) {
        const svg = pictureSvg(204, 204, `Cake: ${left} of ${slices} ${sliceSizes ? 'unequal' : 'equal'} slices left.`, 'fi-cake');
        roundFood(svg, {
            x: 102, y: 102, radius: 96, sizes: sliceSizes || Array(slices).fill(1),
            isLeft: index => index < left
        });
        host.append(svg);
        return svg;
    }

    function pizzas(host, { slices, count, left, labels = [], dashes = true }) {
        const row = element('div', '', 'fi-pizzas');
        for (let pizza = 0; pizza < count; pizza++) {
            const figure = element('figure');
            const remaining = Math.max(0, Math.min(slices, left - pizza * slices));
            const svg = pictureSvg(204, 204, `Pizza ${pizza + 1}: ${remaining} of ${slices} equal slices left.`);
            roundFood(svg, {
                x: 102, y: 102, radius: 96, sizes: Array(slices).fill(1),
                isLeft: index => index < remaining, dashes
            });
            figure.append(svg);
            if (labels[pizza]) figure.append(element('figcaption', labels[pizza]));
            row.append(figure);
        }
        host.append(row);
        return row;
    }

    // One cake with some slices pulled a little way out, up and to the left.
    function pulledSlices(host, { slices, pulled }) {
        const svg = pictureSvg(232, 232,
            `Cake cut into ${slices} equal slices. ${pulled} of the slices are pulled out a little.`, 'fi-pulled-slices');
        const sizes = Array(slices).fill(1);
        // The middle of the pulled slices points to the top left.
        const start = -3 * Math.PI / 4 - pulled * Math.PI / slices;
        const shared = { radius: 96, sizes, dashes: false, start };
        roundFood(svg, { ...shared, x: 130, y: 130, isLeft: index => index >= pulled });
        roundFood(svg, { ...shared, x: 112, y: 112, isLeft: index => index < pulled });
        host.append(svg);
        return svg;
    }

    // One pizza with some slices moved, at the same size, onto a plate beside it.
    function pizzaAndPlate(host, { slices, taken }) {
        const svg = pictureSvg(480, 244,
            `Pizza cut into ${slices} equal slices. ${taken} of the slices are on a plate.`, 'fi-pizza-plate');
        const sizes = Array(slices).fill(1);
        // The taken slices face right, towards the plate.
        const start = -taken * Math.PI / slices;
        roundFood(svg, { x: 102, y: 122, radius: 96, sizes, isLeft: index => index >= taken, start });
        svg.append(svgNode('circle', { cx: 358, cy: 122, r: 119, fill: '#f1f5f9', class: 'fi-outline' }));
        svg.append(svgNode('circle', { cx: 358, cy: 122, r: 102, fill: '#fff' }));
        // Only the taken slices are drawn on the plate, with no dashes.
        const onPlate = svgNode('g');
        roundFood(onPlate, { x: 310, y: 122, radius: 96, sizes, isLeft: index => index < taken, start });
        onPlate.querySelectorAll('.fi-gone').forEach(slice => slice.remove());
        svg.append(onPlate);
        host.append(svg);
        return svg;
    }

    function squareShape(host, { cut, parts, shaded = [] }) {
        const svg = pictureSvg(204, 204,
            `Square cut into ${parts} ${cut === 'unequal' ? 'unequal' : 'equal'} parts, ${shaded.length} shaded.`,
            'fi-square');
        const shapes = [];
        if (cut === 'unequal') {
            // The left half is the largest piece. The right half is split 1:2.
            shapes.push([[2, 2], [102, 2], [102, 202], [2, 202]]);
            shapes.push([[102, 2], [202, 2], [202, 202 / 3], [102, 202 / 3]]);
            shapes.push([[102, 202 / 3], [202, 202 / 3], [202, 202], [102, 202]]);
        } else {
            for (let part = 0; part < parts; part++) {
                const start = 2 + part * 200 / parts;
                const end = 2 + (part + 1) * 200 / parts;
                shapes.push(cut === 'rows'
                    ? [[2, start], [202, start], [202, end], [2, end]]
                    : [[start, 2], [end, 2], [end, 202], [start, 202]]);
            }
        }
        shapes.forEach((points, index) => svg.append(svgNode('polygon', {
            points: points.map(point => point.join(',')).join(' '),
            fill: shaded.includes(index) ? '#62c5bc' : '#fff', class: 'fi-outline'
        })));
        host.append(svg);
        return svg;
    }

    // Relative frequency's measured arrowNote, with the two notes beside the
    // stacked fraction so neither curve runs through the other number or note.
    function arrowNote(block, target, text, position) {
        const note = element('span', text, `fi-arrow-note fi-arrow-note--${position}`);
        const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
        svg.classList.add('fi-arrows');
        svg.setAttribute('aria-hidden', 'true');
        block.append(note, svg);
        function draw() {
            if (!block.isConnected) return;
            const origin = block.getBoundingClientRect();
            const label = note.getBoundingClientRect();
            const end = target.getBoundingClientRect();
            if (!origin.width) return;
            svg.setAttribute('width', origin.width);
            svg.setAttribute('height', origin.height);
            const noteOnLeft = label.left + label.width / 2 < end.left + end.width / 2;
            const sx = (noteOnLeft ? label.right + 8 : label.left - 8) - origin.left;
            const sy = label.top + label.height / 2 - origin.top;
            const tx = (noteOnLeft ? end.left - 6 : end.right + 6) - origin.left;
            const ty = end.top + end.height / 2 - origin.top;
            const length = Math.hypot(tx - sx, ty - sy);
            // Place value's exact curve and open head in local coordinates.
            // Rotate the whole arrow to face its target on either side.
            const localX = length * 0.6, localY = -length * 0.8;
            const rotation = (Math.atan2(ty - sy, tx - sx) - Math.atan2(localY, localX)) * 180 / Math.PI;
            const path = document.createElementNS(SVG_NAMESPACE, 'path');
            path.setAttribute('transform', `translate(${sx} ${sy}) rotate(${rotation})`);
            path.setAttribute('d', `M 0 0 C ${localX * 0.55} 3, ${localX + 2} ${localY * 0.35}, ${localX} ${localY}`
                + ` M ${localX - 6} ${localY + 9} L ${localX} ${localY} L ${localX + 6} ${localY + 8}`);
            svg.replaceChildren(path);
        }
        const observer = new ResizeObserver(draw);
        observer.observe(block);
        const frame = requestAnimationFrame(draw);
        document.fonts.ready.then(draw);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }

    const tryTitles = [
        'Fill 4/7 of the health bar.',
        'Put each fraction in the right box.',
        'Change 19/8 into a mixed number.',
        'Change 4 2/3 into an improper fraction.'
    ];
    const fractionCards = [
        { id: 'a', label: '3/8', kind: 'proper' },
        { id: 'b', label: '9/4', kind: 'improper' },
        { id: 'c', label: '1 1/2', kind: 'mixed' },
        { id: 'd', label: '6/6', kind: 'improper' },
        { id: 'e', label: '2/5', kind: 'proper' },
        { id: 'f', label: '2 3/4', kind: 'mixed' }
    ];
    const fractionKinds = { proper: 'Proper fraction', improper: 'Improper fraction', mixed: 'Mixed number' };

    function markHealth(value) {
        const k = Array.from({ length: 7 }, (_, index) => Boolean(value?.full?.[index])).filter(Boolean).length;
        const correct = k === 4;
        return { correct, feedback: correct ? 'Yes, 4 of the 7 parts are full.'
            : k === 7 ? '7 is all the parts. Fill 4.'
            : `You've filled ${k}. The top number says fill 4.`,
        value: { full: [...(value?.full || [])], mark: correct ? 'right' : 'wrong' } };
    }

    function healthWidget() {
        return {
            keepValueOnRetry: true,
            isEmpty: value => !value?.full?.some(Boolean),
            mark: markHealth,
            answerText: value => `${value?.full?.filter(Boolean).length || 0}/7`,
            render(host, { value, editable, onChange }) {
                let current = value, canEdit = editable;
                const bar = element('div', '', 'fi-health-controls');
                bar.setAttribute('role', 'group');
                bar.setAttribute('aria-label', 'Health bar: 7 equal parts');
                const buttons = Array.from({ length: 7 }, (_, index) => {
                    const button = element('button', '', 'fi-health-block');
                    button.type = 'button';
                    button.addEventListener('click', () => {
                        if (!canEdit) return;
                        const full = Array.from({ length: 7 }, (_, i) => Boolean(current?.full?.[i]));
                        full[index] = !full[index];
                        current = { full };
                        paint();
                        onChange(current);
                    });
                    bar.append(button);
                    return button;
                });
                host.append(bar);
                function paint() {
                    buttons.forEach((button, index) => {
                        const full = Boolean(current?.full?.[index]);
                        button.disabled = !canEdit;
                        button.classList.toggle('is-full', full);
                        button.classList.toggle('answer-choice', Boolean(current?.mark));
                        button.classList.toggle('is-correct', current?.mark === 'right');
                        button.classList.toggle('is-incorrect', current?.mark === 'wrong');
                        button.setAttribute('aria-pressed', String(full));
                        button.setAttribute('aria-label', `Part ${index + 1}, ${full ? 'full' : 'empty'}`);
                    });
                }
                paint();
                return { update(next) { current = next.value; canEdit = next.editable; paint(); },
                    focus() { buttons[0].focus(); }, destroy() {} };
            }
        };
    }

    function sortValue(value) {
        return { placed: { ...value?.placed }, selected: value?.selected ?? null,
            marks: { ...value?.marks }, locked: [...(value?.locked || [])] };
    }

    function placeSort(value, kind) {
        const saved = sortValue(value);
        if (!Object.hasOwn(fractionKinds, kind) || !saved.selected || saved.locked.includes(saved.selected)) return saved;
        saved.placed[saved.selected] = kind;
        delete saved.marks[saved.selected];
        saved.selected = null;
        return saved;
    }

    function markSort(value) {
        const saved = sortValue(value);
        const wrong = fractionCards.find(card => saved.placed[card.id] !== card.kind);
        const locked = fractionCards.filter(card => saved.placed[card.id] === card.kind).map(card => card.id);
        let feedback = 'Yes, all six are in the right box.';
        if (wrong?.kind === 'proper') feedback = `${wrong.label} has a smaller top number, so it's a proper fraction.`;
        else if (wrong?.label === '6/6') feedback = "6/6 has the same top and bottom number, so it's an improper fraction.";
        else if (wrong?.kind === 'improper') feedback = "9/4 has a bigger top number, so it's an improper fraction.";
        else if (wrong) feedback = `${wrong.label} has a whole number in front, so it's a mixed number.`;
        return { correct: !wrong, feedback: engineText(feedback), value: { ...saved, selected: null, locked,
            marks: Object.fromEntries(fractionCards.map(card => [card.id, locked.includes(card.id) ? 'right' : 'wrong'])) } };
    }

    // Venn diagrams' tap selection and captured-pointer drag, with three box targets.
    function sortWidget() {
        return {
            keepValueOnRetry: true,
            isEmpty: value => fractionCards.some(card => !Object.hasOwn(fractionKinds, value?.placed?.[card.id])),
            mark: markSort,
            answerText: value => fractionCards.map(card => `${card.label}: ${fractionKinds[value?.placed?.[card.id]] || 'unplaced'}`).join('; '),
            render(host, { value, editable, onChange }) {
                let current = sortValue(value), canEdit = editable, drag = null, suppressClick = false;
                const tray = element('div', '', 'fi-sort-tray');
                tray.setAttribute('role', 'group');
                tray.setAttribute('aria-label', 'Fraction cards');
                const boxes = element('div', '', 'fi-sort-boxes');
                host.append(tray, boxes);
                const targets = Object.fromEntries(Object.entries(fractionKinds).map(([kind, label]) => {
                    const box = element('div', '', 'fi-sort-box');
                    box.setAttribute('role', 'group');
                    box.setAttribute('aria-label', label);
                    const button = element('button', label, 'fi-sort-target');
                    button.type = 'button';
                    button.addEventListener('click', () => place(kind));
                    const layer = element('div', '', 'fi-sort-layer');
                    box.append(button, layer);
                    boxes.append(box);
                    return [kind, { box, button, layer }];
                }));
                const cards = new Map(fractionCards.map(item => {
                    const card = element('button', item.label, 'fi-sort-card');
                    card.type = 'button';
                    card.addEventListener('click', event => {
                        event.stopPropagation();
                        if (suppressClick) { suppressClick = false; return; }
                        if (!canEdit) return;
                        const kind = current.placed[item.id];
                        if (kind && current.selected && current.selected !== item.id) { place(kind); return; }
                        if (current.locked.includes(item.id)) return;
                        if (kind && !current.selected) {
                            delete current.placed[item.id];
                            delete current.marks[item.id];
                        } else current.selected = current.selected === item.id ? null : item.id;
                        commit();
                    });
                    card.addEventListener('pointerdown', event => {
                        if (!canEdit || current.locked.includes(item.id) || event.button !== 0) return;
                        drag = { id: item.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, ghost: null };
                        card.setPointerCapture(event.pointerId);
                    });
                    card.addEventListener('pointermove', event => {
                        if (!drag || drag.pointer !== event.pointerId) return;
                        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
                        if (!drag.ghost && Math.hypot(dx, dy) < 8) return;
                        if (!drag.ghost) {
                            drag.ghost = card.cloneNode(true);
                            drag.ghost.setAttribute('aria-hidden', 'true');
                            drag.ghost.tabIndex = -1;
                            drag.ghost.className = 'fi-sort-card fi-sort-flight';
                            const rect = card.getBoundingClientRect();
                            Object.assign(drag.ghost.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
                            document.body.append(drag.ghost);
                            current.selected = item.id;
                            commit();
                        }
                        drag.ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
                    });
                    function finish(event) {
                        if (!drag || drag.pointer !== event.pointerId) return;
                        const held = drag;
                        drag = null;
                        if (!held.ghost) return;
                        held.ghost.remove();
                        suppressClick = true;
                        setTimeout(() => { suppressClick = false; }, 0);
                        if (event.type === 'pointercancel') return;
                        const target = Object.entries(targets).find(([, { box }]) => {
                            const rect = box.getBoundingClientRect();
                            return event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
                        });
                        if (target) place(target[0]);
                    }
                    card.addEventListener('pointerup', finish);
                    card.addEventListener('pointercancel', finish);
                    return [item.id, card];
                }));
                function place(kind) {
                    if (!canEdit) return;
                    current = placeSort(current, kind);
                    commit();
                }
                function commit() { paint(); onChange(sortValue(current)); }
                function paint() {
                    const focused = document.activeElement;
                    fractionCards.forEach((item, index) => {
                        const card = cards.get(item.id), kind = current.placed[item.id];
                        const parent = targets[kind]?.layer || tray;
                        if (card.parentElement !== parent) {
                            const next = fractionCards.slice(index + 1).map(other => cards.get(other.id)).find(other => other.parentElement === parent);
                            parent.insertBefore(card, next || null);
                        }
                        card.disabled = !canEdit;
                        card.setAttribute('aria-disabled', String(!canEdit || current.locked.includes(item.id)));
                        card.setAttribute('aria-pressed', String(current.selected === item.id));
                        card.setAttribute('aria-label', `${item.label}${kind ? `, ${fractionKinds[kind]}` : ''}`);
                        card.classList.toggle('is-selected', current.selected === item.id);
                        card.classList.toggle('answer-choice', Boolean(current.marks[item.id]));
                        card.classList.toggle('is-correct', current.marks[item.id] === 'right');
                        card.classList.toggle('is-incorrect', current.marks[item.id] === 'wrong');
                    });
                    Object.values(targets).forEach(({ button }) => { button.disabled = !canEdit; });
                    if (focused?.isConnected && focused !== document.activeElement && host.contains(focused)) focused.focus({ preventScroll: true });
                }
                paint();
                return { update(next) { current = sortValue(next.value); canEdit = next.editable; paint(); },
                    focus() { [...cards.values()].find(card => !card.disabled)?.focus(); },
                    destroy() { drag?.ghost?.remove(); drag = null; } };
            }
        };
    }

    function gapNumber(value, group) {
        const digits = `${value?.digits?.[`${group}:0`] ?? ''}${value?.digits?.[`${group}:1`] ?? ''}`;
        return digits === '' ? null : Number(digits);
    }

    function gapAnswers(index) {
        return index === 2 ? { whole: 2, remainder: 3, mixedWhole: 2, top: 3 } : { working: 14, top: 14 };
    }

    function markGaps(index, value) {
        const answers = gapAnswers(index), groups = Object.keys(answers);
        const lockedGroups = groups.filter(group => gapNumber(value, group) === answers[group]);
        const correct = lockedGroups.length === groups.length;
        let feedback;
        if (index === 2) {
            const firstRight = gapNumber(value, 'whole') === 2 && gapNumber(value, 'remainder') === 3;
            feedback = correct ? 'Yes, 19/8 = 2 3/8.'
                : firstRight ? 'Use your first line: 2 is the whole number, and 3 goes on top.'
                : gapNumber(value, 'whole') === 3 ? '3 pizzas need 24 slices. You only have 19.'
                : 'How many 8s go into 19? How many are left over?';
        } else {
            const working = gapNumber(value, 'working');
            feedback = correct ? 'Yes, 4 2/3 = 14/3.'
                : working === 14 ? 'Put your first answer on top. The bottom stays 3.'
                : working === 6 ? "Don't add 4 and 2. Times 4 by 3 first."
                : working === 10 ? 'Times 4 by the bottom number, 3.'
                : working === 12 ? '4 × 3 = 12. Now add the 2.'
                : 'Times 4 by 3, then add 2.';
        }
        const marks = Object.fromEntries(groups.flatMap(group => Array.from({ length: index === 2 ? 1 : 2 }, (_, digit) =>
            [`${group}:${digit}`, lockedGroups.includes(group) ? 'right' : 'wrong'])));
        return { correct, feedback: engineText(feedback), value: { ...value, digits: { ...value?.digits }, marks, lockedGroups } };
    }

    function gapWidget(index) {
        const groups = Object.keys(gapAnswers(index));
        return {
            keepValueOnRetry: true,
            isEmpty: value => groups.some(group => gapNumber(value, group) === null),
            mark: value => markGaps(index, value),
            answerText: value => groups.map(group => gapNumber(value, group)).join(', '),
            render(host, { value, editable, onChange }) {
                if (index === 2) pizzas(host, { slices: 8, count: 3, left: 19 });
                const slots = [];
                function gap(group, label) {
                    const node = element('span', '', 'fi-number-gap');
                    node.setAttribute('role', 'group');
                    node.setAttribute('aria-label', label);
                    for (let digit = 0; digit < (index === 2 ? 1 : 2); digit++) {
                        const button = element('button', '', 'digit-card-slot');
                        button.type = 'button';
                        button.setAttribute('aria-label', `${label}, box ${digit + 1}`);
                        node.append(button);
                        slots.push({ id: `${group}:${digit}`, group, element: button,
                            allowed: saved => !saved?.lockedGroups?.includes(group) });
                    }
                    return node;
                }
                function fractionGap(group, label, bottom) {
                    const fraction = element('span', '', 'fi-gap-fraction');
                    const numerator = gap(group, label);
                    numerator.classList.add('fi-gap-numerator');
                    const denominator = element('span', '', 'fi-gap-denominator');
                    renderMath(denominator, String(bottom));
                    fraction.append(numerator, denominator);
                    return fraction;
                }
                const working = element('div', '', 'fi-working');
                const first = element('div', '', 'fi-working-line');
                const second = element('div', '', 'fi-working-line');
                if (index === 2) {
                    first.append(element('span', '19 ÷ 8 ='), gap('whole', 'Whole number'), element('span', 'remainder'), gap('remainder', 'Remainder'));
                    second.append(element('span', '19/8 ='), gap('mixedWhole', 'Mixed whole number'), fractionGap('top', 'Mixed top number', 8));
                } else {
                    first.append(element('span', '4 × 3 + 2 ='), gap('working', 'First answer'));
                    second.append(element('span', '4 2/3 ='), fractionGap('top', 'Improper top number', 3));
                }
                working.append(first, second);
                host.append(working);
                const digits = window.Maths1to9DigitCards.create(host, {
                    value, editable, slots, active: `${groups[0]}:0`,
                    groups: Object.fromEntries(groups.map((group, position) => [group, { advance: 'none', next: groups[position + 1] }])),
                    onChange
                });
                return {
                    update(next) {
                        const current = next.value ? JSON.parse(JSON.stringify(next.value)) : null;
                        if (next.retry && current) {
                            current.retrying = true;
                            current.active = slots.find(slot => !current.lockedGroups?.includes(slot.group) && current.marks?.[slot.id] === 'wrong')?.id || `${groups[0]}:0`;
                            onChange(current);
                        }
                        digits.update({ ...next, value: current, retry: false });
                    },
                    focus() { digits.focus(); }, destroy() { digits.destroy(); }
                };
            }
        };
    }

    function guidedWidget(index) {
        return index === 0 ? healthWidget() : index === 1 ? sortWidget() : gapWidget(index);
    }

    const helpers = { element, engineText, renderMath, healthBar, cake, pizzas, pulledSlices, pizzaAndPlate, squareShape, arrowNote, tryTitles,
        fractionCards, fractionKinds, markHealth, markSort, placeSort, gapNumber, markGaps, guidedWidget };
    if (typeof module === 'object' && module.exports) module.exports = helpers;
    if (typeof window !== 'undefined') window.FractionsIntroduction = helpers;

})();
