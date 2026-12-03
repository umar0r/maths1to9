(() => {
    'use strict';

    const SLUG = 'probability-from-tables';
    const initialHash = window.location.hash;

    function sectionEvent(name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId: 'comparison' }
        }));
    }

    function mountPractice(api) {
        const H = window.Maths1to9ProbabilityTables;
        const shared = window.Maths1to9LessonEngine;
        return api.runQuestionSet('question-bank', {
            version: 5,
            upgrade: () => null,
            count: api.getLesson().question_bank.session_length,
            practiseAgain: true,
            heading: 'Your practice results',
            pick: random => H.pickPractice(random, shared),
            question: (item, random) => H.practiceQuestion(H.practiceData(item, random, shared)),
            resultVisual(item) {
                const random = shared.seededRandom(item.seed);
                const data = H.practiceData(item, random, shared);
                const host = document.createElement('div');
                H.drawTable(host, data.table);
                return host;
            }
        });
    }

    async function mountCheck(root, lesson) {
        const api = window.Maths1to9Lesson;
        const questions = lesson.comparison.questions;
        const count = questions.length;
        sectionEvent('gate');
        api.setSectionAction('comparison', { label: 'Check', disabled: true, onClick() {} });
        const section = await api.useSectionState('comparison', {
            version: 3,
            initial: () => ({
                index: 0, screen: 0, furthestScreen: 0, finished: false, cards: {},
                seed: window.Maths1to9LessonEngine.randomInt(0, 4294967295)
            }),
            upgrade: () => null
        });
        const state = section.state;
        section.save();

        function syncHash() {
            if (api.getCurrentSection().id === 'comparison') {
                api.setSlideHash(state.screen === count ? 'summary' : `check-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(screen) {
            section.update(state => { state.screen = screen; });
            render();
            const heading = root.querySelector('h3');
            heading.tabIndex = -1;
            heading.focus();
        }

        function reportProgress() {
            const current = state.cards[`final-check-${state.index + 1}`];
            api.setSectionProgress('comparison', state.finished ? count : state.index + Number(current?.correct === true), count);
        }

        function continueQuestion() {
            section.update(state => {
                state.index++;
                state.screen = state.index;
                state.furthestScreen = state.screen;
                state.finished = state.index === count;
            });
            render();
        }

        function questionConfig(index, readOnly) {
            const question = questions[index];
            return {
                questionType: question.type, input: 'choice', prompt: question.prompt,
                figure: host => window.Maths1to9ProbabilityTables.drawTable(host,
                    window.Maths1to9ProbabilityTables.tables[question.table]),
                options: window.Maths1to9LessonEngine.shuffle(question.options.map((label, option) => ({
                    label, correct: option === question.answer, feedback: question.feedback[option]
                })), window.Maths1to9LessonEngine.seededRandom(state.seed + index)),
                sectionId: 'comparison', questionId: `final-check-${index + 1}`,
                scored: true, readOnly, lockedReview: true,
                onFeedback: reportProgress, onContinue: continueQuestion
            };
        }

        function renderEnding() {
            const list = document.createElement('ul');
            for (const point of lesson.comparison.summary.points) {
                const item = document.createElement('li');
                item.textContent = point.text;
                list.append(item);
            }
            root.append(list);
            api.setSectionAction('comparison', {
                label: 'All lessons',
                async onClick() {
                    if (state.finished) api.completeLesson();
                    await window.Maths1to9Progress.saveCurrentLesson();
                    window.location.assign(new URL('../../', window.location.href).href);
                }
            });
        }

        function render() {
            root.replaceChildren();
            api.setSectionReset('comparison', null);
            if (state.screen === count) {
                const heading = document.createElement('h3');
                heading.dataset.screenHeading = '';
                heading.textContent = lesson.comparison.summary.title;
                root.append(heading);
            }
            api.setSectionBack('comparison', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.finished) sectionEvent('complete');
            if (state.screen === count && state.finished) {
                renderEnding();
            } else {
                const cardRoot = document.createElement('div');
                root.append(cardRoot);
                const readOnly = state.screen < state.index;
                api.createQuestion(cardRoot, questionConfig(state.screen, readOnly));
                if (readOnly) api.setSectionAction('comparison', {
                    label: 'Next', onClick: () => showScreen(state.screen + 1)
                });
            }
            syncHash();
        }

        questions.forEach((question, index) => {
            api.registerHashRoute(`check-${index + 1}`, () => {
                if (!api.goToSection('comparison', { moveFocus: false })) {
                    document.dispatchEvent(new CustomEvent('maths1to9:section-change'));
                    return;
                }
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        document.addEventListener('maths1to9:comparison-view', () => {
            if (root.dataset.view === 'summary' && state.finished) showScreen(count);
        });
        reportProgress();
        render();
        const requested = questions.findIndex((question, index) => initialHash === `#check-${index + 1}`);
        if (initialHash === '#summary' && state.finished) {
            if (api.goToSection('comparison', { moveFocus: false })) showScreen(count);
        } else if (requested >= 0 && api.goToSection('comparison', { moveFocus: false })) {
            showScreen(Math.min(requested, state.furthestScreen));
        }
    }

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        mountPractice(api);
        mountCheck(document.getElementById(`${SLUG}-comparison`), event.detail.lesson);
    });
})();
