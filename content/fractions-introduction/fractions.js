(() => {
    'use strict';

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    function svgNode(tag, attributes = {}) {
        const node = document.createElementNS(SVG_NAMESPACE, tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
        return node;
    }

    function pictureSvg(width, height, label, className = '') {
        return svgNode('svg', {
            viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label,
            class: `fi-svg ${className}`.trim()
        });
    }

    function healthBar(host, { parts, full, label = '' }) {
        const figure = element('figure', '', 'fi-health');
        const gap = 4;
        const width = 400;
        const block = (width - 4 - gap * (parts - 1)) / parts;
        const svg = pictureSvg(width, 48, `Health bar: ${full} of ${parts} equal parts full.`);
        for (let index = 0; index < parts; index++) {
            svg.append(svgNode('rect', {
                x: 2 + index * (block + gap), y: 2, width: block, height: 44, rx: 2,
                fill: index < full ? '#22c55e' : '#e2e8f0', class: 'fi-outline'
            }));
        }
        figure.append(svg);
        if (label) figure.append(element('figcaption', label, 'fi-caption'));
        host.append(figure);
        return figure;
    }

    function cake(host, { slices, left }) {
        const svg = pictureSvg(204, 204, `Cake: ${left} of ${slices} equal slices left.`, 'fi-cake');
        const point = (angle, radius = 96) => [102 + radius * Math.cos(angle), 102 + radius * Math.sin(angle)];
        for (let slice = 0; slice < slices; slice++) {
            const startAngle = -Math.PI / 2 + slice * 2 * Math.PI / slices;
            const endAngle = -Math.PI / 2 + (slice + 1) * 2 * Math.PI / slices;
            const start = point(startAngle), end = point(endAngle);
            const outline = `M 102 102 L ${start[0]} ${start[1]} A 96 96 0 0 1 ${end[0]} ${end[1]} Z`;
            svg.append(svgNode('path', { d: outline, fill: slice < left ? '#f5c97a' : '#fff' }));
            if (slice < left) {
                const icingStart = point(startAngle, 93), icingEnd = point(endAngle, 93);
                svg.append(svgNode('path', {
                    d: `M ${icingStart[0]} ${icingStart[1]} A 93 93 0 0 1 ${icingEnd[0]} ${icingEnd[1]}`,
                    fill: 'none', stroke: '#f9a8d4', 'stroke-width': 6
                }));
            }
            const border = slice < left
                ? { class: 'fi-outline' }
                : { stroke: '#94a3b8', 'stroke-width': 1.5, 'stroke-dasharray': '5 4', 'stroke-linejoin': 'round' };
            svg.append(svgNode('path', { d: outline, fill: 'none', ...border }));
        }
        host.append(svg);
        return svg;
    }

    function pizzas(host, { slices, count, left, labels = [] }) {
        const row = element('div', '', 'fi-pizzas');
        for (let pizza = 0; pizza < count; pizza++) {
            const figure = element('figure');
            const remaining = Math.max(0, Math.min(slices, left - pizza * slices));
            const svg = pictureSvg(104, 104, `Pizza ${pizza + 1}: ${remaining} of ${slices} equal slices left.`);
            const point = angle => [52 + 49 * Math.cos(angle), 52 + 49 * Math.sin(angle)];
            for (let slice = 0; slice < slices; slice++) {
                const start = point(-Math.PI / 2 + slice * 2 * Math.PI / slices);
                const end = point(-Math.PI / 2 + (slice + 1) * 2 * Math.PI / slices);
                svg.append(svgNode('path', {
                    d: `M 52 52 L ${start[0]} ${start[1]} A 49 49 0 0 1 ${end[0]} ${end[1]} Z`,
                    fill: slice < remaining ? '#f4a259' : '#fff', class: 'fi-outline'
                }));
            }
            figure.append(svg);
            if (labels[pizza]) figure.append(element('figcaption', labels[pizza]));
            row.append(figure);
        }
        host.append(row);
        return row;
    }

    function squareShape(host, { cut, parts, shaded = [] }) {
        const svg = pictureSvg(204, 204,
            `Square cut into ${parts} ${cut === 'unequal' ? 'unequal' : 'equal'} parts, ${shaded.length} shaded.`,
            'fi-square');
        const shapes = [];
        if (cut === 'unequal') {
            // The left half is the largest piece. The right half is split 1:2.
            shapes.push([[2, 2], [102, 2], [102, 202], [2, 202]]);
            shapes.push([[102, 2], [202, 2], [202, 202 / 3], [102, 202 / 3]]);
            shapes.push([[102, 202 / 3], [202, 202 / 3], [202, 202], [102, 202]]);
        } else if (cut === 'triangles') {
            for (let row = 0; row < 4; row++) {
                for (let col = 0; col < 4; col++) {
                    const x = 2 + col * 50, y = 2 + row * 50;
                    shapes.push([[x, y], [x + 50, y], [x + 50, y + 50]]);
                    shapes.push([[x, y], [x + 50, y + 50], [x, y + 50]]);
                }
            }
        } else {
            for (let part = 0; part < parts; part++) {
                const start = 2 + part * 200 / parts;
                const end = 2 + (part + 1) * 200 / parts;
                shapes.push(cut === 'rows'
                    ? [[2, start], [202, start], [202, end], [2, end]]
                    : [[start, 2], [end, 2], [end, 202], [start, 202]]);
            }
        }
        shapes.forEach((points, index) => svg.append(svgNode('polygon', {
            points: points.map(point => point.join(',')).join(' '),
            fill: shaded.includes(index) ? '#62c5bc' : '#fff', class: 'fi-outline'
        })));
        host.append(svg);
        return svg;
    }

    // Relative frequency's measured arrowNote, with the two notes beside the
    // stacked fraction so neither curve runs through the other number or note.
    function arrowNote(block, target, text, position) {
        const note = element('span', text, `fi-arrow-note fi-arrow-note--${position}`);
        const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
        svg.classList.add('fi-arrows');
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
            const sx = label.left - origin.left - 6;
            const sy = label.top + label.height / 2 - origin.top;
            const tx = end.right - origin.left + 6;
            const ty = end.top + end.height / 2 - origin.top;
            const path = document.createElementNS(SVG_NAMESPACE, 'path');
            path.setAttribute('d', `M ${sx} ${sy} C ${sx - 22} ${sy}, ${tx + 20} ${ty}, ${tx} ${ty}` +
                ` M ${tx + 8} ${ty - 5} L ${tx} ${ty} L ${tx + 8} ${ty + 5}`);
            svg.replaceChildren(path);
        }
        const observer = new ResizeObserver(draw);
        observer.observe(block);
        const frame = requestAnimationFrame(draw);
        document.fonts.ready.then(draw);
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }

    window.FractionsIntroduction = { element, healthBar, cake, pizzas, squareShape, arrowNote };
})();
