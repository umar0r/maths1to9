(() => {
    'use strict';

    const SLUG = 'probability-from-two-way-tables';

    function mountPractice(api) {
        const H = window.Maths1to9TwoWayTables;
        const shared = window.Maths1to9LessonEngine;
        return api.runQuestionSet('question-bank', {
            version: 2,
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

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        mountPractice(api);
        // Check is built in Stage 4.
        api.gateSection('comparison');
        api.setSectionReset('comparison', null);
        api.setSectionBack('comparison', null);
        api.setSectionAction('comparison', { label: 'Continue', disabled: true, onClick() {} });
        const message = document.createElement('p');
        message.textContent = 'Check is not ready yet.';
        document.getElementById(`${SLUG}-comparison`).append(message);
    });
})();
