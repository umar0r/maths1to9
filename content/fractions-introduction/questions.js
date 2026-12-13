(() => {
    'use strict';

    // Practice and Check are added in their own review stages.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'fractions-introduction') return;
        const api = window.Maths1to9Lesson;
        for (const [id, suffix] of [['question-bank', 'questions'], ['comparison', 'comparison']]) {
            api.gateSection(id);
            const root = document.getElementById(`fractions-introduction-${suffix}`);
            root.replaceChildren(window.FractionsIntroduction.element('p', 'Loading…'));
            api.setSectionAction(id, { label: 'Check', disabled: true, onClick() {} });
        }
    });
})();
