(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        node.className = className;
        return node;
    }

    // Stage 1 covers Learn. Practice and Check come in later stages; until then
    // each section holds one line so the lesson still walks from start to end.
    function placeholder(sectionId, rootId, text) {
        const root = document.getElementById(rootId);
        if (!root) return;
        const api = window.Maths1to9Lesson;
        root.append(element('p', text));
        api.setSectionAction(sectionId, {
            label: 'Continue',
            onClick: () => {
                api.completeSection(sectionId);
                api.continueSection();
            }
        });
    }

    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        placeholder('question-bank', `${SLUG}-questions`, 'The Practice questions come in a later stage.');
        placeholder('comparison', `${SLUG}-comparison`, 'The Check questions come in a later stage.');
    });
})();
