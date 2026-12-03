(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    const initialHash = window.location.hash;
    const {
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
    } = window.TheoreticalProbability;

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    // Six Learn screens. Each is a heading, a still picture and Next; nothing
    // here is tapped, so nothing is scored.
    const learnScreens = [
        {
            title: 'A probability is the number of ways something can happen, out of everything that could happen.',
            draw(root) {
                root.append(element('p', 'A dice has 6 outcomes: the 6 numbers it can land on.'));
                drawDice(root, { picked: [5] });
                root.append(sumLine({ label: 'P(5) =', top: 1, bottom: 6, explained: true }));
                root.append(element('p', 'P(5) means the probability of rolling a 5.'));
            }
        },
        {
            title: 'If more than one outcome fits, count them all.',
            draw(root) {
                drawCards(root, {
                    numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                    picked: [0, 2, 4, 6, 8],
                    label: 'Cards numbered 1 to 10. The odd numbers are picked out.'
                });
                root.append(sumLine({ label: 'P(odd) =', top: 5, bottom: 10 }));
                const line = element('p');
                line.insertAdjacentHTML('beforeend',
                    `${fractionHtml(5, 10)} is the same as ${fractionHtml(1, 2)}. Both are right.`);
                root.append(line);
            }
        },
        {
            title: "Less than 8 doesn't include 8.",
            draw(root) {
                const { box, cards } = drawCards(root, {
                    numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
                    picked: [0, 1, 2, 3, 4, 5, 6],
                    label: 'Cards numbered 1 to 10. Cards 1 to 7 are picked out.'
                });
                annotated(root, box, [{ text: "8 isn't less than 8.", target: cards[7] }]);
                root.append(sumLine({ label: 'P(less than 8) =', top: 7, bottom: 10 }));
            }
        },
        {
            title: 'If two cards show the same number, count them both.',
            draw(root) {
                const { box, cards } = drawCards(root, {
                    numbers: [2, 4, 4, 7, 8, 9, 9],
                    picked: [4, 5, 6],
                    label: 'Seven cards: 2, 4, 4, 7, 8, 9, 9. The 8 and both 9s are picked out.'
                });
                annotated(root, box, [
                    { text: 'Both 9s count.', target: [cards[5], cards[6]] },
                    { text: '7 cards in total.', target: box, align: 'start' }
                ]);
                root.append(sumLine({ label: 'P(greater than 7) =', top: 3, bottom: 7 }));
            }
        },
        {
            title: 'The bottom number is everything you could pick, including the ones you want.',
            draw(root) {
                drawChest(root, {
                    groups: [
                        { colour: 'purple', count: 4 },
                        { colour: 'white', count: 7 },
                        { colour: 'orange', count: 3 }
                    ],
                    picked: ['purple'],
                    label: 'Chest gems: 4 purple, 7 white, 3 orange. The purple gems are picked out.'
                });
                root.append(element('p', '4 + 7 + 3 = 14 gems in total.'));
                root.append(sumLine({ label: 'P(purple) =', top: 4, bottom: 14 }));
            }
        },
        {
            title: 'This only works when every outcome is just as likely.',
            draw(root) {
                const halves = element('div', '', 'prob-halves');
                const equal = element('div', '', 'prob-half');
                drawSpinWheel(equal, {
                    slices: [{ colour: 'red' }, { colour: 'blue' }, { colour: 'green' }, { colour: 'yellow' }],
                    label: 'A spin wheel with 4 equal slices, one red.'
                });
                const equalLine = element('p', 'Equal slices: P(red) = ');
                equalLine.insertAdjacentHTML('beforeend', fractionHtml(1, 4));
                equal.append(equalLine);

                const thin = element('div', '', 'prob-half');
                drawSpinWheel(thin, {
                    slices: [
                        { colour: 'red', degrees: 36 },
                        { colour: 'blue' },
                        { colour: 'green' },
                        { colour: 'yellow' }
                    ],
                    label: 'A spin wheel where the red slice is small and the other three slices are wide.'
                });
                const thinLine = element('p', "Red is a small slice, so P(red) isn't ");
                thinLine.insertAdjacentHTML('beforeend', `${fractionHtml(1, 4)}.`);
                thin.append(thinLine);

                halves.append(equal, thin);
                root.append(halves);

                const football = element('p', "A football match can end in a win, a draw or a loss, but a win isn't ");
                football.insertAdjacentHTML('beforeend',
                    `${fractionHtml(1, 3)}. One team is often better than the other.`);
                root.append(football);
            }
        }
    ];

    // The wheel in Try it 3: 8 equal slices, numbered 1 to 8.
    const wheelSlices = ['blue', 'yellow', 'green', 'purple', 'pink', 'teal', 'orange', 'grey']
        .map(colour => ({ colour }));

    const chestGems = [
        { colour: 'gold', count: 3 },
        { colour: 'silver', count: 5 },
        { colour: 'bronze', count: 2 }
    ];

    // Four Try it screens. The first two are tapped; the last two are written
    // with the number cards.
    const tryItScreens = [
        {
            id: 'try-1',
            hash: 'try-it-1',
            kind: 'dice',
            title: "Tap every number on the dice that's a multiple of 3.",
            label: 'Six dice faces, 1 to 6.',
            mark: work => markMultipleOfThree(work.picked),
            sum: { label: 'P(multiple of 3) =', top: 2, bottom: 6 }
        },
        {
            id: 'try-2',
            hash: 'try-it-2',
            kind: 'members',
            title: 'Tap every member who raps.',
            label: 'Seven group members, with the job under each name.',
            mark: work => markRaps(work.picked),
            sum: { label: 'P(raps) =', top: 2, bottom: 7 }
        },
        {
            id: 'try-3',
            hash: 'try-it-3',
            kind: 'fraction',
            wheel: true,
            title: 'A spin wheel has 8 equal slices, numbered 1 to 8. Use the number cards to write P(greater than 5).',
            label: 'P(greater than 5) =',
            mark: work => markWheelGreaterThanFive(work.value)
        },
        {
            id: 'try-4',
            hash: 'try-it-4',
            kind: 'fraction',
            chest: true,
            title: "A game's chest has 3 gold, 5 silver and 2 bronze gems. Use the number cards to write P(gold).",
            label: 'P(gold) =',
            mark: work => markChestGold(work.value)
        }
    ];

    function sectionEvent(sectionId, name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId }
        }));
    }

    async function mountLearn() {
        const root = element('article');
        document.getElementById('lesson-section-explanation').append(root);
        const api = window.Maths1to9Lesson;
        sectionEvent('explanation', 'gate');
        const section = await api.useSectionState('learn', {
            version: 2,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;

        function syncHash() {
            if (api.getCurrentSection().id === 'explanation') {
                api.setSlideHash(`learn-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(screen) {
            section.update(saved => {
                saved.screen = screen;
                saved.furthestScreen = Math.max(saved.furthestScreen, screen);
            });
            render();
            const heading = root.querySelector('h3');
            heading.tabIndex = -1;
            heading.focus();
        }

        function render() {
            const screen = learnScreens[state.screen];
            root.replaceChildren();
            const heading = element('h3', screen.title);
            heading.dataset.screenHeading = '';
            root.append(heading);
            screen.draw(root);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === learnScreens.length - 1 && !state.finished) {
                section.update(saved => { saved.finished = true; });
            }
            if (state.finished) sectionEvent('explanation', 'complete');
            if (state.screen === learnScreens.length - 1) {
                api.setSectionAction('explanation', {
                    label: 'Continue',
                    onClick: () => {
                        api.completeSection('explanation');
                        api.continueSection();
                    }
                });
            } else {
                api.setSectionAction('explanation', {
                    label: 'Next',
                    onClick: () => showScreen(state.screen + 1)
                });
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

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        sectionEvent('interactive', 'gate');
        const section = await api.useSectionState('interactive', {
            version: 2,
            initial: () => ({ screen: 0, index: 0, furthestScreen: 0, finished: false, work: {} }),
            upgrade: () => null
        });
        const state = section.state;
        let view = null;
        let picture = null;
        let feedbackBox = null;
        let sumHost = null;

        function workFor(id) {
            if (!state.work[id]) {
                state.work[id] = { picked: [], value: null, phase: 'answer', feedback: '' };
            }
            return state.work[id];
        }

        // An earlier screen is a look back: their work, and Next to move on.
        function readOnly() {
            return state.screen < state.index;
        }

        function save(page, work) {
            section.update(saved => {
                saved.work[page.id] = work;
            });
        }

        function syncHash() {
            if (api.getCurrentSection().id === 'interactive') {
                api.setSlideHash(tryItScreens[state.screen].hash, { replace: true });
            }
        }

        function reportProgress() {
            const done = tryItScreens.filter(page => state.work[page.id]?.phase === 'correct').length;
            api.setSectionProgress('interactive', state.finished ? tryItScreens.length : done, tryItScreens.length);
        }

        function showScreen(screen) {
            section.update(saved => {
                saved.screen = screen;
                saved.furthestScreen = Math.max(saved.furthestScreen, screen);
            });
            render();
            const heading = root.querySelector('h3');
            heading.tabIndex = -1;
            heading.focus();
        }

        function advance(index) {
            if (index === tryItScreens.length - 1) {
                section.update(saved => {
                    saved.finished = true;
                    saved.index = tryItScreens.length;
                });
                api.completeSection('interactive');
                api.continueSection();
                return;
            }
            section.update(saved => { saved.index = index + 1; });
            showScreen(index + 1);
        }

        function answered(page, work) {
            if (page.kind === 'fraction') {
                return boxNumber(work.value, 'top') !== null && boxNumber(work.value, 'bottom') !== null;
            }
            return work.picked.length > 0;
        }

        // The checked fraction: right groups stay green, a wrong group empties.
        function withMarks(value, groups) {
            const digits = { ...(value?.digits || {}) };
            const marks = { ...(value?.marks || {}) };
            let active = value?.active ?? null;
            ['top', 'bottom'].forEach(group => {
                const sides = [`${group}:left`, `${group}:right`];
                if (groups[group] === 'right') {
                    sides.forEach(slot => {
                        if (digits[slot] !== undefined) marks[slot] = 'right';
                    });
                    return;
                }
                sides.forEach(slot => {
                    delete digits[slot];
                    delete marks[slot];
                });
                if (!active || active.startsWith(`${group}:`)) active = `${group}:right`;
            });
            return { digits, marks, active };
        }

        function toggle(page, item) {
            const work = workFor(page.id);
            const at = work.picked.indexOf(item);
            if (at === -1) work.picked.push(item);
            else work.picked.splice(at, 1);
            if (work.phase === 'wrong') {
                work.phase = 'answer';
                work.feedback = '';
            }
            save(page, work);
            paint(page);
            reportProgress();
        }

        function check(page) {
            const work = workFor(page.id);
            const result = page.mark(work);
            if (page.kind === 'fraction') {
                work.value = withMarks(work.value, result.groups);
            }
            work.phase = result.correct ? 'correct' : 'wrong';
            work.feedback = result.feedback;
            save(page, work);
            if (view) {
                view.update({
                    value: work.value,
                    editable: !result.correct,
                    phase: result.correct ? 'correct' : 'answer'
                });
            }
            paint(page);
            reportProgress();
        }

        function resetScreen() {
            const page = tryItScreens[state.screen];
            section.update(saved => {
                saved.work[page.id] = { picked: [], value: null, phase: 'answer', feedback: '' };
            });
            render();
        }

        function paint(page) {
            const work = workFor(page.id);
            if (picture?.faces) {
                picture.faces.forEach((face, index) => {
                    const picked = work.picked.includes(index + 1);
                    face.classList.toggle('is-picked', picked);
                    face.setAttribute('aria-pressed', String(picked));
                    if (face.tagName === 'BUTTON') face.disabled = readOnly() || work.phase === 'correct';
                });
            }
            if (picture?.cards) {
                picture.cards.forEach((card, index) => {
                    const picked = work.picked.includes(picture.members[index].name);
                    card.classList.toggle('is-picked', picked);
                    card.setAttribute('aria-pressed', String(picked));
                    if (card.tagName === 'BUTTON') card.disabled = readOnly() || work.phase === 'correct';
                });
            }
            if (picture?.slices) {
                picture.slices.forEach((slice, index) => {
                    slice.classList.toggle('is-picked',
                        work.phase === 'correct' && picture.highlight.includes(index));
                });
            }
            if (sumHost) {
                sumHost.replaceChildren();
                if (work.phase === 'correct') sumHost.append(sumLine(page.sum));
            }
            if (feedbackBox) {
                feedbackBox.textContent = work.feedback || '';
                feedbackBox.className = window.Maths1to9LessonEngine.feedbackClassName('interactive', {
                    correct: work.phase === 'correct' ? true : work.phase === 'wrong' ? false : null,
                    visible: Boolean(work.feedback)
                });
            }
            button(page);
        }

        function button(page) {
            const work = workFor(page.id);
            const index = tryItScreens.indexOf(page);
            const last = index === tryItScreens.length - 1;
            if (readOnly()) {
                api.setSectionAction('interactive', {
                    label: last ? 'Continue' : 'Next',
                    onClick: () => (last ? advance(index) : showScreen(index + 1))
                });
                return;
            }
            if (work.phase === 'correct') {
                api.setSectionAction('interactive', { label: 'Continue', onClick: () => advance(index) });
                return;
            }
            api.setSectionAction('interactive', {
                label: 'Check',
                disabled: !answered(page, work),
                onClick: () => check(page)
            });
        }

        function drawFraction(page, work) {
            if (page.wheel) {
                const built = drawSpinWheel(root, {
                    slices: wheelSlices,
                    label: 'A spin wheel with 8 equal slices, numbered 1 to 8.'
                });
                picture = { slices: built.slices, highlight: [5, 6, 7] };
            } else {
                drawChest(root, {
                    groups: chestGems,
                    label: 'Chest gems: 3 gold, 5 silver, 2 bronze.'
                });
            }
            const boxes = fractionBoxes(root, {
                label: page.label,
                value: work.value,
                editable: !readOnly() && work.phase !== 'correct',
                onChange: next => {
                    work.value = next;
                    save(page, work);
                    button(page);
                }
            });
            view = boxes.view;
        }

        function render() {
            const page = tryItScreens[state.screen];
            const work = workFor(page.id);
            view = null;
            picture = null;
            sumHost = null;
            root.replaceChildren();
            const heading = element('h3', page.title);
            heading.dataset.screenHeading = '';
            root.append(heading);
            api.setSectionBack('interactive', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            api.setSectionReset('interactive', readOnly() ? null : resetScreen);

            if (page.kind === 'dice') {
                picture = drawDice(root, {
                    picked: work.picked,
                    label: page.label,
                    onPick: readOnly() ? null : face => toggle(page, face)
                });
                sumHost = element('div', '', 'prob-sum-host');
                root.append(sumHost);
            } else if (page.kind === 'members') {
                picture = drawMemberCards(root, {
                    members: MEMBERS,
                    picked: work.picked,
                    label: page.label,
                    onPick: readOnly() ? null : name => toggle(page, name)
                });
                picture.members = MEMBERS;
                sumHost = element('div', '', 'prob-sum-host');
                root.append(sumHost);
            } else {
                drawFraction(page, work);
            }

            feedbackBox = window.Maths1to9LessonEngine.createFeedback('interactive', { visible: false });
            root.append(feedbackBox);
            paint(page);
            reportProgress();
            syncHash();
        }

        tryItScreens.forEach((page, index) => {
            api.registerHashRoute(page.hash, () => {
                if (!api.goToSection('interactive', { moveFocus: false })) {
                    document.dispatchEvent(new CustomEvent('maths1to9:section-change'));
                    return;
                }
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = tryItScreens.findIndex(page => initialHash === `#${page.hash}`);
        if (requested >= 0 && api.goToSection('interactive', { moveFocus: false })) {
            showScreen(Math.min(requested, state.furthestScreen));
        } else {
            render();
        }
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
