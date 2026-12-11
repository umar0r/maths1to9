(() => {
    'use strict';

    function mountPractice(api) {
        const H = window.VennDiagrams;
        const shared = window.Maths1to9LessonEngine;
        return api.runQuestionSet('question-bank', {
            version: 1,
            upgrade: () => null,
            count: api.getLesson().question_bank.session_length,
            practiseAgain: true,
            heading: 'Your practice results',
            pick: random => H.pickPractice(random, shared),
            question: (item, random) => H.practiceQuestion(H.practiceData(item, random, shared))
        });
    }

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'venn-diagrams') return;
        const api = window.Maths1to9Lesson;
        // Stage 4 supplies Check. Keep its placeholder gated meanwhile.
        api.gateSection('comparison');
        document.getElementById('venn-diagrams-comparison').append(window.VennDiagrams.element('p', 'Check is coming next.'));
        api.setSectionBack('comparison', null);
        api.setSectionReset('comparison', null);
        api.setSectionAction('comparison', { label: 'Check', disabled: true, onClick() {} });
        mountPractice(api);
    });
})();
