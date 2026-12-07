(() => {
    'use strict';

    function mountPractice(api) {
        const H = window.PossibilitySpaces;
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
        if (event.detail?.slug !== 'possibility-spaces') return;
        const api = window.Maths1to9Lesson;
        mountPractice(api);
        ['comparison'].forEach(sectionId => {
            api.gateSection(sectionId);
            const rootId = sectionId === 'question-bank' ? 'questions' : 'comparison';
            const root = document.getElementById(`possibility-spaces-${rootId}`);
            const text = document.createElement('p');
            text.textContent = 'Coming next.';
            root.append(text);
            api.setSectionReset(sectionId, null);
            api.setSectionAction(sectionId, { label: 'Continue', disabled: true, onClick() {} });
        });
    });
})();
