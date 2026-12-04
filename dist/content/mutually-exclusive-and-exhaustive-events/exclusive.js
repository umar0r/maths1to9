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

    // Lesson-owned text and table cells can use real italic elements.
    function appendItalicX(host, text) {
        String(text).split(/(\b\d*x\b)/).forEach(piece => {
            const match = piece.match(/^(\d*)x$/);
            if (match) {
                if (match[1]) host.append(document.createTextNode(match[1]));
                host.append(element('i', 'x'));
            } else if (piece) host.append(document.createTextNode(piece));
        });
    }

    // The engine supports { latex } for its own feedback. Allow a line break
    // between words so long feedback can still wrap on a phone.
    function richMath(text) {
        if (!/\b\d*x\b/.test(text)) return text;
        const escape = part => part.replace(/[\\{}$&#_%]/g, character => `\\${character}`);
        const operators = { '×': '\\times', '÷': '\\div', '−': '-' };
        const latex = String(text).split(/(\s+)/).map(word => /\s/.test(word) ? '\\ \\allowbreak '
            : word.split(/(\b\d*x\b|[×÷−])/).filter(Boolean).map(piece => /^\d*x$/.test(piece)
                ? piece : operators[piece] || `\\text{${escape(piece)}}`).join('')).join('');
        return { latex, text };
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
            else if (/^\d*x$/.test(String(value))) appendItalicX(cell, value);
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

    function markGuidedDecimal(value, screen = 2) {
        if (screen === 4) return { correct: value === 0.15, feedback: value === 0.15
            ? 'Yes. 0.3 + 0.4 = 0.7, 1 − 0.7 = 0.3, and 0.3 ÷ 2 = 0.15.'
            : value === 0.3 ? "That's what's left for green and yellow together. Halve it."
                : value === 0.7 ? "That's red and blue added. Take it away from 1, then halve it."
                    : value === 0.35 ? "You've halved red and blue. Take them away from 1 first, then halve what's left."
                        : "Take red and blue away from 1, then halve what's left." };
        if (screen === 5) return { correct: value === 0.45, feedback: value === 0.45
            ? 'Yes. 0.4 + x + 3x = 1, so 4x = 0.6 and x = 0.15. Yellow is 3x = 0.45.'
            : value === 0.15 ? "That's x. Yellow is 3x."
                : value === 0.6 ? "That's 4x, blue and yellow together. Find x, then yellow is 3x."
                    : value === 0.2 ? 'x + 3x is 4x, not 3x. Divide 0.6 by 4 to find x.'
                        : 'Write 0.4 + x + 3x = 1 and solve it. Then yellow is 3x.' };
        return { correct: value === 0.45, feedback: value === 0.45
            ? 'Yes. 0.35 + 0.2 = 0.55, and 1 − 0.55 = 0.45.'
            : value === 0.65 ? "You've taken away the win. Take away the draw too."
                : value === 0.8 ? "You've taken away the draw. Take away the win too."
                    : value === 0.55 ? "That's the win and the draw added. Now take it away from 1."
                        : 'Add the win and the draw, then take that away from 1.' };
    }

    function guidedWidget(screen) {
        const decimal = [2, 4, 5].includes(screen);
        const mark = value => decimal ? markGuidedDecimal(decimalNumber(value), screen) : markGuidedFraction(screen, value);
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
                return { ...result, feedback: richMath(result.feedback), value: scope.Maths1to9DigitCards.markedValue(value, marks) };
            },
            answerText(value) {
                if (decimal) return decimalNumber(value) === null ? '' : String(decimalNumber(value));
                return `${boxNumber(value, 'top')}/${boxNumber(value, 'bottom')}`;
            }
        };
    }

    const wheelColours = ['Red', 'Blue', 'Green', 'Yellow'];

    function twoMissingData(item, random, shared) {
        const int = (min, max) => shared.randomInt(min, max, random);
        if (item.type === 'three-times') {
            const x = [6, 9, 12, 15][int(0, 3)];
            const left = 4 * x;
            const a = int(5, 100 - left - 5), b = 100 - left - a;
            const answer = 3 * x;
            const options = [
                { cents: answer, correct: true,
                    feedback: `Yes. D is x and C is 3x, so 4x = ${decimalText(left)}. x = ${decimalText(x)}, and C is 3 × ${decimalText(x)} = ${decimalText(answer)}.` },
                { cents: x, correct: false,
                    feedback: "That's P(D). There are three times as many C counters, so C is 3x." },
                { cents: left, correct: false,
                    feedback: `That's C and D together. D is x and C is 3x, so 4x = ${decimalText(left)}.` },
                { cents: left / 3, correct: false,
                    feedback: 'C and D together are x + 3x = 4x. Divide by 4, not 3.' }
            ];
            return { type: item.type, x, left, a, b, answer,
                options: shared.shuffle(options.map(option => ({ ...option, label: decimalText(option.cents) })), random) };
        }
        const count = item.type === 'equal' ? 4 : int(3, 4);
        const names = wheelColours.slice(0, count);
        const unknown = shared.shuffle(Array.from({ length: count }, (_, i) => i), random).slice(0, 2);
        const known = Array.from({ length: count }, (_, i) => i).filter(i => !unknown.includes(i));
        const values = Array(count).fill(0);
        if (item.type === 'equal') {
            let a, b, sum;
            do {
                a = int(5, 60); b = int(5, 60); sum = a + b;
                // At 0.5, the known sum and what's left are the same mistake
                // value but need different hints. Choose a clearer table.
            } while (sum > 90 || sum % 2 || sum === 50);
            values[known[0]] = a; values[known[1]] = b;
            const left = 100 - sum, answer = left / 2;
            unknown.forEach(i => { values[i] = answer; });
            return { type: item.type, names, values, unknown, known, sum, left, answer };
        }
        const k = int(2, 4);
        const x = int(5, Math.min(20, Math.floor(80 / (k + 1))));
        const left = (k + 1) * x;
        values[unknown[0]] = x; values[unknown[1]] = k * x;
        const totalKnown = 100 - left;
        values[known[0]] = known.length === 1 ? totalKnown : int(5, totalKnown - 5);
        if (known.length === 2) values[known[1]] = totalKnown - values[known[0]];
        return { type: item.type, names, values, unknown, known, k, x, left, answer: k * x };
    }

    function twoMissingTable(data) {
        return {
            title: 'Where a spin wheel lands', names: data.names,
            values: data.values.map((cents, i) => data.unknown.includes(i)
                ? data.type === 'equal' ? null : i === data.unknown[0] ? 'x' : `${data.k}x`
                : decimalText(cents))
        };
    }

    function hundredths(value) {
        const text = String(value).trim().replace(/[−–]/g, '-').replace(/^(-?)\./, (_, sign) => `${sign}0.`);
        const match = text.match(/^(-?)(\d+)(?:\.(\d*))?$/);
        if (!match || /[1-9]/.test((match[3] || '').slice(2))) return null;
        const cents = Number(match[2]) * 100 + Number((match[3] || '').padEnd(2, '0').slice(0, 2));
        return (match[1] ? -1 : 1) * cents;
    }

    function markTwoMissing(data, value) {
        const cents = hundredths(value);
        const correct = cents === data.answer;
        if (data.type === 'equal') {
            const a = data.names[data.unknown[0]].toLowerCase();
            const b = data.names[data.unknown[1]].toLowerCase();
            const known = data.known.map(i => decimalText(data.values[i]));
            return { correct, feedback: correct
                ? `Yes. ${known[0]} + ${known[1]} = ${decimalText(data.sum)}, 1 − ${decimalText(data.sum)} = ${decimalText(data.left)}, and ${decimalText(data.left)} ÷ 2 = ${decimalText(data.answer)}.`
                : cents === data.left ? `That's what's left for ${a} and ${b} together. Halve it.`
                    : cents === data.sum ? "That's the ones you know added. Take it away from 1, then halve it."
                        : cents === data.sum / 2 ? "You've halved the ones you know. Take them away from 1 first, then halve what's left."
                            : "Take the ones you know away from 1, then halve what's left." };
        }
        const colour = data.names[data.unknown[1]], lower = colour.toLowerCase();
        return { correct, feedback: correct
            ? `Yes. ${data.k + 1}x = ${decimalText(data.left)}, so x = ${decimalText(data.x)}. ${colour} is ${data.k}x = ${decimalText(data.answer)}.`
            : cents === data.x ? `That's x. ${colour} is ${data.k}x.`
                : cents === data.left ? `That's ${data.k + 1}x, both together. Find x, then ${lower} is ${data.k}x.`
                    : data.left % data.k === 0 && cents === data.left / data.k
                        ? `x + ${data.k}x is ${data.k + 1}x, not ${data.k}x. Divide ${decimalText(data.left)} by ${data.k + 1} to find x.`
                        : `Write the equation and solve it. Then ${lower} is ${data.k}x.` };
    }

    function twoMissingQuestion(data) {
        if (data.type === 'three-times') return {
            questionType: data.type, input: 'choice',
            prompt: `A counter is A, B, C or D. P(A) = ${decimalText(data.a)} and P(B) = ${decimalText(data.b)}. There are three times as many C counters as D counters. What is P(C)?`,
            options: data.options.map(option => ({ ...option, feedback: richMath(option.feedback) }))
        };
        const equal = data.type === 'equal';
        const first = data.names[data.unknown[0]], second = data.names[data.unknown[1]].toLowerCase();
        const mistakes = equal ? [data.left, data.sum, data.sum / 2] : [data.x, data.left];
        if (!equal && data.left % data.k === 0) mistakes.push(data.left / data.k);
        const answer = decimalText(data.answer);
        return {
            questionType: data.type, input: 'number', answer,
            prompt: equal ? `${first} and ${second} are just as likely. What is the chance of ${first.toLowerCase()}?`
                : `What is the chance of ${second}?`,
            figure: host => drawProbTable(host, twoMissingTable(data)),
            feedback: richMath(markTwoMissing(data, answer).feedback),
            rules: mistakes.filter(cents => cents !== data.answer).map(cents => ({
                value: decimalText(cents), feedback: richMath(markTwoMissing(data, decimalText(cents)).feedback)
            })),
            fallback: richMath(markTwoMissing(data, '-1').feedback)
        };
    }

    const practiceTypes = ['not', 'not-fraction', 'missing', 'can-both', 'adds-to-1', 'equal', 'x-table', 'three-times'];
    const events = [
        ['the bus is late', "the bus isn't late"],
        ['it rains tomorrow', "it doesn't rain tomorrow"],
        ['a player scores a penalty', "the player doesn't score"],
        ['a game crashes', "the game doesn't crash"],
        ['a train is on time', "the train isn't on time"]
    ];
    const diceEvents = [
        { name: 'an odd number', numbers: [1, 3, 5] },
        { name: 'an even number', numbers: [2, 4, 6] },
        { name: 'a 6', numbers: [6] },
        { name: 'a 1', numbers: [1] },
        { name: 'more than 3', numbers: [4, 5, 6] },
        { name: 'less than 3', numbers: [1, 2] },
        { name: 'a multiple of 3', numbers: [3, 6] },
        { name: 'a prime number', numbers: [2, 3, 5] }
    ];
    const missingContexts = [
        { title: 'How a football match ends', names: ['Win', 'Draw', 'Lose'],
            outcomes: ['a win', 'a draw', 'a loss'] },
        { title: 'Where a spin wheel lands', names: ['Red', 'Blue', 'Green', 'Yellow'],
            outcomes: ['red', 'blue', 'green', 'yellow'] },
        { title: 'Picking a gem from the chest', names: ['Gold', 'Silver', 'Bronze'],
            outcomes: ['gold', 'silver', 'bronze'] },
        { title: 'How Ava gets to school', names: ['Walk', 'Bus', 'Car', 'Bike'],
            outcomes: ['walking', 'going by bus', 'going by car', 'cycling'] }
    ];

    function decimalText(hundredths) {
        return String(hundredths / 100);
    }

    function pickPractice(random, shared) {
        const pool = [...practiceTypes, 'equal', 'x-table'];
        const isChoice = type => ['can-both', 'adds-to-1', 'three-times'].includes(type);
        let ordered;
        do {
            ordered = shared.shuffle(pool, random);
        } while (ordered.some((type, index) => index > 1 && (
            type === ordered[index - 1] && type === ordered[index - 2] ||
            [type, ordered[index - 1], ordered[index - 2]].every(isChoice))));
        return ordered.map(type => ({ type, seed: shared.randomInt(0, 4294967295, random) }));
    }

    function practiceData(item, random, shared) {
        if (['equal', 'x-table', 'three-times'].includes(item.type)) return twoMissingData(item, random, shared);
        const int = (min, max) => shared.randomInt(min, max, random);
        const data = { type: item.type };
        if (item.type === 'not') {
            do { data.p = int(5, 95); } while (data.p === 50);
            data.event = events[int(0, events.length - 1)];
            data.answer = 100 - data.p;
            data.slip = [data.answer + 10, data.answer - 10]
                .find(n => n >= 0 && n <= 100 && n !== data.p);
        } else if (item.type === 'not-fraction') {
            data.bottom = int(3, 12);
            data.top = int(1, data.bottom - 1);
            data.answerTop = data.bottom - data.top;
        } else if (item.type === 'missing') {
            const context = missingContexts[int(0, missingContexts.length - 1)];
            const count = context.names.length === 4 ? int(3, 4) : 3;
            data.title = context.title;
            data.names = context.names.slice(0, count);
            data.outcomes = context.outcomes.slice(0, count);
            data.missing = int(0, count - 1);
            let known;
            do {
                known = Array.from({ length: count - 1 }, () => random() < .5 ? int(1, 12) * 5 : int(5, 60));
            } while (known.reduce((sum, n) => sum + n, 0) > 95);
            data.answer = 100 - known.reduce((sum, n) => sum + n, 0);
            data.values = [...known.slice(0, data.missing), data.answer, ...known.slice(data.missing)];
        } else if (item.type === 'can-both') {
            const disjoint = [], overlap = [];
            diceEvents.forEach((a, first) => diceEvents.slice(first + 1).forEach((b, offset) => {
                const second = first + offset + 1;
                const common = a.numbers.filter(n => b.numbers.includes(n));
                (common.length ? overlap : disjoint).push({ pair: [first, second], common });
            }));
            const pairs = [disjoint[int(0, disjoint.length - 1)], ...shared.shuffle(overlap, random).slice(0, 3)];
            data.options = shared.shuffle(pairs.map(({ pair, common }) => {
                const [a, b] = pair.map(index => diceEvents[index]);
                const label = `${a.name[0].toUpperCase()}${a.name.slice(1)} and ${b.name}`;
                return { label, pair, common, correct: common.length === 0,
                    feedback: common.length ? `Both can happen: ${common[0]} is ${a.name} and ${b.name}.`
                        : `Yes. No number is both ${a.name} and ${b.name}.` };
            }), random);
        } else if (item.type === 'adds-to-1') {
            data.options = shared.shuffle([100, 90, 110, 120].map(sum => {
                let values;
                do {
                    const first = int(5, Math.min(60, sum - 10));
                    const second = int(5, Math.min(60, sum - first - 5));
                    values = [first, second, sum - first - second];
                } while (values.some(n => n < 5 || n > 95));
                const [x, y, z] = values.map(decimalText);
                return { values, sum, label: `Red ${x}, Blue ${y}, Green ${z}`, correct: sum === 100,
                    feedback: sum === 100 ? `Yes. ${x} + ${y} + ${z} = 1.`
                        : `These add up to ${decimalText(sum)}. They must add up to 1.` };
            }), random);
        } else throw new Error(`Unknown probability type: ${item.type}`);
        return data;
    }

    function fractionValue(value) {
        const text = String(value ?? '').replace(/\s/g, '').replace(/[−–]/g, '-');
        const parts = text.split('/');
        if (parts.length > 2 || parts.some(part => !/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part))) return null;
        const top = Number(parts[0]), bottom = parts.length === 2 ? Number(parts[1]) : 1;
        return bottom === 0 || !Number.isFinite(top / bottom) ? null : { top, bottom };
    }

    function fractionFeedback(data) {
        const { bottom: b, top: a, answerTop: top } = data;
        const common = gcd(top, b);
        return `Yes. ${b}/${b} − ${a}/${b} = ${top}/${b}.` +
            (common > 1 ? ` In its simplest form that's ${top / common}/${b / common}.` : '');
    }

    function markPractice(data, value) {
        if (['equal', 'x-table'].includes(data.type)) return markTwoMissing(data, value);
        if (data.type === 'not-fraction') {
            const f = fractionValue(value);
            if (f && f.top * data.bottom === data.answerTop * f.bottom) {
                return { correct: true, feedback: fractionFeedback(data) };
            }
            return { correct: false, feedback: f && f.top * data.bottom === data.top * f.bottom
                ? "That's the chance of red. Take it away from 1."
                : f && f.bottom !== data.bottom ? `Keep the same bottom number: ${data.bottom}/${data.bottom} − ${data.top}/${data.bottom}.`
                    : `Write 1 as ${data.bottom}/${data.bottom}, then take away ${data.top}/${data.bottom}.` };
        }
        const n = Number(value);
        const correct = Number.isFinite(n) && Math.abs(n * 100 - data.answer) < 1e-9;
        if (data.type === 'not') {
            const p = decimalText(data.p), answer = decimalText(data.answer);
            return { correct, feedback: correct ? `Yes. 1 − ${p} = ${answer}.`
                : Math.abs(n * 100 - data.p) < 1e-9 ? "That's the chance it happens. Take it away from 1."
                    : Math.abs(n * 100 - (100 + data.p)) < 1e-9 ? "Take it away from 1, don't add it."
                        : Math.abs(n * 100 - data.slip) < 1e-9 ? `Line up the decimal points: 1.00 − ${p} = ${answer}.`
                            : `Work out 1 − ${p}.` };
        }
        const known = data.values.map((cents, index) => ({ cents, name: data.names[index].toLowerCase() }))
            .filter((_, index) => index !== data.missing);
        const sum = known.reduce((total, item) => total + item.cents, 0);
        const only = known.find(item => Math.abs(n * 100 - (100 - item.cents)) < 1e-9);
        return { correct, feedback: correct
            ? `Yes. ${known.map(item => decimalText(item.cents)).join(' + ')} = ${decimalText(sum)}, and 1 − ${decimalText(sum)} = ${decimalText(data.answer)}.`
            : Math.abs(n * 100 - sum) < 1e-9 ? "That's the ones you know added. Now take it away from 1."
                : known.length === 2 && only ? `You've only taken away ${only.name}. Take away ${known.find(item => item !== only).name} too.`
                    : 'Add the ones you know, then take that away from 1.' };
    }

    function practiceQuestion(data) {
        const { type } = data;
        if (['equal', 'x-table', 'three-times'].includes(type)) return twoMissingQuestion(data);
        if (type === 'can-both') return {
            questionType: type, input: 'choice', prompt: "You roll a dice once. Which two can't happen at the same time?",
            options: data.options, figure: host => drawDice(host)
        };
        if (type === 'adds-to-1') return {
            questionType: type, input: 'choice',
            prompt: 'A spin wheel only lands on red, blue or green. Which of these could be its probabilities?', options: data.options
        };
        if (type === 'not-fraction') {
            // The engine compares rule values as equivalent fractions too.
            const rules = [];
            const bottoms = [data.bottom, ...Array.from({ length: data.bottom * 2 }, (_, i) => i + 1)
                .filter(bottom => bottom !== data.bottom)];
            for (const bottom of bottoms) {
                for (let top = 0; top <= data.bottom; top++) {
                    const value = `${top}/${bottom}`;
                    const result = markPractice(data, value);
                    if (!result.correct) rules.push({ value, feedback: result.feedback });
                }
            }
            return {
                questionType: type, input: 'number', fractions: true,
                prompt: `A spin wheel lands on red with chance ${data.top}/${data.bottom}. What is the chance it doesn't land on red?`,
                answer: `${data.answerTop}/${data.bottom}`, feedback: fractionFeedback(data), rules,
                fallback: `Write 1 as ${data.bottom}/${data.bottom}, then take away ${data.top}/${data.bottom}.`
            };
        }
        const values = type === 'not' ? [data.p, 100 + data.p, data.slip]
            : [100 - data.answer, ...data.values.filter((_, i) => i !== data.missing).map(n => 100 - n)];
        const answer = decimalText(data.answer);
        return {
            questionType: type, input: 'number',
            prompt: type === 'not' ? `The chance that ${data.event[0]} is ${decimalText(data.p)}. What is the chance that ${data.event[1]}?`
                : `What is the chance of ${data.outcomes[data.missing]}?`,
            answer, feedback: markPractice(data, answer).feedback,
            rules: values.map(decimalText).map(value => ({ value, ...markPractice(data, value) })).filter(rule => !rule.correct),
            fallback: type === 'not' ? `Work out 1 − ${decimalText(data.p)}.` : 'Add the ones you know, then take that away from 1.',
            ...(type === 'missing' ? { figure: host => drawProbTable(host, {
                title: data.title, names: data.names, values: data.values.map((n, i) => i === data.missing ? null : decimalText(n))
            }) } : {})
        };
    }

    const helpers = {
        appendItalicX, richMath, fractionHtml, sumLine, drawScale, snapScale, drawRings,
        drawResultBar, drawProbTable, drawRainScale, drawSevenths,
        drawDice, fractionBoxes, boxNumber, decimalBoxes, decimalNumber,
        markSnow, markGuidedFraction, markGuidedDecimal, guidedWidget,
        practiceTypes, events, diceEvents, missingContexts, decimalText, pickPractice, practiceData,
        fractionValue, markPractice, practiceQuestion,
        wheelColours, twoMissingData, twoMissingTable, hundredths, markTwoMissing, twoMissingQuestion
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else scope.MutuallyExclusiveEvents = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
