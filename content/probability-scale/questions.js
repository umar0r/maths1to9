(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    // Practice and Check are built in later stages.
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug !== SLUG) return;
        // placeholder
    });
})();
