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

    const helpers = { element, fractionHtml, drawSpinWheel, drawSplitBar, drawResults, barChart, arrowNote,
        tryTitles, tryAnswers, tryWidths, gapNumber, markRow, markTry, guidedWidget };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else window.ExpectedOutcomes = helpers;
})();
