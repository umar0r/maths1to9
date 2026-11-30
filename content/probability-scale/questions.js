(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;

    function sectionEvent(name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId: 'comparison' }
        }));
    }

    function mountPractice() {
        const api = window.Maths1to9Lesson;
        return api.runQuestionSet('question-bank', {
            version: 1, count: api.getLesson().question_bank.session_length,
            practiseAgain: true, heading: 'Your practice results',
            pick: window.ProbabilityScale.pick,
            question: window.ProbabilityScale.generate,
            upgrade: () => null
        });
    }

    async function mountCheck(root, lesson) {
        // Stage 4
    }

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        mountPractice();
    });
})();
