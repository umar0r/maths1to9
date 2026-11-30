(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    const initialHash = window.location.hash;
    const {
        fractionHtml,
        sumLine,
        annotated,
        drawDice,
        drawCards,
        drawSpinWheel,
        drawChest
    } = window.TheoreticalProbability;

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    // Six Learn screens. Each is a heading, a still picture and Next; nothing
    // here is tapped, so nothing is scored.
    const screens = [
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
                    { text: 'Both 9s count.', target: cards[5] },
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
            const screen = screens[state.screen];
            root.replaceChildren();
            const heading = element('h3', screen.title);
            heading.dataset.screenHeading = '';
            root.append(heading);
            screen.draw(root);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === screens.length - 1 && !state.finished) {
                section.update(saved => { saved.finished = true; });
            }
            if (state.finished) sectionEvent('explanation', 'complete');
            if (state.screen === screens.length - 1) {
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

        screens.forEach((screen, index) => {
            api.registerHashRoute(`learn-${index + 1}`, () => {
                api.goToSection('explanation', { moveFocus: false });
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    // Stage 1 covers Learn. The four Try it screens come in the next stage.
    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        root.append(element('p', 'The Try it screens come in the next stage.'));
        api.setSectionAction('interactive', {
            label: 'Continue',
            onClick: () => {
                api.completeSection('interactive');
                api.continueSection();
            }
        });
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
