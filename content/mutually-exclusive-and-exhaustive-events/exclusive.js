(() => {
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
            const cell = element('td', value === null ? '?' : String(value));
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

    window.MutuallyExclusiveEvents = {
        fractionHtml, sumLine, drawScale, snapScale, drawRings,
        drawResultBar, drawProbTable, drawRainScale, drawSevenths
    };
})();
