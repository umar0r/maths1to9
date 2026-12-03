(() => {
    'use strict';

    const SLUG = 'probability-from-two-way-tables';
    const initialHash = window.location.hash;
    const { tables, fractionHtml, drawTable } = window.Maths1to9TwoWayTables;
    const screens = [
        {
            title: 'This is a two-way table. It counts pupils in two ways: by their year, and by how they play games.',
            table: 'games',
            notes: [
                { text: 'A row goes across.', target: { rowHeader: 0 }, side: 'left' },
                { text: 'A column goes down.', target: { colHeader: 1 }, side: 'top' },
                { text: '12 pupils in Year 11 play on a console.', target: { row: 1, col: 0 }, side: 'bottom' }
            ]
        },
        {
            title: 'The chance of picking a Year 10 pupil who plays on PC is how many there are, out of all the pupils in the table.',
            table: 'games', highlight: [{ row: 0, col: 1 }],
            line: 'All the pupils: 14 + 6 + 12 + 8 = 40.',
            sum: `P(Year 10 and PC) = ${fractionHtml(6, 40)}`
        },
        {
            title: 'If you want a whole row or column, add up its numbers first.',
            table: 'games', highlight: [{ col: 1 }],
            line: '6 + 8 = 14 pupils play on PC.',
            sum: `P(PC) = ${fractionHtml(14, 40)}`
        },
        {
            title: 'Some tables give you the totals. The number in the bottom right corner is the total for the whole table.',
            table: 'fans', highlight: [{ row: 2, col: 2 }, { row: 2, col: 1 }],
            notes: [{ text: 'This goes on the bottom of the fraction.', target: { row: 2, col: 2 }, side: 'bottom' }],
            sum: `P(child) = ${fractionHtml(18, 50)}`
        },
        {
            title: 'If you only pick from Year 10, the bottom number is how many pupils are in Year 10.',
            table: 'games', highlight: [{ row: 0 }],
            line: '14 + 6 = 20 pupils in Year 10.',
            sum: `A Year 10 pupil is picked. P(PC) = ${fractionHtml(6, 20)}`
        },
        {
            title: 'If the question asks for the simplest form, divide the top and bottom by the same number.',
            line: "3 and 20 can't both be divided by anything else, so",
            simplest: true
        }
    ];

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'prob-learn';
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
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = screen.title;
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            if (screen.table) {
                const view = drawTable(root, tables[screen.table], screen);
                dispose = () => view.destroy();
            }
            if (screen.simplest) {
                const picture = document.createElement('div');
                picture.className = 'prob-simplify';
                picture.innerHTML = `${fractionHtml(6, 40)}<span class="prob-divide-arrow">` +
                    '<span>÷ 2</span><span aria-hidden="true">⟶</span><span>÷ 2</span></span>' + fractionHtml(3, 20);
                root.append(picture);
            }
            if (screen.line) {
                const line = document.createElement('p');
                if (screen.simplest) line.innerHTML = `${screen.line} ${fractionHtml(3, 20)} is the simplest form.`;
                else line.textContent = screen.line;
                root.append(line);
            }
            if (screen.sum) {
                const sum = document.createElement('p');
                sum.className = 'prob-sum';
                sum.innerHTML = screen.sum;
                root.append(sum);
            }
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

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        const E = window.Maths1to9LessonEngine;
        const H = window.Maths1to9TwoWayTables;
        const titles = [
            'Tap the number of Year 11 pupils who stream K-pop.',
            'Use the number cards to write P(Year 10 and K-pop).',
            'Use the number cards to write P(K-pop).',
            'This table has totals. Tap the total number of fans.',
            'A Year 11 pupil is picked at random. Use the number cards to write the chance they stream K-pop.'
        ];
        api.gateSection('interactive');
        api.setSectionAction('interactive', { label: 'Continue', disabled: true, onClick() {} });
        const section = await api.useSectionState('interactive', {
            version: 2,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false, cards: [{}, {}, {}, {}, {}] }),
            upgrade: () => null
        });
        const state = section.state;
        let tableView = null, digitView = null, flashTimer = null, disposed = false;
        let feedbackBox;

        function syncHash() {
            if (api.getCurrentSection().id === 'interactive') {
                api.setSlideHash(`try-it-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(index) {
            section.update(saved => { saved.screen = index; });
            render();
            root.querySelector('h3').focus();
        }

        function reportProgress() {
            // Points belong to stable steps and are never removed or counted twice.
            const firstUnfinished = state.cards.findIndex(card => !card.correct);
            const completed = firstUnfinished === -1 ? titles.length : firstUnfinished;
            api.setSectionProgress('interactive', completed, titles.length);
        }

        function continueScreen() {
            if (!state.cards[state.screen].correct) return;
            if (state.screen === titles.length - 1) {
                section.update(saved => { saved.finished = true; });
                api.completeSection('interactive');
                api.continueSection();
            } else {
                const next = state.screen + 1;
                section.update(saved => { saved.furthestScreen = Math.max(saved.furthestScreen, next); });
                showScreen(next);
            }
        }

        function showFeedback() {
            const card = state.cards[state.screen];
            feedbackBox.className = E.feedbackClassName('interactive', {
                correct: card.feedback ? Boolean(card.correct) : null, visible: Boolean(card.feedback)
            });
            feedbackBox.innerHTML = E.escapeHtml(card.feedback || '').replace(/(\d+)\/(\d+)/g,
                (_, top, bottom) => fractionHtml(top, bottom));
        }

        function syncControls() {
            const card = state.cards[state.screen];
            api.setSectionAction('interactive', {
                label: state.screen < state.furthestScreen && card.correct ? 'Next' : 'Continue',
                disabled: !card.correct, onClick: continueScreen
            });
            api.setSectionReset('interactive', card.value || card.tap || card.feedback ? () => {
                section.update(saved => { saved.cards[saved.screen] = {}; });
                render();
            } : null);
        }

        function paintTap() {
            const card = state.cards[state.screen];
            tableView.cells.forEach((row, r) => row.forEach((td, c) => {
                const button = td.querySelector('button');
                const selected = card.tap?.row === r && card.tap?.col === c;
                td.classList.remove('is-highlighted');
                button.disabled = Boolean(card.correct);
                button.classList.toggle('answer-choice', selected && (card.correct || card.flashing));
                button.classList.toggle('is-correct', selected && Boolean(card.correct));
                button.classList.toggle('is-incorrect', selected && Boolean(card.flashing));
                button.setAttribute('aria-pressed', String(selected));
            }));
        }

        function tap(row, col) {
            if (state.cards[state.screen].correct) return;
            clearTimeout(flashTimer);
            const result = H.markGuidedTap(state.screen, row, col);
            section.update(saved => {
                Object.assign(saved.cards[saved.screen], result, { tap: { row, col }, flashing: !result.correct });
            });
            paintTap();
            showFeedback();
            syncControls();
            reportProgress();
            if (!result.correct) flashTimer = setTimeout(() => {
                section.update(saved => { saved.cards[saved.screen].flashing = false; });
                paintTap();
            }, 500);
        }

        function fractionChanged(value) {
            const screen = state.screen;
            const old = state.cards[screen];
            if (old.correct) return;
            section.update(saved => { saved.cards[screen].value = value; });
            const numbers = H.fractionNumbers(value);
            // Wait until the digit has reached the right-hand box. A first
            // digit in the tens box must not mark a two-digit number too soon.
            if (value.active === null && numbers.top !== null && numbers.bottom !== null) {
                const result = H.markGuidedFraction(screen, value);
                const next = { ...value, digits: { ...value.digits }, marks: {}, locked: {} };
                ['top', 'bottom'].forEach(group => {
                    const right = result[`${group}Correct`];
                    next.locked[group] = right;
                    ['tens', 'units'].forEach(column => {
                        const id = `${group}:${column}`;
                        if (right) next.marks[id] = 'right';
                        else delete next.digits[id];
                    });
                });
                next.active = result.correct ? null : !result.topCorrect
                    ? `top:${screen === 1 || screen === 4 ? 'units' : 'tens'}` : 'bottom:tens';
                section.update(saved => {
                    Object.assign(saved.cards[screen], result, { value: next });
                });
                // Update only the slots, keeping the table and tray in place.
                // The shared component finishes its input callback first.
                queueMicrotask(() => {
                    if (disposed || state.screen !== screen) return;
                    digitView.update({ value: next, editable: !result.correct, phase: result.correct ? 'correct' : 'answer' });
                });
                showFeedback();
                reportProgress();
            }
            syncControls();
        }

        function render() {
            disposed = true;
            clearTimeout(flashTimer);
            tableView?.destroy();
            digitView?.destroy();
            digitView = null;
            root.replaceChildren();
            disposed = false;
            const card = state.cards[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = titles[state.screen];
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            const tapping = state.screen === 0 || state.screen === 3;
            tableView = drawTable(root, tapping && state.screen === 3 ? tables.fans2 : tables.music,
                tapping ? { tap } : {});
            if (tapping) {
                paintTap();
                if (card.flashing) flashTimer = setTimeout(() => {
                    section.update(saved => { saved.cards[saved.screen].flashing = false; });
                    paintTap();
                }, 500);
            } else {
                const work = document.createElement('div');
                work.className = 'prob-fraction-work';
                const expression = document.createElement('p');
                expression.className = 'prob-sum';
                expression.textContent = state.screen === 1 ? 'P(Year 10 and K-pop) =' : 'P(K-pop) =';
                work.append(expression);
                root.append(work);
                digitView = H.fractionBoxes(work, {
                    value: card.value || null, editable: !card.correct,
                    topStart: state.screen === 1 || state.screen === 4 ? 'units' : 'tens', onChange: fractionChanged
                });
            }
            feedbackBox = E.createFeedback('interactive', { visible: false });
            root.append(feedbackBox);
            showFeedback();
            api.setSectionBack('interactive', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            syncControls();
            syncHash();
        }

        titles.forEach((title, index) => api.registerHashRoute(`try-it-${index + 1}`, () => {
            if (!api.goToSection('interactive', { moveFocus: false })) return false;
            showScreen(Math.min(index, state.furthestScreen));
        }));
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        render();
        const requested = titles.findIndex((title, index) => initialHash === `#try-it-${index + 1}`);
        if (requested >= 0 && api.goToSection('interactive', { moveFocus: false })) {
            showScreen(Math.min(requested, state.furthestScreen));
        }
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
