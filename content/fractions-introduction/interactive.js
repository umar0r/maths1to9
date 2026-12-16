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
            "line": "1 of the 3 slices has been eaten from each cake."
        },
        {
            "title": "The top number counts the parts you're talking about. The bottom number counts the equal parts in the whole.",
            "line": "The top number is called the numerator. The bottom number is called the denominator."
        },
        {
            "title": "The shaded parts don't have to be next to each other.",
            "line": "5 out of the 32 (5/32) triangles are shaded."
        },
        {
            "title": "A proper fraction is less than one whole, so its top number is smaller than its bottom number.",
            "line": "3 out of the 4 (3/4) pizza slices are left."
        },
        {
            "title": "An improper fraction is one whole or more, so its top number is the same as its bottom number or bigger.",
            "line": "7 quarter slices make 7/4 of a pizza."
        },
        {
            "title": "A mixed number is a whole number and a fraction written together.",
            "line": "7/4 of a pizza is 1 whole pizza and 3/4 more: 1 3/4."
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

    function drawScreen(root, index) {
        if (index !== 0) root.append(H.element('p', screens[index].line));
        const picture = H.element('div', '', 'fi-picture');
        root.append(picture);
        const dispose = [];
        if (index === 0 || index === 2) {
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
            } else H.cake(picture, { slices: 8, left: 5 });
            if (index === 2) {
                const block = H.element('div', '', 'fi-annotation');
                const fraction = H.element('span', '', 'fi-fraction');
                const top = H.element('span', '3', 'fi-fraction__top');
                const bottom = H.element('span', '8');
                fraction.setAttribute('role', 'img');
                fraction.setAttribute('aria-label', '3/8');
                fraction.append(top, bottom);
                block.append(fraction);
                picture.append(block);
                dispose.push(H.arrowNote(block, top, '3 slices eaten', 'top'));
                dispose.push(H.arrowNote(block, bottom, '8 slices in the whole cake', 'bottom'));
            }
        } else if (index === 1) {
            const pair = H.element('div', '', 'fi-cake-pair');
            const examples = [
                { sliceSizes: [3, 2, 1], text: "✗ Not 1/3: the slices aren't the same size.", className: 'fi-cake-label--wrong' },
                { sliceSizes: null, text: '✓ 1/3: all 3 slices are the same size.', className: 'fi-cake-label--right' }
            ];
            for (const example of examples) {
                const figure = H.element('figure');
                H.cake(figure, { slices: 3, left: 2, sliceSizes: example.sliceSizes });
                figure.append(H.element('figcaption', example.text, example.className));
                pair.append(figure);
            }
            picture.append(pair);
        } else if (index === 3) {
            // No two shaded triangles share an edge or a corner.
            H.squareShape(picture, { cut: 'triangles', parts: 32, shaded: [0, 6, 17, 22, 28] });
            caption(picture, '5/32');
        } else {
            const counts = [1, 2, 2, 3, 4];
            const slicesLeft = [3, 7, 7, 11, 13];
            const labels = index === 5 ? ['4/4 = 1', ''] : index === 6 ? ['1 whole pizza', '3/4'] : [];
            H.pizzas(picture, { slices: 4, count: counts[index - 4], left: slicesLeft[index - 4], labels });
            if (index === 4) caption(picture, '3/4');
            if (index === 5) caption(picture, '7/4');
            if (index === 6) caption(picture, '1 3/4');
            if (index === 7) {
                caption(picture, '11 ÷ 4 = 2 remainder 3');
                caption(picture, '11/4 = 2 3/4');
            }
            if (index === 8) {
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
            version: 3,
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
