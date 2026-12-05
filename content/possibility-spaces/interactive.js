(() => {
    'use strict';

    const SLUG = 'possibility-spaces';
    const initialHash = window.location.hash;
    const H = window.PossibilitySpaces;
    const numbers = [1, 2, 3, 4, 5, 6];

    function line(root, html) {
        const text = document.createElement('p');
        text.innerHTML = html;
        root.append(text);
    }

    function coinGrid(root, marks = {}) {
        return H.drawGrid(root, {
            rowLabels: ['H', 'T'], colLabels: numbers,
            cells: ['H', 'T'].map(coin => numbers.map(number => `${coin}${number}`)),
            marks
        });
    }

    const screens = [
        {
            title: "To list every result, work in order so you don't miss one.",
            draw(root) {
                line(root, 'Flip three coins. Start with all heads, then swap in one tail at a time. There are 8 results.');
                H.drawList(root, ['HHH', 'HHT HTH THH', 'HTT THT TTH', 'TTT'],
                    ['3 heads', '2 heads', '1 head', '0 heads']);
            }
        },
        {
            title: 'To pick two from a list, pair the first with every other one, then move on to the next.',
            draw(root) {
                line(root, 'From A, B, C and D you get six pairs.');
                H.drawList(root, ['AB AC AD', 'BC BD', 'CD']);
            }
        },
        {
            title: 'For two things, put the results in a grid. This is called a possibility space.',
            draw(root) {
                line(root, 'Flip a coin and roll a dice. One row is H1 to H6, the other is T1 to T6.');
                const pictures = document.createElement('div');
                pictures.className = 'spaces-objects';
                root.append(pictures);
                H.drawCoin(pictures);
                H.drawDice(pictures, { numbers: [5], label: 'A dice.' });
                coinGrid(root);
            }
        },
        {
            title: 'To count the results, times the number of choices for each thing.',
            draw(root) {
                line(root, 'The coin has 2 sides and the dice has 6 numbers, so there are 2 × 6 = 12 results.');
                coinGrid(root, { rows: '2 rows', columns: '6 columns' });
            }
        },
        {
            title: 'To find a probability, count the squares that fit, out of all the squares.',
            draw(root) {
                line(root, `Roll two dice and add them. Five squares make 8, so P(total of 8) = ${H.fractionHtml(5, 36)}.`);
                const cells = numbers.map(row => numbers.map(column => row + column));
                const ringed = [];
                cells.forEach((row, r) => row.forEach((total, c) => {
                    if (total === 8) ringed.push([r, c]);
                }));
                H.drawGrid(root, { corner: '+', rowLabels: numbers, colLabels: numbers, cells, ringed });
            }
        }
    ];

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'spaces-learn';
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

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = root => {
        const api = window.Maths1to9Lesson;
        api.gateSection('interactive');
        const text = document.createElement('p');
        text.textContent = 'Coming next.';
        root.append(text);
        api.setSectionReset('interactive', null);
        api.setSectionAction('interactive', { label: 'Continue', disabled: true, onClick() {} });
    };
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
