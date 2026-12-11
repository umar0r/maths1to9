(() => {
    'use strict';

    // Stages 3 and 4 supply these sections. No sample questions are shown.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== 'venn-diagrams') return;
        const api = window.Maths1to9Lesson;
        for (const [id, rootId, text] of [
            ['question-bank', 'venn-diagrams-questions', 'Practice is coming next.'],
            ['comparison', 'venn-diagrams-comparison', 'Check is coming next.']
        ]) {
            api.gateSection(id);
            document.getElementById(rootId).append(window.VennDiagrams.element('p', text));
            api.setSectionBack(id, null);
            api.setSectionReset(id, null);
            api.setSectionAction(id, { label: 'Check', disabled: true, onClick() {} });
        }
    });
})();
