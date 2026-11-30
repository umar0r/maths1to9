(() => {
    'use strict';

    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

    // Every probability lesson draws a fraction with this helper, so the
    // three lessons look the same.
    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    // The made-up group used in Try it 2 and Practice. Each member has one job.
    const MEMBERS = [
        { name: 'Jiwoo', job: 'sings' },
        { name: 'Minseo', job: 'raps' },
        { name: 'Haneul', job: 'sings' },
        { name: 'Dami', job: 'dances' },
        { name: 'Yuna', job: 'sings' },
        { name: 'Joon', job: 'raps' },
        { name: 'Sora', job: 'dances' }
    ];

    const GEM_COLOURS = {
        purple: '#8b5cf6',
        white: '#ffffff',
        orange: '#f97316',
        gold: '#f59e0b',
        silver: '#dbe3ef',
        bronze: '#b45309'
    };

    const SLICE_COLOURS = {
        red: '#ef4444',
        blue: '#2f6fed',
        green: '#10b981',
        yellow: '#f59e0b',
        purple: '#8b5cf6',
        orange: '#f97316',
        teal: '#0ea5a4',
        pink: '#ec4899',
        grey: '#64748b'
    };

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
    function drawDice(host, { picked = [], onPick = null, label = '' } = {}) {
        const described = label || (picked.length
            ? `Six dice faces, 1 to 6. Picked out: ${picked.join(' and ')}.`
            : 'Six dice faces, 1 to 6.');
        const box = picture(described, 'prob-dice', { interactive: Boolean(onPick) });
        const faces = [1, 2, 3, 4, 5, 6].map(number => {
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

    // Cards in a row that wraps. `picked` holds the positions that count.
    function drawCards(host, { numbers, picked = [], label } = {}) {
        const described = label || `Cards showing ${numbers.join(', ')}.`;
        const box = picture(described, 'prob-cards');
        const cards = numbers.map((number, index) => {
            const card = element('span', '', 'prob-card');
            if (picked.includes(index)) card.classList.add('is-picked');
            card.append(element('span', String(number), 'prob-card__number'));
            box.append(card);
            return card;
        });
        host.append(box);
        return { box, cards };
    }

    // A wheel of slices, each one coloured and numbered, with a pointer at the
    // top. Slices are equal unless one gives its own `degrees`.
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
            const colour = SLICE_COLOURS[slice.colour] || slice.colour || '#94a3b8';
            const [labelX, labelY] = point(start + size / 2, radius * 0.62);
            // A thin slice has no room for its number.
            const number = size >= 30
                ? `<circle cx="${labelX}" cy="${labelY}" r="9" fill="#ffffff" opacity=".92"/>` +
                    `<text x="${labelX}" y="${labelY + 4.5}" text-anchor="middle" font-size="12" ` +
                    `font-weight="800" fill="#1c2b4a">${index + 1}</text>`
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

    // Gems grouped by colour, with the count written under each group.
    function drawChest(host, { groups, picked = [], label } = {}) {
        const described = label ||
            `Chest gems: ${groups.map(group => `${group.count} ${group.colour}`).join(', ')}.`;
        const box = picture(described, 'prob-chest');
        const blocks = groups.map(group => {
            const block = element('div', '', 'prob-gems');
            if (picked.includes(group.colour)) block.classList.add('is-picked');
            const row = element('div', '', 'prob-gems__row');
            for (let gem = 0; gem < group.count; gem++) {
                const node = element('span', '', 'prob-gem');
                node.style.setProperty('--prob-gem', GEM_COLOURS[group.colour] || '#94a3b8');
                row.append(node);
            }
            block.append(row, element('span', `${group.count} ${group.colour}`, 'prob-gems__label'));
            box.append(block);
            return block;
        });
        host.append(box);
        return { box, blocks };
    }

    // A card for each member: a round face, the name, and the job underneath.
    function drawMemberCards(host, { members = MEMBERS, picked = [], onPick = null, label } = {}) {
        const described = label ||
            `Group members: ${members.map(member => `${member.name} ${member.job}`).join(', ')}.`;
        const box = picture(described, 'prob-members', { interactive: Boolean(onPick) });
        const cards = members.map(member => {
            const card = onPick
                ? element('button', '', 'prob-member prob-member--tap')
                : element('div', '', 'prob-member');
            if (onPick) {
                card.type = 'button';
                card.setAttribute('aria-label', `${member.name}, ${member.job}`);
                card.setAttribute('aria-pressed', String(picked.includes(member.name)));
                card.addEventListener('click', () => onPick(member.name));
            }
            if (picked.includes(member.name)) card.classList.add('is-picked');
            const face = element('span', '', 'prob-member__face');
            face.innerHTML = `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">` +
                `<circle cx="24" cy="17" r="9"/>` +
                `<path d="M7 45c0-9.4 7.6-15 17-15s17 5.6 17 15Z"/></svg>`;
            card.append(
                face,
                element('span', member.name, 'prob-member__name'),
                element('span', member.job, 'prob-member__job')
            );
            box.append(card);
            return card;
        });
        host.append(box);
        return { box, cards };
    }

    // "P(odd) =" then the stacked fraction. Learn 1 also names the top and the
    // bottom under them.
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

    // Turns a picture into a figure with short notes underneath, each joined to
    // the card or row it talks about by the same curved arrow Place value uses:
    // it leaves the label's right end and hooks up into the target's bottom.
    function annotated(host, pictureBox, notes) {
        const figure = element('figure', '', 'prob-figure');
        pictureBox.replaceWith(figure);
        figure.append(pictureBox);
        const row = element('div', '', 'prob-figure__notes');
        const items = notes.map(({ text, target, align = 'centre' }) => {
            const note = element('span', text, 'prob-note');
            row.append(note);
            return { note, target, align };
        });
        figure.append(row);
        const arrows = document.createElementNS(SVG_NAMESPACE, 'svg');
        arrows.setAttribute('class', 'prob-arrow');
        arrows.setAttribute('aria-hidden', 'true');
        figure.append(arrows);

        function paint() {
            if (!figure.isConnected) {
                observer.disconnect();
                return;
            }
            const box = figure.getBoundingClientRect();
            arrows.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
            arrows.replaceChildren(...items.map(({ note, target }) => {
                const label = note.getBoundingClientRect();
                const end = target.getBoundingClientRect();
                const tx = end.left + end.width / 2 - box.left;
                const ty = end.bottom - box.top + 6;
                const sy = label.top + label.height / 2 - box.top;
                /* A target left of its label gets the mirrored start, so the arrow never runs back through the words. */
                const sx = tx < label.left - box.left
                    ? label.left - box.left - 8
                    : label.right - box.left + 8;
                const path = document.createElementNS(SVG_NAMESPACE, 'path');
                path.setAttribute('d',
                    `M ${sx} ${sy} C ${sx + (tx - sx) * 0.55} ${sy + 3}, ${tx + 2} ${sy - (sy - ty) * 0.35}, ${tx} ${ty}` +
                    ` M ${tx - 6} ${ty + 9} L ${tx} ${ty} L ${tx + 6} ${ty + 8}`);
                return path;
            }));
        }

        function place() {
            if (!figure.isConnected) {
                observer.disconnect();
                return;
            }
            const box = figure.getBoundingClientRect();
            items.forEach(({ note, target, align }) => {
                const width = note.offsetWidth;
                const end = target.getBoundingClientRect();
                const centred = end.left + end.width / 2 - box.left - width / 2;
                const wanted = align === 'start' ? 0
                    : align === 'end' ? box.width - width
                        : centred;
                note.style.left = `${Math.max(0, Math.min(box.width - width, wanted))}px`;
            });
            paint();
        }

        const observer = new ResizeObserver(place);
        observer.observe(figure);
        requestAnimationFrame(place);
        document.fonts.ready.then(place);
        return figure;
    }

    // The stacked fraction the pupil fills with the number cards: two boxes on
    // top, two underneath. A one-digit number goes in the right-hand box.
    function fractionBoxes(host, { label, value = null, editable = true, onChange = () => {} } = {}) {
        const wrap = element('div', '', 'prob-fraction-boxes');
        const entry = element('div', '', 'prob-fraction-boxes__entry');
        entry.append(element('span', label, 'prob-fraction-boxes__label'));
        const stack = element('div', '', 'prob-fraction-boxes__stack');
        const slots = [];
        [['top', 'Top'], ['bottom', 'Bottom']].forEach(([group, name]) => {
            const row = element('div', '', `prob-fraction-box${group === 'bottom' ? ' prob-fraction-box--bottom' : ''}`);
            ['left', 'right'].forEach(side => {
                const slot = element('button', '', 'digit-card-slot');
                slot.type = 'button';
                slot.setAttribute('aria-label', `${name} number, ${side} box`);
                row.append(slot);
                slots.push({ id: `${group}:${side}`, element: slot, group });
            });
            stack.append(row);
        });
        entry.append(stack);
        wrap.append(entry);
        host.append(wrap);
        const view = window.Maths1to9DigitCards.create(wrap, {
            slots,
            groups: {
                // Write the top number, then the bottom one starts in its right box.
                top: { advance: 'right', wrap: false, next: 'bottom' },
                bottom: { advance: 'left', wrap: false }
            },
            active: 'top:right',
            value,
            editable,
            onChange
        });
        return { wrap, view, slots };
    }

    // The number in one group of boxes: "16" from a 1 and a 6, "3" from an
    // empty left box and a 3. Null until at least one box is filled.
    function boxNumber(value, group) {
        const digits = value?.digits || {};
        const text = `${digits[`${group}:left`] ?? ''}${digits[`${group}:right`] ?? ''}`;
        return text === '' ? null : Number(text);
    }

    function markMultipleOfThree(picked) {
        const faces = [...picked].sort((a, b) => a - b);
        if (faces.length === 2 && faces[0] === 3 && faces[1] === 6) {
            return { correct: true, feedback: "Yes. 3 and 6 are in the 3 times table. That's 2 ways out of 6." };
        }
        const others = faces.filter(face => face !== 3 && face !== 6);
        if (others.length > 0) {
            return { correct: false, feedback: `${others[0]} isn't in the 3 times table: 3, 6, 9 …` };
        }
        if (faces[0] === 6) {
            return { correct: false, feedback: '6 is one. Is there another multiple of 3 on a dice?' };
        }
        return { correct: false, feedback: '3 is one. Is there another multiple of 3 on a dice?' };
    }

    function markRaps(picked) {
        const right = picked.length === 2 && picked.includes('Minseo') && picked.includes('Joon');
        return right
            ? { correct: true, feedback: 'Yes. 2 of the 7 members rap.' }
            : { correct: false, feedback: 'Look at the job under each name.' };
    }

    // P(greater than 5) on a wheel of 8 equal slices: 3 over 8, or any equal
    // fraction such as 6 over 16.
    function markWheelGreaterThanFive(value) {
        const top = boxNumber(value, 'top');
        const bottom = boxNumber(value, 'bottom');
        if (top !== null && bottom !== null && top * 8 === bottom * 3) {
            return {
                correct: true,
                groups: { top: 'right', bottom: 'right' },
                feedback: "Yes. 6, 7 and 8 are greater than 5. That's 3 out of 8."
            };
        }
        const feedback = top === 4 ? "Greater than 5 doesn't include 5."
            : top !== 3 ? 'Count the slices with a number bigger than 5.'
                : 'The bottom is the total number of slices.';
        return {
            correct: false,
            feedback,
            groups: { top: top === 3 ? 'right' : 'wrong', bottom: bottom === 8 ? 'right' : 'wrong' }
        };
    }

    // P(gold) in a chest of 3 gold, 5 silver and 2 bronze gems.
    function markChestGold(value) {
        const top = boxNumber(value, 'top');
        const bottom = boxNumber(value, 'bottom');
        if (top !== null && bottom !== null && top * 10 === bottom * 3) {
            return {
                correct: true,
                groups: { top: 'right', bottom: 'right' },
                feedback: 'Yes. 3 gold out of 3 + 5 + 2 = 10 gems.'
            };
        }
        const feedback = bottom === 7 ? "7 is only the gems that aren't gold. The bottom is the total number of gems."
            : top === 7 ? "That's the gems that aren't gold. The top is the number of gold gems."
                : 'Add every gem: 3 + 5 + 2.';
        return {
            correct: false,
            feedback,
            groups: { top: top === 3 ? 'right' : 'wrong', bottom: bottom === 10 ? 'right' : 'wrong' }
        };
    }

    window.TheoreticalProbability = {
        MEMBERS,
        fractionHtml,
        sumLine,
        annotated,
        drawDice,
        drawCards,
        drawSpinWheel,
        drawChest,
        drawMemberCards,
        fractionBoxes,
        boxNumber,
        markMultipleOfThree,
        markRaps,
        markWheelGreaterThanFive,
        markChestGold
    };
})();
