(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    const initialHash = window.location.hash;
    const P = window.ProbabilityScale;

    // ---------- Learn screens ----------
    const learnScreens = [
        {
            title: 'Probability tells you how likely something is to happen. It\'s a number from 0 to 1.',
            draw(host) { P.drawScale(host, { steps: 4, labels: 'fractions', words: true }); },
            lines: []
        },
        {
            title: 'Anything less than an even chance is unlikely. Anything more is likely.',
            draw(host) { P.drawScale(host, { steps: 4, labels: 'fractions', words: true, stretches: true }); },
            lines: []
        },
        {
            title: 'The more likely something is, the closer it goes to 1.',
            draw(host) {
                P.drawScale(host, {
                    steps: 4, labels: 'fractions', words: true,
                    dots: [
                        { value: 0, label: 'A' },
                        { value: 0.5, label: 'B' },
                        { value: 0.75, label: 'C' }
                    ]
                });
            },
            lines: [
                'A: You roll a 7 on a normal dice.',
                'B: A coin lands on heads.',
                'C: A game\'s spin wheel lands on gold. 6 of its 8 equal slices are gold.'
            ]
        },
        {
            title: 'You can write a probability as a fraction, a decimal or a percentage.',
            draw(host) { P.drawScale(host, { steps: 4, labels: ['fractions', 'decimals', 'percentages'] }); },
            lines: [
                'A probability is never more than 1, so 100% is fine but 100 isn\'t.'
            ]
        },
        {
            title: 'To read a point on the scale, count the steps from 0.',
            draw(host) {
                P.drawScale(host, {
                    steps: 10, labels: 'ends',
                    dots: [{ value: 0.3, label: 'A' }],
                    notes: [
                        { text: 'Each step is 0.1.', targetPercent: 5 },
                        { text: '3 steps, so A is 0.3.', targetPercent: 30 }
                    ]
                });
            },
            lines: []
        },
        {
            title: 'To put probabilities in order, change them all to decimals first.',
            draw(host) {
                const table = document.createElement('table');
                table.className = 'prob-order-table';
                const thead = document.createElement('thead');
                const hr = document.createElement('tr');
                const h1 = document.createElement('th'); h1.textContent = 'Probability';
                const h2 = document.createElement('th'); h2.textContent = 'As a decimal';
                hr.append(h1, h2); thead.append(hr); table.append(thead);
                const tbody = document.createElement('tbody');
                const rows = [['67.2%', '0.672'], ['0.675', '0.675'], ['2/3', '0.666…']];
                rows.forEach(([p, d]) => {
                    const tr = document.createElement('tr');
                    const c1 = document.createElement('td');
                    if (p === '2/3') c1.innerHTML = P.fractionHtml(2, 3); else c1.textContent = p;
                    const c2 = document.createElement('td');
                    c2.textContent = d;
                    if (p === '2/3') {
                        const small = document.createElement('div');
                        small.className = 'prob-note-small';
                        small.textContent = '2 ÷ 3';
                        c2.append(small);
                    }
                    tr.append(c1, c2); tbody.append(tr);
                });
                table.append(tbody); host.append(table);
            },
            lines: [],
            extra(host) {
                const p = document.createElement('p');
                p.className = 'prob-bold-line';
                p.innerHTML = 'Least likely to most likely: ' + P.fractionHtml(2, 3) + ', 67.2%, 0.675';
                host.append(p);
            }
        }
    ];

    // ---------- sortCards (copied from scatter-graph-correlation) ----------
    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    function sortCards(host, { items, slots, figure = null, accepts, hint = () => '',
        mode = 'try', value = null, editable = true, onChange = () => {} }) {
        const blank = () => ({
            placed: Object.fromEntries(slots.map(slot => [slot.id, []])),
            selected: null,
            hint: '',
            locked: []
        });
        const state = value && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : blank();
        slots.forEach(slot => { state.placed[slot.id] ??= []; });
        state.hint ??= '';
        state.locked = Array.isArray(state.locked) ? state.locked : [];
        let marked = false;
        let canEdit = editable;

        const root = element('div', '', 'correlation-sort');
        const slotRow = element('div', '', slots.length === 4
            ? 'correlation-sort__slots correlation-sort__slots--four'
            : slots.length === 2 ? 'correlation-sort__slots correlation-sort__slots--pair'
                : 'correlation-sort__slots');
        const tray = element('div', '', 'correlation-sort__tray');
        tray.setAttribute('role', 'group');
        tray.setAttribute('aria-label', 'Cards to sort');
        root.append(slotRow, tray);
        host.append(root);

        const cards = new Map();
        const drops = new Map();
        items.forEach(item => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'correlation-card';
            card.textContent = item.label;
            let press = null;
            let dragged = false;
            card.addEventListener('click', () => {
                if (!dragged) pick(item.id);
                dragged = false;
            });
            card.addEventListener('pointerdown', event => {
                if (!canEdit || marked || locked(item.id)) return;
                press = { x: event.clientX, y: event.clientY };
                dragged = false;
                card.setPointerCapture(event.pointerId);
            });
            card.addEventListener('pointermove', event => {
                if (!press) return;
                if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 8) {
                    dragged = true;
                    state.selected = item.id;
                    paint();
                }
            });
            card.addEventListener('pointerup', event => {
                if (!press) return;
                press = null;
                if (!dragged) return;
                const target = document.elementFromPoint(event.clientX, event.clientY);
                const slot = [...drops].find(([, drop]) => drop.contains(target));
                if (slot) place(slot[0]);
            });
            card.addEventListener('pointercancel', () => { press = null; });
            tray.append(card);
            cards.set(item.id, card);
        });
        slots.forEach(slot => {
            const box = element('div', '', 'correlation-sort__slot');
            slotRow.append(box);
            if (figure) {
                const figureHost = element('div', '', 'correlation-sort__figure');
                box.append(figureHost);
                figure(figureHost, slot);
            }
            const drop = document.createElement('div');
            drop.className = 'correlation-sort__drop';
            drop.setAttribute('role', 'button');
            drop.setAttribute('aria-label', slot.dropLabel || slot.label || 'Box');
            drop.tabIndex = 0;
            drop.addEventListener('click', () => place(slot.id));
            drop.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    place(slot.id);
                }
            });
            box.append(drop);
            if (slot.title) box.append(element('p', slot.title, 'correlation-sort__title'));
            drops.set(slot.id, drop);
        });

        function placedIn(itemId) {
            return slots.map(slot => slot.id)
                .find(slotId => state.placed[slotId].includes(itemId)) ?? null;
        }
        function locked(itemId) {
            if (state.locked.includes(itemId)) return true;
            const slotId = placedIn(itemId);
            return marked && Boolean(slotId) && accepts(slotId, itemId);
        }
        function takeBack(itemId) {
            const slotId = placedIn(itemId);
            if (!canEdit || marked || !slotId || locked(itemId)) return;
            state.placed[slotId] = state.placed[slotId].filter(other => other !== itemId);
            state.hint = '';
            paint();
            onChange({ ...state });
        }
        function pick(itemId) {
            if (!canEdit || marked || locked(itemId)) return;
            state.selected = state.selected === itemId ? null : itemId;
            paint();
        }
        function place(slotId) {
            if (!canEdit || marked) return;
            const itemId = state.selected;
            if (!itemId) return;
            const from = placedIn(itemId);
            if (from === slotId) return;
            if (from) state.placed[from] = state.placed[from].filter(other => other !== itemId);
            state.selected = null;
            state.placed[slotId] = [...state.placed[slotId], itemId];
            state.hint = '';
            paint();
            onChange({ ...state });
            if (mode === 'try' && allPlaced()) markAll();
        }
        function markAll() {
            const wrong = [];
            slots.forEach(slot => state.placed[slot.id].forEach(itemId => {
                if (!accepts(slot.id, itemId)) wrong.push({ slotId: slot.id, itemId });
            }));
            if (!wrong.length) {
                state.hint = '';
                state.locked = items.map(item => item.id);
            } else {
                state.hint = hint(wrong[0].slotId, wrong[0].itemId);
                wrong.forEach(({ slotId, itemId }) => {
                    state.placed[slotId] = state.placed[slotId].filter(other => other !== itemId);
                });
                state.locked = items
                    .map(item => [item.id, placedIn(item.id)])
                    .filter(([itemId, slotId]) => Boolean(slotId) && accepts(slotId, itemId))
                    .map(([itemId]) => itemId);
            }
            marked = true;
            canEdit = false;
            paint();
            onChange({ ...state, marked: true });
        }
        function allPlaced() {
            return items.every(item => Boolean(placedIn(item.id)));
        }
        function paint() {
            cards.forEach((card, itemId) => {
                const placed = Boolean(placedIn(itemId));
                card.hidden = placed;
                card.disabled = !canEdit || marked;
                card.classList.toggle('is-selected', state.selected === itemId);
                card.setAttribute('aria-pressed', String(state.selected === itemId));
            });
            drops.forEach((drop, slotId) => {
                drop.replaceChildren();
                drop.classList.toggle('is-ready', Boolean(state.selected));
                state.placed[slotId].forEach(itemId => {
                    const item = items.find(entry => entry.id === itemId);
                    const right = accepts(slotId, itemId);
                    const chip = document.createElement(mode === 'check' || mode === 'try' ? 'button' : 'span');
                    chip.className = 'correlation-card correlation-card--placed';
                    chip.textContent = item.label;
                    if (chip.tagName === 'BUTTON') {
                        chip.type = 'button';
                        chip.disabled = mode === 'try' && (!canEdit || state.locked.includes(itemId));
                        chip.addEventListener('click', () => takeBack(itemId));
                    }
                    if (state.locked.includes(itemId)) chip.classList.add('is-correct');
                    if (marked) chip.classList.add(right ? 'is-correct' : 'is-incorrect');
                    drop.append(chip);
                });
                drop.classList.toggle('is-empty', state.placed[slotId].length === 0);
            });
        }

        paint();
        if (state.marked) { marked = true; canEdit = false; }
        return {
            root,
            state,
            mark(next = true) { marked = next; canEdit = canEdit && !next; paint(); },
            update({ value: next, editable: nextEditable = canEdit, marked: nextMarked = marked }) {
                if (next) Object.assign(state, JSON.parse(JSON.stringify(next)));
                marked = nextMarked;
                canEdit = nextEditable;
                paint();
            },
            allCorrect() {
                return items.every(item => {
                    const slotId = placedIn(item.id);
                    return Boolean(slotId) && accepts(slotId, item.id);
                });
            }
        };
    }

    // ---------- Try it screens data ----------
    const tryScreens = [
        {
            title: 'Put each card where it belongs on the scale.',
            kind: 'sort',
            setup(host, saved, onChange) {
                const scaleHost = document.createElement('div');
                P.drawScale(scaleHost, { steps: 4, labels: 'fractions', words: true });
                host.append(scaleHost);

                const items = [
                    { id: 'seven', label: 'You roll a 7 on a normal dice.' },
                    { id: 'coin', label: 'A coin lands on tails.' },
                    { id: 'less7', label: 'You roll a number less than 7 on a normal dice.' }
                ];
                const slots = [
                    { id: 'zero', dropLabel: '0' },
                    { id: 'half', dropLabel: '1/2' },
                    { id: 'one', dropLabel: '1' }
                ];
                function accepts(slotId, itemId) {
                    if (slotId === 'zero') return itemId === 'seven';
                    if (slotId === 'half') return itemId === 'coin';
                    if (slotId === 'one') return itemId === 'less7';
                    return false;
                }
                function hint(slotId, itemId) {
                    if (itemId === 'seven') return 'A normal dice only has 1 to 6. A 7 can\'t happen.';
                    if (itemId === 'coin') return 'A coin has two sides, and each is just as likely.';
                    if (itemId === 'less7') return 'Every number on a dice is less than 7, so this will happen.';
                    return '';
                }
                const handle = sortCards(host, {
                    items, slots, accepts, hint, mode: 'try',
                    value: saved.sortState || null,
                    onChange: (s) => { saved.sortState = s; onChange(); }
                });
                return handle;
            },
            allRightText: 'Yes. Something that can\'t happen is 0, an even chance is ' + P.fractionHtml(1, 2) + ', and something that will happen is 1.',
            isComplete(saved) { return saved.done === true; }
        },
        {
            title: 'Is each one unlikely or likely?',
            kind: 'sort',
            setup(host, saved, onChange) {
                const scaleHost = document.createElement('div');
                P.drawScale(scaleHost, { steps: 4, labels: 'fractions', stretches: true });
                host.append(scaleHost);

                const items = [
                    { id: 'spin', label: 'A game\'s spin wheel has 8 equal slices and 1 is gold. It lands on gold.' },
                    { id: 'kpop', label: 'A K-pop group has 7 members and 6 of them sing. A member picked at random sings.' },
                    { id: 'penalty', label: 'A football team\'s best penalty taker scores a penalty.' },
                    { id: 'snow', label: 'It snows in London in July.' }
                ];
                const slots = [
                    { id: 'unlikely', dropLabel: 'Unlikely' },
                    { id: 'likely', dropLabel: 'Likely' }
                ];
                function accepts(slotId, itemId) {
                    const unlikely = ['spin', 'snow'];
                    const likely = ['kpop', 'penalty'];
                    if (slotId === 'unlikely') return unlikely.includes(itemId);
                    if (slotId === 'likely') return likely.includes(itemId);
                    return false;
                }
                function hint(slotId, itemId) {
                    const base = 'Could it happen? Then is it more or less than an even chance?';
                    if (itemId === 'spin') return base + ' Only 1 slice out of 8 is gold.';
                    if (itemId === 'kpop') return base + ' 6 out of 7 members sing.';
                    return base;
                }
                const handle = sortCards(host, {
                    items, slots, accepts, hint, mode: 'try',
                    value: saved.sortState || null,
                    onChange: (s) => { saved.sortState = s; onChange(); }
                });
                return handle;
            },
            allRightText: 'Yes. Unlikely is anywhere below 1/2. Likely is anywhere above.',
            isComplete(saved) { return saved.done === true; }
        },
        {
            title: 'Tap where 0.7 goes.',
            kind: 'tap',
            isComplete(saved) { return saved.locked === true; }
        },
        {
            title: 'Put these in order, least likely first.',
            kind: 'sort',
            setup(host, saved, onChange) {
                const items = [
                    { id: 'threequarters', label: '3/4' },
                    { id: 'pointseven', label: '0.7' },
                    { id: 'seventytwo', label: '72%' }
                ];
                const slots = [
                    { id: 'first', title: 'Least likely', dropLabel: 'Least likely' },
                    { id: 'second', dropLabel: '' },
                    { id: 'third', title: 'Most likely', dropLabel: 'Most likely' }
                ];
                function accepts(slotId, itemId) {
                    if (slotId === 'first') return itemId === 'pointseven';
                    if (slotId === 'second') return itemId === 'seventytwo';
                    if (slotId === 'third') return itemId === 'threequarters';
                    return false;
                }
                function hint() {
                    return 'Change them all to decimals first: 3/4 is 0.75 and 72% is 0.72.';
                }
                const handle = sortCards(host, {
                    items, slots, accepts, hint, mode: 'try',
                    value: saved.sortState || null,
                    onChange: (s) => { saved.sortState = s; onChange(); }
                });
                return handle;
            },
            allRightText: 'Yes. 0.7, then 0.72, then 0.75.',
            isComplete(saved) { return saved.done === true; }
        }
    ];

    function sectionEvent(sectionId, name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId }
        }));
    }

    // ---------- mountLearn ----------
    async function mountLearn() {
        const root = document.createElement('article');
        root.className = 'prob-learn';
        document.getElementById('lesson-section-explanation').append(root);
        const api = window.Maths1to9Lesson;
        sectionEvent('explanation', 'gate');
        const section = await api.useSectionState('learn', {
            version: 1,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;
        section.save();

        function syncHash() {
            if (api.getCurrentSection().id === 'explanation') {
                api.setSlideHash(`learn-${state.screen + 1}`, { replace: true });
            }
        }
        function showScreen(screen) {
            section.update(s => {
                s.screen = screen;
                s.furthestScreen = Math.max(s.furthestScreen, screen);
                if (screen === learnScreens.length - 1) s.finished = true;
            });
            render();
            const heading = root.querySelector('h3');
            if (heading) { heading.tabIndex = -1; heading.focus(); }
        }
        function render() {
            root.replaceChildren();
            const screen = learnScreens[state.screen];
            const heading = document.createElement('h3');
            heading.dataset.screenHeading = '';
            heading.textContent = screen.title;
            root.append(heading);

            const pictureHost = document.createElement('div');
            pictureHost.className = 'prob-picture';
            screen.draw(pictureHost);
            root.append(pictureHost);

            if (screen.lines && screen.lines.length) {
                screen.lines.forEach(line => {
                    const p = document.createElement('p');
                    p.textContent = line;
                    root.append(p);
                });
            }
            if (typeof screen.extra === 'function') screen.extra(root);

            api.setSectionBack('explanation', state.screen > 0 ? { onClick: () => showScreen(state.screen - 1) } : null);
            if (state.finished) sectionEvent('explanation', 'complete');
            if (state.screen === learnScreens.length - 1) {
                api.clearSectionAction('explanation');
            } else {
                api.setSectionAction('explanation', { label: 'Next', onClick: () => showScreen(state.screen + 1) });
            }
            syncHash();
        }
        learnScreens.forEach((screen, index) => {
            api.registerHashRoute(`learn-${index + 1}`, () => {
                api.goToSection('explanation', { moveFocus: false });
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = learnScreens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    // ---------- mountTryIt ----------
    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        const engine = window.Maths1to9LessonEngine;
        sectionEvent('interactive', 'gate');
        api.setSectionAction('interactive', { label: 'Check', disabled: true, onClick() {} });

        const section = await api.useSectionState('interactive', {
            version: 1,
            initial: () => ({
                screen: 0, furthestScreen: 0, finished: false,
                slides: tryScreens.map(() => ({}))
            }),
            upgrade: () => null
        });
        const state = section.state;
        // ensure slide objects
        tryScreens.forEach((ts, i) => {
            state.slides[i] = state.slides[i] || {};
            if (ts.kind === 'sort') state.slides[i].sortState = state.slides[i].sortState || null;
            if (ts.kind === 'sort') state.slides[i].done = state.slides[i].done || false;
            if (ts.kind === 'tap') {
                state.slides[i].tapped = (state.slides[i].tapped == null) ? null : state.slides[i].tapped;
                state.slides[i].locked = state.slides[i].locked || false;
            }
        });
        section.save();

        let handles = [];

        function syncHash() {
            if (api.getCurrentSection().id === 'interactive') {
                api.setSlideHash(`try-it-${state.screen + 1}`, { replace: true });
            }
        }
        function showScreen(screen) {
            section.update(s => {
                s.screen = screen;
                s.furthestScreen = Math.max(s.furthestScreen, screen);
            });
            render();
            const heading = root.querySelector('h3');
            if (heading) { heading.tabIndex = -1; heading.focus(); }
        }
        function isComplete(index) {
            const saved = state.slides[index];
            const ts = tryScreens[index];
            if (ts.kind === 'tap') return saved.locked === true;
            return saved.done === true;
        }
        function feedbackTextFor(index) {
            return state.slides[index].feedback || '';
        }

        function render() {
            root.replaceChildren();
            handles = [];
            const index = state.screen;
            const ts = tryScreens[index];
            const saved = state.slides[index];

            const heading = document.createElement('h3');
            heading.dataset.screenHeading = '';
            heading.textContent = ts.title;
            root.append(heading);

            const feedback = engine.createFeedback('interactive', { correct: false, text: '', visible: false });
            // container for interaction
            const body = document.createElement('div');
            root.append(body);

            if (ts.kind === 'sort') {
                let handle = null;
                const onChange = () => {
                    section.update(s => { s.slides[index] = saved; });
                    // check completion
                    if (handle && handle.allCorrect()) {
                        saved.done = true;
                        saved.feedback = ts.allRightText;
                        feedback.innerHTML = ts.allRightText;
                        feedback.className = engine.feedbackClassName('interactive', { correct: true, visible: true });
                        section.update(s => { s.slides[index] = saved; });
                        updateAction();
                    } else {
                        // show hint if present
                        if (saved.sortState && saved.sortState.hint) {
                            feedback.innerHTML = saved.sortState.hint;
                            feedback.className = engine.feedbackClassName('interactive', { correct: false, visible: true });
                        }
                    }
                    section.save();
                };
                handle = ts.setup(body, saved, onChange);
                // restore feedback on render
                if (saved.done) {
                    feedback.innerHTML = ts.allRightText;
                    feedback.className = engine.feedbackClassName('interactive', { correct: true, visible: true });
                } else if (saved.sortState && saved.sortState.hint) {
                    feedback.innerHTML = saved.sortState.hint;
                    feedback.className = engine.feedbackClassName('interactive', { correct: false, visible: true });
                }
                handles.push(handle);
            }

            if (ts.kind === 'tap') {
                // scale
                const scaleHost = document.createElement('div');
                P.drawScale(scaleHost, { steps: 10, labels: 'ends' });
                body.append(scaleHost);
                const line = scaleHost.querySelector('.prob-line');
                const track = line.querySelector('.prob-track');
                track.style.position = 'relative';
                const overlay = document.createElement('div');
                overlay.className = 'prob-try3-overlay';
                overlay.style.position = 'absolute';
                overlay.style.top = '0';
                overlay.style.left = '0';
                overlay.style.width = '100%';
                overlay.style.height = '100%';
                track.append(overlay);

                const dot = document.createElement('span');
                dot.className = 'prob-try3-dot';
                overlay.append(dot);

                const taps = [];
                for (let i = 0; i <= 10; i++) {
                    const btn = document.createElement('button');
                    btn.type = 'button';
                    btn.className = 'prob-try3-tick';
                    btn.style.left = (i / 10 * 100) + '%';
                    btn.setAttribute('aria-label', (i / 10).toFixed(1));
                    const val = i / 10;
                    btn.addEventListener('click', () => {
                        if (saved.locked) return;
                        saved.tapped = val;
                        dot.style.left = (val * 100) + '%';
                        dot.classList.remove('is-correct', 'is-wrong');
                        if (val === 0.7) {
                            saved.locked = true;
                            dot.classList.add('is-correct');
                            saved.feedback = 'Yes. 7 steps of 0.1 from 0.';
                            feedback.innerHTML = saved.feedback;
                            feedback.className = engine.feedbackClassName('interactive', { correct: true, visible: true });
                            section.update(s => { s.slides[index] = saved; });
                            section.save();
                            updateAction();
                        } else if (val === 0.3) {
                            saved.feedback = 'That\'s 7 steps back from 1. Count 7 steps from 0 instead.';
                            feedback.innerHTML = saved.feedback;
                            feedback.className = engine.feedbackClassName('interactive', { correct: false, visible: true });
                            section.update(s => { s.slides[index] = saved; });
                            section.save();
                        } else {
                            saved.feedback = 'Each step is 0.1. Count 7 steps from 0.';
                            feedback.innerHTML = saved.feedback;
                            feedback.className = engine.feedbackClassName('interactive', { correct: false, visible: true });
                            section.update(s => { s.slides[index] = saved; });
                            section.save();
                        }
                    });
                    overlay.append(btn);
                    taps.push(btn);
                }

                // restore
                if (saved.tapped != null) {
                    dot.style.left = (saved.tapped * 100) + '%';
                    if (saved.locked) dot.classList.add('is-correct');
                }
                if (saved.feedback) {
                    feedback.innerHTML = saved.feedback;
                    feedback.className = engine.feedbackClassName('interactive', { correct: saved.locked, visible: true });
                }
            }

            root.append(feedback);

            api.setSectionBack('interactive', state.screen > 0 ? { onClick: () => showScreen(state.screen - 1) } : null);

            const started = (ts.kind === 'sort')
                ? (saved.sortState && (saved.sortState.locked?.length || saved.done))
                : (saved.tapped != null);
            api.setSectionReset('interactive', started ? () => {
                if (ts.kind === 'sort') {
                    saved.sortState = null;
                    saved.done = false;
                    saved.feedback = '';
                } else {
                    saved.tapped = null;
                    saved.locked = false;
                    saved.feedback = '';
                }
                section.update(s => { s.slides[index] = saved; });
                section.save();
                render();
            } : null);

            function updateAction() {
                const done = isComplete(index);
                const totalDone = tryScreens.filter((t, i) => isComplete(i)).length;
                api.setSectionProgress('interactive', totalDone, tryScreens.length);
                if (!done) {
                    api.setSectionAction('interactive', { label: ts.kind === 'sort' ? 'Next' : 'Next', disabled: true, onClick() {} });
                } else if (index < tryScreens.length - 1) {
                    api.setSectionAction('interactive', { label: 'Next', onClick: () => showScreen(state.screen + 1) });
                } else {
                    api.setSectionAction('interactive', { label: 'Continue', onClick: finish });
                }
            }
            updateAction();
            syncHash();
        }

        function finish() {
            section.update(s => { s.finished = true; });
            api.completeSection('interactive');
            api.continueSection();
        }

        tryScreens.forEach((ts, index) => {
            api.registerHashRoute(`try-it-${index + 1}`, () => {
                if (!api.goToSection('interactive', { moveFocus: false })) {
                    document.dispatchEvent(new CustomEvent('maths1to9:section-change'));
                    return;
                }
                const furthest = state.furthestScreen;
                showScreen(Math.min(index, furthest));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));

        // initial
        render();
        const requested = Array.from({ length: tryScreens.length }, (_, i) => i)
            .find(i => initialHash === `#try-it-${i + 1}`);
        if (requested !== undefined && api.goToSection('interactive', { moveFocus: false })) {
            showScreen(Math.min(requested, state.furthestScreen));
        }
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
