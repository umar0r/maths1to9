(() => {
    'use strict';

    const SLUG = 'expected-results';
    // Gated placeholders only. Practice and Check are built in later stages.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        const api = window.Maths1to9Lesson;
        for (const [id, rootId, name] of [
            ['question-bank', `${SLUG}-questions`, 'Practice'],
            ['comparison', `${SLUG}-comparison`, 'Check']
        ]) {
            document.getElementById(rootId).append(window.ExpectedOutcomes.element('p', `${name} will be added in a later stage.`));
            api.gateSection(id);
            api.setSectionAction(id, { label: 'Continue', disabled: true, onClick() {} });
            api.setSectionBack(id, null);
            api.setSectionReset(id, null);
        }
    });
})();
