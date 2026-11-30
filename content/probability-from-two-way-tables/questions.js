(() => {
    'use strict';

    const SLUG = 'probability-from-two-way-tables';

    // Practice and Check are added in Stages 3 and 4.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        ['question-bank', 'comparison'].forEach(sectionId => {
            api.gateSection(sectionId);
            api.setSectionReset(sectionId, null);
            api.setSectionBack(sectionId, null);
            api.setSectionAction(sectionId, { label: 'Continue', disabled: true, onClick() {} });
            const root = document.getElementById(`${SLUG}-${sectionId === 'question-bank' ? 'questions' : 'comparison'}`);
            const message = document.createElement('p');
            message.textContent = `${sectionId === 'question-bank' ? 'Practice' : 'Check'} is not ready yet.`;
            root.append(message);
        });
    });
})();
