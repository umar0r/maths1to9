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

    const helpers = { element, fractionHtml, drawSpinWheel, drawSplitBar, drawResults, barChart, arrowNote };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    else window.ExpectedOutcomes = helpers;
})();
