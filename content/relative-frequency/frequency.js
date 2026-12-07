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

    window.RelativeFrequency = { element, fractionHtml, drawCoin, drawDice, drawPin, drawPins, barChart, arrowNote };
})();
