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

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        const E = window.Maths1to9LessonEngine;
        const titles = [
            'Tap two letters to make a pair. Find every pair from A, B, C, D and E.',
            'Two spin wheels both show 1, 2 and 3. Use the number cards to fill in the totals.',
            'Spin this wheel and roll a dice. Use the number cards to write how many results there are.',
            'Two dice are rolled and added. Tap every square that makes 7.'
        ];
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

        function drawPairs(readOnly) {
            const heading = document.createElement('h3');
            heading.textContent = titles[0];
            heading.dataset.screenHeading = '';
            root.append(heading);
            const letters = document.createElement('div');
            letters.className = 'spaces-letters';
            letters.setAttribute('role', 'group');
            letters.setAttribute('aria-label', 'Letters for a pair');
            root.append(letters);
            const buttons = ['A', 'B', 'C', 'D', 'E'].map(letter => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = letter;
                button.className = 'answer-choice';
                letters.append(button);
                button.addEventListener('click', () => {
                    const card = state.cards['try-1'] || { found: [], selected: null };
                    if (readOnly || card.correct) return;
                    section.update(saved => {
                        saved.cards['try-1'] = card.selected
                            ? H.addPair(card.found, card.selected, letter)
                            : { ...card, selected: letter, feedback: '' };
                    });
                    paint();
                    reportProgress();
                });
                return button;
            });
            const listHost = document.createElement('div');
            root.append(listHost);
            const feedback = E.createFeedback('interactive', { visible: false });
            root.append(feedback);
            function paint() {
                const card = state.cards['try-1'] || { found: [], selected: null };
                buttons.forEach(button => {
                    button.disabled = readOnly || Boolean(card.correct);
                    button.setAttribute('aria-pressed', String(button.textContent === card.selected));
                });
                listHost.replaceChildren();
                H.drawList(listHost, ['AB AC AD AE', 'BC BD BE', 'CD CE', 'DE'].map(row =>
                    row.split(' ').map(pair => card.found.includes(pair) ? pair : '··')));
                feedback.textContent = card.feedback || '';
                feedback.className = E.feedbackClassName('interactive', {
                    correct: Boolean(card.correct), visible: Boolean(card.feedback)
                });
                api.setSectionAction('interactive', {
                    label: readOnly ? 'Next' : 'Continue', disabled: !card.correct, onClick: advance
                });
                api.setSectionReset('interactive', () => {
                    section.update(saved => {
                        saved.cards['try-1'] = { found: [], selected: null };
                        saved.replaying['try-1'] = true;
                    });
                    render();
                });
            }
            paint();
        }

        function drawSevens(readOnly) {
            const id = 'try-4';
            const heading = document.createElement('h3');
            heading.textContent = titles[3];
            heading.dataset.screenHeading = '';
            root.append(heading);
            const widget = H.guidedWidget(3);
            const card = () => state.cards[id] || { value: null, phase: 'answer' };
            const view = widget.render(root, {
                value: card().value, editable: !readOnly && card().phase === 'answer',
                onChange(value) {
                    section.update(saved => {
                        saved.cards[id] = { ...card(), value };
                    });
                    paint();
                }
            });
            dispose = () => view.destroy?.();
            const feedback = E.createFeedback('interactive', { visible: false });
            root.append(feedback);
            function paint() {
                const saved = card();
                feedback.replaceChildren();
                if (saved.correct) {
                    feedback.append(document.createTextNode('Yes. 6 squares make 7, so P(total of 7) = '));
                    const fraction = document.createElement('span');
                    fraction.innerHTML = H.fractionHtml(6, 36);
                    feedback.append(fraction, document.createTextNode('.'));
                } else feedback.textContent = saved.feedback || '';
                feedback.className = E.feedbackClassName('interactive', {
                    correct: Boolean(saved.correct), visible: Boolean(saved.feedback)
                });
                api.setSectionAction('interactive', {
                    label: readOnly || saved.correct ? 'Continue' : saved.phase === 'wrong' ? 'Try again' : 'Check',
                    disabled: !saved.correct && saved.phase !== 'wrong' && widget.isEmpty(saved.value),
                    onClick() {
                        if (readOnly || card().correct) return advance();
                        if (card().phase === 'wrong') {
                            section.update(state => { state.cards[id].phase = 'answer'; state.cards[id].feedback = ''; });
                            view.update({ value: card().value, editable: true, phase: 'answer', retry: true });
                        } else {
                            const result = widget.mark(card().value);
                            section.update(state => {
                                state.cards[id] = { ...result, phase: result.correct ? 'correct' : 'wrong' };
                            });
                            view.update({ value: card().value, editable: false, phase: card().phase });
                            reportProgress();
                        }
                        paint();
                    }
                });
                api.setSectionReset('interactive', () => {
                    section.update(state => {
                        delete state.cards[id];
                        state.replaying[id] = true;
                    });
                    render();
                });
            }
            view.update({ value: card().value, editable: !readOnly && card().phase === 'answer', phase: card().phase });
            paint();
        }

        function figure(host, screen) {
            if (screen !== 2) return;
            const pictures = document.createElement('div');
            pictures.className = 'spaces-objects';
            host.append(pictures);
            H.drawSpinWheel(pictures, { slices: ['#dc2626', '#2563eb', '#16a34a'].map(colour => ({ colour })),
                label: 'A spin wheel with three equal parts: red, blue and green.' });
            H.drawDice(pictures, { numbers: [5], label: 'A dice with numbers 1 to 6.' });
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
            if (screen === 0) drawPairs(readOnly);
            else if (screen === 3) drawSevens(readOnly);
            else {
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
                    figure: host => figure(host, screen), readOnly, lockedReview: true,
                    autoContinue: false, onFeedback: reportProgress, onContinue: advance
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
