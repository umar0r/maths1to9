(() => {
    'use strict';

    const SLUG = 'relative-frequency';
    const initialHash = window.location.hash;
    const H = window.RelativeFrequency;
    let dispose = () => {};

    function line(root, text) {
        root.append(H.element('p', text));
    }

    const screens = [
        {
            title: "Some probabilities can't be worked out. You have to try it lots of times and count.",
            draw(root) {
                line(root, 'A coin lands heads 1 time out of 2. A drawing pin can land point up or on its side, but nobody can work out how often.');
                const picture = H.element('div', '', 'frequency-compare');
                const coin = H.element('div', '', 'frequency-objects');
                H.drawCoin(coin);
                const fraction = H.element('span');
                fraction.innerHTML = H.fractionHtml(1, 2);
                coin.append(fraction);
                const pins = H.element('div', '', 'frequency-objects');
                H.drawPin(pins, true);
                H.drawPin(pins, false);
                pins.append(H.element('span', '?', 'frequency-question'));
                picture.append(coin, pins);
                root.append(picture);
            }
        },
        {
            title: 'To estimate a probability, divide how many times it happened by how many tries.',
            draw(root) {
                line(root, 'The pin landed point up 32 times in 50 drops. 32 ÷ 50 = 0.64. This estimate is called the relative frequency.');
                H.drawPins(root, { total: 50, up: 32 });
                const block = H.element('div', '', 'frequency-annotation');
                const equation = H.element('div', '', 'frequency-equation');
                equation.innerHTML = H.fractionHtml(32, 50) + ' = ';
                const target = H.element('span', '0.64');
                equation.append(target);
                block.append(equation);
                root.append(block);
                return H.arrowNote(block, target, 'relative frequency');
            }
        },
        {
            title: 'The more tries, the closer the estimate gets to the real probability.',
            draw(root) {
                line(root, 'Here is the relative frequency of heads for a fair coin after 10, 100 and 1,000 flips.');
                const block = H.element('div', '', 'frequency-annotation');
                const rows = H.element('div', '', 'frequency-results');
                let target;
                [[10, 7, '0.7'], [100, 46, '0.46'], [1000, 503, '0.503']].forEach(([total, heads, value]) => {
                    const row = H.element('div', '', 'frequency-results__row');
                    row.append(H.element('span', `${total.toLocaleString('en-GB')} flips`));
                    const fraction = H.element('span');
                    fraction.innerHTML = H.fractionHtml(heads, total);
                    target = H.element('span', value);
                    row.append(fraction, H.element('span', '='), target);
                    rows.append(row);
                });
                block.append(rows);
                root.append(block);
                return H.arrowNote(block, target, 'closer to 0.5');
            }
        },
        {
            title: 'If the estimate is far from what it should be, the dice is probably biased. Biased means not fair.',
            draw(root) {
                const text = H.element('p');
                text.innerHTML = 'A dice was rolled 600 times and gave 250 sixes. 250 ÷ 600 is about 0.42, but a fair dice gives ' + H.fractionHtml(1, 6) + ', about 0.17.';
                root.append(text);
                H.barChart(root, {
                    labels: ['1', '2', '3', '4', '5', '6'], values: [72, 68, 70, 71, 69, 250],
                    max: 300, step: 50, axisName: 'Rolls',
                    description: '600 dice rolls: 72 ones, 68 twos, 70 threes, 71 fours, 69 fives and 250 sixes.'
                });
            }
        },
        {
            title: "A few tries can't show bias. You need lots.",
            draw(root) {
                line(root, '1 head in 6 flips is too few to tell. 100 heads in 600 flips is a sign of bias.');
                const picture = H.element('div', '', 'frequency-compare');
                [['1 head in 6 flips', 'too few to tell'], ['100 heads in 600 flips', 'far from half']].forEach(([result, note]) => {
                    const group = H.element('div', '', 'frequency-result');
                    H.drawCoin(group);
                    group.append(H.element('p', result), H.element('span', note, 'frequency-note'));
                    picture.append(group);
                });
                root.append(picture);
            }
        }
    ];

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'frequency-learn';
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
            dispose();
            dispose = () => {};
            root.replaceChildren();
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = screen.title;
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            dispose = screen.draw(root) || (() => {});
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

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        const E = window.Maths1to9LessonEngine;
        const titles = H.tryTitles;
        api.gateSection('interactive');
        const section = await api.useSectionState('interactive', {
            version: 3,
            initial: () => ({ screen: 0, index: 0, furthestScreen: 0, finished: false, cards: {}, replaying: {} }),
            upgrade: () => null
        });
        const state = section.state;
        let timer;
        let dispose = () => {};

        function syncHash() {
            if (api.getCurrentSection().id === 'interactive') {
                api.setSlideHash(`try-it-${state.screen + 1}`, { replace: true });
            }
        }

        function reportProgress() {
            const done = titles.filter((_, index) => state.cards[`try-${index + 1}`]?.correct).length;
            api.setSectionProgress('interactive', done, titles.length);
        }

        function showScreen(screen) {
            section.update(saved => { saved.screen = screen; });
            render();
            const heading = root.querySelector('h3');
            heading.tabIndex = -1;
            heading.focus();
        }

        function advance() {
            if (state.screen === titles.length - 1) {
                section.update(saved => { saved.finished = true; saved.index = titles.length; });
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
            clearTimeout(timer);
            dispose();
            dispose = () => {};
            root.replaceChildren();
            const screen = state.screen;
            const id = `try-${screen + 1}`;
            const readOnly = screen < state.index && (!state.replaying[id] || state.cards[id]?.correct);
            api.setSectionBack('interactive', screen > 0 ? { onClick: () => showScreen(screen - 1) } : null);
            {
                const widget = H.guidedWidget(screen);
                const draw = widget.render;
                widget.render = (host, options) => {
                    dispose();
                    const view = draw(host, options);
                    dispose = () => view.destroy?.();
                    return view;
                };
                const cardRoot = document.createElement('div');
                root.append(cardRoot);
                api.createQuestion(cardRoot, {
                    sectionId: 'interactive', questionId: `try-${screen + 1}`, questionType: `try-${screen + 1}`,
                    scored: false, input: 'custom', prompt: titles[screen], widget,
                    readOnly, lockedReview: true,
                    autoContinue: false, onFeedback: reportProgress, onContinue: advance
                });
                api.setSectionReset('interactive', () => {
                    section.update(saved => { delete saved.cards[id]; saved.replaying[id] = true; });
                    render();
                });
                if (readOnly) api.setSectionAction('interactive', {
                    label: screen === titles.length - 1 ? 'Continue' : 'Next', onClick: advance
                });
            }
            syncHash();
        }

        titles.forEach((_, index) => api.registerHashRoute(`try-it-${index + 1}`, () => {
            if (api.goToSection('interactive', { moveFocus: false }) === false) return false;
            showScreen(Math.min(index, state.furthestScreen));
        }));
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        reportProgress();
        render();
        const requested = titles.findIndex((_, index) => initialHash === `#try-it-${index + 1}`);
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
