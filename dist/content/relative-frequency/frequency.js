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
        const coin = picture('A coin showing heads.', 'frequency-coin');
        coin.append(element('span', 'H'));
        host.append(coin);
        return coin;
    }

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

    function drawPin(host, up, { small = false } = {}) {
        const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
        svg.setAttribute('viewBox', '0 0 48 48');
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-label', up ? 'Point up' : 'On its side');
        svg.classList.add('frequency-pin');
        if (small) svg.classList.add('frequency-pin--small');
        const colour = up ? '#2563eb' : '#94a3b8';
        // An oval head rests on the table; a thin spike points upwards.
        svg.innerHTML = up
            ? `<ellipse cx="24" cy="37" rx="17" ry="6" fill="${colour}"/>` +
              '<path d="M 21 35 L 24 5 L 27 35 Z" fill="#475569"/>'
            : `<ellipse cx="12" cy="25" rx="6" ry="16" fill="${colour}" transform="rotate(-20 12 25)"/>` +
              '<path d="M 14 23 L 45 34 L 14 28 Z" fill="#94a3b8"/>';
        host.append(svg);
        return svg;
    }

    function drawPins(host, { total, up }) {
        const grid = element('div', '', 'frequency-pins');
        grid.setAttribute('role', 'img');
        grid.setAttribute('aria-label', `${total} pins: ${up} point up, ${total - up} on their side.`);
        for (let index = 0; index < total; index++) {
            const pin = drawPin(grid, index < up, { small: true });
            pin.setAttribute('aria-hidden', 'true');
        }
        host.append(grid);
        return grid;
    }

    // As in Place value, measure the note and its target after layout.
    // A reserved row below the maths keeps the curved arrow clear of text.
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
            const sx = label.right - origin.left + 6;
            const sy = label.top + label.height / 2 - origin.top;
            const tx = end.left + end.width / 2 - origin.left;
            const ty = end.bottom - origin.top + 5;
            const path = document.createElementNS(SVG_NAMESPACE, 'path');
            path.setAttribute('d', `M ${sx} ${sy} C ${sx + 24} ${sy}, ${tx + 18} ${sy}, ${tx} ${ty}` +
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
                // Fill the two-digit top number, then the two-digit bottom number.
                top: { advance: 'right', wrap: false, next: 'bottom' },
                bottom: { advance: 'right', wrap: false }
            },
            active: 'top:left',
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


    function slotCapacity(slot, items, slots) {
        return slot.capacity ?? Math.ceil(items.length / slots.length);
    }

    /* A row of word cards and the boxes they go in, copied from Outliers.
       Each box may carry a title. In 'try' mode a right card locks in green
       and a wrong one goes back with a hint; in 'check' mode cards move
       freely until the caller marks them. */
    function sortCards(host, { items, slots, figure = null, accepts, hint = () => '',
        mode = 'try', value = null, editable = true, onChange = () => {} }) {
        const blank = () => ({
            placed: Object.fromEntries(slots.map(slot => [slot.id, []])),
            selected: null,
            hint: '',
            locked: []
        });
        const state = value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : blank();
        slots.forEach(slot => { state.placed[slot.id] ??= []; });
        state.hint ??= '';
        state.locked = Array.isArray(state.locked) ? state.locked : [];
        let marked = false;
        let canEdit = editable;

        const root = element('div', '', 'best-fit-sort');
        const slotRow = element('div', '', slots.length === 2
            ? 'best-fit-sort__slots best-fit-sort__slots--pair'
            : 'best-fit-sort__slots');
        const tray = element('div', '', 'best-fit-sort__tray');
        tray.setAttribute('role', 'group');
        tray.setAttribute('aria-label', 'Cards to sort');
        root.append(slotRow, tray);
        host.append(root);

        const cards = new Map();
        const drops = new Map();
        items.forEach(item => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'best-fit-card';
            card.textContent = item.label;
            let press = null;
            let dragged = false;
            card.addEventListener('click', () => {
                if (!dragged) pick(item.id);
                dragged = false;
            });
            card.addEventListener('pointerdown', event => {
                if (!canEdit || marked || locked(item.id)) return;
                press = { x: event.clientX, y: event.clientY };
                dragged = false;
                card.setPointerCapture(event.pointerId);
            });
            card.addEventListener('pointermove', event => {
                if (!press) return;
                if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) {
                    dragged = true;
                    state.selected = item.id;
                    paint();
                }
            });
            card.addEventListener('pointerup', event => {
                if (!press) return;
                press = null;
                if (!dragged) return;
                const target = document.elementFromPoint(event.clientX, event.clientY);
                const slot = [...drops].find(([, drop]) => drop.contains(target));
                if (slot) place(slot[0]);
            });
            card.addEventListener('pointercancel', () => { press = null; });
            tray.append(card);
            cards.set(item.id, card);
        });
        slots.forEach(slot => {
            const box = element('div', '', 'best-fit-sort__slot');
            // The box goes in first: a graph needs its container on the page.
            slotRow.append(box);
            if (figure) {
                const figureHost = element('div', '', 'best-fit-sort__figure');
                box.append(figureHost);
                figure(figureHost, slot);
            }
            const drop = document.createElement('div');
            drop.className = 'best-fit-sort__drop';
            drop.setAttribute('role', 'button');
            drop.setAttribute('aria-label', slot.dropLabel || slot.label || 'Box');
            drop.tabIndex = 0;
            drop.addEventListener('click', () => place(slot.id));
            drop.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    place(slot.id);
                }
            });
            box.append(drop);
            // Only a bin title shows; a slot's label is the graph's description.
            if (slot.title) box.append(element('p', slot.title, 'best-fit-sort__title'));
            drops.set(slot.id, drop);
        });

        function placedIn(itemId) {
            return slots.map(slot => slot.id)
                .find(slotId => state.placed[slotId].includes(itemId)) ?? null;
        }
        function locked(itemId) {
            if (state.locked.includes(itemId)) return true;
            const slotId = placedIn(itemId);
            return marked && Boolean(slotId) && accepts(slotId, itemId);
        }
        function takeBack(itemId) {
            const slotId = placedIn(itemId);
            if (!canEdit || marked || !slotId || locked(itemId)) return;
            state.placed[slotId] = state.placed[slotId].filter(other => other !== itemId);
            state.hint = '';
            paint();
            onChange({ ...state });
        }
        function pick(itemId) {
            if (!canEdit || marked || locked(itemId)) return;
            state.selected = state.selected === itemId ? null : itemId;
            paint();
            onChange({ ...state });
        }
        function place(slotId) {
            if (!canEdit || marked) return;
            const itemId = state.selected;
            if (!itemId) return;
            const from = placedIn(itemId);
            if (from === slotId) return;
            const slot = slots.find(entry => entry.id === slotId);
            if (from) state.placed[from] = state.placed[from].filter(other => other !== itemId);
            // A full box sends its cards back to the row, so a spare card has
            // somewhere to wait.
            if (state.placed[slotId].length >= slotCapacity(slot, items, slots)) state.placed[slotId] = [];
            state.selected = null;
            state.placed[slotId] = [...state.placed[slotId], itemId];
            state.hint = '';
            paint();
            onChange({ ...state });
            if (mode === 'try' && allFilled()) markAll();
        }

        // Try it marks every card at once, when the last empty box is filled:
        // right cards lock green, wrong ones go back to the row and one hint
        // tells the pupil about the first wrong card.
        function markAll() {
            const wrong = [];
            slots.forEach(slot => state.placed[slot.id].forEach(itemId => {
                if (!accepts(slot.id, itemId)) wrong.push({ slotId: slot.id, itemId });
            }));
            if (!wrong.length) {
                state.hint = '';
                state.locked = items.map(item => item.id);
            } else {
                state.hint = hint(wrong[0].slotId, wrong[0].itemId);
                wrong.forEach(({ slotId, itemId }) => {
                    state.placed[slotId] = state.placed[slotId].filter(other => other !== itemId);
                });
                state.locked = items
                    .map(item => [item.id, placedIn(item.id)])
                    .filter(([itemId, slotId]) => Boolean(slotId) && accepts(slotId, itemId))
                    .map(([itemId]) => itemId);
            }
            paint();
            onChange({ ...state });
        }
        function allFilled() {
            return slots.every(slot => state.placed[slot.id].length >= slotCapacity(slot, items, slots));
        }
        function paint() {
            cards.forEach((card, itemId) => {
                const placed = Boolean(placedIn(itemId));
                card.hidden = placed;
                card.disabled = !canEdit || marked;
                card.classList.toggle('is-selected', state.selected === itemId);
                card.setAttribute('aria-pressed', String(state.selected === itemId));
            });
            drops.forEach((drop, slotId) => {
                drop.replaceChildren();
                drop.classList.toggle('is-ready', Boolean(state.selected));
                state.placed[slotId].forEach(itemId => {
                    const item = items.find(entry => entry.id === itemId);
                    const right = accepts(slotId, itemId);
                    const chip = document.createElement('button');
                    chip.type = 'button';
                    chip.className = 'best-fit-card best-fit-card--placed';
                    chip.textContent = item.label;
                    // A locked card stays put, but its surface still accepts a new
                    // selected card for this box while the pupil retries.
                    chip.disabled = !canEdit || marked;
                    chip.addEventListener('click', event => {
                        event.stopPropagation();
                        if (state.selected) place(slotId);
                        else takeBack(itemId);
                    });
                    if (state.locked.includes(itemId)) chip.classList.add('is-correct');
                    if (marked) chip.classList.add(right ? 'is-correct' : 'is-incorrect');
                    drop.append(chip);
                });
                drop.classList.toggle('is-empty', state.placed[slotId].length === 0);
            });
        }

        paint();
        return {
            root,
            state,
            mark(next = true) {
                marked = next;
                canEdit = canEdit && !next;
                paint();
            },
            update({ value: next, editable: nextEditable = canEdit, marked: nextMarked = marked }) {
                if (next) Object.assign(state, JSON.parse(JSON.stringify(next)));
                marked = nextMarked;
                canEdit = nextEditable;
                paint();
            },
            allCorrect() {
                return slots.every(slot => {
                    const placed = state.placed[slot.id];
                    return placed.length === slotCapacity(slot, items, slots) &&
                        placed.every(itemId => accepts(slot.id, itemId));
                });
            }
        };
    }

    const tryTitles = [
        'Can you work it out, or do you have to try it? Sort the cards.',
        '13 of these 20 pins landed point up. Use the number cards to write the relative frequency.',
        'Spin this wheel. Use the number cards to fill in the relative frequency of red.',
        'This dice was rolled 300 times. Tap the number it lands on too often.',
        'Is this coin fair? Sort the results.'
    ];
    const sorts = {
        0: {
            slots: [{ id: 'work', title: 'Work it out', capacity: 4 }, { id: 'try', title: 'Try it and count', capacity: 4 }],
            items: [
                { id: 'dice', label: 'A fair dice lands on 6', bin: 'work' },
                { id: 'coin', label: 'A fair coin lands heads', bin: 'work' },
                { id: 'pin', label: 'A drawing pin lands point up', bin: 'try' },
                { id: 'cup', label: 'A paper cup lands upside down', bin: 'try' }
            ],
            right: "Yes. A dice and a coin have equally likely results, so you can work them out. A pin and a cup don't.",
            wrong: 'Is every result just as likely? Then you can work it out. If not, you have to try it.'
        },
        4: {
            slots: [
                { id: 'few', title: "Can't tell yet", capacity: 4 },
                { id: 'fair', title: 'Looks fair', capacity: 4 },
                { id: 'bias', title: 'Probably biased', capacity: 4 }
            ],
            items: [
                { id: 'four', label: '4 heads in 5 flips', bin: 'few' },
                { id: 'one', label: '1 head in 3 flips', bin: 'few' },
                { id: 'half', label: '52 heads in 100 flips', bin: 'fair' },
                { id: 'many', label: '400 heads in 500 flips', bin: 'bias' }
            ],
            right: "Yes. A few flips can't tell you anything. With lots of flips, close to half looks fair and far from half is probably biased.",
            wrong: 'First check: are there enough flips to tell? If there are, compare the heads with half.'
        }
    };

    function markSort(index, value) {
        const config = sorts[index];
        const placed = Object.fromEntries(config.slots.map(slot => [slot.id, []]));
        const locked = [];
        config.items.forEach(item => {
            if (value?.placed?.[item.bin]?.includes(item.id)) {
                placed[item.bin].push(item.id);
                locked.push(item.id);
            }
        });
        const correct = locked.length === config.items.length &&
            Object.values(value?.placed || {}).flat().length === config.items.length;
        return { correct, feedback: correct ? config.right : config.wrong,
            value: { placed, locked, selected: null, hint: '' } };
    }

    function markFraction(value) {
        const top = boxNumber(value, 'top');
        const bottom = boxNumber(value, 'bottom');
        const correct = bottom > 0 && top * 20 === bottom * 13;
        const feedback = correct ? 'Yes. 13 ÷ 20 = 0.65.'
            : top === 20 && bottom === 13 ? 'Point up goes on top. The number of drops goes underneath.'
                : top === 7 && bottom === 20 ? "That's the pins that didn't land point up."
                    : 'Put the pins that landed point up over all the drops.';
        const marks = Object.fromEntries(Object.keys(value?.digits || {}).map(id => [id, correct ? 'right' : 'wrong']));
        return { correct, feedback, value: { ...value, marks } };
    }

    const spinRows = [
        { spins: 10, red: 4, digits: '4' },
        { spins: 100, red: 30, digits: '3' },
        { spins: 1000, red: 255, digits: '255' }
    ];
    function markSpins(value) {
        const rows = spinRows.map((row, r) => [...row.digits].every((digit, c) => value?.digits?.[`${r}:${c}`] === digit));
        const marks = Object.fromEntries(spinRows.flatMap((row, r) => [...row.digits].map((_, c) => [`${r}:${c}`, rows[r] ? 'right' : 'wrong'])));
        const correct = rows.every(Boolean);
        return { correct, feedback: correct
            ? 'Yes. 0.4, 0.3, 0.255. The more spins, the closer it gets to 0.25.'
            : 'Divide the reds by the spins in that row.',
            value: { ...value, marks, lockedRows: rows.flatMap((right, row) => right ? [row] : []) } };
    }

    function markBar(value) {
        const correct = value === 6;
        return { correct, feedback: correct
            ? 'Yes. 92 out of 300 is about 0.31. A fair dice gives about 0.17.'
            : 'That bar is about the same height as most of the others. Look for the one that sticks out.' };
    }

    // Negative numbers' track, ticks and round markers, with a decimal scale.
    function drawLine(host) {
        const line = element('div', '', 'negative-line frequency-line');
        line.setAttribute('role', 'img');
        line.setAttribute('aria-label', 'Number line from 0 to 0.5. Dots at 0.4, 0.3 and 0.255, close to 0.25.');
        const track = element('div', '', 'negative-track');
        const ticks = element('div', '', 'negative-ticks');
        for (let index = 0; index <= 10; index++) {
            const tick = element('span', index === 5 ? '0.25' : index % 2 === 0 ? String(index / 20) : '');
            tick.style.left = `${index * 10}%`;
            if (index === 5) tick.className = 'negative-zero';
            ticks.append(tick);
        }
        track.append(ticks);
        [0.4, 0.3, 0.255].forEach(value => {
            const marker = element('span', '', 'negative-marker');
            const reading = element('span', String(value), 'negative-dot-value');
            marker.style.left = reading.style.left = `${value * 200}%`;
            track.append(marker, reading);
        });
        line.append(track);
        host.append(line);
    }

    function guidedWidget(index) {
        if (sorts[index]) {
            const config = sorts[index];
            return {
                keepValueOnRetry: true,
                isEmpty: value => new Set(Object.values(value?.placed || {}).flat()).size !== config.items.length,
                mark: value => markSort(index, value),
                answerText: value => config.slots.map(slot => `${slot.title}: ${(value?.placed?.[slot.id] || []).map(id => config.items.find(item => item.id === id).label).join('; ')}`).join('. '),
                render(host, { value, editable, onChange }) {
                    const view = sortCards(host, { ...config, slots: config.slots.map(slot => ({ ...slot, dropLabel: slot.title })),
                        value, editable, onChange, mode: 'check',
                        accepts: (slot, item) => config.items.find(entry => entry.id === item).bin === slot });
                    return {
                        update({ value, editable, phase }) { view.update({ value, editable: editable && phase === 'answer', marked: false }); },
                        focus() { view.root.querySelector('.best-fit-card:not(:disabled)')?.focus(); }
                    };
                }
            };
        }
        if (index === 1) return {
            keepValueOnRetry: true,
            isEmpty: value => boxNumber(value, 'top') === null || boxNumber(value, 'bottom') === null,
            mark: markFraction,
            answerText: value => `${boxNumber(value, 'top')}/${boxNumber(value, 'bottom')}`,
            render(host, options) {
                drawPins(host, { total: 20, up: 13 });
                const built = fractionBoxes(host, { ...options, label: '' });
                const result = element('span', '= 0.65');
                built.wrap.querySelector('.prob-fraction-boxes__entry').append(result);
                result.hidden = true;
                return {
                    update(next) { built.view.update(next); result.hidden = next.phase !== 'correct'; },
                    focus: () => built.view.focus(), destroy: () => built.view.destroy()
                };
            }
        };
        if (index === 2) return {
            keepValueOnRetry: true,
            isEmpty: value => spinRows.some((row, r) => [...row.digits].some((_, c) => !value?.digits?.[`${r}:${c}`])),
            mark: markSpins,
            answerText: value => spinRows.map((row, r) => '0.' + [...row.digits].map((_, c) => value?.digits?.[`${r}:${c}`] || '').join('')).join(', '),
            render(host, { value, editable, onChange }) {
                drawSpinWheel(host, { slices: ['#dc2626', '#2563eb', '#2563eb', '#2563eb'].map(colour => ({ colour })),
                    label: 'A spin wheel with four equal parts, one red and three blue.' });
                const table = element('table', '', 'frequency-spin-table');
                table.setAttribute('aria-label', 'Spins, red results and relative frequencies');
                const slots = [];
                spinRows.forEach((row, r) => {
                    const tr = document.createElement('tr');
                    tr.append(element('th', `${row.spins.toLocaleString('en-GB')} spins`), element('td', `${row.red} red`));
                    const cell = element('td');
                    cell.append(element('span', '0.'));
                    [...row.digits].forEach((_, c) => {
                        const button = element('button', '', 'digit-card-slot');
                        button.type = 'button';
                        button.setAttribute('aria-label', `${row.spins} spins, decimal digit ${c + 1}`);
                        cell.append(button);
                        slots.push({ id: `${r}:${c}`, group: String(r), element: button,
                            allowed: current => !current?.lockedRows?.includes(r) });
                    });
                    tr.append(cell);
                    table.append(tr);
                });
                host.append(table);
                const view = window.Maths1to9DigitCards.create(host, { value, editable, onChange, slots, active: '0:0',
                    groups: { 0: { advance: 'right', next: '1' }, 1: { advance: 'right', next: '2' }, 2: { advance: 'right' } } });
                const line = element('div');
                host.append(line);
                drawLine(line);
                line.hidden = true;
                return {
                    update(next) { view.update(next); line.hidden = next.phase !== 'correct'; },
                    focus: () => view.focus(), destroy: () => view.destroy()
                };
            }
        };
        return {
            isEmpty: value => value === null,
            mark: markBar,
            answerText: value => String(value),
            render(host, { value, editable, onChange }) {
                const svg = barChart(host, { labels: ['1', '2', '3', '4', '5', '6'], values: [42, 44, 41, 38, 43, 92],
                    max: 100, step: 20, axisName: 'Rolls', description: '300 dice rolls: 42 ones, 44 twos, 41 threes, 38 fours, 43 fives and 92 sixes.' });
                // Real buttons over the six bars also give keyboard and touch access.
                const picks = element('div', '', 'frequency-bar-picks');
                picks.setAttribute('role', 'group');
                picks.setAttribute('aria-label', 'Choose a dice number');
                const bars = Array.from(svg.querySelectorAll('.scatter-bar-chart__bar'));
                let canEdit = editable;
                let selected = value;
                const buttons = bars.map((bar, i) => {
                    const button = element('button', String(i + 1), 'answer-choice');
                    button.type = 'button';
                    button.setAttribute('aria-label', `Dice number ${i + 1}`);
                    button.addEventListener('click', () => choose(i + 1));
                    bar.addEventListener('click', () => choose(i + 1));
                    picks.append(button);
                    return button;
                });
                host.append(picks);
                function choose(number) {
                    if (!canEdit) return;
                    selected = number;
                    paint('answer');
                    onChange(number);
                }
                function paint(phase) {
                    buttons.forEach((button, i) => {
                        button.disabled = !canEdit;
                        button.setAttribute('aria-pressed', String(selected === i + 1));
                        bars[i].classList.toggle('is-selected', selected === i + 1);
                        bars[i].classList.toggle('is-correct', selected === i + 1 && phase === 'correct');
                    });
                }
                return { update({ value, editable, phase }) { selected = value; canEdit = editable; paint(phase); } };
            }
        };
    }

    const practiceOrder = ['rf-decimal', 'rf-table', 'rf-other', 'rf-fraction', 'bias', 'few-tries', 'rf-other', 'combine', 'bias', 'rf-decimal'];
    function pickPractice(random, shared) {
        const farFirst = random() < 0.5;
        return practiceOrder.map((type, index) => ({
            type, choice: ![0, 3, 6, 9].includes(index),
            far: type === 'bias' ? (index === 4 ? farFirst : !farFirst) : null,
            seed: shared.randomInt(0, 4294967295, random)
        }));
    }
    function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
    function rational(text) {
        const pieces = String(text).trim().split('/');
        if (pieces.length > 2) return null;
        const pair = pieces.map(piece => {
            if (!/^-?\d+(\.\d+)?$/.test(piece)) return null;
            const places = (piece.split('.')[1] || '').length;
            return [Number(piece.replace('.', '')), 10 ** places];
        });
        if (pair.some(value => !value)) return null;
        const [a, b] = pair[0];
        const [c, d] = pair[1] || [1, 1];
        return c === 0 ? null : [a * d, b * c];
    }
    function sameFraction(a, b) {
        const left = rational(a), right = rational(b);
        return Boolean(left && right && left[0] * right[1] === right[0] * left[1]);
    }
    const decimal = value => String(Number(value.toFixed(8)));
    function simplest(feedback, top, bottom) {
        const common = gcd(top, bottom);
        return feedback + (common > 1 ? ` In its simplest form that's ${top / common}/${bottom / common}.` : '');
    }

    function practiceData(item, random, shared) {
        const int = (min, max) => shared.randomInt(min, max, random);
        const pick = values => values[int(0, values.length - 1)];
        const data = { type: item.type, choice: item.choice, far: item.far, rules: [] };
        const rule = (value, feedback) => data.rules.push({ value: String(value), feedback });
        if (['rf-decimal', 'rf-fraction', 'rf-other'].includes(item.type)) {
            data.n = item.type === 'rf-fraction' ? int(10, 60)
                : pick(item.type === 'rf-other' ? [20, 40, 50, 80, 100, 200] : [20, 25, 40, 50, 80, 100, 200, 250]);
            do { data.k = int(1, data.n - 1); } while (data.k * 2 === data.n);
            const { n, k } = data;
            if (item.type === 'rf-decimal') {
                data.prompt = pick([
                    `A spin wheel landed on blue ${k} times in ${n} spins.`,
                    `A drawing pin landed point up ${k} times in ${n} drops.`,
                    `A paper cup landed upside down ${k} times in ${n} throws.`
                ]) + ' What is the relative frequency? Write it as a decimal.';
                data.answer = decimal(k / n);
                data.feedback = `Yes. ${k} ÷ ${n} = ${data.answer}.`;
                rule(decimal((n - k) / n), "That's the relative frequency of it not happening.");
                if (n !== 100) rule(decimal(k / 100), `Divide by ${n}, the number of tries, not 100.`);
                for (const factor of [10, 100]) rule(decimal(k / n * factor), `${k} out of ${n} is less than 1. Check the decimal point.`);
                data.fallback = 'Divide how many times it happened by how many tries.';
            } else if (item.type === 'rf-fraction') {
                data.prompt = `A drawing pin landed point up ${k} times in ${n} drops. Write the relative frequency as a fraction.`;
                data.answer = `${k}/${n}`;
                data.feedback = simplest(`Yes. ${k} out of ${n} drops is ${k}/${n}.`, k, n);
                rule(`${n}/${k}`, 'The number of drops goes underneath.');
                rule(`${n - k}/${n}`, "That's the drops that didn't land point up.");
                rule(`${k}/${n - k}`, `Put it over all ${n} drops, not just the ones that didn't land point up.`);
                data.fallback = 'Put the times it landed point up over all the drops.';
            } else {
                data.prompt = `A coin landed heads ${k} times in ${n} flips. Estimate the probability of tails. Write it as a decimal.`;
                data.answer = decimal((n - k) / n);
                data.feedback = `Yes. ${n - k} tails out of ${n}, so ${n - k} ÷ ${n} = ${data.answer}.`;
                rule(decimal(k / n), "That's heads.");
                rule('0.5', "That's what a fair coin would give. Use the results.");
                rule(n - k, `That's how many tails. Divide by ${n}.`);
                data.fallback = `Take the heads away from the flips, then divide by ${n}.`;
            }
        } else if (item.type === 'rf-table') {
            data.n = pick([40, 50, 100]);
            do {
                data.a = int(3, data.n - 9);
                data.b = int(3, data.n - data.a - 6);
                data.c = int(3, data.n - data.a - data.b - 3);
                data.d = data.n - data.a - data.b - data.c;
            } while (data.c === data.d || data.c + data.d === data.a + data.b);
            const { a, b, c, d, n } = data;
            data.prompt = `Scores of 0, 1, 2 and 3 came up ${a}, ${b}, ${c} and ${d} times in ${n} games. Estimate the probability of scoring 2 or more.`;
            data.answer = `${c + d}/${n}`;
            data.feedback = simplest(`Yes. 2 and 3 came up ${c} + ${d} = ${c + d} times, out of ${n}.`, c + d, n);
            rule(`${a + b}/${n}`, "That's less than 2.");
            rule(`${c}/${n}`, "That's only a score of 2. Add the 3s.");
            rule(`${d}/${n}`, "That's only a score of 3. Add the 2s.");
        } else if (item.type === 'combine') {
            data.m = pick([20, 25, 40]);
            const m = data.m;
            do {
                data.a = int(1, m - 1);
                data.b = int(1, 99 - m);
            } while (data.a * 1000 % m !== 0 || data.b * 1000 % (100 - m) !== 0 || data.a / m === data.b / (100 - m));
            const { a, b } = data;
            data.prompt = `Test A had ${a} wins in ${m} tries. Test B had ${b} wins in ${100 - m} tries. What is the best estimate of the probability of a win?`;
            data.answer = decimal((a + b) / 100);
            data.feedback = `Yes. Use all the results: ${a} + ${b} = ${a + b} wins in 100 tries.`;
            rule(decimal((a / m + b / (100 - m)) / 2), "You've averaged the two, but the tests are different sizes. Put all the wins over all the tries.");
            rule(decimal(a / m), "That's only Test A. Use all 100 tries.");
            rule(decimal(b / (100 - m)), "That's only Test B. Use all 100 tries.");
        } else if (item.type === 'bias') {
            data.n = pick([300, 600, 1200]);
            const n = data.n;
            if (data.far) data.k = int(Math.ceil(n * 0.3), Math.floor(n * 0.5));
            else do { data.k = int(Math.ceil(n / 6 - n * 0.02), Math.floor(n / 6 + n * 0.02)); } while (data.k === n / 6);
            const k = data.k;
            data.prompt = `A dice was rolled ${n} times. It landed on 6 ${k} times. Is it biased?`;
            const far = 'Probably biased. The relative frequency is far from 1/6.';
            const close = 'Looks fair. The relative frequency is close to 1/6.';
            data.answer = data.far ? far : close;
            const reason = `${k} ÷ ${n} is about ${(k / n).toFixed(2)}. That's ${data.far ? 'far from' : 'close to'} 1/6, which is about 0.17.`;
            data.feedback = 'Yes. ' + reason;
            rule(data.far ? close : far, reason);
            rule(`Biased, because a fair dice lands on 6 exactly ${n / 6} times.`, "A fair dice doesn't land on 6 exactly 1/6 of the time. Compare the relative frequency with 1/6.");
            rule('Fair, because a dice can land on any number.', 'A biased dice can land on any number too. Compare the relative frequency with 1/6.');
        } else {
            data.n = int(4, 8);
            data.k = pick([0, 1, data.n - 1, data.n]);
            const { k, n } = data;
            data.prompt = `A coin was flipped ${n} times. It landed heads ${k} times. What can you say?`;
            data.answer = 'There are too few flips to tell.';
            data.feedback = 'Yes. With so few flips, a fair coin can easily do that.';
            rule(`It's biased. ${k} out of ${n} is far from half.`, `${n} flips is too few. A fair coin can do that.`);
            rule("It's fair, because a coin has two sides.", "A coin can be biased. You'd need lots more flips to tell.");
            rule("It's biased, because a fair coin gives exactly half heads.", "A fair coin doesn't give exactly half every time.");
        }
        // Each named misconception needs an unambiguous answer and feedback.
        const candidates = [data.answer, ...data.rules.map(rule => rule.value)];
        if (candidates.some((value, i) => candidates.slice(0, i).some(other =>
            value === other || sameFraction(value, other)))) return practiceData(item, random, shared);
        if (data.choice) data.options = shared.shuffle([
            { label: data.answer, correct: true, feedback: data.feedback },
            ...data.rules.map(({ value, feedback }) => ({ label: value, correct: false, feedback }))
        ], random);
        return data;
    }

    function markPractice(data, value) {
        const matches = (a, b) => a === b || sameFraction(a, b);
        const correct = matches(String(value), data.answer);
        return { correct, feedback: correct ? data.feedback
            : data.rules.find(rule => matches(String(value), rule.value))?.feedback || data.fallback };
    }
    function practiceQuestion(data) {
        const config = { questionType: data.type, prompt: data.prompt };
        if (data.choice) return { ...config, input: 'choice', options: data.options };
        return { ...config, input: 'number', fractions: data.type === 'rf-fraction',
            answer: data.answer, feedback: data.feedback, rules: data.rules, fallback: data.fallback };
    }

    const helpers = { element, fractionHtml, drawCoin, drawDice, drawPin, drawPins, barChart, arrowNote,
        drawSpinWheel, fractionBoxes, boxNumber, sortCards, drawLine, tryTitles, sorts, spinRows,
        markSort, markFraction, markSpins, markBar, guidedWidget,
        practiceOrder, pickPractice, practiceData, practiceQuestion, markPractice, sameFraction };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else window.RelativeFrequency = helpers;
})();
