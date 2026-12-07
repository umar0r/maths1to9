(() => {
    'use strict';

    // These sections stay gated until their build stages are ready.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'relative-frequency') return;
        const api = window.Maths1to9Lesson;
        const H = window.RelativeFrequency;
        const shared = window.Maths1to9LessonEngine;
        api.runQuestionSet('question-bank', {
            version: 1, upgrade: () => null,
            count: api.getLesson().question_bank.session_length,
            practiseAgain: true, heading: 'Your practice results',
            pick: random => H.pickPractice(random, shared),
            question: (item, random) => H.practiceQuestion(H.practiceData(item, random, shared))
        });
        ['comparison'].forEach(id => {
            api.gateSection(id);
            const root = document.getElementById(`lesson-section-${id}`);
            root.append(window.RelativeFrequency.element('p', id === 'comparison'
                ? 'Check is coming later.' : 'Practice is coming later.'));
            api.setSectionAction(id, { label: 'Continue', disabled: true, onClick() {} });
        });
    });
})();
