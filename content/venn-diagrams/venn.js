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

    // The same placement rule is used by tap, pointer drops and the no-browser tests.
    function placeSort(value, part) {
        const saved = sortValue(value);
        const id = saved.selected;
        if (!parts.includes(part) || !id || saved.locked.includes(id)) return saved;
        if (saved.placed[id] === part) { saved.selected = null; return saved; }
        if (Object.values(saved.placed).filter(placed => placed === part).length >= 4) {
            saved.hint = 'Only four cards fit in one part. Move one out first.';
            return saved;
        }
        saved.placed[id] = part;
        delete saved.marks[id];
        saved.selected = null;
        saved.hint = '';
        return saved;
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
                    if (!canEdit || !current.selected || current.locked.includes(current.selected)) return;
                    current = placeSort(current, part);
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

    const practiceOrder = ['where', 'only', 'overlap', 'neither', 'read', 'only', 'overlap', 'where', 'neither', 'read'];
    const whereSituations = [
        {
            intro: 'Films are sorted into two circles: comedy and action.',
            details: {
                both: ['One film is a comedy and an action film.', 'In the overlap', "Yes. It's a comedy and an action film.", 'The overlap is for films that are a comedy and an action film.'],
                left: ["One film is a comedy, but it isn't an action film.", 'In the comedy circle only', "Yes. It's a comedy, but it isn't an action film.", "That part is for comedies that aren't action films."],
                right: ["One film is an action film, but it isn't a comedy.", 'In the action circle only', "Yes. It's an action film, but it isn't a comedy.", "That part is for action films that aren't comedies."],
                outside: ["One film is a horror film. It isn't a comedy or an action film.", 'Outside both circles', "Yes. It isn't a comedy or an action film.", "Outside is for films that aren't a comedy or an action film."]
            }
        },
        {
            intro: 'A shop sorts its trainers into two circles: white and on sale.',
            details: {
                both: ['One pair is white and on sale.', 'In the overlap', "Yes. It's white and it's on sale.", 'The overlap is for trainers that are white and on sale.'],
                left: ['One pair is white and full price.', 'In the white circle only', "Yes. It's white, but it isn't on sale.", "That part is for white trainers that aren't on sale."],
                right: ['One pair is black and on sale.', 'In the sale circle only', "Yes. It's on sale, but it isn't white.", "That part is for trainers on sale that aren't white."],
                outside: ['One pair is black and full price.', 'Outside both circles', "Yes. It isn't white and it isn't on sale.", "Outside is for trainers that aren't white and aren't on sale."]
            }
        },
        {
            intro: 'Games are sorted into two circles: free games and online games.',
            details: {
                both: ['One game is free, and you can play it online.', 'In the overlap', "Yes. It's free and you can play it online.", 'The overlap is for free games that you can play online.'],
                left: ["One game is free, but you can't play it online.", 'In the free circle only', "Yes. It's free, but you can't play it online.", "That part is for free games that you can't play online."],
                right: ['One game costs £50, and you can play it online.', 'In the online circle only', "Yes. You can play it online, but it isn't free.", "That part is for online games that aren't free."],
                outside: ["One game costs £50, and you can't play it online.", 'Outside both circles', "Yes. It isn't free and you can't play it online.", "Outside is for games that aren't free and that you can't play online."]
            }
        }
    ];

    function pickPractice(random, shared) {
        const previous = new Map();
        let previousPart = null;
        return practiceOrder.map((type, index) => {
            const contexts = [0, 1, 2].filter(context => context !== previous.get(type));
            const context = contexts[shared.randomInt(0, contexts.length - 1, random)];
            previous.set(type, context);
            const item = { type, context, choice: [0, 2, 4, 6, 7].includes(index),
                seed: shared.randomInt(0, 4294967295, random) };
            if (type === 'where') {
                const candidates = parts.filter(part => part !== previousPart);
                item.part = candidates[shared.randomInt(0, candidates.length - 1, random)];
                previousPart = item.part;
            }
            return item;
        });
    }

    function sameAnswer(left, right) {
        if (String(left).trim() === String(right).trim()) return true;
        const numeric = value => {
            const text = String(value).trim().replace(/,/g, '').replace(/−/g, '-');
            return /^[-+]?\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
        };
        const a = numeric(left), b = numeric(right);
        return Number.isFinite(a) && Number.isFinite(b) && a === b;
    }

    function practiceData(item, random, shared) {
        const int = (min, max) => shared.randomInt(min, max, random);
        for (let attempt = 0; attempt < 1000; attempt++) {
            const context = item.context ?? int(0, 2);
            const data = { type: item.type, choice: item.choice, context, rules: [] };
            const rule = (value, feedback) => data.rules.push({ value: String(value), feedback });
            if (item.type === 'where') {
                data.part = item.part ?? parts[int(0, 3)];
                const situation = whereSituations[context];
                const [detail, answer, feedback] = situation.details[data.part];
                data.prompt = `${situation.intro} ${detail} Where does it go?`;
                data.answer = answer;
                data.feedback = feedback;
                parts.filter(part => part !== data.part).forEach(part => {
                    const [, label, , wrong] = situation.details[part];
                    rule(label, wrong);
                });
            } else if (item.type === 'overlap') {
                data.parity = context === 2 ? 'even' : 'odd';
                data.multiple = context === 1 ? 5 : 3;
                data.n = int(context === 1 ? 15 : 12, 20);
                const { parity, multiple, n } = data;
                const numbers = Array.from({ length: n }, (_, index) => index + 1);
                const inFirst = number => number % 2 === (parity === 'odd' ? 1 : 0);
                const inSecond = number => number % multiple === 0;
                data.lists = {
                    both: numbers.filter(number => inFirst(number) && inSecond(number)),
                    first: numbers.filter(inFirst), second: numbers.filter(inSecond),
                    secondOnly: numbers.filter(number => inSecond(number) && !inFirst(number))
                };
                data.prompt = `The numbers 1 to ${n} are sorted into two circles: ${parity} numbers and multiples of ${multiple}. Multiples of ${multiple} are the numbers in the ${multiple} times table. Which numbers go in the overlap?`;
                data.answer = data.lists.both.join(', ');
                data.feedback = `Yes. They're ${parity} and they're multiples of ${multiple}.`;
                rule(data.lists.first.join(', '), `Those are all the ${parity} numbers. They have to be multiples of ${multiple} too.`);
                rule(data.lists.second.join(', '), `Those are all the multiples of ${multiple}. They have to be ${parity} too.`);
                rule(data.lists.secondOnly.join(', '), `Those are multiples of ${multiple}, but they aren't ${parity}.`);
            } else if (item.type === 'only') {
                data.t = int(15, 60);
                data.b = int(4, data.t - 4);
                const { t, b } = data;
                data.prompt = [
                    `${t} pupils use TikTok, and ${b} of them also use Snapchat. How many use TikTok but not Snapchat?`,
                    `${t} pupils bought trainers, and ${b} of them also bought a hoodie. How many bought trainers but not a hoodie?`,
                    `${t} pupils listen to K-pop, and ${b} of them also listen to rap. How many listen to K-pop but not rap?`
                ][context];
                data.answer = String(t - b);
                data.feedback = `Yes. ${t} − ${b} = ${data.answer}.`;
                rule(t + b, `The ${b} are already part of the ${t}. Take them away.`);
                rule(t, [
                    `That's everyone who uses TikTok. Take away the ${b} who use Snapchat too.`,
                    `That's everyone who bought trainers. Take away the ${b} who bought a hoodie too.`,
                    `That's everyone who listens to K-pop. Take away the ${b} who listen to rap too.`
                ][context]);
                rule(b, ["That's how many use both.", "That's how many bought both.", "That's how many listen to both."][context]);
                data.fallback = `Take the ${b} away from the ${t}.`;
            } else if (item.type === 'neither') {
                data.a = int(5, 25); data.b = int(5, 25); data.c = int(5, 25); data.d = int(4, 25);
                const { a, b, c, d } = data;
                data.n = a + b + c + d;
                const n = data.n, sum = a + b + c;
                if (a === 18 && b === 21 && c === 16 && n === 75) continue;
                data.names = [['Netflix', 'Disney+'], ['Football', 'Basketball'], ['PS5', 'Xbox']][context];
                data.prompt = [
                    `${n} pupils were asked. ${a} have only Netflix, ${b} have both and ${c} have only Disney+. How many have neither?`,
                    `${n} pupils were asked. ${a} play only football, ${b} play both and ${c} play only basketball. How many play neither?`,
                    `${n} pupils were asked. ${a} have only a PS5, ${b} have both and ${c} have only an Xbox. How many have neither?`
                ][context];
                data.answer = String(d);
                data.feedback = `Yes. ${a} + ${b} + ${c} = ${sum}, and ${n} − ${sum} = ${data.answer}.`;
                rule(sum, `That's how many are in the circles. Take it away from ${n}.`);
                rule(n - a - c, `You left out the ${b} who ${context === 1 ? 'play' : 'have'} both.`);
                data.fallback = `Add the three numbers, then take the answer away from ${n}.`;
            } else if (item.type === 'read') {
                data.a = int(3, 30); data.b = int(3, 30); data.c = int(3, 30); data.d = int(3, 30);
                const { a, b, c, d } = data;
                if (new Set([a, b, c, d]).size !== 4) continue;
                data.names = [['Popcorn', 'Drink'], ['Marvel', 'Star Wars'], ['Boxing', 'Football']][context];
                data.prompt = [
                    'How many people at the cinema bought popcorn but not a drink?',
                    'How many pupils have seen a Marvel film but not a Star Wars film?',
                    'How many pupils watch boxing but not football?'
                ][context];
                const circle = ['popcorn', 'Marvel', 'boxing'][context];
                data.answer = String(a);
                data.feedback = `Yes. They're in the ${circle} circle, but not in the overlap.`;
                rule(b, ['Those people bought both.', 'Those pupils have seen both.', 'Those pupils watch both.'][context]);
                rule(a + b, [
                    `That includes the ${b} who bought a drink too.`,
                    `That includes the ${b} who have seen a Star Wars film too.`,
                    `That includes the ${b} who watch football too.`
                ][context]);
                rule(c, ['Those people bought a drink but not popcorn.',
                    'Those pupils have seen a Star Wars film but not a Marvel film.',
                    'Those pupils watch football but not boxing.'][context]);
                data.fallback = `Find the part of the ${circle} circle that isn't in the overlap.`;
            } else throw new Error(`Unknown Venn diagrams question type: ${item.type}.`);

            const candidates = [data.answer, ...data.rules.map(entry => entry.value)];
            if (candidates.some((value, index) => candidates.slice(0, index).some(other => sameAnswer(value, other)))) continue;
            if (data.choice) data.options = shared.shuffle([
                { label: data.answer, correct: true, feedback: data.feedback },
                ...data.rules.map(entry => ({ label: entry.value, correct: false, feedback: entry.feedback }))
            ], random);
            return data;
        }
        throw new Error(`Could not make distinct answers for ${item.type}.`);
    }

    function markPractice(data, value) {
        const correct = sameAnswer(value, data.answer);
        return { correct, feedback: correct ? data.feedback
            : data.rules.find(rule => sameAnswer(value, rule.value))?.feedback || data.fallback || '' };
    }

    function practiceQuestion(data) {
        const config = { questionType: data.type, prompt: data.prompt };
        if (data.type === 'neither' || data.type === 'read') config.figure = host => {
            const picture = element('div', '', 'venn-annotation');
            host.append(picture);
            // Only describe the information shown: never calculate or announce the missing answer.
            drawVenn(picture, { names: data.names, contents: data.type === 'read'
                ? { left: data.a, both: data.b, right: data.c, outside: data.d } : {} });
        };
        return data.choice ? { ...config, input: 'choice', options: data.options }
            : { ...config, input: 'number', answer: data.answer, feedback: data.feedback,
                rules: data.rules, fallback: data.fallback };
    }

    const helpers = { element, drawVenn, arrowNote, geometry, partAt, parts, clothes, tryTitles, gapNumber, markSort, markPart, markGaps, placeSort, guidedWidget,
        practiceOrder, pickPractice, practiceData, markPractice, practiceQuestion };
    if (typeof module !== 'undefined' && module.exports) module.exports = helpers;
    if (typeof window !== 'undefined') window.VennDiagrams = helpers;
})();
