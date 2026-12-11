(() => {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    // All positions share one coordinate system, including future hit testing.
    const geometry = { width: 306, height: 320, left: 105, right: 201, y: 153, radius: 99 };
    const centres = { left: 60, both: 153, right: 246, outside: 246 };
    const wraps = {
        'Astro Bot': ['Astro Bot'],
        'Gran Turismo 7': ['Gran', 'Turismo 7'],
        Minecraft: ['Minecraft'],
        Fortnite: ['Fortnite'],
        'Halo Infinite': ['Halo', 'Infinite'],
        'Forza Motorsport': ['Forza', 'Motorsport'],
        'Mario Kart World': ['Mario Kart', 'World']
    };

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    function svgNode(tag, attributes, text = '') {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
        node.textContent = text;
        return node;
    }

    function drawVenn(host, { names, contents = {}, picked = [] }) {
        const svg = svgNode('svg', {
            viewBox: `0 0 ${geometry.width} ${geometry.height}`,
            class: 'venn-picture', role: 'img'
        });
        const descriptions = {
            left: `${names[0]} only`, both: 'Both circles', right: `${names[1]} only`, outside: 'Outside both circles'
        };
        const described = Object.entries(contents).filter(([, value]) => !Array.isArray(value) || value.length)
            .map(([part, value]) => `${descriptions[part]}: ${Array.isArray(value) ? value.join(', ') : value}.`);
        svg.setAttribute('aria-label', `Two overlapping circles, ${names.join(' and ')}, inside a box. ${described.join(' ')}`);
        svg.append(svgNode('rect', { x: 1, y: 1, width: 304, height: 318, rx: 3, class: 'venn-box' }));
        // Translucent fills blend in the overlap; outlines sit on top of both fills.
        ['left', 'right'].forEach(part => svg.append(svgNode('circle', {
            cx: geometry[part], cy: geometry.y, r: geometry.radius, class: `venn-fill venn-fill--${part}`
        })));
        ['left', 'right'].forEach((part, index) => {
            svg.append(svgNode('circle', {
                cx: geometry[part], cy: geometry.y, r: geometry.radius, class: 'venn-outline'
            }));
            svg.append(svgNode('text', { x: geometry[part], y: 30, class: 'venn-name' }, names[index]));
        });

        const anchors = {};
        const values = {};
        for (const part of ['left', 'both', 'right', 'outside']) {
            // Points below the game names let notes point into a part without crossing words.
            anchors[part] = svgNode('rect', {
                x: centres[part] - .5, y: part === 'outside' ? 301 : 228,
                width: 1, height: 1, fill: 'transparent'
            });
            svg.append(anchors[part]);
            const content = contents[part];
            if (content === undefined || content === null) continue;
            if (Array.isArray(content)) {
                content.forEach((name, index) => {
                    const lines = wraps[name] || [String(name)];
                    const y = part === 'outside' ? 282 : content.length === 1 ? 153 : 132 + index * 54;
                    const selected = picked.includes(part) || picked.includes(name);
                    const text = svgNode('text', {
                        x: centres[part], y, class: `venn-game${selected ? ' is-picked' : ''}`
                    });
                    // Two baselines centred on y, or one baseline for a short name.
                    lines.forEach((line, lineIndex) => text.append(svgNode('tspan', {
                        x: centres[part], dy: lineIndex ? 16 : lines.length === 1 ? 4 : -4
                    }, line)));
                    svg.append(text);
                });
            } else {
                const count = svgNode('text', {
                    x: centres[part], y: part === 'outside' ? 290 : geometry.y,
                    class: 'venn-count', 'dominant-baseline': 'middle'
                }, String(content));
                svg.append(count);
                values[part] = count;
            }
        }
        host.append(svg);
        return { svg, anchors, values };
    }

    // Copied from Relative frequency: measure the note and target after layout,
    // then redraw its thin curve and open head whenever the picture changes size.
    function arrowNote(block, target, text, column = 'centre') {
        const note = element('span', text, `frequency-arrow-note venn-note--${column}`);
        const svg = svgNode('svg', { class: 'frequency-arrows', 'aria-hidden': 'true' });
        block.append(note, svg);
        function draw() {
            if (!block.isConnected) return;
            const origin = block.getBoundingClientRect();
            const label = note.getBoundingClientRect();
            const end = target.getBoundingClientRect();
            if (!origin.width) return;
            svg.setAttribute('width', origin.width);
            svg.setAttribute('height', origin.height);
            // Leave from above the note, keeping the reserved gap clear of its words.
            const sx = label.left + label.width / 2 - origin.left;
            const sy = label.top - origin.top - 5;
            const tx = end.left + end.width / 2 - origin.left;
            const ty = end.bottom - origin.top + 5;
            const path = svgNode('path', {
                d: `M ${sx} ${sy} C ${sx} ${sy - 18}, ${tx + 18} ${ty + 20}, ${tx} ${ty}` +
                    ` M ${tx - 3} ${ty + 10} L ${tx} ${ty} L ${tx + 8} ${ty + 6}`
            });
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

    const helpers = { element, drawVenn, arrowNote, geometry };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    if (typeof window !== 'undefined') window.VennDiagrams = helpers;
})();
