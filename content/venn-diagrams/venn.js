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

    function drawVenn(host, { names, contents = {}, picked = [], onPart = null, gaps = [], controls = false }) {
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
        const stage = onPart || gaps.length || controls ? element('div', '', 'venn-stage') : null;
        const slots = [];
        const partButtons = {};
        let shade;
        const atEvent = event => {
            const box = svg.getBoundingClientRect();
            return partAt((event.clientX - box.left) / box.width * geometry.width,
                (event.clientY - box.top) / box.height * geometry.height);
        };
        if (stage) {
            stage.append(svg);
            host.append(stage);
            if (onPart) {
                svg.setAttribute('role', 'group');
                const id = `venn-mask-${++pictureId}`;
                const defs = svgNode('defs', {});
                const mask = svgNode('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 306, height: 320 });
                defs.append(mask);
                svg.prepend(defs);
                shade = svgNode('rect', { x: 1, y: 1, width: 304, height: 318, mask: `url(#${id})`, class: 'venn-shade' });
                svg.insertBefore(shade, svg.querySelector('.venn-outline'));
                function setPicked(part, mark = null) {
                    mask.replaceChildren(svgNode('rect', { width: 306, height: 320, fill: part === 'outside' ? 'white' : 'black' }));
                    if (part === 'both') {
                        const rise = Math.sqrt(99 ** 2 - 48 ** 2);
                        mask.append(svgNode('path', { fill: 'white', d: `M 153 ${153 - rise} A 99 99 0 0 1 153 ${153 + rise} A 99 99 0 0 1 153 ${153 - rise} Z` }));
                    } else {
                        const first = part === 'right' ? 'right' : 'left';
                        const second = first === 'left' ? 'right' : 'left';
                        if (part && part !== 'outside') mask.append(svgNode('circle', { cx: geometry[first], cy: 153, r: 99, fill: 'white' }));
                        if (part) mask.append(svgNode('circle', { cx: geometry[second], cy: 153, r: 99, fill: 'black' }));
                        if (part === 'outside') mask.append(svgNode('circle', { cx: geometry[first], cy: 153, r: 99, fill: 'black' }));
                    }
                    shade.setAttribute('class', `venn-shade${mark ? ` is-${mark}` : ''}`);
                    Object.entries(partButtons).forEach(([key, button]) => button.setAttribute('aria-pressed', String(key === part)));
                }
                // The whole curved picture is a pointer target. Native buttons provide keyboard access.
                svg.addEventListener('click', event => { const part = atEvent(event); if (part) onPart(part); });
                for (const part of parts) {
                    const button = element('button', '', 'venn-part-button');
                    button.type = 'button';
                    button.setAttribute('aria-label', descriptions[part]);
                    button.setAttribute('aria-pressed', 'false');
                    position(button, centres[part], part === 'outside' ? 286 : 153);
                    button.addEventListener('click', event => {
                        event.stopPropagation();
                        const target = event.detail ? atEvent(event) : partAt(centres[part], part === 'outside' ? 286 : 153);
                        if (target) onPart(target);
                    });
                    stage.append(button);
                    partButtons[part] = button;
                }
                shade.setPicked = setPicked;
                setPicked(null);
            }
            for (const part of gaps) {
                const gap = numberGap(part, descriptions[part]);
                gap.node.classList.add('venn-gap-in-picture');
                position(gap.node, centres[part], part === 'outside' ? 290 : 153);
                stage.append(gap.node);
                slots.push(...gap.slots);
            }
        } else host.append(svg);
        return { svg, stage, anchors, values, slots, partButtons, atEvent,
            setPicked(part, mark) { shade?.setPicked(part, mark); },
            setEditable(editable) { Object.values(partButtons).forEach(button => { button.disabled = !editable; }); }
        };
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

    const parts = ['left', 'both', 'right', 'outside'];
    let pictureId = 0;
    const clothes = [
        { id: 'grey-hoodie', label: 'grey hoodie', part: 'right' },
        { id: 'black-trainers', label: 'black trainers', part: 'left' },
        { id: 'blue-jeans', label: 'blue jeans', part: 'outside' },
        { id: 'black-hoodie', label: 'black hoodie', part: 'both' },
        { id: 'black-cap', label: 'black cap', part: 'left' },
        { id: 'white-hoodie', label: 'white hoodie', part: 'right' },
        { id: 'white-trainers', label: 'white trainers', part: 'outside' },
        { id: 'black-jeans', label: 'black jeans', part: 'left' }
    ];
    const tryTitles = [
        'Put each piece of clothing where it belongs.',
        'Tap the part for pupils who have a PS5 but not an Xbox.',
        'Fill in the three empty parts.',
        "60 pupils were asked. How many don't have a PS5 or an Xbox?"
    ];

    function partAt(x, y) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 1 || x > 305 || y < 1 || y > 319) return null;
        const inside = centre => (x - centre) ** 2 + (y - geometry.y) ** 2 <= geometry.radius ** 2;
        const left = inside(geometry.left), right = inside(geometry.right);
        return left && right ? 'both' : left ? 'left' : right ? 'right' : 'outside';
    }

    function position(node, x, y) {
        node.style.left = `${x / geometry.width * 100}%`;
        node.style.top = `${y / geometry.height * 100}%`;
    }

    function numberGap(group, label) {
        const node = element('span', '', 'venn-number-gap');
        node.setAttribute('role', 'group');
        node.setAttribute('aria-label', label);
        const slots = [0, 1].map(digit => {
            const button = element('button', '', 'digit-card-slot');
            button.type = 'button';
            button.setAttribute('aria-label', `${label}, ${digit === 0 ? 'left' : 'right'} box`);
            node.append(button);
            return { id: `${group}:${digit}`, group, element: button };
        });
        return { node, slots };
    }

    function gapNumber(value, group) {
        const digits = `${value?.digits?.[`${group}:0`] ?? ''}${value?.digits?.[`${group}:1`] ?? ''}`;
        return digits === '' ? null : Number(digits);
    }

    function sortValue(value) {
        return { placed: { ...value?.placed }, selected: value?.selected ?? null,
            marks: { ...value?.marks }, locked: [...(value?.locked || [])], hint: value?.hint || '' };
    }

    function markSort(value) {
        const saved = sortValue(value);
        const wrong = clothes.find(item => saved.placed[item.id] !== item.part);
        const locked = clothes.filter(item => saved.placed[item.id] === item.part).map(item => item.id);
        const marks = Object.fromEntries(clothes.map(item => [item.id, locked.includes(item.id) ? 'right' : 'wrong']));
        const plural = wrong && /trainers|jeans/.test(wrong.label);
        const feedback = wrong
            ? `Look at the ${wrong.label} again. ${plural ? 'Are they black? Are they hoodies?' : 'Is it black? Is it a hoodie?'}`
            : "Yes. The black hoodie is black and it's a hoodie, so it goes in the overlap.";
        return { correct: !wrong, feedback, value: { ...saved, selected: null, marks, locked, hint: '' } };
    }

    function markPart(value) {
        const part = value?.part;
        const feedback = {
            left: "Yes. They're in the PS5 circle, but not in the overlap.",
            both: 'Those pupils have a PS5 and an Xbox.',
            right: 'Those pupils have an Xbox but not a PS5.',
            outside: "Those pupils don't have a PS5 or an Xbox."
        };
        return { correct: part === 'left', feedback: feedback[part] || '',
            value: { part, mark: part === 'left' ? 'correct' : 'incorrect' } };
    }

    function markGaps(index, value) {
        const answers = index === 2 ? { both: 9, left: 19, right: 8 } : { working: 36, outside: 24 };
        const lockedGroups = Object.keys(answers).filter(group => gapNumber(value, group) === answers[group]);
        const correct = lockedGroups.length === Object.keys(answers).length;
        let feedback;
        if (index === 2) feedback = correct
            ? 'Yes. 9 have both, 28 − 9 = 19 have only a PS5, and 17 − 9 = 8 have only an Xbox.'
            : gapNumber(value, 'left') === 28 ? '28 is everyone with a PS5. Take away the 9 who have an Xbox too.'
            : gapNumber(value, 'right') === 17 ? '17 is everyone with an Xbox. Take away the 9 who have a PS5 too.'
            : "Put the 9 in the overlap first. Then take 9 away from each circle's total.";
        else feedback = correct ? 'Yes. 36 pupils are in the circles, and 60 − 36 = 24.'
            : gapNumber(value, 'outside') === 36 ? "36 is how many are in the circles. Take it away from 60."
            : 'Add the three numbers in the circles, then take the answer away from 60.';
        const marks = Object.fromEntries(Object.keys(answers).flatMap(group => [0, 1].map(digit =>
            [`${group}:${digit}`, lockedGroups.includes(group) ? 'right' : 'wrong'])));
        return { correct, feedback, value: { ...value, digits: { ...value?.digits }, marks, lockedGroups } };
    }

    // Relative frequency's card picking, placement and pointer capture, adapted to
    // curved parts. Native buttons also support tap -> Tab -> Enter placement.
    function sortWidget() {
        return {
            keepValueOnRetry: true,
            isEmpty: value => clothes.some(item => !parts.includes(value?.placed?.[item.id])),
            mark: markSort,
            answerText: value => clothes.map(item => `${item.label}: ${{ left: 'Black only', both: 'Black hoodies',
                right: 'Hoodies only', outside: 'Outside both circles' }[value?.placed?.[item.id]] || 'unplaced'}`).join('; '),
            render(host, { value, editable, onChange }) {
                const E = window.Maths1to9LessonEngine;
                let current = sortValue(value), canEdit = editable;
                let drag = null, suppressClick = false;
                const view = drawVenn(host, { names: ['Black', 'Hoodies'], onPart: place });
                const layers = Object.fromEntries(parts.map(part => {
                    const node = element('div', '', `venn-sort-part venn-sort-part--${part}`);
                    node.setAttribute('role', 'group');
                    node.setAttribute('aria-label', { left: 'Black only', both: 'Black hoodies', right: 'Hoodies only', outside: 'Outside both circles' }[part]);
                    position(node, centres[part], part === 'outside' ? 284 : 153);
                    view.stage.append(node);
                    return [part, node];
                }));
                const tray = element('div', '', 'venn-word-tray');
                tray.setAttribute('role', 'group');
                tray.setAttribute('aria-label', 'Clothing cards');
                host.append(tray);
                const capacity = E.createFeedback('interactive', { visible: false, text: '' });
                host.append(capacity);
                const cards = new Map(clothes.map(item => {
                    const card = element('button', '', 'venn-word-card');
                    card.type = 'button';
                    item.label.split(' ').forEach(word => card.append(element('span', word)));
                    card.addEventListener('click', event => {
                        event.stopPropagation();
                        if (suppressClick) { suppressClick = false; return; }
                        if (!canEdit) return;
                        const part = current.placed[item.id];
                        // A locked card still accepts a different selected card into its part.
                        if (part && current.selected && current.selected !== item.id) { place(part); return; }
                        if (current.locked.includes(item.id)) return;
                        if (part) {
                            delete current.placed[item.id];
                            delete current.marks[item.id];
                            current.selected = null;
                            current.hint = '';
                        } else current.selected = current.selected === item.id ? null : item.id;
                        commit();
                    });
                    card.addEventListener('pointerdown', event => {
                        if (!canEdit || current.locked.includes(item.id) || event.button !== 0) return;
                        drag = { id: item.id, pointer: event.pointerId, x: event.clientX, y: event.clientY, ghost: null, card };
                        card.setPointerCapture(event.pointerId);
                    });
                    card.addEventListener('pointermove', event => {
                        if (!drag || event.pointerId !== drag.pointer) return;
                        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
                        if (!drag.ghost && Math.hypot(dx, dy) < 8) return;
                        if (!drag.ghost) {
                            drag.ghost = card.cloneNode(true);
                            drag.ghost.removeAttribute('id');
                            drag.ghost.setAttribute('aria-hidden', 'true');
                            drag.ghost.tabIndex = -1;
                            drag.ghost.className = 'venn-word-card venn-word-flight';
                            const box = card.getBoundingClientRect();
                            Object.assign(drag.ghost.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
                            document.body.append(drag.ghost);
                            current.selected = item.id;
                            commit();
                        }
                        drag.ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
                    });
                    function finish(event) {
                        if (!drag || event.pointerId !== drag.pointer) return;
                        const held = drag;
                        drag = null;
                        if (!held.ghost) return;
                        held.ghost.remove();
                        suppressClick = true;
                        setTimeout(() => { suppressClick = false; }, 0);
                        if (event.type === 'pointercancel') return;
                        const part = view.atEvent(event);
                        if (part) place(part);
                    }
                    card.addEventListener('pointerup', finish);
                    card.addEventListener('pointercancel', finish);
                    return [item.id, card];
                }));

                function place(part) {
                    const id = current.selected;
                    if (!canEdit || !id || current.locked.includes(id)) return;
                    if (current.placed[id] === part) { current.selected = null; commit(); return; }
                    if (Object.values(current.placed).filter(placed => placed === part).length >= 4) {
                        current.hint = 'Only four cards fit in one part. Move one out first.';
                        commit();
                        return;
                    }
                    current.placed[id] = part;
                    delete current.marks[id];
                    current.selected = null;
                    current.hint = '';
                    commit();
                }
                function commit() { paint(); onChange(sortValue(current)); }
                function paint() {
                    const focused = document.activeElement;
                    for (const part of parts) {
                        const placed = clothes.filter(item => current.placed[item.id] === part);
                        placed.forEach((item, index) => {
                            const card = cards.get(item.id);
                            card.style.setProperty('--card-row', index);
                            card.style.setProperty('--card-count', placed.length);
                            // Avoid moving nodes unless the part changed, preserving pointer capture.
                            if (card.parentElement !== layers[part]) layers[part].append(card);
                        });
                    }
                    clothes.forEach(item => {
                        const card = cards.get(item.id), placed = parts.includes(current.placed[item.id]);
                        if (!placed && card.parentElement !== tray) {
                            const next = clothes.slice(clothes.indexOf(item) + 1).map(other => cards.get(other.id))
                                .find(other => other.parentElement === tray);
                            tray.insertBefore(card, next || null);
                        }
                        card.classList.toggle('is-placed', placed);
                        card.classList.toggle('is-selected', current.selected === item.id);
                        card.classList.toggle('answer-choice', Boolean(current.marks[item.id]));
                        card.classList.toggle('is-correct', current.marks[item.id] === 'right');
                        card.classList.toggle('is-incorrect', current.marks[item.id] === 'wrong');
                        card.disabled = !canEdit;
                        card.setAttribute('aria-pressed', String(current.selected === item.id));
                        card.setAttribute('aria-label', item.label + (placed ? `, ${view.partButtons[current.placed[item.id]].getAttribute('aria-label')}` : ''));
                        card.setAttribute('aria-disabled', String(!canEdit || current.locked.includes(item.id)));
                    });
                    view.setEditable(canEdit);
                    capacity.textContent = canEdit ? current.hint : '';
                    capacity.className = E.feedbackClassName('interactive', { correct: false, visible: canEdit && Boolean(current.hint) });
                    if (focused?.isConnected && focused !== document.activeElement && host.contains(focused)) focused.focus({ preventScroll: true });
                }
                paint();
                return {
                    update(next) { current = sortValue(next.value); canEdit = next.editable; paint(); },
                    focus() { [...cards.values()].find(card => !card.disabled)?.focus(); },
                    destroy() { drag?.ghost?.remove(); drag = null; }
                };
            }
        };
    }

    function partWidget() {
        return {
            keepValueOnRetry: true,
            isEmpty: value => !parts.includes(value?.part),
            mark: markPart,
            answerText: value => ({ left: 'PS5 only', both: 'Both', right: 'Xbox only', outside: 'Neither' }[value?.part] || ''),
            render(host, { value, editable, onChange }) {
                let current = value, canEdit = editable;
                const view = drawVenn(host, { names: ['PS5', 'Xbox'], onPart(part) {
                    if (!canEdit) return;
                    current = { part };
                    paint();
                    onChange(current);
                } });
                function paint() { view.setEditable(canEdit); view.setPicked(current?.part, current?.mark); }
                paint();
                return { update(next) { current = next.value; canEdit = next.editable; paint(); },
                    focus() { view.partButtons.left.focus(); }, destroy() {} };
            }
        };
    }

    function gapWidget(index) {
        const groups = index === 2 ? ['both', 'left', 'right'] : ['working', 'outside'];
        return {
            keepValueOnRetry: true,
            isEmpty: value => groups.some(group => gapNumber(value, group) === null),
            mark: value => markGaps(index, value),
            answerText: value => groups.map(group => gapNumber(value, group)).join(', '),
            render(host, { value, editable, onChange }) {
                let current = value;
                if (index === 2) {
                    const facts = element('div', '', 'venn-facts');
                    ['28 pupils have a PS5.', '17 pupils have an Xbox.', '9 pupils have both.'].forEach(text => facts.append(element('p', text)));
                    host.append(facts);
                }
                const view = drawVenn(host, { names: ['PS5', 'Xbox'],
                    contents: index === 2 ? {} : { left: 19, both: 9, right: 8 },
                    gaps: index === 2 ? ['both', 'left', 'right'] : ['outside'] });
                const slots = [...view.slots];
                if (index === 3) {
                    const working = element('div', '', 'venn-working');
                    const gap = numberGap('working', '19 + 9 + 8');
                    working.append(element('span', '19 + 9 + 8 ='), gap.node);
                    host.append(working);
                    slots.unshift(...gap.slots);
                }
                slots.forEach(slot => { slot.allowed = saved => !saved?.lockedGroups?.includes(slot.group); });
                const digits = window.Maths1to9DigitCards.create(host, {
                    value, editable, slots, active: `${groups[0]}:0`,
                    groups: Object.fromEntries(groups.map((group, position) => [group, {
                        advance: 'right', wrap: false, next: groups[position + 1]
                    }])),
                    onChange(next) { current = next; onChange(next); }
                });
                return {
                    update(next) {
                        current = next.value ? JSON.parse(JSON.stringify(next.value)) : null;
                        if (next.retry && current) {
                            // Keep correct groups green and locked while selecting a wrong group.
                            current.retrying = true;
                            current.active = slots.find(slot => !current.lockedGroups?.includes(slot.group) && current.marks?.[slot.id] === 'wrong')?.id || `${groups[0]}:0`;
                            onChange(current);
                        }
                        digits.update({ ...next, value: current, retry: false });
                    },
                    focus() { digits.focus(); }, destroy() { digits.destroy(); }
                };
            }
        };
    }

    function guidedWidget(index) {
        return index === 0 ? sortWidget() : index === 1 ? partWidget() : gapWidget(index);
    }

    const helpers = { element, drawVenn, arrowNote, geometry, partAt, parts, clothes, tryTitles, gapNumber, markSort, markPart, markGaps, guidedWidget };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    if (typeof window !== 'undefined') window.VennDiagrams = helpers;
})();
