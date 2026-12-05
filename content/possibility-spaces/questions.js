(() => {
    'use strict';

    // These sections remain gated until their own approved build stages.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'possibility-spaces') return;
        const api = window.Maths1to9Lesson;
        ['question-bank', 'comparison'].forEach(sectionId => {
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
