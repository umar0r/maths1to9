(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    const initialHash = window.location.hash;
    const {
        MEMBERS,
        drawDice,
        drawCards,
        drawSpinWheel,
        drawChest,
        drawMemberCards
    } = window.TheoreticalProbability;

    const TYPES = ['dice', 'cards', 'repeat-cards', 'spin-wheel', 'chest', 'kpop', 'fair-or-not'];
    const CHOICE_TYPES = ['spin-wheel', 'chest', 'fair-or-not'];
    const WHEEL_COLOURS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange', 'teal', 'pink', 'grey'];
    const GEM_COLOURS = ['gold', 'silver', 'bronze', 'purple', 'orange', 'white'];
    const FAIR_RIGHT = [
        'P(a 4) on a normal dice',
        'P(heads) on a coin',
        'P(blue) on a spin wheel with equal slices'
    ];
    const FAIR_WRONG = [
        'P(a win) for a football team',
        'P(red) on a spin wheel where red is a thin slice',
        'P(it rains tomorrow)',
        'P(a goal from a penalty)'
    ];
    // Used only if 300 shuffles in a row break a rule, which they never do.
    const FALLBACK_ORDER = ['dice', 'spin-wheel', 'cards', 'chest', 'repeat-cards', 'fair-or-not', 'kpop', 'dice', 'cards', 'kpop'];

    function engine() {
        return window.Maths1to9LessonEngine;
    }

    function gcd(a, b) {
        return b === 0 ? a : gcd(b, a % b);
    }

    // Fractions stay flat text in Practice: the shared card draws option
    // labels and feedback as text. Learn and Try it draw them stacked.
    function simplest(top, bottom) {
        if (top === 0) return '0';
        const factor = gcd(top, bottom);
        const up = top / factor;
        const down = bottom / factor;
        return down === 1 ? String(up) : `${up}/${down}`;
    }

    function fractionFeedback(label, top, bottom) {
        const line = `Yes. ${label} = ${top}/${bottom}`;
        if (top === 0) return `${line}.`;
        return gcd(top, bottom) > 1
            ? `${line}, which is the same as ${simplest(top, bottom)}.`
            : `${line}.`;
    }

    function valueOf(label) {
        const [top, bottom] = label.split('/').map(Number);
        return top / bottom;
    }

    // Four different fractions, or null when two of them come out the same.
    function shareOptions(count, total) {
        const labels = [`${count}/${total}`, `${count}/${total - count}`, `${total - count}/${total}`, '1/3'];
        return new Set(labels.map(valueOf)).size === 4 ? labels : null;
    }

    function shuffleOptions(labels, correct, feedback, random) {
        const options = labels.map(label => ({ label, correct: label === correct, feedback: feedback[label] }));
        return engine().shuffle(options, random);
    }

    function diceQuestion(random) {
        const { randomInt } = engine();
        const kinds = ['number', 'even', 'odd', 'multiple', 'greater', 'less', 'seven'];
        const kind = kinds[randomInt(0, kinds.length - 1, random)];
        let thing;
        let count;
        let boundary = null;
        if (kind === 'number') {
            thing = `a ${randomInt(1, 6, random)}`;
            count = 1;
        } else if (kind === 'even') {
            thing = 'even';
            count = 3;
        } else if (kind === 'odd') {
            thing = 'odd';
            count = 3;
        } else if (kind === 'multiple') {
            thing = 'multiple of 3';
            count = 2;
        } else if (kind === 'greater') {
            const n = randomInt(1, 5, random);
            thing = `greater than ${n}`;
            count = 6 - n;
            boundary = { word: 'Greater', n };
        } else if (kind === 'less') {
            const n = randomInt(2, 6, random);
            thing = `less than ${n}`;
            count = n - 1;
            boundary = { word: 'Less', n };
        } else {
            thing = '7';
            count = 0;
        }
        const total = 6;
        const rules = [];
        if (kind !== 'seven') {
            rules.push({
                value: String(count),
                feedback: `Write it over ${total}, because a dice has ${total} outcomes.`
            });
        }
        if (boundary) {
            rules.push({
                value: `${count + 1}/${total}`,
                feedback: `${boundary.word} than ${boundary.n} doesn't include ${boundary.n}.`
            });
        }
        return {
            questionType: 'dice',
            input: 'number',
            fractions: true,
            prompt: `You roll a normal dice. What is P(${thing})?`,
            answer: `${count}/${total}`,
            feedback: kind === 'seven' ? 'Yes. P(7) = 0.' : fractionFeedback(`P(${thing})`, count, total),
            rules,
            fallback: kind === 'seven'
                ? 'A dice only has 1 to 6, so a 7 is impossible. The probability is 0.'
                : 'Count the faces that fit, then put that over 6.',
            figure: host => drawDice(host, { label: 'Six dice faces, 1 to 6.' })
        };
    }

    function cardsQuestion(random) {
        const { randomInt } = engine();
        const total = randomInt(8, 12, random);
        const kinds = ['even', 'odd', 'number', 'less', 'greater', 'multiple'];
        const kind = kinds[randomInt(0, kinds.length - 1, random)];
        let thing;
        let count;
        let boundary = null;
        if (kind === 'even') {
            thing = 'even';
            count = Math.floor(total / 2);
        } else if (kind === 'odd') {
            thing = 'odd';
            count = total - Math.floor(total / 2);
        } else if (kind === 'number') {
            thing = `a ${randomInt(1, total, random)}`;
            count = 1;
        } else if (kind === 'less') {
            const n = randomInt(2, total, random);
            thing = `less than ${n}`;
            count = n - 1;
            boundary = { word: 'Less', n };
        } else if (kind === 'greater') {
            const n = randomInt(1, total - 1, random);
            thing = `greater than ${n}`;
            count = total - n;
            boundary = { word: 'Greater', n };
        } else {
            thing = 'multiple of 5';
            count = Math.floor(total / 5);
        }
        const numbers = Array.from({ length: total }, (_, index) => index + 1);
        const rules = [
            {
                value: String(count),
                feedback: `Write it over ${total}, because there are ${total} cards.`
            }
        ];
        if (boundary) {
            rules.push({
                value: `${count + 1}/${total}`,
                feedback: `${boundary.word} than ${boundary.n} doesn't include ${boundary.n}.`
            });
        }
        return {
            questionType: 'cards',
            input: 'number',
            fractions: true,
            prompt: `One card is picked at random. What is P(${thing})?`,
            answer: `${count}/${total}`,
            feedback: fractionFeedback(`P(${thing})`, count, total),
            rules,
            fallback: `Count the cards that fit, then put that over ${total}.`,
            figure: host => drawCards(host, {
                numbers,
                label: `Cards numbered 1 to ${total}.`
            })
        };
    }

    function repeatCardsQuestion(random) {
        const { randomInt, shuffle } = engine();
        const total = randomInt(6, 8, random);
        const pairs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random).slice(0, 2);
        const numbers = [...pairs, ...pairs];
        const others = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(value => !pairs.includes(value));
        while (numbers.length < total) {
            numbers.push(others[randomInt(0, others.length - 1, random)]);
        }
        shuffle(numbers, random);
        const distinct = [...new Set(numbers)];
        const same = randomInt(0, 1, random) === 0;
        let n;
        let thing;
        let count;
        let rules;
        if (same) {
            n = pairs[randomInt(0, 1, random)];
            thing = String(n);
            count = numbers.filter(value => value === n).length;
            rules = [
                {
                    value: `1/${total}`,
                    feedback: 'Two cards show the same number. Count them both.'
                },
                {
                    value: `${count}/${distinct.length}`,
                    feedback: `The bottom is the number of cards, ${total}.`
                }
            ];
        } else {
            const sorted = [...numbers].sort((a, b) => a - b);
            n = randomInt(sorted[0], sorted[sorted.length - 1] - 1, random);
            thing = `greater than ${n}`;
            count = numbers.filter(value => value > n).length;
            rules = [
                {
                    value: `${distinct.filter(value => value > n).length}/${distinct.length}`,
                    feedback: 'Two cards show the same number. Count them both.'
                },
                {
                    value: `${count}/${distinct.length}`,
                    feedback: `The bottom is the number of cards, ${total}.`
                }
            ];
            if (count < total) {
                rules.push({
                    value: `${count + 1}/${total}`,
                    feedback: `Greater than ${n} doesn't include ${n}.`
                });
            }
        }
        return {
            questionType: 'repeat-cards',
            input: 'number',
            fractions: true,
            prompt: `One card is picked at random. What is P(${thing})?`,
            answer: `${count}/${total}`,
            feedback: fractionFeedback(`P(${thing})`, count, total),
            rules,
            numbers,
            fallback: `Count every card that fits, then put that over ${total}.`,
            figure: host => drawCards(host, {
                numbers,
                label: `Cards showing ${numbers.join(', ')}.`
            })
        };
    }

    function wheelQuestion(random) {
        const { randomInt, shuffle } = engine();
        const colours = shuffle(WHEEL_COLOURS, random);
        let counted = null;
        for (let attempt = 0; attempt < 80 && !counted; attempt++) {
            const total = randomInt(0, 1, random) === 0 ? 8 : 10;
            /* Fewer than half the slices, so "over the other colours" is below 1. */
            const first = randomInt(1, total / 2 - 1, random);
            const second = randomInt(1, total - first - 1, random);
            const third = total - first - second;
            const labels = shareOptions(first, total);
            if (labels) counted = { total, first, second, third, labels };
        }
        if (!counted) counted = { total: 8, first: 3, second: 3, third: 2, labels: ['3/8', '3/5', '5/8', '1/3'] };
        const { total, first, second, third, labels } = counted;
        const colour = colours[0];
        const right = labels[0];
        const feedback = {
            [labels[0]]: `Yes. ${first} of the ${total} slices are ${colour}.`,
            [labels[1]]: 'The bottom is the total number of slices, not just the other colours.',
            [labels[2]]: `That's the probability of not ${colour}.`,
            [labels[3]]: "There are three colours, but they don't have the same number of slices."
        };
        const slices = [
            ...Array.from({ length: first }, () => ({ colour })),
            ...Array.from({ length: second }, () => ({ colour: colours[1] })),
            ...Array.from({ length: third }, () => ({ colour: colours[2] }))
        ];
        return {
            questionType: 'spin-wheel',
            input: 'choice',
            prompt: `What is P(${colour})?`,
            options: shuffleOptions(labels, right, feedback, random),
            figure: host => drawSpinWheel(host, {
                slices,
                label: `A spin wheel with ${total} equal slices: ${first} ${colour}, ` +
                    `${second} ${colours[1]}, ${third} ${colours[2]}.`
            })
        };
    }

    function chestQuestion(random) {
        const { randomInt, shuffle } = engine();
        const colours = shuffle(GEM_COLOURS, random);
        let counted = null;
        for (let attempt = 0; attempt < 80 && !counted; attempt++) {
            const second = randomInt(2, 9, random);
            const third = randomInt(2, 9, random);
            /* Fewer than half the gems, so "over the other colours" is below 1. */
            const first = randomInt(2, Math.min(9, second + third - 1), random);
            const total = first + second + third;
            const labels = shareOptions(first, total);
            if (labels) counted = { total, first, second, third, labels };
        }
        if (!counted) counted = { total: 15, first: 4, second: 6, third: 5, labels: ['4/15', '4/11', '11/15', '1/3'] };
        const { total, first, second, third, labels } = counted;
        const colour = colours[0];
        const feedback = {
            [labels[0]]: `Yes. ${first} of the ${total} gems are ${colour}.`,
            [labels[1]]: 'The bottom is the total number of gems, not just the other colours.',
            [labels[2]]: `That's the probability of not ${colour}.`,
            [labels[3]]: "There are three colours, but they don't have the same number of gems."
        };
        return {
            questionType: 'chest',
            input: 'choice',
            prompt: `A game's chest has ${first} ${colour}, ${second} ${colours[1]} and ${third} ${colours[2]} gems. You get one gem at random. What is P(${colour})?`,
            options: shuffleOptions(labels, labels[0], feedback, random),
            figure: host => drawChest(host, {
                groups: [
                    { colour, count: first },
                    { colour: colours[1], count: second },
                    { colour: colours[2], count: third }
                ],
                label: `Chest gems: ${first} ${colour}, ${second} ${colours[1]}, ${third} ${colours[2]}.`
            })
        };
    }

    function kpopQuestion(random) {
        const { randomInt, shuffle } = engine();
        const dropped = randomInt(0, 2, random);
        let group = [...MEMBERS];
        const removable = shuffle(MEMBERS.filter(member =>
            MEMBERS.filter(other => other.job === member.job).length > 1), random);
        let removed = 0;
        for (const member of removable) {
            if (removed === dropped) break;
            const sameJob = group.filter(other => other.job === member.job).length;
            if (sameJob < 2) continue;
            group = group.filter(other => other !== member);
            removed++;
        }
        const job = shuffle(['sings', 'raps', 'dances'], random)[0];
        const count = group.filter(member => member.job === job).length;
        const total = group.length;
        return {
            questionType: 'kpop',
            input: 'number',
            fractions: true,
            prompt: `One member is picked at random. What is P(${job})?`,
            answer: `${count}/${total}`,
            feedback: fractionFeedback(`P(${job})`, count, total),
            rules: [{
                value: `${count}/${total - count}`,
                feedback: `The bottom is the number of members, ${total}.`
            }],
            fallback: `Count the members with that job, then put it over ${total}.`,
            figure: host => drawMemberCards(host, {
                members: group,
                label: `Group members: ${group.map(member => `${member.name} ${member.job}`).join(', ')}.`
            })
        };
    }

    function fairOrNotQuestion(random) {
        const { shuffle } = engine();
        const right = shuffle(FAIR_RIGHT, random)[0];
        const wrong = shuffle(FAIR_WRONG, random).slice(0, 3);
        const options = [
            { label: right, correct: true, feedback: 'Yes. Every outcome is just as likely.' },
            ...wrong.map(label => ({
                label,
                correct: false,
                feedback: "The outcomes here aren't just as likely, so counting won't work."
            }))
        ];
        return {
            questionType: 'fair-or-not',
            input: 'choice',
            prompt: 'Which probability can you work out by counting?',
            options: shuffle(options, random)
        };
    }

    const BUILDERS = {
        dice: diceQuestion,
        cards: cardsQuestion,
        'repeat-cards': repeatCardsQuestion,
        'spin-wheel': wheelQuestion,
        chest: chestQuestion,
        kpop: kpopQuestion,
        'fair-or-not': fairOrNotQuestion
    };

    function build(type, random) {
        return BUILDERS[type](random);
    }

    // Never three of the same type in a row, never three choice questions in a row.
    function allowedOrder(order) {
        for (let index = 2; index < order.length; index++) {
            const triple = order.slice(index - 2, index + 1);
            if (triple[0] === triple[1] && triple[1] === triple[2]) return false;
            if (triple.every(type => CHOICE_TYPES.includes(type))) return false;
        }
        return true;
    }

    // Every type once, then the rest drawn at random, so all four typed kinds
    // always appear and at least four questions are typed.
    function pickItems(count, random) {
        const { randomInt, shuffle } = engine();
        const bag = TYPES.slice(0, Math.min(count, TYPES.length));
        while (bag.length < count) {
            bag.push(TYPES[randomInt(0, TYPES.length - 1, random)]);
        }
        for (let attempt = 0; attempt < 300; attempt++) {
            const order = shuffle(bag, random);
            if (allowedOrder(order)) {
                return order.map(type => ({ type, seed: randomInt(0, 4294967295, random) }));
            }
        }
        return FALLBACK_ORDER.slice(0, count)
            .map(type => ({ type, seed: randomInt(0, 4294967295, random) }));
    }

    function mountPractice() {
        const api = window.Maths1to9Lesson;
        const count = api.getLesson().question_bank.session_length;
        return api.runQuestionSet('question-bank', {
            version: 1,
            count,
            practiseAgain: true,
            heading: 'Your practice results',
            upgrade: () => null,
            pick: random => pickItems(count, random),
            question: (item, random) => build(item.type, random)
        });
    }

    function sectionEvent(name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId: 'comparison' }
        }));
    }

    // Five choice questions, marked together at the end of each card
    // (lockedReview), then the summary of what the lesson taught.
    async function mountCheck(root, lesson) {
        const api = window.Maths1to9Lesson;
        const questions = lesson.comparison.questions;
        const count = questions.length;
        sectionEvent('gate');
        api.setSectionAction('comparison', { label: 'Check', disabled: true, onClick() {} });
        const section = await api.useSectionState('comparison', {
            version: 1,
            initial: () => ({ index: 0, screen: 0, furthestScreen: 0, finished: false, answers: {} }),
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
            section.update(saved => { saved.screen = screen; });
            render();
            const heading = root.querySelector('h3');
            if (heading) {
                heading.tabIndex = -1;
                heading.focus();
            }
        }

        function reportProgress() {
            const done = Object.values(state.answers).filter(answer => answer.correct).length;
            api.setSectionProgress('comparison', state.finished ? count : done, count);
        }

        function continueQuestion() {
            section.update(saved => {
                saved.index++;
                saved.screen = saved.index;
                saved.furthestScreen = saved.screen;
                saved.finished = saved.index === count;
            });
            render();
        }

        function questionConfig(index, readOnly) {
            const question = questions[index];
            const id = `final-check-${index + 1}`;
            return {
                input: 'choice',
                questionType: question.type,
                prompt: question.prompt,
                options: question.options,
                sectionId: 'comparison',
                questionId: id,
                scored: true,
                readOnly,
                lockedReview: true,
                onFeedback: outcome => {
                    section.update(saved => { saved.answers[id] = { correct: outcome.correct === true }; });
                    reportProgress();
                },
                onContinue: continueQuestion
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
                if (readOnly) {
                    api.setSectionAction('comparison', {
                        label: 'Next',
                        onClick: () => showScreen(state.screen + 1)
                    });
                }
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
        mountPractice();
        mountCheck(document.getElementById(`${SLUG}-comparison`), event.detail.lesson);
    });

    window.TheoreticalProbabilityQuestions = {
        TYPES,
        CHOICE_TYPES,
        build,
        pickItems,
        allowedOrder,
        simplest,
        fractionFeedback
    };
})();
