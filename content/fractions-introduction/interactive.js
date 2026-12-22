(() => {
    'use strict';

    const SLUG = 'fractions-introduction';
    const initialHash = window.location.hash;
    const H = window.FractionsIntroduction;
    const screens = [
        {
            "title": "A fraction is part of one whole that has been cut into equal parts.",
            "line": "This can be written as the fraction 3/8."
        },
        {
            "title": "Every part must be the same size.",
            "line": "3 of the 8 slices have been eaten from each cake."
        },
        {
            "title": "This is what the two numbers mean.",
            "line": "You take 3 of the 8 pizza slices."
        },
        {
            "title": "A proper fraction is less than one whole.",
            "line": "All 8 slices (8/8) make 1 whole. Anything less than 8/8, like 3/8, is a proper fraction."
        },
        {
            "title": "An improper fraction is one whole or more.",
            "line": "Anything less than 8/8 is a proper fraction. 8/8 or more, like 11/8, is an improper fraction."
        },
        {
            "title": "A mixed number is a whole number and a fraction written together.",
            "line": "11/8 of a pizza is 1 whole pizza and 3/8 more: 1 3/8."
        },
        {
            "title": "To change an improper fraction into a mixed number, divide the top number by the bottom number.",
            "line": "11 slices make 2 whole pizzas with 3 slices left over."
        },
        {
            "title": "To change a mixed number into an improper fraction, times the whole number by the bottom number, then add the top number.",
            "line": "3 whole pizzas and 1 slice make 13 slices."
        }
    ];

    function caption(host, text) {
        host.append(H.element('div', text, 'fi-caption'));
    }

    // A big fraction with one arrow note to each of its numbers.
    function bigFraction(host, top, bottom, topNote, bottomNote) {
        const block = H.element('div', '', 'fi-annotation');
        const fraction = H.element('span', '', 'fi-fraction');
        H.renderMath(fraction, `\\frac{\\htmlClass{fi-top}{${top}}}{\\htmlClass{fi-bottom}{${bottom}}}`, `${top}/${bottom}`);
        block.append(fraction);
        host.append(block);
        return [
            H.arrowNote(block, fraction.querySelector('.fi-top'), topNote, 'top'),
            H.arrowNote(block, fraction.querySelector('.fi-bottom'), bottomNote, 'bottom')
        ];
    }

    function drawScreen(root, index) {
        if (index !== 0 && screens[index].line) root.append(H.element('p', screens[index].line));
        const picture = H.element('div', '', 'fi-picture');
        root.append(picture);
        const dispose = [];
        if (index === 0) {
            const block = H.element('div', '', 'fi-cake-annotation');
            const cake = H.element('div', '', 'fi-cake-detail');
            H.cake(cake, { slices: 8, left: 5 });
            // Both targets sit at the edge, so neither arrow crosses the cake.
            const edge = H.element('span', '', 'fi-cake-anchor fi-cake-anchor--edge');
            const eaten = H.element('span', '', 'fi-cake-anchor fi-cake-anchor--eaten');
            edge.setAttribute('aria-hidden', 'true');
            eaten.setAttribute('aria-hidden', 'true');
            cake.append(edge, eaten);
            block.append(cake);
            picture.append(block);
            dispose.push(H.arrowNote(block, edge, 'This cake has been cut into 8 equal parts.', 'right'));
            dispose.push(H.arrowNote(block, eaten, '3 slices have been eaten.', 'left'));
            picture.append(H.element('p', screens[index].line));
        } else if (index === 2) {
            H.pizzaAndPlate(picture, { slices: 8, taken: 3 });
            dispose.push(...bigFraction(picture, 3, 8, 'how many slices are on your plate (numerator)',
                'how many equal slices the pizza was cut into (denominator)'));
        } else if (index === 1) {
            const pair = H.element('div', '', 'fi-cake-pair');
            const examples = [
                { sliceSizes: [3, 1, 2, 3, 2, 1, 1, 1], text: "✗ Not 3/8: the slices aren't the same size.", className: 'fi-cake-label--wrong' },
                { sliceSizes: null, text: '✓ 3/8: all 8 slices are the same size.', className: 'fi-cake-label--right' }
            ];
            for (const example of examples) {
                const figure = H.element('figure');
                H.cake(figure, { slices: 8, left: 5, sliceSizes: example.sliceSizes });
                figure.append(H.element('figcaption', example.text, example.className));
                pair.append(figure);
            }
            picture.append(pair);
        } else if (index === 3) {
            H.pulledSlices(picture, { slices: 8, pulled: 3 });
            dispose.push(...bigFraction(picture, 3, 8, 'The top number is smaller…', '…than the bottom number.'));
        } else {
            const counts = [2, 2, 3, 4];
            const slicesLeft = [11, 11, 11, 13];
            // The two methods need more than one whole, so they keep quarters.
            const slices = index < 6 ? 8 : 4;
            const labels = index === 4 ? ['8 slices', '3 more slices'] : index === 5 ? ['1 whole pizza', '3/8'] : [];
            H.pizzas(picture, { slices, count: counts[index - 4], left: slicesLeft[index - 4], labels, dashes: index !== 4 });
            if (index === 4) dispose.push(...bigFraction(picture, 11, 8, 'You have 11 slices…', '…but one whole is only 8 slices.'));
            if (index === 5) caption(picture, '1 3/8');
            if (index === 6) {
                caption(picture, '11 ÷ 4 = 2 remainder 3');
                caption(picture, '11/4 = 2 3/4');
            }
            if (index === 7) {
                caption(picture, '3 × 4 + 1 = 13');
                caption(picture, '3 1/4 = 13/4');
            }
        }
        return () => dispose.forEach(cleanup => cleanup());
    }

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = H.element('article', '', 'fi-learn');
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 4,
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
            version: 4,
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
                scored: false, input: 'custom', prompt: H.engineText(H.tryTitles[screen]), widget,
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
