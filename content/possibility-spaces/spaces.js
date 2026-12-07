(() => {
    'use strict';

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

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

    // Six dice faces, 1 to 6. `picked` holds the faces that count.
    function drawDice(host, { picked = [], onPick = null, label = '', numbers = [1, 2, 3, 4, 5, 6] } = {}) {
        const described = label || (picked.length
            ? `Six dice faces, 1 to 6. Picked out: ${picked.join(' and ')}.`
            : 'Six dice faces, 1 to 6.');
        const box = picture(described, 'prob-dice', { interactive: Boolean(onPick) });
        const faces = numbers.map(number => {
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

    function drawCoin(host) {
        const coin = picture('A coin showing heads.', 'spaces-coin');
        coin.append(element('span', 'H'));
        host.append(coin);
        return coin;
    }

    // Each row stays together, so the order of the results is easy to follow.
    function drawList(host, rows, notes = []) {
        const list = element('div', '', 'spaces-list');
        list.setAttribute('role', 'list');
        rows.forEach((row, index) => {
            const line = element('div', '', 'spaces-list__row');
            line.setAttribute('role', 'listitem');
            const results = element('span', '', 'spaces-list__results');
            const entries = Array.isArray(row) ? row : row.split(' ');
            entries.forEach(text => results.append(element('span', text)));
            line.append(results);
            if (notes[index]) line.append(element('span', notes[index], 'spaces-list__note'));
            list.append(line);
        });
        host.append(list);
        return list;
    }

    // A real table keeps each result with its row and column headings.
    // ringed uses zero-based [row, column] pairs; marks names rows and columns.
    function drawGrid(host, { corner = '', rowLabels, colLabels, cells, ringed = [], marks = {} }) {
        const frame = element('div', '', 'spaces-grid');
        const table = element('table', '', 'spaces-grid__table');
        table.setAttribute('aria-label', 'Possibility space');
        const head = document.createElement('thead');
        const header = document.createElement('tr');
        function content(cell, text) {
            const value = element('span', text == null ? '' : String(text), 'spaces-grid__value');
            cell.append(value);
            return value;
        }
        const cornerCell = document.createElement('th');
        content(cornerCell, corner);
        header.append(cornerCell);
        colLabels.forEach(label => {
            const cell = document.createElement('th');
            cell.scope = 'col';
            content(cell, label);
            header.append(cell);
        });
        head.append(header);
        const body = document.createElement('tbody');
        const boxes = cells.map((row, rowIndex) => {
            const line = document.createElement('tr');
            const label = document.createElement('th');
            label.scope = 'row';
            content(label, rowLabels[rowIndex]);
            line.append(label);
            const results = row.map((text, colIndex) => {
                const cell = document.createElement('td');
                const value = content(cell, text);
                if (ringed.some(([r, c]) => r === rowIndex && c === colIndex)) {
                    value.classList.add('is-ringed');
                }
                line.append(cell);
                return cell;
            });
            body.append(line);
            return results;
        });
        table.append(head, body);
        frame.append(table);
        if (marks.rows) {
            frame.classList.add('spaces-grid--row-mark');
            frame.append(element('span', marks.rows, 'spaces-grid__row-mark'));
        }
        if (marks.columns) {
            frame.classList.add('spaces-grid--column-mark');
            frame.append(element('span', marks.columns, 'spaces-grid__column-mark'));
        }
        frame.style.setProperty('--grid-columns', String(colLabels.length + 1));
        host.append(frame);
        return { frame, table, cells: boxes };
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
            // A thin slice has no room for its number.
            const number = size >= 30
                ? `<circle cx="${labelX}" cy="${labelY}" r="9" fill="#ffffff" opacity=".92"/>` +
                    `<text x="${labelX}" y="${labelY + 4.5}" text-anchor="middle" font-size="12" ` +
                    `font-weight="800" fill="#1c2b4a">${index + 1}</text>`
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
        const view = window.Maths1to9DigitCards.create(wrap, {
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


    function pairsFor(letters) {
        return letters.flatMap((a, index) => letters.slice(index + 1).map(b => a + b));
    }

    function addPair(found, first, second) {
        if (first === second) return { found: [...found], selected: null, feedback: '' };
        const pair = [first, second].sort().join('');
        if (found.includes(pair)) return {
            found: [...found], selected: null,
            feedback: `You've already got ${pair}. BA and AB are the same pair.`
        };
        const next = [...found, pair].sort();
        return { found: next, selected: null, correct: next.length === 10,
            feedback: next.length === 10
                ? "Yes. That's all 10 pairs: 4 with A, 3 more with B, 2 more with C and 1 more with D." : '' };
    }

    const gridBlanks = [[0, 2], [1, 2], [2, 0], [2, 1]];

    function markTotals(value) {
        const marks = {};
        gridBlanks.forEach(([r, c], i) => {
            marks[`cell:${i}`] = Number(value?.digits?.[`cell:${i}`]) === r + c + 2 ? 'right' : 'wrong';
        });
        const correct = Object.values(marks).every(mark => mark === 'right');
        return { correct, feedback: correct
            ? 'Yes. Each square is its row number add its column number.'
            : 'Add the number at the start of the row to the number at the top of the column.', marks };
    }

    function markResults(number) {
        return { correct: number === 18, feedback: number === 18
            ? 'Yes. 3 colours × 6 numbers = 18.'
            : number === 9 ? "Times them, don't add. 3 × 6."
                : number === 6 || number === 3 ? 'Each colour can go with any of the 6 numbers. 3 × 6.'
                    : 'Times the number of colours by the number of dice numbers.' };
    }

    function markSevens(rings) {
        const wrong = rings.filter(([r, c]) => r + c + 2 !== 7);
        const kept = rings.filter(([r, c]) => r + c + 2 === 7);
        const correct = !wrong.length && kept.length === 6;
        return { correct, wrong, rings: kept, feedback: correct
            ? 'Yes. 6 squares make 7, so P(total of 7) = 6/36.'
            : wrong.length ? "That square isn't 7. Only ring the 7s."
                : 'Good so far. There are more 7s. Look along the diagonal.' };
    }

    function numberBoxes(host, { value, editable, onChange }) {
        const entry = element('div', 'Results =', 'spaces-number-entry');
        const slots = ['left', 'right'].map(side => {
            const button = element('button', '', 'digit-card-slot');
            button.type = 'button';
            button.setAttribute('aria-label', `Results, ${side} box`);
            entry.append(button);
            return { id: `answer:${side}`, element: button, group: 'answer' };
        });
        host.append(entry);
        return window.Maths1to9DigitCards.create(host, {
            slots, groups: { answer: { advance: 'right' } }, active: 'answer:left', value, editable, onChange
        });
    }

    function answerNumber(value) {
        const digits = value?.digits || {};
        const text = `${digits['answer:left'] ?? ''}${digits['answer:right'] ?? ''}`;
        return text === '' ? null : Number(text);
    }

    function guidedWidget(screen) {
        if (screen === 1) return {
            keepValueOnRetry: true,
            render(host, options) {
                const grid = drawGrid(host, {
                    corner: '+', rowLabels: [1, 2, 3], colLabels: [1, 2, 3],
                    cells: [[2, 3, null], [3, 4, null], [null, null, 6]]
                });
                const slots = gridBlanks.map(([r, c], i) => {
                    const slot = element('button', '', 'digit-card-slot');
                    slot.type = 'button';
                    slot.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}`);
                    grid.cells[r][c].replaceChildren(slot);
                    return { id: `cell:${i}`, element: slot, group: 'totals',
                        allowed: value => !value?.locked?.includes(`cell:${i}`) };
                });
                grid.table.classList.add('spaces-grid__table--slots');
                return window.Maths1to9DigitCards.create(host, {
                    ...options, slots, groups: { totals: { advance: 'right' } }, active: 'cell:0'
                });
            },
            isEmpty: value => gridBlanks.some((_, i) => value?.digits?.[`cell:${i}`] === undefined),
            mark(value) {
                const result = markTotals(value);
                return { ...result, value: {
                    ...window.Maths1to9DigitCards.markedValue(value, result.marks),
                    locked: Object.keys(result.marks).filter(id => result.marks[id] === 'right')
                } };
            },
            answerText: value => gridBlanks.map((_, i) => value?.digits?.[`cell:${i}`] ?? '').join(', ')
        };
        if (screen === 2) return {
            keepValueOnRetry: true, render: numberBoxes,
            isEmpty: value => answerNumber(value) === null,
            mark: value => markResults(answerNumber(value)),
            answerText: value => String(answerNumber(value) ?? '')
        };
        return {
            keepValueOnRetry: true,
            render(host, { value, editable, onChange }) {
                const numbers = [1, 2, 3, 4, 5, 6];
                const grid = drawGrid(host, { corner: '+', rowLabels: numbers, colLabels: numbers,
                    cells: numbers.map(r => numbers.map(c => r + c)) });
                let current = value || { rings: [] };
                let enabled = editable;
                let timer;
                const buttons = grid.cells.map((row, r) => row.map((cell, c) => {
                    const button = element('button', String(r + c + 2), 'spaces-grid__value spaces-grid__tap');
                    button.type = 'button';
                    button.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}, total ${r + c + 2}`);
                    button.addEventListener('click', () => {
                        if (!enabled) return;
                        const exists = current.rings.some(([a, b]) => a === r && b === c);
                        current = { rings: exists ? current.rings.filter(([a, b]) => a !== r || b !== c)
                            : [...current.rings, [r, c]] };
                        paint();
                        onChange(current);
                    });
                    cell.replaceChildren(button);
                    return button;
                }));
                function paint(phase) {
                    buttons.forEach((row, r) => row.forEach((button, c) => {
                        const picked = current.rings.some(([a, b]) => a === r && b === c);
                        button.disabled = !enabled;
                        button.classList.toggle('is-ringed', picked);
                        button.classList.toggle('is-right', phase === 'correct' && picked);
                        button.classList.toggle('is-flashing', Boolean(current.wrong?.some(([a, b]) => a === r && b === c)));
                        button.setAttribute('aria-pressed', String(picked));
                    }));
                }
                return {
                    update({ value, editable, phase, retry }) {
                        current = value || { rings: [] };
                        enabled = editable;
                        if (retry) {
                            current = { rings: current.rings };
                            onChange(current);
                        }
                        paint(phase);
                        clearTimeout(timer);
                        if (current.wrong?.length) timer = setTimeout(() => {
                            buttons.flat().forEach(button => button.classList.remove('is-flashing'));
                        }, 500);
                    },
                    destroy() { clearTimeout(timer); }
                };
            },
            isEmpty: value => !value?.rings?.length,
            mark(value) {
                const result = markSevens(value.rings);
                return { ...result, value: { rings: result.rings, wrong: result.wrong } };
            },
            answerText: value => (value?.rings || []).map(([r, c]) => `${r + 1} + ${c + 1}`).join(', ')
        };
    }
    const helpers = { fractionHtml, drawDice, drawCoin, drawList, drawGrid, drawSpinWheel,
        fractionBoxes, boxNumber, pairsFor, addPair, markTotals, markResults, markSevens, guidedWidget };
    if (typeof window !== 'undefined') window.PossibilitySpaces = helpers;
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
})();
