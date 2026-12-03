(() => {
    'use strict';

    const SLUG = 'mutually-exclusive-and-exhaustive-events';
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        const shared = window.Maths1to9LessonEngine;
        const H = window.MutuallyExclusiveEvents;
        api.runQuestionSet('question-bank', {
            version: 1, upgrade: () => null,
            count: api.getLesson().question_bank.session_length,
            practiseAgain: true, heading: 'Your practice results',
            pick: random => H.pickPractice(random, shared),
            question: (item, random) => H.practiceQuestion(H.practiceData(item, random, shared))
        });
        // Check is supplied in Stage 4.
        api.gateSection('comparison');
        api.setSectionReset('comparison', null);
        api.setSectionBack('comparison', null);
        api.setSectionAction('comparison', { label: 'Continue', disabled: true, onClick() {} });
    });
})();
