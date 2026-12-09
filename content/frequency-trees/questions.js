(() => {
    'use strict';

    const SLUG = 'frequency-trees';

    function placeholder(sectionId, root, text) {
        const api = window.Maths1to9Lesson;
        root.replaceChildren(window.FrequencyTrees.element('h3', text));
        api.gateSection(sectionId);
        api.setSectionReset(sectionId, null);
        api.setSectionBack(sectionId, null);
        api.setSectionAction(sectionId, { label: 'Check', disabled: true, onClick() {} });
    }

    function mountPractice(api) {
        const H = window.FrequencyTrees;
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
        if (event.detail?.slug !== SLUG) return;
        mountPractice(window.Maths1to9Lesson);
        placeholder('comparison', document.getElementById(`${SLUG}-comparison`), 'Check is coming later.');
    });
})();
