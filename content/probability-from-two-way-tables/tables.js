((scope) => {
    'use strict';

    const tables = {
        games: {
            title: 'How pupils play games', rows: ['Year 10', 'Year 11'],
            cols: ['Console', 'PC'], cells: [[14, 6], [12, 8]], totals: false
        },
        music: {
            title: 'What pupils stream most', rows: ['Year 10', 'Year 11'],
            cols: ['K-pop', 'Other music'], cells: [[9, 11], [7, 13]], totals: false
        },
        fans: {
            title: 'Fans at a football match', rows: ['Home fans', 'Away fans'],
            cols: ['Adults', 'Children'], cells: [[18, 12], [14, 6]], totals: true
        },
        fans2: {
            title: 'Fans at a football match', rows: ['Home fans', 'Away fans'],
            cols: ['Adults', 'Children'], cells: [[21, 9], [15, 5]], totals: true
        }
    };

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    // Coordinates are zero-based. The final row/column holds totals.
    // Highlights accept { row, col }, { row }, or { col }.
    // Notes accept { text, target: { row, col } | { rowHeader } |
    // { colHeader }, side: 'top' | 'left' | 'bottom' }.
    function drawTable(host, data, options = {}) {
        const block = element('figure', undefined, 'prob-table-figure');
        const table = element('table', undefined, 'prob-table');
        table.append(element('caption', data.title));
        const head = element('thead');
        const headings = element('tr');
        headings.append(element('td'));
        const colHeaders = data.cols.map(name => {
            const th = element('th', name);
            th.scope = 'col';
            headings.append(th);
            return th;
        });
        if (data.totals) {
            const th = element('th', 'Total', 'prob-table-total');
            th.scope = 'col';
            headings.append(th);
        }
        head.append(headings);
        table.append(head);
        const body = element('tbody');
        const rowHeaders = [];
        const cells = [];
        const buttons = [];
        const rowTotals = data.cells.map(row => row.reduce((sum, n) => sum + n, 0));
        const colTotals = data.cols.map((_, col) => data.cells.reduce((sum, row) => sum + row[col], 0));
        const values = data.cells.map((row, index) => data.totals ? [...row, rowTotals[index]] : [...row]);
        if (data.totals) values.push([...colTotals, rowTotals.reduce((sum, n) => sum + n, 0)]);
        values.forEach((row, r) => {
            const tr = element('tr');
            const totalRow = r === data.rows.length;
            const th = element('th', totalRow ? 'Total' : data.rows[r], totalRow ? 'prob-table-total' : '');
            th.scope = 'row';
            rowHeaders.push(th);
            tr.append(th);
            cells[r] = row.map((value, c) => {
                const td = element('td');
                if (totalRow || c === data.cols.length) td.classList.add('prob-table-total');
                if ((options.highlight || []).some(item =>
                    (item.row === undefined || item.row === r) &&
                    (item.col === undefined || item.col === c))) td.classList.add('is-highlighted');
                if (options.tap) {
                    const button = element('button', String(value), 'prob-table-tap');
                    button.type = 'button';
                    const rowName = totalRow ? 'Total' : data.rows[r];
                    const colName = c === data.cols.length ? 'Total' : data.cols[c];
                    button.setAttribute('aria-label', `${rowName}, ${colName}: ${value}`);
                    button.setAttribute('aria-pressed', 'false');
                    button.addEventListener('click', () => {
                        buttons.forEach(other => {
                            other.setAttribute('aria-pressed', String(other === button));
                            other.parentElement.classList.toggle('is-highlighted', other === button);
                        });
                        options.tap(r, c);
                    });
                    buttons.push(button);
                    td.append(button);
                } else td.textContent = String(value);
                tr.append(td);
                return td;
            });
            body.append(tr);
        });
        table.append(body);
        block.append(table);
        host.append(block);

        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('class', 'prob-table-arrows');
        svg.setAttribute('aria-hidden', 'true');
        const notes = (options.notes || []).map(note => {
            const label = element('span', note.text, `prob-table-note prob-table-note--${note.side}`);
            block.append(label);
            const target = note.target;
            const cell = target.rowHeader !== undefined ? rowHeaders[target.rowHeader]
                : target.colHeader !== undefined ? colHeaders[target.colHeader] : cells[target.row][target.col];
            return { ...note, label, cell };
        });
        notes.forEach(note => block.classList.add(`has-${note.side}-note`));
        if (notes.length) block.append(svg);

        function redraw() {
            if (!block.isConnected) return;
            const origin = block.getBoundingClientRect();
            svg.setAttribute('width', origin.width);
            svg.setAttribute('height', origin.height);
            svg.replaceChildren();
            notes.forEach(({ label, cell, side }) => {
                const from = label.getBoundingClientRect();
                const to = cell.getBoundingClientRect();
                let sx, sy, tx, ty, curve;
                if (side === 'left') {
                    sx = from.left + from.width / 2 - origin.left;
                    sy = from.top - origin.top - 4;
                    tx = to.left - origin.left - 3;
                    ty = to.top + to.height / 2 - origin.top;
                    // Run outside the table, clear of all words and numbers.
                    curve = `C 1 ${sy - 12}, 1 ${ty}, ${tx} ${ty}`;
                } else {
                    sx = from.left + from.width / 2 - origin.left;
                    sy = (side === 'top' ? from.bottom + 4 : from.top - 4) - origin.top;
                    tx = to.left + to.width / 2 - origin.left;
                    ty = (side === 'top' ? to.top - 3 : to.bottom + 3) - origin.top;
                    curve = `C ${sx + 9} ${sy + (ty - sy) * .4}, ${tx - 7} ${ty - (ty - sy) * .25}, ${tx} ${ty}`;
                }
                const path = document.createElementNS(ns, 'path');
                // The final segment gives the direction for an open arrowhead.
                const angle = side === 'left' ? 0 : side === 'top' ? Math.PI / 2 : -Math.PI / 2;
                const wing = offset => `${tx - 8 * Math.cos(angle + offset)} ${ty - 8 * Math.sin(angle + offset)}`;
                path.setAttribute('d', `M ${sx} ${sy} ${curve} M ${wing(-.55)} L ${tx} ${ty} L ${wing(.55)}`);
                svg.append(path);
            });
        }
        const observer = notes.length ? new ResizeObserver(redraw) : null;
        observer?.observe(block);
        // A section may be hidden at first; redraw again when it is shown.
        if (observer) observer.observe(table);
        const frame = requestAnimationFrame(redraw);
        return {
            table, cells, rowHeaders, colHeaders,
            destroy() {
                observer?.disconnect();
                cancelAnimationFrame(frame);
            }
        };
    }

    function fractionNumbers(value) {
        const number = group => {
            const digits = value?.digits || {};
            const units = digits[`${group}:units`];
            if (units === undefined) return null;
            return Number(`${digits[`${group}:tens`] ?? ''}${units}`);
        };
        return { top: number('top'), bottom: number('bottom') };
    }

    function markGuidedFraction(screen, value) {
        const { top, bottom } = fractionNumbers(value);
        const expected = screen === 1 ? 9 : 16;
        const correct = top !== null && bottom > 0 && top * 40 === expected * bottom;
        let feedback;
        if (correct) feedback = screen === 1
            ? 'Yes. 9 out of 9 + 11 + 7 + 13 = 40 pupils.'
            : 'Yes. 9 + 7 = 16 pupils stream K-pop, out of 40. 16/40 is 2/5 in its simplest form.';
        else if (screen === 1) {
            if (top !== 9) feedback = 'Find where the Year 10 row and the K-pop column meet.';
            else if (bottom === 20) feedback = '20 is only Year 10. The bottom is the total for the whole table.';
            else if (bottom === 16) feedback = '16 is only the K-pop column. The bottom is the total for the whole table.';
            else feedback = 'Add every number in the table.';
        } else {
            if (top === 9 || top === 7) feedback = "That's only one year. Add the whole K-pop column.";
            else if (top === 20) feedback = '20 is the Year 10 row. K-pop is the column.';
            else if (top !== 16) feedback = 'Add the whole K-pop column.';
            else feedback = 'The bottom is the total for the whole table, 40.';
        }
        return { correct, feedback, topCorrect: correct || top === expected, bottomCorrect: correct || bottom === 40 };
    }

    function markGuidedTap(screen, row, col) {
        if (screen === 0) {
            const correct = row === 1 && col === 0;
            const feedback = correct ? 'Yes. Go along the Year 11 row to the K-pop column.'
                : row === 0 && col === 0 ? "That's Year 10. Look in the Year 11 row."
                : row === 1 ? "That's Year 11, but Other music. Look in the K-pop column."
                : "That's Year 10 and Other music. Find where Year 11 and K-pop meet.";
            return { correct, feedback };
        }
        const correct = row === 2 && col === 2;
        const feedback = correct ? 'Yes. The number in the bottom right is the total for the whole table.'
            : col === 2 ? "That's the total for one row. The whole table's total is in the bottom right."
            : row === 2 ? "That's the total for one column. The whole table's total is in the bottom right."
            : "That's one group of fans. The whole table's total is in the bottom right.";
        return { correct, feedback };
    }

    // Only the slots and mathematical grouping belong to this lesson.
    // Tap, drag, flying digits, keyboard and slot colours come from the shared cards.
    function fractionBoxes(host, { value = null, editable = true, topStart = 'tens', onChange }) {
        const fraction = element('div', undefined, 'prob-fraction-boxes');
        fraction.setAttribute('role', 'group');
        fraction.setAttribute('aria-label', 'Probability fraction');
        const slots = [];
        ['top', 'bottom'].forEach(group => {
            const row = element('div', undefined, `prob-fraction-boxes-${group}`);
            row.setAttribute('role', 'group');
            row.setAttribute('aria-label', group === 'top' ? 'Top of the fraction' : 'Bottom of the fraction');
            ['tens', 'units'].forEach(column => {
                const id = `${group}:${column}`;
                const button = element('button');
                button.type = 'button';
                button.setAttribute('aria-label', `${group === 'top' ? 'Top' : 'Bottom'} ${column} digit`);
                row.append(button);
                slots.push({ id, group, column, element: button,
                    allowed: saved => !saved?.locked?.[group] });
            });
            fraction.append(row);
        });
        host.append(fraction);
        return scope.Maths1to9DigitCards.create(host, {
            slots,
            groups: {
                top: { advance: 'right', wrap: false, next: 'bottom' },
                bottom: { advance: 'right', wrap: false }
            },
            value, editable, active: `top:${topStart}`, onChange
        });
    }

    const helpers = { tables, fractionHtml, drawTable, fractionBoxes, fractionNumbers, markGuidedFraction, markGuidedTap };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else scope.Maths1to9TwoWayTables = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
