(() => {
    'use strict';

    // Practice and Check are placeholders until their authorised stages.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'mutually-exclusive-and-exhaustive-events') return;
        const api = window.Maths1to9Lesson;
        ['question-bank', 'comparison'].forEach(sectionId => {
            api.gateSection(sectionId);
            api.setSectionReset(sectionId, null);
            api.setSectionBack(sectionId, null);
            api.setSectionAction(sectionId, { label: 'Continue', disabled: true, onClick() {} });
        });
    });
})();
