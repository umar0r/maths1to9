(() => {
    'use strict';

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    // A picture the pupil looks at, described once for a screen reader.

    function picture(label, className, { interactive = false } = {}) {
        const box = element('div', '', `prob-picture ${className}`);
        box.setAttribute('role', interactive ? 'group' : 'img');
        box.setAttribute('aria-label', label);
        return box;
    }

    // Bar chart copied from Relative frequency.
    function barChart(host, { labels, values, max = 10, step = 1, axisName, description }) {
        const svgNS = 'http://www.w3.org/2000/svg';
        const width = 320;
        const height = 320;
        const left = 44;
        const right = 306;
        const top = 24;
        const bottom = 262;
        const unit = (bottom - top) / max;
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', description);
        svg.classList.add('scatter-bar-chart');

        function draw(tag, attributes, text = '') {
            const node = document.createElementNS(svgNS, tag);
            Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)));
            if (text) node.textContent = text;
            svg.append(node);
            return node;
        }

        for (let value = step; value <= max; value += step) {
            const y = bottom - value * unit;
            draw('line', { x1: left, x2: right, y1: y, y2: y, class: 'scatter-bar-chart__grid' });
        }
        draw('line', { x1: left, x2: right, y1: bottom, y2: bottom, class: 'scatter-bar-chart__axis' });
        draw('line', { x1: left, x2: left, y1: bottom, y2: top, class: 'scatter-bar-chart__axis' });
        for (let value = 0; value <= max; value += step) {
            draw('text', { x: left - 6, y: bottom - value * unit, class: 'scatter-bar-chart__number' }, String(value));
        }
        draw('text', { x: left, y: top - 8, class: 'scatter-bar-chart__name' }, axisName);

        const slot = (right - left) / values.length;
        const barWidth = Math.min(28, slot - 10);
        values.forEach((value, index) => {
            const centre = left + slot * (index + 0.5);
            draw('rect', { x: centre - barWidth / 2, y: bottom - value * unit, width: barWidth,
                height: value * unit, rx: 2, class: 'scatter-bar-chart__bar' });
            draw('text', { x: centre, y: bottom + 18, class: 'scatter-bar-chart__label' }, labels[index]);
        });

        host.append(svg);
        return svg;
    }

    function arrowNote(block, target, text) {
        const note = element('span', text, 'frequency-arrow-note');
        const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
        svg.classList.add('frequency-arrows');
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
            const sx = label.left + label.width / 2 - origin.left;
            const sy = label.top - origin.top - 5;
            const tx = end.left + end.width / 2 - origin.left;
            const ty = end.bottom - origin.top + 5;
            const path = document.createElementNS(SVG_NAMESPACE, 'path');
            path.setAttribute('d', `M ${sx} ${sy} C ${sx} ${sy - 18}, ${tx + 18} ${ty + 20}, ${tx} ${ty}` +
                ` M ${tx - 3} ${ty + 10} L ${tx} ${ty} L ${tx + 8} ${ty + 6}`);
            svg.replaceChildren(path);
        }
        const observer = new ResizeObserver(draw);
        observer.observe(block);
        const frame = requestAnimationFrame(draw);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }

    function drawSpinWheel(host, { slices, label } = {}) {
        const described = label || `A spin wheel with ${slices.length} slices.`;
        const box = picture(described, 'prob-wheel');
        const radius = 56;
        const centre = 60;
        const middle = 72;
        const degreesGiven = slices.reduce((sum, slice) => sum + (Number(slice.degrees) || 0), 0);
        const degreesLeft = slices.filter(slice => !Number(slice.degrees)).length;
        const share = degreesLeft > 0 ? (360 - degreesGiven) / degreesLeft : 0;
        const radians = degrees => (degrees * Math.PI) / 180;
        const point = (degrees, distance) => [
            centre + distance * Math.cos(radians(degrees)),
            middle + distance * Math.sin(radians(degrees))
        ];
        let angle = -90;
        const drawings = slices.map((slice, index) => {
            const size = Number(slice.degrees) || share;
            const start = angle;
            angle += size;
            const [x1, y1] = point(start, radius);
            const [x2, y2] = point(angle, radius);
            const large = size > 180 ? 1 : 0;
            const colour = slice.colour || '#94a3b8';
            const [labelX, labelY] = point(start + size / 2, radius * 0.62);
            // A thin slice has no room for a label.
            const word = slice.label === undefined ? String(index + 1) : slice.label;
            const number = size >= 30 && word
                ? `<text x="${labelX}" y="${labelY + 4.5}" text-anchor="middle" font-size="10" ` +
                    `font-weight="800" fill="${slice.textColour || '#1c2b4a'}">${window.Maths1to9LessonEngine.escapeHtml(word)}</text>`
                : '';
            return `<g class="prob-slice">` +
                `<path d="M ${centre} ${middle} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z" fill="${colour}"/>` +
                `${number}</g>`;
        }).join('');
        box.innerHTML = `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 120 136" aria-hidden="true">` +
            `<g class="prob-slices">${drawings}</g>` +
            `<circle cx="${centre}" cy="${middle}" r="${radius}" fill="none" stroke="#334155" stroke-width="2"/>` +
            `<path d="M 52 1 L 68 1 L 60 15 Z" fill="#1c2b4a"/>` +
            `</svg>`;
        host.append(box);
        return { box, slices: Array.from(box.querySelectorAll('.prob-slice')) };
    }

    function drawSplitBar(host, { total, parts, shaded, colour, label }) {
        const figure = element('figure', '', 'expected-split');
        figure.append(element('figcaption', label));
        const bar = element('div', '', 'expected-split__bar');
        bar.style.gridTemplateColumns = `repeat(${parts}, minmax(0, 1fr))`;
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', `${total} split into ${parts} equal pieces of ${total / parts}. ${shaded} pieces shaded.`);
        if (parts >= 10) bar.classList.add('expected-split__bar--many');
        const pieces = Array.from({ length: parts }, (_, index) => {
            const piece = element('div', '', 'expected-split__piece');
            const fill = element('div', '', 'expected-split__fill');
            fill.style.backgroundColor = index < shaded ? colour : '#fff';
            const size = element('span', String(total / parts), 'expected-split__size');
            if (parts >= 10) piece.append(fill, size);
            else { fill.append(size); piece.append(fill); }
            bar.append(piece);
            return fill;
        });
        figure.append(bar);
        host.append(figure);
        return { figure, pieces };
    }

    function drawResults(host, { title, rows, total, ring, onTap }) {
        const table = element('table', '', 'expected-results');
        table.append(element('caption', title));
        const body = element('tbody');
        const counts = [];
        const buttons = [];
        const tableRows = [...rows, { name: 'Total', count: total }].map((row, index) => {
            const tr = element('tr');
            const heading = element('th', row.name);
            heading.scope = 'row';
            const cell = element('td');
            const count = element('span', String(row.count), 'expected-results__count');
            if (onTap) {
                const button = element('button', '', 'expected-results__tap');
                button.type = 'button';
                button.setAttribute('aria-label', `${row.name}: ${row.count}`);
                button.append(count);
                button.addEventListener('click', () => onTap(index));
                tr.addEventListener('click', event => {
                    if (!event.target.closest('button')) button.click();
                });
                buttons.push(button);
                cell.append(button);
            } else cell.append(count);
            counts.push(count);
            tr.append(heading, cell);
            body.append(tr);
            return tr;
        });
        table.append(body);
        host.append(table);
        function setRing(index) {
            counts.forEach((count, row) => count.classList.toggle('is-ringed', row === index));
        }
        setRing(ring);
        return { table, counts, rows: tableRows, buttons, setRing };
    }

    const tryTitles = [
        'How many times would you expect it to land on blue?',
        'How many buses would you expect to be late?',
        'The spinner is spun 400 more times. How many times would you expect it to land on green?'
    ];
    const tryAnswers = [[20, 20, 40], [90], [4, 4, 128]];
    const tryWidths = [[2, 2, 2], [3], [1, 1, 3]];

    // Each gap holds a whole number. Unused leading or trailing boxes stay blank.
    function gapNumber(value, group, width) {
        const digits = Array.from({ length: width }, (_, digit) => value?.digits?.[`${group}:${digit}`] ?? '').join('');
        return digits === '' ? null : Number(digits);
    }

    function markRow(row) {
        const correct = row === 2;
        return { correct, feedback: correct ? '' : row === 3
            ? "That's all the spins. Tap how many times green came up."
            : `That's ${row === 0 ? 'red' : 'blue'}. Tap how many times green came up.` };
    }

    function markTry(index, value) {
        const numbers = tryWidths[index].map((width, group) => gapNumber(value, group, width));
        const lockedGroups = numbers.flatMap((number, group) => number === tryAnswers[index][group] ? [String(group)] : []);
        const correct = lockedGroups.length === numbers.length && (index !== 2 || value?.rowCorrect === true);
        let feedback;
        if (index === 0) feedback = correct
            ? 'Right. 100 ÷ 5 = 20, and 20 × 2 = 40. You would expect it to land on blue about 40 times.'
            : numbers[0] === 50 ? 'Divide by the 5 parts, not by 2.'
            : numbers[2] === 20 ? '20 is for one part. Blue has 2 parts, so multiply by 2.'
            : 'Divide 100 by the 5 parts, then multiply by the 2 blue parts.';
        else if (index === 1) feedback = correct ? 'Right. 0.3 × 300 = 90 late buses.'
            : numbers[0] === 30 ? '30 is one tenth of 300. 0.3 is three tenths, so work out 3 × 30.'
            : [900, 9].includes(numbers[0]) ? 'Check the size. 0.3 is less than a half, so the answer is less than 150.'
            : '0.3 is 3 tenths. Find one tenth of 300, then multiply by 3.';
        else feedback = correct
            ? 'Right. Green came up 32 times in 100 spins. 400 spins is 4 lots of 100, so 4 × 32 = 128. You would expect green about 128 times.'
            : numbers[2] === 32 ? "That's from 100 spins. You need 400 spins."
            : 'Divide 400 by 100, then multiply by 32.';
        const marks = {};
        tryWidths[index].forEach((width, group) => {
            for (let digit = 0; digit < width; digit++) {
                marks[`${group}:${digit}`] = lockedGroups.includes(String(group)) ? 'right' : 'wrong';
            }
        });
        return { correct, feedback, value: { ...value, digits: { ...value?.digits }, marks, lockedGroups } };
    }

    function guidedWidget(index) {
        return {
            keepValueOnRetry: true,
            isEmpty(value) {
                return index === 2 && value?.rowCorrect !== true ||
                    tryWidths[index].some((width, group) => gapNumber(value, group, width) === null);
            },
            mark: value => markTry(index, value),
            answerText: value => tryWidths[index].map((width, group) => gapNumber(value, group, width)).join(', '),
            render(host, { value, editable, onChange }) {
                const E = window.Maths1to9LessonEngine;
                let current = value;
                let canEdit = editable;
                let phase = 'answer';
                let timer;
                let table;
                let rowFeedback;
                let view;
                const picture = element('div', '', 'expected-picture');
                host.append(picture);
                if (index === 0) {
                    drawSpinWheel(picture, {
                        slices: Array.from({ length: 5 }, (_, part) => ({ colour: part < 2 ? '#93c5fd' : '#fff', label: '' })),
                        label: 'A spinner with 5 equal parts, 2 blue and 3 white.'
                    });
                    picture.append(element('p', 'It is spun 100 times.', 'expected-picture-caption'));
                } else if (index === 1) {
                    picture.append(element('p', 'The probability that a bus is late is 0.3. There are 300 buses.'));
                    drawSplitBar(picture, { total: 300, parts: 10, shaded: 3, colour: '#93c5fd', label: '300 buses' });
                } else {
                    table = drawResults(picture, {
                        title: '100 spins', total: 100,
                        rows: [{ name: 'Red', count: 23 }, { name: 'Blue', count: 45 }, { name: 'Green', count: 32 }],
                        onTap(row) {
                            if (!canEdit || current?.rowCorrect) return;
                            clearTimeout(timer);
                            const result = markRow(row);
                            current = { ...current, rowCorrect: result.correct, rowFeedback: result.feedback,
                                active: result.correct ? '0:0' : null };
                            view.update({ value: current, editable: canEdit, phase });
                            paint();
                            onChange(current);
                            if (!result.correct) {
                                table.setRing(row);
                                timer = setTimeout(() => table.setRing(null), 650);
                            } else view.focus();
                        }
                    });
                }

                const working = element('div', '', 'expected-guided-working');
                const slots = [];
                function gap(group) {
                    const entry = element('span', '', 'expected-number-gap');
                    entry.setAttribute('role', 'group');
                    entry.setAttribute('aria-label', `Gap ${group + 1}`);
                    for (let digit = 0; digit < tryWidths[index][group]; digit++) {
                        const button = element('button', '', 'digit-card-slot');
                        button.type = 'button';
                        button.setAttribute('aria-label', `Gap ${group + 1}, digit ${digit + 1}`);
                        entry.append(button);
                        slots.push({ id: `${group}:${digit}`, group: String(group), element: button,
                            allowed: saved => (index !== 2 || saved?.rowCorrect === true) && !saved?.lockedGroups?.includes(String(group)) });
                    }
                    return entry;
                }
                function line(...parts) {
                    const row = element('div', '', 'expected-guided-line');
                    row.append(...parts);
                    working.append(row);
                }
                if (index === 1) line(element('span', '0.3 × 300 ='), gap(0));
                else {
                    line(element('span', index === 0 ? '100 ÷ 5 =' : '400 ÷ 100 ='), gap(0));
                    line(gap(1), element('span', index === 0 ? '× 2 =' : '× 32 ='), gap(2));
                }
                host.append(working);
                const cardHost = element('div');
                host.append(cardHost);
                view = window.Maths1to9DigitCards.create(cardHost, {
                    value: current, editable: canEdit, slots, active: '0:0',
                    groups: Object.fromEntries(tryWidths[index].map((_, group) => [String(group), {
                        advance: 'right', wrap: false, next: group + 1 < tryWidths[index].length ? String(group + 1) : undefined
                    }])),
                    onChange(next) {
                        current = next;
                        paint();
                        onChange(current);
                    }
                });
                if (index === 2) {
                    rowFeedback = E.createFeedback('interactive', { correct: false, text: '', visible: false });
                    host.append(rowFeedback);
                }
                function paint() {
                    const ready = index !== 2 || current?.rowCorrect === true;
                    working.hidden = cardHost.hidden = !ready;
                    if (table) {
                        table.setRing(ready ? 2 : null);
                        table.counts[2].classList.toggle('is-correct-ring', ready);
                        table.buttons.forEach((button, row) => {
                            button.disabled = !canEdit || ready;
                            button.setAttribute('aria-pressed', String(ready && row === 2));
                        });
                        const text = phase === 'answer' && !ready ? current?.rowFeedback || '' : '';
                        rowFeedback.textContent = text;
                        rowFeedback.className = E.feedbackClassName('interactive', { correct: false, visible: Boolean(text) });
                    }
                }
                return {
                    update(next) {
                        clearTimeout(timer);
                        current = next.value;
                        canEdit = next.editable;
                        phase = next.phase;
                        view.update(next);
                        paint();
                    },
                    focus() {
                        if (index === 2 && !current?.rowCorrect) table.buttons[0].focus();
                        else view.focus();
                    },
                    destroy() { clearTimeout(timer); view.destroy(); }
                };
            }
        };
    }

    const practiceOrder = ['spinner', 'decimal', 'table', 'not', 'decimal', 'fair', 'round', 'table', 'spinner', 'not'];
    const spinnerColours = { red: '#fca5a5', blue: '#93c5fd', green: '#86efac', yellow: '#fde047' };
    const contextCounts = { spinner: 4, decimal: 4, table: 2, not: 3, round: 3 };

    function pickPractice(random, shared) {
        const previous = new Map();
        return practiceOrder.map((type, index) => {
            const item = { type, choice: [1, 3, 5, 7, 8].includes(index), seed: shared.randomInt(0, 4294967295, random) };
            if (contextCounts[type]) {
                // A repeated type has a different context even if the runner
                // changes its seed to avoid a seed used in an earlier session.
                const contexts = Array.from({ length: contextCounts[type] }, (_, context) => context)
                    .filter(context => context !== previous.get(type));
                item.context = contexts[shared.randomInt(0, contexts.length - 1, random)];
                previous.set(type, item.context);
            }
            return item;
        });
    }

    const decimal = value => String(Number(value.toFixed(8)));
    function rational(value) {
        const parts = String(value).trim().replace(/,/g, '').replace(/−/g, '-').split('/');
        if (parts.length > 2 || parts.some(part => !/^-?\d+(\.\d+)?$/.test(part))) return null;
        const pairs = parts.map(part => [Number(part.replace('.', '')), 10 ** (part.split('.')[1] || '').length]);
        const [a, b] = pairs[0], [c, d] = pairs[1] || [1, 1];
        return c === 0 ? null : [a * d, b * c];
    }
    function sameValue(a, b) {
        if (String(a) === String(b)) return true;
        const left = rational(a), right = rational(b);
        return Boolean(left && right && left[0] * right[1] === right[0] * left[1]);
    }

    function practiceData(item, random, shared) {
        const int = (min, max) => shared.randomInt(min, max, random);
        const pick = values => values[int(0, values.length - 1)];
        for (let attempt = 0; attempt < 1000; attempt++) {
            const context = item.context ?? int(0, (contextCounts[item.type] || 1) - 1);
            const data = { type: item.type, choice: item.choice, context, rules: [] };
            const rule = (value, feedback) => data.rules.push({ value: typeof value === 'number' ? decimal(value) : value, feedback });
            if (item.type === 'spinner') {
                data.q = pick([4, 5, 6, 8, 10]);
                data.k = int(2, data.q - 1);
                data.n = data.q * int(10, 60);
                data.colour = Object.keys(spinnerColours)[context];
                const { q, k, n, colour } = data;
                const part = n / q;
                data.expected = part * k;
                data.answer = String(data.expected);
                data.prompt = `A fair spinner has ${q} equal parts. ${k} are ${colour}. It's spun ${n} times. How many times would you expect it to land on ${colour}?`;
                data.feedback = `Yes. ${n} ÷ ${q} = ${part}, and ${part} × ${k} = ${data.answer}.`;
                rule(part, `That's for one part. Multiply by ${k}.`);
                rule(n * k, `You also need to divide by the ${q} parts.`);
                rule(n - data.expected, `That's how many don't land on ${colour}.`);
                data.fallback = `Divide ${n} by ${q}, then multiply by ${k}.`;
            } else if (item.type === 'decimal') {
                data.pNumerator = pick([10, 20, 30, 40, 50, 60, 70, 80, 90, 25, 75]);
                data.p = data.pNumerator / 100;
                data.n = int(2, 25) * 20;
                const { p, n } = data;
                data.expected = data.pNumerator * n / 100;
                data.answer = String(data.expected);
                data.prompt = [
                    `The probability a seed grows is ${p}. ${n} seeds are planted. How many would you expect to grow?`,
                    `The probability a bus is late is ${p}. There are ${n} buses. How many would you expect to be late?`,
                    `The probability a pack is rejected is ${p}. ${n} packs are checked. How many would you expect to be rejected?`,
                    `The probability a team wins a match is ${p}. It plays ${n} matches. How many would you expect it to win?`
                ][context];
                data.feedback = `Yes. ${p} × ${n} = ${data.answer}.`;
                rule(p, `That's the probability. Multiply it by ${n}.`);
                rule(n - data.expected, "That's how many times it doesn't happen.");
                rule(data.expected * 10, `Check the size. ${p} is less than 1, so the answer is less than ${n}.`);
                data.fallback = `Work out ${p} × ${n}.`;
            } else if (item.type === 'table') {
                data.total = pick([50, 100]);
                const total = data.total;
                const a = int(3, total - 6), b = int(3, total - a - 3), c = total - a - b;
                const names = context === 0 ? ['Red', 'Blue', 'Green'] : ["Didn't stop", "Stopped but didn't buy", 'Bought a drink'];
                data.rows = names.map((name, index) => ({ name, count: [a, b, c][index] }));
                data.rowIndex = context === 0 ? int(0, 2) : 2;
                data.r = data.rows[data.rowIndex].count;
                data.row = names[data.rowIndex].toLowerCase();
                data.n = total * int(2, 1000 / total);
                const { n, r, row } = data;
                const lots = n / total;
                data.title = `${total} ${context === 0 ? 'spins' : 'visitors'}`;
                data.expected = r * lots;
                data.answer = String(data.expected);
                data.prompt = context === 0
                    ? `The spinner is spun ${n} more times. How many times would you expect it to land on ${row}?`
                    : `How many of the next ${n} visitors would you expect to buy a drink?`;
                data.feedback = `Yes. ${n} ÷ ${total} = ${lots}, and ${lots} × ${r} = ${data.answer}.`;
                rule(r, `That's for the first ${total}. You need ${n}.`);
                rule(lots, `${n} ÷ ${total} = ${lots}. Now multiply by ${r}.`);
                rule(n - data.expected, context === 0 ? `That's how many times it won't land on ${row}.` : "That's how many won't buy a drink.");
                data.fallback = `Divide ${n} by ${total}, then multiply by ${r}.`;
            } else if (item.type === 'not') {
                data.n = int(2, 20) * 50;
                data.pNumerator = pick([12, 16, 24, 28, 32, 36, 44, 48, 20, 30, 40, 60, 70]);
                data.p = data.pNumerator / 100;
                const { n, p } = data;
                data.x = data.pNumerator * n / 100;
                data.expected = n - data.x;
                data.answer = String(data.expected);
                data.prompt = [
                    `A box holds ${n} buttons. The probability a button is square is ${p}. How many buttons would you expect not to be square?`,
                    `A shop sells ${n} light bulbs. The probability a bulb is faulty is ${p}. How many would you expect not to be faulty?`,
                    `A fair sells ${n} tickets. The probability a ticket wins a prize is ${p}. How many would you expect not to win?`
                ][context];
                const ones = ['square ones', 'faulty ones', 'winning tickets'][context];
                const event = ['square', 'faulty', 'a winner'][context];
                const pluralEvent = ['square', 'faulty', 'winners'][context];
                data.feedback = `Yes. ${p} × ${n} = ${data.x}, and ${n} − ${data.x} = ${data.answer}.`;
                rule(data.x, `That's the ${ones}. Take them away from ${n}.`);
                rule((100 - data.pNumerator) / 100, `That's the probability it's not ${event}. Multiply it by ${n}.`);
                rule(n - p, `You took the probability away from ${n}. Work out how many are ${pluralEvent} first.`);
                data.fallback = `Work out how many are ${pluralEvent}, then take that away from ${n}.`;
            } else if (item.type === 'fair') {
                data.n = 6 * int(5, 20);
                const n = data.n;
                data.expected = n / 6;
                data.answer = `You'd expect about ${n / 6} sixes, but you might get a few more or fewer.`;
                data.prompt = `A fair dice is rolled ${n} times. Which is true?`;
                data.feedback = `Yes. A six is 1/6, so you'd expect about ${n} ÷ 6 = ${n / 6}. Expected means about, not exactly.`;
                rule(`You will get exactly ${n / 6} sixes.`, 'Expected means about, not exactly. Chance makes the real count go up and down.');
                rule(`You'd expect about ${n / 2} sixes.`, `A dice has 6 sides, so a six is 1/6, not 1/2. ${n} ÷ 6 = ${n / 6}.`);
                rule("If there's been no six for a while, a six is more likely next.", "A dice doesn't remember. Every roll is still 1/6.");
            } else if (item.type === 'round') {
                data.pNumerator = int(1, 15);
                data.p = data.pNumerator / 100;
                data.n = int(100, 999);
                const { p, n } = data;
                const hundredths = data.pNumerator * n;
                if (hundredths % 100 === 0 || hundredths % 100 === 50) continue;
                data.raw = hundredths / 100;
                data.expected = Math.round(data.raw);
                data.answer = String(data.expected);
                data.unit = ['pack', 'pupil', 'egg'][context];
                data.prompt = [
                    `The probability a pack is rejected is ${p}. ${n} packs are checked. About how many would you expect to be rejected? Round to a whole number.`,
                    `The probability a pupil is absent is ${p}. There are ${n} pupils. About how many would you expect to be absent? Round to a whole number.`,
                    `The probability an egg is cracked is ${p}. There are ${n} eggs. About how many would you expect to be cracked? Round to a whole number.`
                ][context];
                data.feedback = `Yes. ${p} × ${n} = ${data.raw}, which rounds to ${data.answer}.`;
                rule(data.raw, `You can't have part of a ${data.unit}. Round to the nearest whole number.`);
                rule(data.raw < data.expected ? Math.floor(data.raw) : Math.ceil(data.raw),
                    `Round to the nearest whole number. ${data.raw} rounds to ${data.answer}.`);
                data.fallback = `Work out ${p} × ${n}, then round to a whole number.`;
            } else throw new Error(`Unknown expected outcomes type: ${item.type}.`);

            const candidates = [data.answer, ...data.rules.map(rule => rule.value)];
            if (candidates.some((value, index) => candidates.slice(0, index).some(other => sameValue(value, other)))) continue;
            if (data.choice) data.options = shared.shuffle([
                { label: data.answer, correct: true, feedback: data.feedback },
                ...data.rules.map(({ value, feedback }) => ({ label: value, correct: false, feedback }))
            ], random);
            return data;
        }
        throw new Error(`Could not make distinct answers for ${item.type}.`);
    }

    function markPractice(data, value) {
        const correct = sameValue(value, data.answer);
        return { correct, feedback: correct ? data.feedback
            : data.rules.find(rule => sameValue(value, rule.value))?.feedback || data.fallback };
    }

    function practiceQuestion(data) {
        const config = { questionType: data.type, prompt: data.prompt };
        if (data.type === 'spinner') config.figure = host => drawSpinWheel(host, {
            slices: Array.from({ length: data.q }, (_, part) => ({
                colour: part < data.k ? spinnerColours[data.colour] : '#fff', label: ''
            })),
            label: `A fair spinner with ${data.q} equal parts, ${data.k} ${data.colour}.`
        });
        if (data.type === 'table') config.figure = host => drawResults(host, {
            title: data.title, rows: data.rows, total: data.total
        });
        return data.choice ? { ...config, input: 'choice', options: data.options }
            : { ...config, input: 'number', answer: data.answer, feedback: data.feedback,
                rules: data.rules, fallback: data.fallback };
    }

    const helpers = { element, fractionHtml, drawSpinWheel, drawSplitBar, drawResults, barChart, arrowNote,
        tryTitles, tryAnswers, tryWidths, gapNumber, markRow, markTry, guidedWidget,
        practiceOrder, spinnerColours, pickPractice, practiceData, sameValue, markPractice, practiceQuestion };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else window.ExpectedOutcomes = helpers;
})();
