(() => {
    'use strict';

    const SLUG = 'expected-results';
    const initialHash = window.location.hash;
    const H = window.ExpectedOutcomes;
    const screens = [
        {
            title: 'An expected outcome is about how many times something will happen.',
            line: "This spinner has 4 equal parts, and one of them is red. If you spin it 200 times, you would expect it to land on red about 50 times."
        },
        {
            title: 'To work it out, multiply the probability by the number of tries.',
            line: `This spinner has 8 equal parts, and 3 of them say Win. So the probability of a win is ${H.fractionHtml(3, 8)}. If you spin it 240 times, you would expect ${H.fractionHtml(3, 8)} × 240 wins.`
        },
        {
            title: 'The answer is a number of times, not a probability.',
            line: `The probability that a seed grows is 0.4. If you plant 200 seeds, you would expect 0.4 × 200 = 80 of them to grow. So the answer is 80 seeds, not ${H.fractionHtml(80, 200)}.`
        },
        {
            title: 'You can use the results of an experiment too.',
            line: `At a stall, 14 out of 100 visitors bought a drink. If 500 more visitors come, you would expect ${H.fractionHtml(14, 100)} × 500 = 70 of them to buy a drink.`
        },
        {
            title: "Expected doesn't mean exactly.",
            line: "If you flip a fair coin 64 times, you would expect 32 heads. But you might get 29, or 35. That's just chance. It doesn't mean something went wrong."
        }
    ];

    function wheel(host, total, shaded, colour, colourName, label = '') {
        H.drawSpinWheel(host, {
            slices: Array.from({ length: total }, (_, index) => ({
                colour: index < shaded ? colour : '#fff',
                label: index < shaded ? label : '',
                textColour: '#fff'
            })),
            label: `A spinner with ${total} equal parts, ${shaded} ${colourName}.`
        });
    }

    function working(host, before, after, note) {
        const block = H.element('div', '', 'expected-annotation');
        const equation = H.element('div', '', 'expected-equation');
        const target = H.element('span', before);
        equation.append(target, document.createTextNode(after));
        block.append(equation);
        host.append(block);
        return H.arrowNote(block, target, note);
    }

    function drawScreen(root, index) {
        const line = H.element('p');
        line.innerHTML = screens[index].line;
        root.append(line);
        const picture = H.element('div', '', 'expected-picture');
        root.append(picture);
        const dispose = [];
        if (index === 0) {
            wheel(picture, 4, 1, '#fca5a5', 'red');
            const block = H.element('div', '', 'expected-annotation');
            picture.append(block);
            const bar = H.drawSplitBar(block, { total: 200, parts: 4, shaded: 1, colour: '#fca5a5', label: '200 spins' });
            dispose.push(H.arrowNote(block, bar.pieces[0], 'About 50 reds'));
        } else if (index === 1) {
            wheel(picture, 8, 3, '#15803d', 'green', 'Win');
            const first = H.element('div', '', 'expected-equation');
            first.innerHTML = `${H.fractionHtml(3, 8)} × 240`;
            picture.append(first);
            dispose.push(working(picture, '240 ÷ 8', ' = 30', 'Divide by the 8 parts'));
            dispose.push(working(picture, '30 × 3', ' = 90 wins', 'Then multiply by the 3 Win parts'));
        } else if (index === 2) {
            H.drawSplitBar(picture, { total: 200, parts: 10, shaded: 4, colour: '#86efac', label: '200 seeds' });
            const block = H.element('div', '', 'expected-annotation');
            const answers = H.element('div', '', 'expected-answers');
            const right = H.element('span', '80', 'expected-right');
            const tick = H.element('span', ' ✓', 'expected-tick');
            tick.setAttribute('aria-label', 'correct');
            const wrong = H.element('span', '', 'expected-crossed');
            wrong.setAttribute('aria-label', '80 out of 200, crossed out');
            wrong.innerHTML = H.fractionHtml(80, 200);
            answers.append(right, tick, wrong);
            block.append(answers);
            picture.append(block);
            dispose.push(H.arrowNote(block, right, '80 seeds, not a fraction'));
        } else if (index === 3) {
            H.drawResults(picture, {
                title: '100 visitors', total: 100, ring: 2,
                rows: [{ name: "Didn't stop", count: 62 }, { name: "Stopped but didn't buy", count: 24 }, { name: 'Bought a drink', count: 14 }]
            });
            dispose.push(working(picture, '500 ÷ 100 = 5', '', '5 lots of 100 visitors'));
            picture.append(H.element('div', '5 × 14 = 70', 'expected-equation'));
        } else {
            const chart = H.barChart(picture, {
                labels: ['Try 1', 'Try 2', 'Try 3'], values: [29, 32, 35], max: 40, step: 10, axisName: 'Heads',
                description: 'Heads in three sets of 64 coin flips: Try 1, 29; Try 2, 32; Try 3, 35. Expected: 32.'
            });
            const ns = 'http://www.w3.org/2000/svg';
            // The copied chart's scale runs from y=262 (0) to y=24 (40).
            const y = 262 - 32 * (262 - 24) / 40;
            const expected = document.createElementNS(ns, 'line');
            for (const [key, value] of Object.entries({ x1: 44, x2: 306, y1: y, y2: y, class: 'expected-chart-line' })) {
                expected.setAttribute(key, String(value));
            }
            const label = document.createElementNS(ns, 'text');
            label.setAttribute('x', '50');
            label.setAttribute('y', String(y - 7));
            label.setAttribute('class', 'expected-chart-label');
            label.textContent = 'Expected: 32';
            chart.append(expected, label);
        }
        return () => dispose.forEach(cleanup => cleanup());
    }

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = H.element('article', '', 'expected-learn');
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 1,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;
        let dispose = () => {};

        function syncHash() {
            if (api.getCurrentSection().id === 'explanation') {
                api.setSlideHash(`learn-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(index) {
            section.update(saved => {
                saved.screen = index;
                saved.furthestScreen = Math.max(saved.furthestScreen, index);
            });
            render();
            root.querySelector('h3').focus();
        }

        function render() {
            dispose();
            root.replaceChildren();
            const heading = H.element('h3', screens[state.screen].title);
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            dispose = drawScreen(root, state.screen);
            // Still pictures have no pupil work to reset.
            api.setSectionReset('explanation', null);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === screens.length - 1) {
                section.update(saved => { saved.finished = true; });
                api.completeSection('explanation');
                api.setSectionAction('explanation', { label: 'Continue', onClick: () => api.continueSection() });
            } else {
                api.setSectionAction('explanation', { label: 'Next', onClick: () => showScreen(state.screen + 1) });
            }
            syncHash();
        }

        screens.forEach((screen, index) => api.registerHashRoute(`learn-${index + 1}`, () => {
            if (api.goToSection('explanation', { moveFocus: false }) === false) return false;
            showScreen(Math.min(index, state.furthestScreen));
        }));
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        api.gateSection('interactive');
        const section = await api.useSectionState('interactive', {
            version: 2,
            initial: () => ({ screen: 0, index: 0, furthestScreen: 0, finished: false, cards: {} }),
            upgrade: () => null
        });
        const state = section.state;
        let dispose = () => {};

        function syncHash() {
            if (api.getCurrentSection().id === 'interactive') {
                api.setSlideHash(`try-it-${state.screen + 1}`, { replace: true });
            }
        }

        function reportProgress() {
            const done = H.tryTitles.filter((_, index) => state.cards[`try-${index + 1}`]?.correct).length;
            api.setSectionProgress('interactive', done, H.tryTitles.length);
        }

        function showScreen(screen) {
            section.update(saved => { saved.screen = screen; });
            render();
            const heading = root.querySelector('h3');
            heading.tabIndex = -1;
            heading.focus();
        }

        function advance() {
            if (state.screen === H.tryTitles.length - 1) {
                section.update(saved => { saved.finished = true; saved.index = H.tryTitles.length; });
                api.completeSection('interactive');
                api.continueSection();
            } else {
                const next = state.screen + 1;
                section.update(saved => {
                    saved.index = Math.max(saved.index, next);
                    saved.furthestScreen = Math.max(saved.furthestScreen, next);
                });
                showScreen(next);
            }
        }

        function render() {
            dispose();
            dispose = () => {};
            root.replaceChildren();
            const screen = state.screen;
            const readOnly = screen < state.index;
            api.setSectionBack('interactive', screen > 0 ? { onClick: () => showScreen(screen - 1) } : null);
            // Question cards own Reset, including replaying a finished card.
            api.setSectionReset('interactive', null);
            const widget = H.guidedWidget(screen);
            const draw = widget.render;
            widget.render = (host, options) => {
                dispose();
                const view = draw(host, options);
                dispose = () => view.destroy();
                return view;
            };
            const cardRoot = H.element('div');
            root.append(cardRoot);
            api.createQuestion(cardRoot, {
                sectionId: 'interactive', questionId: `try-${screen + 1}`, questionType: `try-${screen + 1}`,
                scored: false, input: 'custom', prompt: H.tryTitles[screen], widget,
                readOnly, lockedReview: true, autoContinue: false,
                onFeedback: reportProgress, onContinue: advance
            });
            if (readOnly) api.setSectionAction('interactive', {
                label: screen === H.tryTitles.length - 1 ? 'Continue' : 'Next', onClick: advance
            });
            syncHash();
        }

        H.tryTitles.forEach((_, index) => api.registerHashRoute(`try-it-${index + 1}`, () => {
            if (api.goToSection('interactive', { moveFocus: false }) === false) return false;
            showScreen(Math.min(index, state.furthestScreen));
        }));
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        reportProgress();
        render();
        const requested = H.tryTitles.findIndex((_, index) => initialHash === `#try-it-${index + 1}`);
        if (requested >= 0 && api.goToSection('interactive', { moveFocus: false }) !== false) {
            showScreen(Math.min(requested, state.furthestScreen));
        }
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
