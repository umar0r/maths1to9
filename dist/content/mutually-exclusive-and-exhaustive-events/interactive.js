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
        },
        {
            title: "If two missing probabilities are the same, find what's left and halve it.",
            draw(root) {
                line(root, 'Green and yellow are just as likely. Red and blue add up to 0.38 + 0.26 = 0.64, so 1 − 0.64 = 0.36 is left, and 0.36 ÷ 2 = 0.18 each.');
                H.drawProbTable(root, {
                    title: 'Where a spin wheel lands', names: ['Red', 'Blue', 'Green', 'Yellow'], values: [.38, .26, null, null]
                });
            }
        },
        {
            title: 'If one is twice as likely as another, call them x and 2x, then solve.',
            draw(root) {
                line(root, 'Yellow is twice as likely as blue, so blue is <i>x</i> and yellow is 2<i>x</i>.');
                H.drawProbTable(root, {
                    title: 'Where a spin wheel lands', names: ['Red', 'Blue', 'Yellow'], values: [.4, 'x', '2x']
                });
                ['0.4 + x + 2x = 1', '3x = 0.6', 'x = 0.2', 'P(yellow) = 2x = 0.4'].forEach(text => {
                    const working = document.createElement('p');
                    H.appendItalicX(working, text);
                    root.append(working);
                });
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
            version: 2,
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
            H.appendItalicX(heading, screen.title);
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

    async function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        const E = window.Maths1to9LessonEngine;
        const titles = [
            "The chance it snows tomorrow is 0.2. Tap where the chance it doesn't snow goes.",
            'The chance of rolling a 6 is 1/6. Use the number cards to write the chance of not rolling a 6.',
            'Use the number cards to write the chance of losing.',
            'The chest only has gold, silver and bronze gems. Use the number cards to write the chance of bronze.',
            'Green and yellow are just as likely. Use the number cards to write the chance of green.',
            'Use the number cards to write the chance of yellow.'
        ];
        api.gateSection('interactive');
        const section = await api.useSectionState('interactive', {
            version: 2,
            initial: () => ({ screen: 0, index: 0, furthestScreen: 0, finished: false, cards: {} }),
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

        function drawSnow(readOnly) {
            const heading = document.createElement('h3');
            heading.textContent = titles[0];
            heading.dataset.screenHeading = '';
            root.append(heading);
            const line = H.drawScale(root, { steps: 10, labels: 'halves', dots: [{ value: .2, label: 'Snow 0.2' }] });
            line.classList.add('exclusive-scale-tap');
            line.setAttribute('role', 'slider');
            line.setAttribute('aria-label', "Chance it doesn't snow");
            line.setAttribute('aria-valuemin', '0');
            line.setAttribute('aria-valuemax', '1');
            line.tabIndex = 0;
            const track = line.querySelector('.prob-track');
            const dot = document.createElement('span');
            const label = document.createElement('span');
            label.className = 'prob-dot-value';
            track.append(dot, label);
            const feedback = E.createFeedback('interactive', { visible: false });
            root.append(feedback);

            function paint() {
                const card = state.cards['try-1'] || {};
                const visible = card.correct || card.flashing;
                dot.className = `prob-marker ${card.correct ? 'is-correct' : 'is-incorrect'}`;
                dot.hidden = !visible;
                label.hidden = !visible;
                dot.style.left = label.style.left = `${(card.value ?? 0) * 100}%`;
                label.textContent = card.correct ? 'No snow 0.8' : String(card.value ?? '');
                line.setAttribute('aria-disabled', String(readOnly || Boolean(card.correct)));
                if (card.value != null) line.setAttribute('aria-valuenow', String(card.value));
                else line.removeAttribute('aria-valuenow');
                feedback.textContent = card.feedback || '';
                feedback.className = E.feedbackClassName('interactive', {
                    correct: Boolean(card.correct), visible: Boolean(card.feedback)
                });
                api.setSectionAction('interactive', {
                    label: readOnly ? 'Next' : 'Continue', disabled: !card.correct, onClick: advance
                });
                api.setSectionReset('interactive', !readOnly && card.value != null ? () => {
                    section.update(saved => { delete saved.cards['try-1']; });
                    render();
                } : null);
            }

            function flash() {
                clearTimeout(timer);
                if (!state.cards['try-1']?.flashing) return;
                timer = setTimeout(() => {
                    section.update(saved => { saved.cards['try-1'].flashing = false; });
                    paint();
                }, 500);
            }

            function choose(value) {
                if (readOnly || state.cards['try-1']?.correct) return;
                const result = H.markSnow(value);
                section.update(saved => {
                    saved.cards['try-1'] = { ...result, value, flashing: !result.correct };
                });
                paint();
                flash();
                reportProgress();
            }
            line.addEventListener('pointerdown', event => {
                if (event.button > 0) return;
                const rect = track.getBoundingClientRect();
                choose(H.snapScale(event.clientX, rect.left, rect.width, 10));
            });
            line.addEventListener('keydown', event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const tick = Math.round((state.cards['try-1']?.value ?? .2) * 10);
                choose(event.key === 'Home' ? 0 : event.key === 'End' ? 1
                    : Math.max(0, Math.min(10, tick + (event.key === 'ArrowRight' ? 1 : -1))) / 10);
            });
            paint();
            flash();
        }

        function figure(host, screen) {
            if (screen === 1) H.drawDice(host, { picked: [6] });
            else H.drawProbTable(host, screen === 2 ? {
                title: 'How a football match ends', names: ['Win', 'Draw', 'Lose'], values: [.35, .2, '']
            } : screen === 3 ? {
                title: 'Picking a gem from the chest', names: ['Gold', 'Silver', 'Bronze'], values: ['3/10', '5/10', '']
            } : screen === 4 ? {
                title: 'Where a spin wheel lands', names: ['Red', 'Blue', 'Green', 'Yellow'], values: [.3, .4, '', null]
            } : {
                title: 'Where a spin wheel lands', names: ['Red', 'Blue', 'Yellow'], values: [.4, 'x', '3x']
            });
            if ([2, 4, 5].includes(screen)) {
                const expression = document.createElement('p');
                expression.className = 'prob-sum-line';
                expression.textContent = `P(${screen === 2 ? 'lose' : screen === 4 ? 'green' : 'yellow'}) =`;
                host.append(expression);
            }
        }

        function render() {
            clearTimeout(timer);
            dispose();
            dispose = () => {};
            root.replaceChildren();
            const screen = state.screen;
            const readOnly = screen < state.index;
            api.setSectionBack('interactive', screen > 0 ? { onClick: () => showScreen(screen - 1) } : null);
            if (screen === 0) drawSnow(readOnly);
            else {
                const widget = H.guidedWidget(screen);
                const draw = widget.render;
                widget.render = (host, options) => {
                    const view = draw(host, options);
                    dispose = () => view.destroy?.();
                    return view;
                };
                api.createQuestion(root, {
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
