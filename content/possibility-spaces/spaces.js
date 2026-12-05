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

    const helpers = { fractionHtml, drawDice, drawCoin, drawList, drawGrid };
    if (typeof window !== 'undefined') window.PossibilitySpaces = helpers;
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
})();
