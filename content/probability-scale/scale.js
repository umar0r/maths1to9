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

        const halfIndex = steps % 2 === 0 ? steps / 2 : -1;

        // stretch labels row
        if (stretches) {
            const row = makeRow(container, 'prob-scale__stretch-row');
            posSpan(row, 'Unlikely', 25, 'prob-scale__stretch-label');
            posSpan(row, 'Likely', 75, 'prob-scale__stretch-label');
        }

        // dot letters row
        if (dots.length) {
            const row = makeRow(container, 'prob-scale__dotletters-row');
            dots.forEach((dot, idx) => {
                const letter = dot.label || String.fromCharCode(65 + idx);
                const percent = dot.value * 100;
                posSpan(row, letter, percent, 'prob-scale__dot-letter');
            });
        }

        // SVG: line, ticks, brackets, dots
        const svgNs = 'http://www.w3.org/2000/svg';
        const W = 660;
        const margin = 30;
        const span = W - 2 * margin;
        const xPct = v => v * 100; // not used for svg coords
        const xCoord = i => margin + i * (span / steps);
        const xVal = v => margin + v * span;

        const svg = document.createElementNS(svgNs, 'svg');
        svg.setAttribute('class', 'prob-scale__svg');
        svg.setAttribute('viewBox', `0 0 ${W} 60`);
        svg.setAttribute('aria-hidden', 'true');
        container.append(svg);

        const axisY = 40;

        // stretches brackets
        if (stretches) {
            const midX = xCoord(steps / 2);
            const gap = 6;
            const leftStart = xCoord(0);
            const leftEnd = midX - gap;
            const rightStart = midX + gap;
            const rightEnd = xCoord(steps);
            const bracketTop = axisY - 18;
            const bracketBottom = axisY - 8;
            const leftPath = `M ${leftStart} ${bracketTop} H ${leftEnd} M ${leftStart} ${bracketTop} V ${bracketBottom} M ${leftEnd} ${bracketTop} V ${bracketBottom}`;
            const rightPath = `M ${rightStart} ${bracketTop} H ${rightEnd} M ${rightStart} ${bracketTop} V ${bracketBottom} M ${rightEnd} ${bracketTop} V ${bracketBottom}`;
            const p1 = document.createElementNS(svgNs, 'path');
            p1.setAttribute('d', leftPath);
            p1.setAttribute('class', 'prob-scale__stretch-line');
            svg.append(p1);
            const p2 = document.createElementNS(svgNs, 'path');
            p2.setAttribute('d', rightPath);
            p2.setAttribute('class', 'prob-scale__stretch-line');
            svg.append(p2);
        }

        // axis
        const axis = document.createElementNS(svgNs, 'path');
        axis.setAttribute('d', `M ${margin} ${axisY} H ${W - margin}`);
        axis.setAttribute('class', 'prob-scale__axis');
        svg.append(axis);

        // ticks
        for (let i = 0; i <= steps; i++) {
            const isHalf = (i === halfIndex);
            const isEnd = (i === 0 || i === steps);
            let reach = 7;
            if (isEnd) reach = 10;
            if (isHalf && words) reach = 13;
            const tickEl = document.createElementNS(svgNs, 'path');
            tickEl.setAttribute('d', `M ${xCoord(i)} ${axisY - reach} V ${axisY + reach}`);
            tickEl.setAttribute('class', 'prob-scale__tick' + (isHalf && words ? ' prob-scale__tick--half' : ''));
            svg.append(tickEl);
        }

        // dots
        dots.forEach(dot => {
            const cx = xVal(dot.value);
            const circle = document.createElementNS(svgNs, 'circle');
            circle.setAttribute('cx', cx);
            circle.setAttribute('cy', axisY);
            circle.setAttribute('r', 7);
            circle.setAttribute('class', 'prob-scale__dot');
            svg.append(circle);
        });

        // label rows (HTML)
        labelRows.forEach(rowKind => {
            const row = makeRow(container, 'prob-scale__labels-row');
            for (let i = 0; i <= steps; i++) {
                const text = formatLabel(rowKind, i, steps);
                if (text === '') continue;
                const percent = (i / steps) * 100;
                if (rowKind === 'fractions' && text.includes('/') && text !== '0' && text !== '1') {
                    const parts = text.split('/');
                    const span = document.createElement('span');
                    span.className = 'prob-scale__label prob-scale__label--frac';
                    span.style.left = percent + '%';
                    span.innerHTML = fractionHtml(parts[0], parts[1]);
                    row.append(span);
                } else {
                    posSpan(row, text, percent, 'prob-scale__label');
                }
            }
        });

        // words row
        if (words) {
            const row = makeRow(container, 'prob-scale__words-row');
            posSpan(row, 'Impossible', 0, 'prob-scale__word');
            if (halfIndex >= 0) posSpan(row, 'Even chance', 50, 'prob-scale__word');
            posSpan(row, 'Certain', 100, 'prob-scale__word');
        }

        // notes
        if (notes.length) {
            const notesRow = makeRow(container, 'prob-scale__notes-row');
            // target anchors layer over svg
            const targetsLayer = document.createElement('div');
            targetsLayer.className = 'prob-scale__targets';
            container.append(targetsLayer);

            const noteLabels = [];
            const noteTargets = [];
            notes.forEach((note, idx) => {
                if (typeof note === 'string') {
                    const span = document.createElement('span');
                    span.className = 'prob-scale__note';
                    span.textContent = note;
                    notesRow.append(span);
                    return;
                }
                const label = document.createElement('span');
                label.className = 'prob-scale__note';
                label.textContent = note.text;
                notesRow.append(label);
                noteLabels.push(label);

                const target = document.createElement('span');
                target.className = 'prob-scale__target';
                const pct = (typeof note.targetPercent === 'number') ? note.targetPercent : 0;
                target.style.left = pct + '%';
                targetsLayer.append(target);
                noteTargets.push(target);
            });

            const arrowsSvg = document.createElementNS(svgNs, 'svg');
            arrowsSvg.setAttribute('class', 'prob-scale__arrows');
            arrowsSvg.setAttribute('aria-hidden', 'true');
            container.append(arrowsSvg);

            function drawArrows() {
                const cRect = container.getBoundingClientRect();
                arrowsSvg.setAttribute('width', cRect.width);
                arrowsSvg.setAttribute('height', cRect.height);
                arrowsSvg.setAttribute('viewBox', `0 0 ${cRect.width} ${cRect.height}`);
                arrowsSvg.replaceChildren();
                noteLabels.forEach((label, i) => {
                    const target = noteTargets[i];
                    if (!target) return;
                    const lRect = label.getBoundingClientRect();
                    const tRect = target.getBoundingClientRect();
                    const sx = lRect.left + lRect.width / 2 - cRect.left;
                    const sy = lRect.bottom - cRect.top;
                    const tx = tRect.left + tRect.width / 2 - cRect.left;
                    const ty = tRect.top - cRect.top;
                    const path = document.createElementNS(svgNs, 'path');
                    const cx = (sx + tx) / 2;
                    const cy = (sy + ty) / 2 - 10;
                    path.setAttribute('d', `M ${sx} ${sy} C ${cx} ${cy}, ${tx} ${ty - 10}, ${tx} ${ty}` +
                        ` M ${tx - 5} ${ty - 6} L ${tx} ${ty} L ${tx + 5} ${ty - 6}`);
                    path.setAttribute('class', 'prob-scale__note-arrow');
                    arrowsSvg.append(path);
                });
            }
            const ro = new ResizeObserver(() => drawArrows());
            ro.observe(container);
            // initial
            requestAnimationFrame(drawArrows);
        }

        return container;
    }

    window.ProbabilityScale = { drawScale, fractionHtml, gcd, reduce };
})();
