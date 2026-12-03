(scope => {
    'use strict';

    function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function reduce(n, d) {
        const g = gcd(n, d);
        return { top: n / g, bottom: d / g };
    }

    function formatLabel(kind, i, steps) {
        const v = i / steps;
        if (kind === 'fractions') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            const r = reduce(i, steps);
            return `${r.top}/${r.bottom}`;
        }
        if (kind === 'decimals') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            let s = v.toFixed(4);
            s = s.replace(/0+$/, '').replace(/\.$/, '');
            if (s === '' || s === '-0') s = '0';
            return s;
        }
        if (kind === 'percentages') {
            return `${Math.round(v * 100)}%`;
        }
        if (kind === 'halves') return i === 0 || i === steps || i * 2 === steps ? String(v) : '';
        if (kind === 'ends') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            return '';
        }
        return '';
    }

    function makeRow(container, className) {
        const row = document.createElement('div');
        row.className = className;
        container.append(row);
        return row;
    }

    function posSpan(row, htmlOrText, percent, className, isHtml) {
        const span = document.createElement('span');
        span.className = className;
        span.style.left = percent + '%';
        if (isHtml) span.innerHTML = htmlOrText;
        else span.textContent = htmlOrText;
        row.append(span);
        return span;
    }

    function drawScale(host, options = {}) {
        const steps = options.steps || 4;
        const labels = Array.isArray(options.labels) ? options.labels : [options.labels || 'ends'];
        const line = document.createElement('div');
        line.className = 'prob-line';
        line.setAttribute('role', 'img');
        line.setAttribute('aria-label', `Probability scale from 0 to 1, in ${steps} equal steps.`);
        const track = document.createElement('div');
        track.className = 'prob-track';
        const ticks = document.createElement('div');
        ticks.className = 'prob-ticks';
        for (let index = 0; index <= steps; index++) {
            const tick = document.createElement('span');
            tick.style.left = `${index / steps * 100}%`;
            if (options.words && index / steps === .5) tick.className = 'prob-half';
            ticks.append(tick);
        }
        track.append(ticks);
        line.append(track);
        host.append(line);

        if (options.stretches) {
            const brackets = makeRow(track, 'prob-brackets');
            posSpan(brackets, 'Unlikely', 0, 'prob-bracket prob-bracket--left');
            posSpan(brackets, 'Likely', 50, 'prob-bracket prob-bracket--right');
        }
        (options.dots || []).forEach((dot, index) => {
            posSpan(track, '', dot.value * 100, 'prob-marker');
            posSpan(track, dot.label || String.fromCharCode(65 + index), dot.value * 100, 'prob-dot-value');
        });
        // Only the ticks draw a line. Label rows occupy their own height in
        // normal flow, including enough room for a stacked fraction.
        labels.forEach(kind => {
            const row = makeRow(track, `prob-labels${kind === 'fractions' ? ' prob-labels--fractions' : ''}`);
            for (let index = 0; index <= steps; index++) {
                const text = formatLabel(kind, index, steps);
                const fraction = kind === 'fractions' && text.includes('/');
                const html = fraction ? fractionHtml(...text.split('/')) : text;
                const label = posSpan(row, html, index / steps * 100, '', fraction);
                if (options.words && index / steps === .5) label.className = 'prob-half-label';
            }
        });
        if (options.words) {
            const words = makeRow(track, 'prob-words');
            ['Impossible', 'Even chance', 'Certain'].forEach((word, index) => {
                posSpan(words, word, index * 50, '');
            });
        }
        const notes = options.notes || [];
        if (notes.length) {
            line.classList.add('pv-notes');
            const labels = makeRow(line, 'pv-notes__labels');
            const spans = notes.map((note, index) => {
                const span = document.createElement('span');
                span.textContent = note.text;
                // Mirror the label order as well as the arrow starts, so the
                // leftward curves stay separate on their way up to the line.
                span.style.gridRow = String(notes.length - index);
                labels.append(span);
                return span;
            });
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('class', 'pv-notes__arrows');
            svg.setAttribute('aria-hidden', 'true');
            line.append(svg);
            function drawArrows() {
                if (!line.isConnected) { observer.disconnect(); return; }
                const origin = line.getBoundingClientRect();
                const axis = ticks.getBoundingClientRect();
                svg.setAttribute('width', origin.width);
                svg.setAttribute('height', origin.height);
                svg.replaceChildren();
                notes.forEach((note, index) => {
                    const label = spans[index].getBoundingClientRect();
                    const tx = axis.left + note.targetPercent / 100 * axis.width - origin.left;
                    const ty = axis.top - origin.top + 6;
                    const leftward = tx < label.left + label.width / 2 - origin.left;
                    const sx = (leftward ? label.left - 8 : label.right + 8) - origin.left;
                    const sy = label.top + label.height / 2 - origin.top;
                    const path = document.createElementNS(ns, 'path');
                    path.setAttribute('d', `M ${sx} ${sy} C ${sx + (tx - sx) * 0.55} ${sy + 3}, ${tx + 2} ${sy - (sy - ty) * 0.35}, ${tx} ${ty}`
                        + ` M ${tx - 6} ${ty + 9} L ${tx} ${ty} L ${tx + 6} ${ty + 8}`);
                    svg.append(path);
                });
            }
            const observer = new ResizeObserver(drawArrows);
            observer.observe(line);
            requestAnimationFrame(drawArrows);
        }
        return line;
    }

    function snapScale(clientX, left, width, steps) {
        const tick = Math.round((clientX - left) / width * steps);
        return Math.max(0, Math.min(steps, tick)) / steps;
    }


    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    // Where the dots sit on a dice face, in the face's 60 × 60 boxes.
    const DOT_POSITIONS = {
        tl: [15, 15], tr: [45, 15], ml: [15, 30], c: [30, 30],
        mr: [45, 30], bl: [15, 45], br: [45, 45]
    };

    const FACE_DOTS = {
        1: ['c'],
        2: ['tl', 'br'],
        3: ['tl', 'c', 'br'],
        4: ['tl', 'tr', 'bl', 'br'],
        5: ['tl', 'tr', 'c', 'bl', 'br'],
        6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br']
    };

    // A picture the pupil looks at, described once for a screen reader.
    function picture(label, className, { interactive = false } = {}) {
        const box = element('div', '', `prob-picture ${className}`);
        box.setAttribute('role', interactive ? 'group' : 'img');
        box.setAttribute('aria-label', label);
        return box;
    }

    // Six dice faces, 1 to 6. `picked` holds the faces that count.
    function drawDice(host, { picked = [], onPick = null, label = '' } = {}) {
        const described = label || (picked.length
            ? `Six dice faces, 1 to 6. Picked out: ${picked.join(' and ')}.`
            : 'Six dice faces, 1 to 6.');
        const box = picture(described, 'prob-dice', { interactive: Boolean(onPick) });
        const faces = [1, 2, 3, 4, 5, 6].map(number => {
            const face = onPick
                ? element('button', '', 'prob-die prob-die--tap')
                : element('span', '', 'prob-die');
            if (onPick) {
                face.type = 'button';
                face.setAttribute('aria-label', `Face ${number}`);
                face.setAttribute('aria-pressed', String(picked.includes(number)));
                face.addEventListener('click', () => onPick(number));
            }
            if (picked.includes(number)) face.classList.add('is-picked');
            const dots = FACE_DOTS[number].map(place => {
                const [x, y] = DOT_POSITIONS[place];
                return `<circle class="prob-die__dot" cx="${x}" cy="${y}" r="5.5"/>`;
            }).join('');
            face.innerHTML = `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 60 60" aria-hidden="true">` +
                `<rect class="prob-die__box" x="3" y="3" width="54" height="54" rx="10"/>` +
                `${dots}</svg>`;
            box.append(face);
            return face;
        });
        host.append(box);
        return { box, faces };
    }

    // The stacked fraction the pupil fills with the number cards: two boxes on
    // top, two underneath. A one-digit number goes in the right-hand box.
    function fractionBoxes(host, { label, value = null, editable = true, onChange = () => {} } = {}) {
        const wrap = element('div', '', 'prob-fraction-boxes');
        const entry = element('div', '', 'prob-fraction-boxes__entry');
        entry.append(element('span', label, 'prob-fraction-boxes__label'));
        const stack = element('div', '', 'prob-fraction-boxes__stack');
        const slots = [];
        [['top', 'Top'], ['bottom', 'Bottom']].forEach(([group, name]) => {
            const row = element('div', '', `prob-fraction-box${group === 'bottom' ? ' prob-fraction-box--bottom' : ''}`);
            ['left', 'right'].forEach(side => {
                const slot = element('button', '', 'digit-card-slot');
                slot.type = 'button';
                slot.setAttribute('aria-label', `${name} number, ${side} box`);
                row.append(slot);
                slots.push({ id: `${group}:${side}`, element: slot, group });
            });
            stack.append(row);
        });
        entry.append(stack);
        wrap.append(entry);
        host.append(wrap);
        const view = scope.Maths1to9DigitCards.create(wrap, {
            slots,
            groups: {
                // Write the top number, then the bottom one starts in its right box.
                top: { advance: 'right', wrap: false, next: 'bottom' },
                bottom: { advance: 'left', wrap: false }
            },
            active: 'top:right',
            value,
            editable,
            onChange
        });
        return { wrap, view, slots };
    }

    // The number in one group of boxes: "16" from a 1 and a 6, "3" from an
    // empty left box and a 3. Null until at least one box is filled.
    function boxNumber(value, group) {
        const digits = value?.digits || {};
        const text = `${digits[`${group}:left`] ?? ''}${digits[`${group}:right`] ?? ''}`;
        return text === '' ? null : Number(text);
    }

    function sumLine({ label, top, bottom, explained = false }) {
        const line = element('p', '', 'prob-sum-line');
        line.append(element('span', label, 'prob-sum-line__label'));
        line.insertAdjacentHTML('beforeend', fractionHtml(top, bottom));
        if (explained) {
            const fraction = line.querySelector('.prob-frac');
            fraction.classList.add('prob-frac--explained');
            fraction.setAttribute('aria-label', `${top} of ${bottom}: ways it can happen out of everything that could happen`);
            fraction.append(
                element('span', 'ways it can happen', 'prob-frac-note prob-frac-note--top'),
                element('span', 'everything that could happen', 'prob-frac-note prob-frac-note--bottom')
            );
        }
        return line;
    }

    function drawRings(host, rings) {
        const picture = element('div', '', 'exclusive-rings');
        rings.forEach(ring => {
            const group = element('div', '', 'exclusive-ring-group');
            group.append(element('h4', ring.name));
            group.append(element('div', ring.numbers.join(', '), 'exclusive-ring'));
            picture.append(group);
        });
        host.append(picture);
    }

    function drawResultBar(host, parts) {
        const picture = element('div', '', 'exclusive-results');
        const ends = element('div', '', 'exclusive-result-ends');
        ends.append(element('span', '0'), element('span', '1'));
        const bar = element('div', '', 'exclusive-result-bar');
        parts.forEach((part, index) => {
            const section = element('div', '', `exclusive-result-part exclusive-colour-${index}`);
            section.style.flex = String(part.value);
            section.append(element('span', part.name), element('span', String(part.value)));
            bar.append(section);
        });
        picture.append(ends, bar);
        host.append(picture);
    }

    function drawProbTable(host, { title, names, values, highlight = [] }) {
        const table = element('table', '', 'exclusive-prob-table');
        table.append(element('caption', title));
        const head = document.createElement('thead');
        const headings = document.createElement('tr');
        const corner = element('td');
        headings.append(corner);
        names.forEach(name => {
            const cell = element('th', name);
            cell.scope = 'col';
            headings.append(cell);
        });
        head.append(headings);
        const body = document.createElement('tbody');
        const row = document.createElement('tr');
        const label = element('th', 'Probability');
        label.scope = 'row';
        row.append(label);
        values.forEach((value, index) => {
            const cell = element('td');
            if (value === '') cell.append(element('span', '', 'exclusive-missing-box'));
            else if (String(value).includes('/')) cell.innerHTML = fractionHtml(...String(value).split('/'));
            else cell.textContent = value === null ? '?' : String(value);
            if (highlight.includes(index)) cell.classList.add('is-highlighted');
            row.append(cell);
        });
        body.append(row);
        table.append(head, body);
        host.append(table);
        return table;
    }

    function drawRainScale(host) {
        const line = drawScale(host, {
            steps: 10, labels: 'halves',
            dots: [{ value: 0.3, label: 'Rain 0.3' }, { value: 0.7, label: 'No rain 0.7' }]
        });
        const track = line.querySelector('.prob-track');
        const ns = 'http://www.w3.org/2000/svg';
        const hop = document.createElementNS(ns, 'svg');
        hop.setAttribute('viewBox', '0 0 100 40');
        hop.setAttribute('preserveAspectRatio', 'none');
        hop.setAttribute('class', 'exclusive-hop');
        hop.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', 'M 30 40 Q 65 -10 100 40');
        hop.append(path);
        track.append(hop);
        posSpan(track, '0.7', 65, 'exclusive-hop-label');
        return line;
    }

    function drawSevenths(host) {
        const picture = element('div', '', 'exclusive-sevenths');
        const labels = element('div', '', 'exclusive-sevenths-labels');
        labels.append(element('span', 'Win'), element('span', 'Not win'));
        const bar = element('div', '', 'exclusive-sevenths-bar');
        for (let index = 0; index < 7; index++) {
            bar.append(element('span', '', index < 2 ? 'is-win' : ''));
        }
        picture.append(labels, bar);
        host.append(picture);
    }

    function decimalBoxes(host, { places = 2, value = null, editable = true, onChange = () => {} } = {}) {
        const wrap = element('div', '', 'exclusive-decimal-boxes');
        const entry = element('div', '', 'exclusive-decimal-entry');
        entry.append(element('span', '0.', 'exclusive-decimal-prefix'));
        const slots = Array.from({ length: places }, (_, index) => {
            const button = element('button', '', 'digit-card-slot');
            button.type = 'button';
            button.setAttribute('aria-label', index === 0 ? 'Tenths digit' : 'Hundredths digit');
            entry.append(button);
            return { id: `decimal:${index}`, element: button, group: 'decimal' };
        });
        wrap.append(entry);
        host.append(wrap);
        return scope.Maths1to9DigitCards.create(wrap, {
            slots, groups: { decimal: { advance: 'right', wrap: false } },
            active: 'decimal:0', value, editable, onChange
        });
    }

    function decimalNumber(value) {
        const digits = value?.digits || {};
        return digits['decimal:0'] === undefined || digits['decimal:1'] === undefined
            ? null : Number(`0.${digits['decimal:0']}${digits['decimal:1']}`);
    }

    function markSnow(value) {
        if (value === 0.8) return { correct: true, feedback: 'Yes. 1 − 0.2 = 0.8.' };
        return { correct: false, feedback: value === 0.2
            ? "That's the chance it snows. The chance it doesn't is 1 − 0.2."
            : value === 0 || value === 1
                ? "It might snow or it might not, so the chance isn't 0 or 1. Work out 1 − 0.2."
                : "Count the steps from 0.2 up to 1. That's the chance it doesn't snow." };
    }

    function markGuidedFraction(screen, value) {
        const top = boxNumber(value, 'top'), bottom = boxNumber(value, 'bottom');
        const expectedTop = screen === 1 ? 5 : 2, expectedBottom = screen === 1 ? 6 : 10;
        const correct = top !== null && bottom > 0 && top * expectedBottom === expectedTop * bottom;
        let feedback;
        if (screen === 1) {
            feedback = correct ? 'Yes. 6/6 − 1/6 = 5/6.'
                : top === 1 && bottom === 6 ? "That's the chance of a 6. Take it away from 1."
                    : bottom !== 6 ? 'Keep the same bottom number: 6/6 − 1/6.'
                        : 'Write 1 as 6/6, then take away 1/6.';
        } else {
            feedback = correct ? 'Yes. 3/10 + 5/10 = 8/10, and 10/10 − 8/10 = 2/10.'
                : top === 8 && bottom === 10 ? "That's gold and silver added. Take it away from 10/10."
                    : top === 7 && bottom === 10 ? "You've taken away gold. Take away silver too."
                        : top === 5 && bottom === 10 ? "You've taken away silver. Take away gold too."
                            : bottom !== 10 ? 'Keep the same bottom number: 10.'
                                : 'Add the ones you know, then take that away from 1.';
        }
        return { correct, feedback };
    }

    function markGuidedDecimal(value) {
        return { correct: value === 0.45, feedback: value === 0.45
            ? 'Yes. 0.35 + 0.2 = 0.55, and 1 − 0.55 = 0.45.'
            : value === 0.65 ? "You've taken away the win. Take away the draw too."
                : value === 0.8 ? "You've taken away the draw. Take away the win too."
                    : value === 0.55 ? "That's the win and the draw added. Now take it away from 1."
                        : 'Add the win and the draw, then take that away from 1.' };
    }

    function guidedWidget(screen) {
        const decimal = screen === 2;
        const mark = value => decimal ? markGuidedDecimal(decimalNumber(value)) : markGuidedFraction(screen, value);
        return {
            keepValueOnRetry: true,
            render(host, { value, editable, onChange }) {
                if (decimal) return decimalBoxes(host, { value, editable, onChange });
                return fractionBoxes(host, {
                    label: screen === 1 ? 'P(not a 6) =' : 'P(bronze) =', value, editable, onChange
                }).view;
            },
            isEmpty(value) {
                return decimal ? decimalNumber(value) === null
                    : boxNumber(value, 'top') === null || boxNumber(value, 'bottom') === null;
            },
            mark(value) {
                const result = mark(value);
                const marks = Object.fromEntries((decimal ? ['decimal:0', 'decimal:1']
                    : ['top:left', 'top:right', 'bottom:left', 'bottom:right'])
                    .filter(id => value?.digits?.[id] !== undefined)
                    .map(id => [id, result.correct ? 'right' : 'wrong']));
                return { ...result, value: scope.Maths1to9DigitCards.markedValue(value, marks) };
            },
            answerText(value) {
                if (decimal) return decimalNumber(value) === null ? '' : String(decimalNumber(value));
                return `${boxNumber(value, 'top')}/${boxNumber(value, 'bottom')}`;
            }
        };
    }

    const helpers = {
        fractionHtml, sumLine, drawScale, snapScale, drawRings,
        drawResultBar, drawProbTable, drawRainScale, drawSevenths,
        drawDice, fractionBoxes, boxNumber, decimalBoxes, decimalNumber,
        markSnow, markGuidedFraction, markGuidedDecimal, guidedWidget
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else scope.MutuallyExclusiveEvents = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
