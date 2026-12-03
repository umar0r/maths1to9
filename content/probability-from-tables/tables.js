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
                const tx = side === 'left' ? to.left - origin.left - 3
                    : to.left + to.width / 2 - origin.left;
                const ty = side === 'left' ? to.top + to.height / 2 - origin.top
                    : (side === 'top' ? to.top - 3 : to.bottom + 3) - origin.top;
                // Place value's curve starts outside the label, mirrored when
                // its target is to the left. Note positions stay unchanged.
                const targetOnLeft = tx < from.left + from.width / 2 - origin.left;
                const sx = (targetOnLeft ? from.left - 8 : from.right + 8) - origin.left;
                const sy = from.top + from.height / 2 - origin.top;
                const path = document.createElementNS(ns, 'path');
                path.setAttribute('d', `M ${sx} ${sy} C ${sx + (tx - sx) * 0.55} ${sy + 3}, ${tx + 2} ${sy - (sy - ty) * 0.35}, ${tx} ${ty}`
                    + ` M ${tx - 6} ${ty + 9} L ${tx} ${ty} L ${tx + 6} ${ty + 8}`);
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
        const expected = screen === 1 ? 9 : screen === 4 ? 7 : 16;
        const expectedBottom = screen === 4 ? 20 : 40;
        const correct = top !== null && bottom > 0 && top * expectedBottom === expected * bottom;
        let feedback;
        if (screen === 4) {
            if (correct) feedback = 'Yes. 7 of the 20 Year 11 pupils stream K-pop.';
            else if (top === 9) feedback = '9 is in Year 10. Look in the Year 11 row.';
            else if (top === 16) feedback = '16 is everyone who streams K-pop. You only want Year 11: 7.';
            else if (top !== 7) feedback = 'Find where the Year 11 row and the K-pop column meet.';
            else if (bottom === 40) feedback = "You're only picking from Year 11, so the bottom is the Year 11 total: 7 + 13 = 20.";
            else if (bottom === 16) feedback = "16 is the K-pop column. You're picking from Year 11, so add the Year 11 row.";
            else feedback = 'Add up the Year 11 row: 7 + 13.';
        } else if (correct) feedback = screen === 1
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
        return { correct, feedback, topCorrect: correct || top === expected, bottomCorrect: correct || bottom === expectedBottom };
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

    const contexts = {
        games: tables.games,
        music: tables.music,
        fans: tables.fans,
        snacks: { title: 'Break-time snacks', rows: ['Water', 'Juice'], cols: ['Fruit', 'Crisps'] },
        lunch: { title: 'How pupils have lunch', rows: ['Boys', 'Girls'], cols: ['School dinner', 'Packed lunch'] }
    };
    const practiceTypes = ['total', 'cell', 'row-or-column', 'which-fraction', 'totals-table', 'simplest', 'one-group'];

    function makeTable(random, contextId) {
        const context = contexts[contextId];
        if (!context) throw new Error(`Unknown table context: ${contextId}`);
        let values, total;
        do {
            const available = Array.from({ length: 23 }, (_, index) => index + 3);
            values = Array.from({ length: 4 }, () => available.splice(Math.floor(random() * available.length), 1)[0]);
            total = values.reduce((sum, n) => sum + n, 0);
        } while (total < 20 || total > 80);
        return {
            title: context.title, rows: [...context.rows], cols: [...context.cols],
            cells: [values.slice(0, 2), values.slice(2)],
            totals: contextId === 'fans' || random() < 1 / 3
        };
    }

    function tableTotals(table) {
        const rows = table.cells.map(row => row.reduce((sum, n) => sum + n, 0));
        const cols = table.cols.map((_, col) => table.cells.reduce((sum, row) => sum + row[col], 0));
        return { rows, cols, total: rows.reduce((sum, n) => sum + n, 0) };
    }

    function hcf(a, b) {
        while (b) [a, b] = [b, a % b];
        return Math.abs(a);
    }

    function properFactor(n) {
        for (let factor = 2; factor * factor <= n; factor++) {
            if (n % factor === 0) return factor;
        }
        return null;
    }

    function fractionText(top, bottom) { return `${top}/${bottom}`; }

    function eventLabel(name) {
        return /^(Year |PC$|K-pop$)/.test(name) ? name : name.toLowerCase();
    }

    function targetFor(table, kind, row, col) {
        const totals = tableTotals(table);
        const top = kind === 'cell' ? table.cells[row][col] : kind === 'row' ? totals.rows[row] : totals.cols[col];
        const label = kind === 'cell' ? `${eventLabel(table.rows[row])} and ${eventLabel(table.cols[col])}`
            : eventLabel(kind === 'row' ? table.rows[row] : table.cols[col]);
        return { kind, row, col, top, bottom: totals.total, label };
    }

    function pickPractice(random, shared) {
        // Every type appears, with seven typed questions and three choices.
        const pool = [...practiceTypes, 'cell', 'row-or-column', 'which-fraction'];
        let types;
        do {
            types = shared.shuffle(pool, random);
        } while (types.some((type, index) => index > 1 && type === types[index - 1] && type === types[index - 2]) ||
            types.some((type, index) => index > 1 && [type, types[index - 1], types[index - 2]]
                .every(name => name === 'which-fraction' || name === 'simplest')));
        let previous = null;
        return types.map(type => {
            const choices = Object.keys(contexts).filter(id => id !== previous);
            const contextId = choices[Math.floor(random() * choices.length)];
            previous = contextId;
            return { type, contextId, seed: Math.floor(random() * 4294967296) };
        });
    }

    function practiceData(item, random, shared) {
        let table, target, options, factor, common;
        const people = item.contextId === 'fans' ? 'fans' : 'pupils';
        const person = item.contextId === 'fans' ? 'fan' : 'pupil';
        const choice = item.type === 'which-fraction' || item.type === 'simplest';
        do {
            table = makeTable(random, item.contextId);
            if (item.type === 'total') table.totals = false;
            if (item.type === 'totals-table') table.totals = true;
            const row = Math.floor(random() * 2), col = Math.floor(random() * 2);
            const kind = item.type === 'cell' || item.type === 'one-group' ? 'cell'
                : item.type === 'totals-table' || item.type === 'simplest'
                    ? ['cell', 'row', 'column'][Math.floor(random() * 3)]
                    : random() < .5 ? 'row' : 'column';
            target = targetFor(table, kind, row, col);
            const totals = tableTotals(table);
            if (item.type === 'one-group') {
                target.bottom = totals.rows[row];
                if (target.bottom === totals.cols[col]) continue;
            }
            // A named mistake must not also be an equivalent correct fraction:
            // for example, 1/6 equals 6/36. Use another table in that case.
            if (!choice && item.type !== 'one-group' && kind === 'cell' && target.top * target.top === totals.total) continue;
            if (item.type === 'which-fraction') {
                const oneCell = table.cells[row][col];
                const otherTotal = kind === 'row' ? totals.rows[1 - row] : totals.cols[1 - col];
                options = [
                    { top: target.top, bottom: totals.total, correct: true,
                        feedback: `Yes. ${target.top} out of ${totals.total} ${people}.` },
                    { top: 1, bottom: target.top,
                        feedback: `Don't put 1 on top. The top is how many ${people} you want.` },
                    { top: oneCell, bottom: totals.total,
                        feedback: `Add the whole ${kind}, not just one number.` },
                    { top: target.top, bottom: otherTotal,
                        feedback: 'The bottom is the total for the whole table.' }
                ];
            } else if (item.type === 'simplest') {
                common = hcf(target.top, target.bottom);
                factor = properFactor(common);
                if (!factor) continue;
                options = [
                    { top: target.top / common, bottom: target.bottom / common, correct: true,
                        feedback: `Yes. Divide the top and bottom by ${common}.` },
                    { top: target.top / factor, bottom: target.bottom / factor,
                        feedback: `That's simpler, but you can still divide both by ${common / factor}.` },
                    { top: target.top / common, bottom: target.bottom,
                        feedback: `Divide the bottom by ${common} too.` },
                    { top: target.bottom, bottom: target.top,
                        feedback: 'The number you want goes on top.' }
                ];
            }
            if (!choice || (options && options.every((option, index) => options.slice(0, index)
                .every(other => item.type === 'simplest'
                    ? option.top !== other.top || option.bottom !== other.bottom
                    : option.top * other.bottom !== other.top * option.bottom)))) break;
        } while (true);
        const data = { type: item.type, contextId: item.contextId, table, target, people, person };
        if (choice) data.options = shared.shuffle(options.map(option => ({
            ...option, label: fractionText(option.top, option.bottom)
        })), random);
        return data;
    }

    function groupName(data) {
        const { contextId, table, target } = data;
        const row = table.rows[target.row];
        if (contextId === 'games' || contextId === 'music') return `${row} pupils`;
        if (contextId === 'snacks') return `pupils who drink ${row.toLowerCase()}`;
        return row.toLowerCase();
    }

    function oneGroupPrompt(data) {
        const { contextId, table, target: { row, col } } = data;
        if (contextId === 'games') return `A ${table.rows[row]} pupil is picked at random. What is the chance they play on ${col === 0 ? 'a console' : 'PC'}?`;
        if (contextId === 'music') return `A ${table.rows[row]} pupil is picked at random. What is the chance they stream ${col === 0 ? 'K-pop' : 'other music'} most?`;
        if (contextId === 'fans') return `${row === 0 ? 'A home fan' : 'An away fan'} is picked at random. What is the chance they're ${col === 0 ? 'an adult' : 'a child'}?`;
        if (contextId === 'snacks') return `A pupil who drinks ${table.rows[row].toLowerCase()} is picked at random. What is the chance they have ${table.cols[col].toLowerCase()}?`;
        return `A ${row === 0 ? 'boy' : 'girl'} is picked at random. What is the chance ${row === 0 ? 'he' : 'she'} has ${col === 0 ? 'a school dinner' : 'a packed lunch'}?`;
    }

    function practiceRules(data) {
        const { table, target, people, type } = data;
        const totals = tableTotals(table);
        const { row, col, top, bottom, kind } = target;
        const rules = [];
        if (type === 'total') {
            totals.rows.forEach(value => rules.push({ value: String(value), feedback: "That's one row. Add all four numbers." }));
            totals.cols.forEach(value => rules.push({ value: String(value), feedback: "That's one column. Add all four numbers." }));
            return { rules, fallback: 'Add all four numbers.' };
        }
        if (type === 'one-group') {
            const group = groupName(data);
            rules.push({ value: fractionText(top, totals.total),
                feedback: `You're only picking from ${group}. The bottom is how many ${group} there are: ${bottom}.` });
            rules.push({ value: fractionText(top, totals.cols[col]),
                feedback: `That's the ${table.cols[col]} total. You're picking from ${group}, so add the ${table.rows[row]} row.` });
            rules.push({ value: fractionText(table.cells[1 - row][col], bottom),
                feedback: `That's the other row. Look in the ${table.rows[row]} row.` });
            return { rules, fallback: `Add up the ${table.rows[row]} row for the bottom. The top is where the ${table.rows[row]} row and the ${table.cols[col]} column meet.` };
        }
        // Totals-table mistakes use the message about the bottom-right total.
        if (type === 'totals-table') {
            [...totals.rows, ...totals.cols].forEach(value => rules.push({
                value: fractionText(top, value),
                feedback: "The whole table's total is the number in the bottom right."
            }));
        }
        if (kind === 'cell') {
            [totals.rows[row], totals.cols[col]].forEach(value => rules.push({
                value: fractionText(top, value), feedback: 'The bottom is the total for the whole table.'
            }));
            rules.push({ value: fractionText(1, top),
                feedback: `The top is how many ${people} you want. The bottom is the total for the whole table.` });
            return { rules, fallback: `Find where the ${table.rows[row]} row and the ${table.cols[col]} column meet, then put it over the total for the whole table.` };
        }
        const cells = kind === 'row' ? table.cells[row] : table.cells.map(values => values[col]);
        cells.forEach(value => rules.push({ value: fractionText(value, bottom),
            feedback: `That's only part of the ${kind}. Add the whole ${kind}.` }));
        rules.push({ value: '1', feedback: 'The bottom is the total for the whole table.' });
        return { rules, fallback: `Add up the ${kind}, then put it over the total for the whole table.` };
    }

    function practiceQuestion(data) {
        const { table, target, people, person, type } = data;
        const { top, bottom, label } = target;
        const choice = type === 'which-fraction' || type === 'simplest';
        const total = tableTotals(table).total;
        const prompt = type === 'one-group' ? oneGroupPrompt(data)
            : type === 'total' ? `How many ${people} are in the table altogether?`
            : type === 'simplest' ? `P(${label}) = ${fractionText(top, bottom)}. Write this in its simplest form.`
                : type === 'which-fraction' ? `One is picked at random. What is P(${label})?`
                    : type === 'totals-table' ? `What is P(${label})?`
                        : `One ${person} is picked at random. What is P(${label})?`;
        const definition = { questionType: type, input: choice ? 'choice' : 'number', prompt,
            figure: host => drawTable(host, table) };
        if (choice) return { ...definition, options: data.options };
        const common = hcf(top, bottom);
        const feedback = type === 'total' ? `Yes. ${total} ${people} altogether.`
            : `Yes. ${top} out of ${bottom} ${people}.` + (common > 1
                ? ` In its simplest form that's ${fractionText(top / common, bottom / common)}.` : '');
        return { ...definition, fractions: type !== 'total', answer: type === 'total' ? String(total) : fractionText(top, bottom),
            feedback, ...practiceRules(data) };
    }

    const helpers = { tables, fractionHtml, drawTable, fractionBoxes, fractionNumbers, markGuidedFraction, markGuidedTap,
        contexts, practiceTypes, makeTable, tableTotals, hcf, pickPractice, practiceData, practiceRules, practiceQuestion };

    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else scope.Maths1to9ProbabilityTables = helpers;
})(typeof window !== 'undefined' ? window : globalThis);
