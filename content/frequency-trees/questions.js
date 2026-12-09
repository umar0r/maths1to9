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

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        placeholder('question-bank', document.getElementById(`${SLUG}-questions`), 'Practice is coming later.');
        placeholder('comparison', document.getElementById(`${SLUG}-comparison`), 'Check is coming later.');
    });
})();
