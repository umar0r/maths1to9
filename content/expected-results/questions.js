(() => {
    'use strict';

    const SLUG = 'expected-results';

    function mountPractice(api) {
        const H = window.ExpectedOutcomes;
        const shared = window.Maths1to9LessonEngine;
        return api.runQuestionSet('question-bank', {
            version: 2,
            upgrade: () => null,
            count: api.getLesson().question_bank.session_length,
            practiseAgain: true,
            heading: 'Your practice results',
            pick: random => H.pickPractice(random, shared),
            question: (item, random) => H.practiceQuestion(H.practiceData(item, random, shared))
        });
    }

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        mountPractice(api);
        // Check is built in Stage 4.
        document.getElementById(`${SLUG}-comparison`).append(
            window.ExpectedOutcomes.element('p', 'Check will be added in a later stage.')
        );
        api.gateSection('comparison');
        api.setSectionAction('comparison', { label: 'Continue', disabled: true, onClick() {} });
        api.setSectionBack('comparison', null);
        api.setSectionReset('comparison', null);
    });
})();
