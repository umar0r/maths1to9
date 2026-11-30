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
        if (kind === 'ends') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            return '';
        }
        return '';
    }

    function drawScale(host, options) {
        options = options || {};
        const steps = options.steps || 4;
        const labelsOpt = options.labels == null ? 'ends' : options.labels;
        const labelRows = Array.isArray(labelsOpt)
            ? labelsOpt.slice()
            : (labelsOpt === 'ends' ? ['ends'] : [labelsOpt]);
        const words = !!options.words;
        const stretches = !!options.stretches;
        const dots = Array.isArray(options.dots) ? options.dots : [];
        const notes = Array.isArray(options.notes) ? options.notes : [];

        const container = document.createElement('div');
        container.className = 'prob-scale';
        host.append(container);

        const svgNs = 'http://www.w3.org/2000/svg';
        const W = 660;
        const margin = 30;
        const span = W - 2 * margin;
        const x = i => margin + i * (span / steps);
        const xVal = v => margin + v * span;

        // vertical layout
        const stretchHeight = stretches ? 26 : 0;
        const axisY = stretchHeight + 18;
        const tickReachBase = 7;
        const rowHeight = 18;
        const labelsCount = labelRows.length;
        const labelsStartY = axisY + 16;
        const wordsY = labelsStartY + labelsCount * rowHeight + 12;
        const hasWords = words;
        const notesExtra = notes.length ? 0 : 0;
        const H = (hasWords ? wordsY + 14 : labelsStartY + labelsCount * rowHeight + 6);

        const svg = document.createElementNS(svgNs, 'svg');
        svg.setAttribute('class', 'prob-scale__svg');
        svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        svg.setAttribute('aria-hidden', 'true');
        container.append(svg);

        // stretches above
        if (stretches) {
            const midX = x(steps / 2);
            const gap = 6;
            const leftStart = x(0);
            const leftEnd = midX - gap;
            const rightStart = midX + gap;
            const rightEnd = x(steps);
            const bracketY = axisY - 8;
            const bracketTop = axisY - 18;
            // left bracket
            const leftPath = `M ${leftStart} ${bracketTop} H ${leftEnd} M ${leftStart} ${bracketTop} V ${bracketY} M ${leftEnd} ${bracketTop} V ${bracketY}`;
            const rightPath = `M ${rightStart} ${bracketTop} H ${rightEnd} M ${rightStart} ${bracketTop} V ${bracketY} M ${rightEnd} ${bracketTop} V ${bracketY}`;
            const p1 = document.createElementNS(svgNs, 'path');
            p1.setAttribute('d', leftPath);
            p1.setAttribute('class', 'prob-scale__stretch-line');
            svg.append(p1);
            const p2 = document.createElementNS(svgNs, 'path');
            p2.setAttribute('d', rightPath);
            p2.setAttribute('class', 'prob-scale__stretch-line');
            svg.append(p2);
            // labels
            const t1 = document.createElementNS(svgNs, 'text');
            t1.setAttribute('x', (leftStart + leftEnd) / 2);
            t1.setAttribute('y', bracketTop - 4);
            t1.setAttribute('class', 'prob-scale__stretch-label');
            t1.textContent = 'Unlikely';
            svg.append(t1);
            const t2 = document.createElementNS(svgNs, 'text');
            t2.setAttribute('x', (rightStart + rightEnd) / 2);
            t2.setAttribute('y', bracketTop - 4);
            t2.setAttribute('class', 'prob-scale__stretch-label');
            t2.textContent = 'Likely';
            svg.append(t2);
        }

        // axis line
        const axis = document.createElementNS(svgNs, 'path');
        axis.setAttribute('d', `M ${margin} ${axisY} H ${W - margin}`);
        axis.setAttribute('class', 'prob-scale__axis');
        svg.append(axis);

        // ticks + labels
        const halfIndex = steps % 2 === 0 ? steps / 2 : -1;
        for (let i = 0; i <= steps; i++) {
            const isHalf = (i === halfIndex);
            const isEnd = (i === 0 || i === steps);
            let reach = tickReachBase;
            if (isEnd) reach = 10;
            if (isHalf && words) reach = 13;
            const tickEl = document.createElementNS(svgNs, 'path');
            tickEl.setAttribute('d', `M ${x(i)} ${axisY - reach} V ${axisY + reach}`);
            tickEl.setAttribute('class', 'prob-scale__tick' + (isHalf && words ? ' prob-scale__tick--half' : ''));
            svg.append(tickEl);

            // label rows
            labelRows.forEach((rowKind, rowIndex) => {
                const text = formatLabel(rowKind, i, steps);
                if (text === '') return;
                const t = document.createElementNS(svgNs, 'text');
                t.setAttribute('x', x(i));
                t.setAttribute('y', labelsStartY + rowIndex * rowHeight);
                t.setAttribute('class', 'prob-scale__label');
                // fraction stacking in SVG: if contains '/', split
                if (rowKind === 'fractions' && text.includes('/') && text !== '0' && text !== '1') {
                    const parts = text.split('/');
                    // top
                    const topT = document.createElementNS(svgNs, 'text');
                    topT.setAttribute('x', x(i));
                    topT.setAttribute('y', labelsStartY + rowIndex * rowHeight - 6);
                    topT.setAttribute('class', 'prob-scale__label prob-scale__label--frac-top');
                    topT.textContent = parts[0];
                    svg.append(topT);
                    const lineEl = document.createElementNS(svgNs, 'line');
                    lineEl.setAttribute('x1', x(i) - 8);
                    lineEl.setAttribute('x2', x(i) + 8);
                    lineEl.setAttribute('y1', labelsStartY + rowIndex * rowHeight - 3);
                    lineEl.setAttribute('y2', labelsStartY + rowIndex * rowHeight - 3);
                    lineEl.setAttribute('class', 'prob-scale__frac-line');
                    svg.append(lineEl);
                    const botT = document.createElementNS(svgNs, 'text');
                    botT.setAttribute('x', x(i));
                    botT.setAttribute('y', labelsStartY + rowIndex * rowHeight + 9);
                    botT.setAttribute('class', 'prob-scale__label prob-scale__label--frac-bottom');
                    botT.textContent = parts[1];
                    svg.append(botT);
                    // skip the normal text
                    return;
                }
                t.textContent = text;
                svg.append(t);
            });
        }

        // 1/2 special bolder? handle via class on tick already; label bold via CSS for half? We'll add class to labels at half index
        // (already tick). For label bold, re-select? Skip; CSS .prob-scale__tick--half only tick. Fine.

        // words
        if (words) {
            const w1 = document.createElementNS(svgNs, 'text');
            w1.setAttribute('x', x(0));
            w1.setAttribute('y', wordsY);
            w1.setAttribute('class', 'prob-scale__word');
            w1.textContent = 'Impossible';
            svg.append(w1);
            if (halfIndex >= 0) {
                const w2 = document.createElementNS(svgNs, 'text');
                w2.setAttribute('x', x(halfIndex));
                w2.setAttribute('y', wordsY);
                w2.setAttribute('class', 'prob-scale__word');
                w2.textContent = 'Even chance';
                svg.append(w2);
            }
            const w3 = document.createElementNS(svgNs, 'text');
            w3.setAttribute('x', x(steps));
            w3.setAttribute('y', wordsY);
            w3.setAttribute('class', 'prob-scale__word');
            w3.textContent = 'Certain';
            svg.append(w3);
        }

        // dots
        dots.forEach((dot, idx) => {
            const letter = dot.label || String.fromCharCode(65 + idx);
            const cx = xVal(dot.value);
            const circle = document.createElementNS(svgNs, 'circle');
            circle.setAttribute('cx', cx);
            circle.setAttribute('cy', axisY);
            circle.setAttribute('r', 7);
            circle.setAttribute('class', 'prob-scale__dot');
            svg.append(circle);
            const letterEl = document.createElementNS(svgNs, 'text');
            letterEl.setAttribute('x', cx);
            letterEl.setAttribute('y', axisY - 14);
            letterEl.setAttribute('class', 'prob-scale__dot-letter');
            letterEl.textContent = letter;
            svg.append(letterEl);
        });

        // notes: support objects with text + targetX/targetY/labelX/labelY
        notes.forEach((note, idx) => {
            if (typeof note === 'string') {
                const t = document.createElementNS(svgNs, 'text');
                t.setAttribute('x', margin);
                t.setAttribute('y', H - 2);
                t.setAttribute('class', 'prob-scale__note');
                t.textContent = note;
                svg.append(t);
                return;
            }
            const tx = (typeof note.targetX === 'number') ? note.targetX : margin;
            const ty = (typeof note.targetY === 'number') ? note.targetY : axisY;
            const lx = (typeof note.labelX === 'number') ? note.labelX : Math.min(W - 40, tx + 40);
            const ly = (typeof note.labelY === 'number') ? note.labelY : (ty - 24);
            const textEl = document.createElementNS(svgNs, 'text');
            textEl.setAttribute('x', lx);
            textEl.setAttribute('y', ly);
            textEl.setAttribute('class', 'prob-scale__note');
            textEl.textContent = note.text;
            svg.append(textEl);
            // arrow path from label to target
            const path = document.createElementNS(svgNs, 'path');
            const cx = (lx + tx) / 2;
            const cy = (ly + ty) / 2 - 8;
            path.setAttribute('d', `M ${lx} ${ly + 4} Q ${cx} ${cy} ${tx} ${ty - 8} M ${tx - 5} ${ty - 2} L ${tx} ${ty - 8} L ${tx + 5} ${ty - 2}`);
            path.setAttribute('class', 'prob-scale__note-arrow');
            svg.append(path);
        });

        return container;
    }

    window.ProbabilityScale = { drawScale, fractionHtml, gcd, reduce };
})();
