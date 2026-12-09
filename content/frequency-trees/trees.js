(() => {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function pupilTree() {
        return {
            id: 'pupils', label: 'Pupils', value: 40, children: [
                { id: 'year-10', label: 'Year 10', value: 20, children: [
                    { id: 'year-10-console', label: 'Console', value: 14 },
                    { id: 'year-10-pc', label: 'PC', value: 6 }
                ] },
                { id: 'year-11', label: 'Year 11', value: 20, children: [
                    { id: 'year-11-console', label: 'Console', value: 12 },
                    { id: 'year-11-pc', label: 'PC', value: 8 }
                ] }
            ]
        };
    }

    // Each leaf owns a row. Parents sit halfway between their outer children.
    // The columns use percentages, while boxes and labels keep readable sizes.
    function drawFreqTree(host, tree, options = {}) {
        const figure = element('div', '', 'freq-tree');
        figure.setAttribute('role', 'group');
        figure.setAttribute('aria-label', 'Frequency tree');
        const connections = document.createElementNS(SVG_NS, 'svg');
        connections.setAttribute('class', 'freq-tree-lines');
        connections.setAttribute('aria-hidden', 'true');
        figure.append(connections);
        const nodes = new Map();
        const boxes = new Map();
        const entries = [];
        let leaves = 0;
        let depth = 0;

        function place(node, level, parent, shaded, path) {
            const entry = { node, level, parent, id: node.id || path };
            entry.shaded = shaded || entry.id === options.shade;
            entries.push(entry);
            const children = (node.children || []).map((child, index) =>
                place(child, level + 1, entry, entry.shaded, `${path}-${index}`));
            entry.row = children.length ? (children[0].row + children.at(-1).row) / 2 : leaves++;
            depth = Math.max(depth, level);
            return entry;
        }
        place(tree, 0, null, false, 'root');
        figure.style.height = `${leaves * 80 + 24}px`;
        entries.forEach(entry => {
            const node = element('div', '', 'freq-tree-node');
            node.dataset.nodeId = entry.id;
            const column = depth ? entry.level / depth : .5;
            node.style.left = `calc(${column * 100}% + ${32 - column * 64}px)`;
            node.style.top = `${44 + entry.row * 80}px`;
            const label = element('span', entry.node.label, 'freq-tree-label');
            const box = element('div', '', 'freq-tree-box');
            if (entry.shaded) box.classList.add('is-shaded');
            const value = element('span', entry.node.value === null ? '' : String(entry.node.value), 'freq-tree-value');
            if ((options.ring || []).includes(entry.id)) value.classList.add('is-ringed');
            box.append(value);
            node.append(label, box);
            figure.append(node);
            nodes.set(entry.id, node);
            boxes.set(entry.id, box);
        });
        host.append(figure);

        function drawLines() {
            if (!figure.isConnected) { observer.disconnect(); return; }
            const origin = figure.getBoundingClientRect();
            if (!origin.width) return;
            connections.setAttribute('viewBox', `0 0 ${origin.width} ${origin.height}`);
            connections.replaceChildren();
            entries.filter(entry => entry.parent).forEach(entry => {
                const from = boxes.get(entry.parent.id).getBoundingClientRect();
                const to = boxes.get(entry.id).getBoundingClientRect();
                const line = document.createElementNS(SVG_NS, 'line');
                line.setAttribute('x1', from.right - origin.left);
                line.setAttribute('y1', from.top + from.height / 2 - origin.top);
                line.setAttribute('x2', to.left - origin.left);
                line.setAttribute('y2', to.top + to.height / 2 - origin.top);
                connections.append(line);
            });
        }
        const observer = new ResizeObserver(drawLines);
        observer.observe(figure);
        requestAnimationFrame(drawLines);
        document.fonts.ready.then(drawLines);
        return { figure, nodes, boxes, dispose: () => observer.disconnect() };
    }

    // Place value's thin curved arrow and open head, aimed at a measured box.
    function treeNote(host, view, text, targetId, side) {
        host.classList.add('freq-tree-annotation', `freq-tree-annotation--${side}`);
        const note = element('span', text, 'freq-tree-note');
        const arrow = document.createElementNS(SVG_NS, 'svg');
        arrow.setAttribute('class', 'freq-tree-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        host.append(note, arrow);
        function draw() {
            if (!host.isConnected) { observer.disconnect(); return; }
            const origin = host.getBoundingClientRect();
            if (!origin.width) return;
            const label = note.getBoundingClientRect();
            const box = view.boxes.get(targetId).getBoundingClientRect();
            const sx = label.right - origin.left + 5;
            const sy = label.top + label.height / 2 - origin.top;
            let line;
            let head;
            if (side === 'top') {
                const tx = box.left - origin.left - 3;
                const ty = box.top + box.height / 2 - origin.top;
                line = `M ${sx} ${sy} C ${sx + 12} ${sy + 12}, ${tx - 24} ${ty - 12}, ${tx} ${ty}`;
                head = `M ${tx - 8} ${ty - 7} L ${tx} ${ty} L ${tx - 10} ${ty + 3}`;
            } else {
                const tx = box.left + box.width / 2 - origin.left;
                const ty = box.bottom - origin.top + 3;
                line = `M ${sx} ${sy} C ${sx + 28} ${sy}, ${tx - 5} ${sy + 5}, ${tx} ${ty}`;
                head = `M ${tx - 6} ${ty + 8} L ${tx} ${ty} L ${tx + 4} ${ty + 9}`;
            }
            arrow.setAttribute('viewBox', `0 0 ${origin.width} ${origin.height}`);
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('d', `${line} ${head}`);
            arrow.replaceChildren(path);
        }
        const observer = new ResizeObserver(draw);
        observer.observe(host);
        requestAnimationFrame(draw);
        document.fonts.ready.then(draw);
        return () => observer.disconnect();
    }

    window.FrequencyTrees = { element, fractionHtml, pupilTree, drawFreqTree, treeNote };
})();
