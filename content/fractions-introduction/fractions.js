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

    // A phone battery on its side, cut into equal bars.
    function battery(host, { parts, full }) {
        const svg = pictureSvg(260, 104, `Phone battery: ${full} of ${parts} equal bars charged.`, 'fi-battery');
        const gap = 6;
        const bar = (220 - gap * (parts - 1)) / parts;
        svg.append(svgNode('rect', { x: 238, y: 34, width: 14, height: 36, rx: 4, fill: '#e2e8f0', class: 'fi-outline' }));
        svg.append(svgNode('rect', { x: 2, y: 2, width: 236, height: 100, rx: 12, fill: '#fff', class: 'fi-outline' }));
        for (let index = 0; index < parts; index++) {
            svg.append(svgNode('rect', {
                x: 10 + index * (bar + gap), y: 10, width: bar, height: 84, rx: 4,
                fill: index < full ? '#22c55e' : '#e2e8f0', class: 'fi-outline'
            }));
        }
        host.append(svg);
        return svg;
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

    // One pizza with some slices pulled a little way out, up and to the left.
    function pulledSlices(host, { slices, pulled }) {
        const svg = pictureSvg(232, 232,
            `Pizza cut into ${slices} equal slices. ${pulled} of the slices are pulled out a little.`, 'fi-pulled-slices');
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
        'Put 5/8 of the pizza on your plate.',
        'What fraction of the phone battery is charged?'
    ];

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

    function platedSlices(value) {
        return Array.from({ length: 8 }, (_, index) => Boolean(value?.plate?.[index]));
    }

    function markPlate(value) {
        const plate = platedSlices(value);
        const k = plate.filter(Boolean).length;
        const correct = k === 5;
        return { correct, feedback: correct ? 'Yes, 5 of the 8 slices are on your plate.'
            : k === 8 ? '8 is all the slices. Put 5 on your plate.'
            : k === 3 ? 'You left 5 on the pizza. Put 5 on your plate.'
            : `You've put ${k} on your plate. The top number says 5.`,
        value: { plate, mark: correct ? 'right' : 'wrong' } };
    }

    // Tap a slice to move it to the plate, and tap it again to put it back.
    function plateWidget() {
        return {
            keepValueOnRetry: true,
            isEmpty: value => !platedSlices(value).some(Boolean),
            mark: markPlate,
            answerText: value => `${platedSlices(value).filter(Boolean).length}/8`,
            render(host, { value, editable, onChange }) {
                let current = value, canEdit = editable;
                const sizes = Array(8).fill(1), turn = 2 * Math.PI / 8;
                const svg = pictureSvg(480, 244, 'Pizza cut into 8 equal slices, and a plate', 'fi-pizza-plate');
                svg.setAttribute('role', 'group');
                const rim = svgNode('circle', { cx: 358, cy: 122, r: 119, fill: '#f1f5f9', class: 'fi-outline fi-plate-rim' });
                const food = svgNode('g', { 'aria-hidden': 'true' });
                svg.append(rim, svgNode('circle', { cx: 358, cy: 122, r: 102, fill: '#fff' }), food);
                // Each slice keeps one clear button over it, so it keeps its focus when it moves.
                const buttons = sizes.map((_, index) => {
                    const button = svgNode('path', { role: 'button', class: 'fi-slice-button' });
                    const move = () => {
                        if (!canEdit) return;
                        const plate = platedSlices(current);
                        plate[index] = !plate[index];
                        current = { plate };
                        paint();
                        onChange(current);
                    };
                    button.addEventListener('click', move);
                    button.addEventListener('keydown', event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        move();
                    });
                    svg.append(button);
                    return button;
                });
                host.append(svg);
                function paint() {
                    const plate = platedSlices(current);
                    food.replaceChildren();
                    roundFood(food, { x: 102, y: 122, radius: 96, sizes, isLeft: index => !plate[index] });
                    roundFood(food, { x: 358, y: 122, radius: 96, sizes, dashes: false, isLeft: index => plate[index] });
                    rim.classList.toggle('is-correct', current?.mark === 'right');
                    rim.classList.toggle('is-incorrect', current?.mark === 'wrong');
                    buttons.forEach((button, index) => {
                        const x = plate[index] ? 358 : 102, from = index * turn - Math.PI / 2;
                        const point = angle => `${x + 96 * Math.cos(angle)} ${122 + 96 * Math.sin(angle)}`;
                        button.setAttribute('d', `M ${x} 122 L ${point(from)} A 96 96 0 0 1 ${point(from + turn)} Z`);
                        button.setAttribute('tabindex', canEdit ? '0' : '-1');
                        button.setAttribute('aria-disabled', String(!canEdit));
                        button.setAttribute('aria-label', `Slice ${index + 1}, on the ${plate[index] ? 'plate' : 'pizza'}`);
                    });
                }
                paint();
                return { update(next) { current = next.value; canEdit = next.editable; paint(); },
                    focus() { buttons[0].focus(); }, destroy() {} };
            }
        };
    }

    const batteryAnswer = { top: 5, bottom: 6 };

    function batteryNumber(value, group) {
        const digit = value?.digits?.[`${group}:0`] ?? '';
        return digit === '' ? null : Number(digit);
    }

    function markBattery(value) {
        const top = batteryNumber(value, 'top'), bottom = batteryNumber(value, 'bottom');
        const lockedGroups = Object.keys(batteryAnswer).filter(group => batteryNumber(value, group) === batteryAnswer[group]);
        const correct = lockedGroups.length === 2;
        const feedback = correct ? 'Yes, 5 of the 6 bars are charged.'
            : top === 6 && bottom === 5 ? "That's upside down. All the bars go on the bottom."
            : top === 1 && bottom === 6 ? "That's the empty bar. Count the charged bars."
            : bottom === 6 ? 'Count the charged bars for the top number.'
            : top === 5 ? 'Count all the bars for the bottom number.'
            : 'Put the charged bars on top and all the bars on the bottom.';
        const marks = Object.fromEntries(Object.keys(batteryAnswer).map(group =>
            [`${group}:0`, lockedGroups.includes(group) ? 'right' : 'wrong']));
        return { correct, feedback, value: { ...value, digits: { ...value?.digits }, marks, lockedGroups } };
    }

    function batteryWidget() {
        const groups = Object.keys(batteryAnswer);
        return {
            keepValueOnRetry: true,
            isEmpty: value => groups.some(group => batteryNumber(value, group) === null),
            mark: markBattery,
            answerText: value => groups.map(group => batteryNumber(value, group)).join('/'),
            render(host, { value, editable, onChange }) {
                battery(host, { parts: batteryAnswer.bottom, full: batteryAnswer.top });
                const fraction = element('div', '', 'fi-gap-fraction');
                fraction.setAttribute('role', 'group');
                fraction.setAttribute('aria-label', 'Your fraction');
                const slots = groups.map(group => {
                    const row = element('span', '', `fi-gap-${group}`);
                    const button = element('button', '', 'digit-card-slot');
                    button.type = 'button';
                    button.setAttribute('aria-label', group === 'top' ? 'Top number' : 'Bottom number');
                    row.append(button);
                    fraction.append(row);
                    return { id: `${group}:0`, group, element: button, allowed: saved => !saved?.lockedGroups?.includes(group) };
                });
                host.append(fraction);
                const digits = window.Maths1to9DigitCards.create(host, {
                    value, editable, slots, active: 'top:0',
                    groups: { top: { advance: 'none', next: 'bottom' }, bottom: { advance: 'none' } },
                    onChange
                });
                return {
                    update(next) {
                        const current = next.value ? JSON.parse(JSON.stringify(next.value)) : null;
                        if (next.retry && current) {
                            current.retrying = true;
                            current.active = slots.find(slot => current.marks?.[slot.id] === 'wrong')?.id || 'top:0';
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
        return [healthWidget, plateWidget, batteryWidget][index]();
    }

    const helpers = { element, engineText, renderMath, healthBar, battery, cake, pizzas, pulledSlices, pizzaAndPlate, squareShape, arrowNote, tryTitles,
        markHealth, markPlate, markBattery, guidedWidget };
    if (typeof module === 'object' && module.exports) module.exports = helpers;
    if (typeof window !== 'undefined') window.FractionsIntroduction = helpers;

})();
