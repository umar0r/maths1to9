(() => {
    'use strict';

    const SLUG = 'venn-diagrams';
    const initialHash = window.location.hash;
    const H = window.VennDiagrams;
    const screens = [
        {
            title: 'A Venn diagram sorts things into two circles that overlap.',
            line: 'One circle is for games you can play on PS5, and the other is for games you can play on Xbox. Games you can play on both go in the overlap, where the circles cross.'
        },
        {
            title: 'Fill in the overlap first.',
            line: 'Minecraft and Fortnite are on both consoles, so they go in the overlap. Then put the PS5 exclusives in the rest of the PS5 circle, and the Xbox exclusives in the rest of the Xbox circle.'
        },
        {
            title: "Anything that isn't in either circle goes outside them, but inside the box.",
            line: "Mario Kart World is only on Nintendo Switch 2, so it doesn't go in either circle. It's still a game, so it stays inside the box."
        },
        {
            title: 'When you count, take the overlap away to find how many are in one circle only.',
            line: '30 pupils play football, and 12 of them also play basketball. So 30 − 12 = 18 play only football.'
        },
        {
            title: 'To find how many are in neither circle, take everything in the circles away from the total.',
            line: "75 pupils were asked. 18 have only Netflix, 21 have both and 16 have only Disney+. That's 18 + 21 + 16 = 55, so 75 − 55 = 20 have neither."
        }
    ];

    function drawScreen(root, index) {
        root.append(H.element('p', screens[index].line));
        const block = H.element('div', '', 'venn-annotation');
        root.append(block);
        const dispose = [];
        if (index < 3) {
            const view = H.drawVenn(block, {
                names: ['PS5', 'Xbox'],
                contents: {
                    left: ['Astro Bot', 'Gran Turismo 7'],
                    both: ['Minecraft', 'Fortnite'],
                    right: ['Halo Infinite', 'Forza Motorsport'],
                    outside: index === 1 ? [] : ['Mario Kart World']
                },
                picked: index === 1 ? ['both'] : index === 2 ? ['outside'] : []
            });
            if (index === 0) dispose.push(H.arrowNote(block, view.anchors.both, 'On both'));
            if (index === 1) {
                dispose.push(H.arrowNote(block, view.anchors.both, 'First', 'left'));
                dispose.push(H.arrowNote(block, view.anchors.right, 'Then the rest', 'right'));
            }
        } else if (index === 3) {
            const view = H.drawVenn(block, {
                names: ['Football', 'Basketball'], contents: { left: 18, both: 12 }
            });
            dispose.push(H.arrowNote(block, view.values.left, '30 − 12 = 18'));
        } else {
            const view = H.drawVenn(block, {
                names: ['Netflix', 'Disney+'], contents: { left: 18, both: 21, right: 16, outside: 20 }
            });
            dispose.push(H.arrowNote(block, view.values.outside, '75 − 55 = 20', 'right'));
        }
        return () => dispose.forEach(cleanup => cleanup());
    }

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = H.element('article', '', 'venn-learn');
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
            version: 1,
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
