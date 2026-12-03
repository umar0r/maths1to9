(() => {
    'use strict';

    const SLUG = 'mutually-exclusive-and-exhaustive-events';
    const initialHash = window.location.hash;
    const H = window.MutuallyExclusiveEvents;
    const { fractionHtml } = H;

    function line(root, html) {
        const text = document.createElement('p');
        text.innerHTML = html;
        root.append(text);
    }

    const screens = [
        {
            title: "Mutually exclusive means two things can't happen at the same time.",
            draw(root) {
                line(root, "When you roll a dice, you can't get an odd number and an even number at once.");
                H.drawRings(root, [
                    { name: 'Odd numbers', numbers: [1, 3, 5] },
                    { name: 'Even numbers', numbers: [2, 4, 6] }
                ]);
            }
        },
        {
            title: 'If one of them is sure to happen, their probabilities add up to 1.',
            draw(root) {
                line(root, 'A football match always ends in a win, a draw or a loss, so 0.5 + 0.2 + 0.3 = 1.');
                H.drawResultBar(root, [
                    { name: 'Win', value: 0.5 }, { name: 'Draw', value: 0.2 }, { name: 'Lose', value: 0.3 }
                ]);
            }
        },
        {
            title: "The chance something doesn't happen is 1 take away the chance it does.",
            draw(root) {
                line(root, 'The chance of rain is 0.3, so the chance of no rain is 1 − 0.3 = 0.7.');
                H.drawRainScale(root);
            }
        },
        {
            title: 'With fractions, write the 1 as a fraction with the same bottom number.',
            draw(root) {
                line(root, `The chance a team wins is ${fractionHtml(2, 7)}. 1 is the same as ${fractionHtml(7, 7)}, ` +
                    `so the chance they don't win is ${fractionHtml(7, 7)} − ${fractionHtml(2, 7)} = ${fractionHtml(5, 7)}.`);
                H.drawSevenths(root);
            }
        },
        {
            title: 'To find a missing probability, add the ones you know and take that away from 1.',
            draw(root) {
                H.drawProbTable(root, {
                    title: 'How a football match ends', names: ['Win', 'Draw', 'Lose'], values: [0.45, 0.3, null]
                });
                line(root, '0.45 + 0.3 = 0.75');
                line(root, 'P(lose) = 1 − 0.75 = 0.25');
            }
        }
    ];

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'prob-learn';
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 1,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;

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
            root.replaceChildren();
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = screen.title;
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            screen.draw(root);
            // These still pictures have no pupil work to reset.
            api.setSectionReset('explanation', null);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === screens.length - 1) {
                section.update(saved => { saved.finished = true; });
                api.completeSection('explanation');
                api.setSectionAction('explanation', { label: 'Continue', onClick: () => api.continueSection() });
            } else api.setSectionAction('explanation', {
                label: 'Next', onClick: () => showScreen(state.screen + 1)
            });
            syncHash();
        }

        screens.forEach((screen, index) => {
            api.registerHashRoute(`learn-${index + 1}`, () => {
                if (api.goToSection('explanation', { moveFocus: false }) === false) return false;
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    // Later stages supply the hands-on screens. Keep this section gated.
    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = () => {
        const api = window.Maths1to9Lesson;
        api.gateSection('interactive');
        api.setSectionReset('interactive', null);
        api.setSectionBack('interactive', null);
        api.setSectionAction('interactive', { label: 'Continue', disabled: true, onClick() {} });
    };
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
