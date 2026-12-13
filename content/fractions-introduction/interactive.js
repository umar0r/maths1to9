(() => {
    'use strict';

    const SLUG = 'fractions-introduction';
    const initialHash = window.location.hash;
    const H = window.FractionsIntroduction;
    const screens = [
        {
            "title": "A fraction is part of one whole that has been cut into equal parts.",
            "line": "This health bar is cut into 8 equal parts, and 3 of them are still full. So the player has 3/8 of their health left. We say it as 'three eighths'."
        },
        {
            "title": "Every part must be the same size.",
            "line": "Both squares are cut into 3 parts, with 1 part shaded. Only the right one shows 1/3, because its 3 parts are all the same size. In the left one, the parts are different sizes, so the shaded part isn't a third."
        },
        {
            "title": "In a fraction, the top number counts the parts you have and the bottom number counts the equal parts in the whole.",
            "line": "The top number is called the numerator. The bottom number is called the denominator."
        },
        {
            "title": "The shaded parts don't have to be next to each other.",
            "line": "This square is cut into 32 equal triangles, and 5 of them are shaded. They're spread out, but each one is still 1 of the 32 equal parts, so 5/32 of the square is shaded."
        },
        {
            "title": "A proper fraction is less than one whole, so its top number is smaller than its bottom number.",
            "line": "There are 3 slices left out of 4, so 3/4 of the pizza is left. That's less than a whole pizza."
        },
        {
            "title": "An improper fraction is one whole or more, so its top number is the same as its bottom number or bigger.",
            "line": "Each slice is a quarter of a pizza, and there are 7 slices, so that's 7/4 of a pizza. That's more than one whole pizza."
        },
        {
            "title": "A mixed number is a whole number and a fraction written together.",
            "line": "The 7 slices make 1 whole pizza and 3/4 of another, so we can also write it as 1 3/4. 7/4 and 1 3/4 are the same amount of pizza."
        },
        {
            "title": "To change an improper fraction into a mixed number, divide the top number by the bottom number.",
            "line": "4 slices make one pizza, and 11 ÷ 4 = 2 remainder 3. That's 2 whole pizzas with 3 slices left over, so 11/4 = 2 3/4. The bottom number stays 4, because the slices are still quarters."
        },
        {
            "title": "To change a mixed number into an improper fraction, times the whole number by the bottom number, then add the top number.",
            "line": "Each whole pizza has 4 slices, so 3 pizzas have 3 × 4 = 12 slices. Add the 1 extra slice to get 13, so 3 1/4 = 13/4. The bottom number stays 4."
        }
    ];

    function caption(host, text) {
        host.append(H.element('div', text, 'fi-caption'));
    }

    function drawScreen(root, index) {
        root.append(H.element('p', screens[index].line));
        const picture = H.element('div', '', 'fi-picture');
        root.append(picture);
        const dispose = [];
        if (index === 0 || index === 2) {
            H.healthBar(picture, { parts: 8, full: 3, label: index === 0 ? '3/8' : '' });
            if (index === 2) {
                const block = H.element('div', '', 'fi-annotation');
                const fraction = H.element('span', '', 'fi-fraction');
                const top = H.element('span', '3', 'fi-fraction__top');
                const bottom = H.element('span', '8');
                fraction.setAttribute('role', 'img');
                fraction.setAttribute('aria-label', '3/8');
                fraction.append(top, bottom);
                block.append(fraction);
                picture.append(block);
                dispose.push(H.arrowNote(block, top, '3 parts are full', 'top'));
                dispose.push(H.arrowNote(block, bottom, '8 equal parts in the whole bar', 'bottom'));
            }
        } else if (index === 1) {
            const pair = H.element('div', '', 'fi-square-pair');
            for (const [cut, text] of [['unequal', 'Not 1/3'], ['strips', '1/3']]) {
                const figure = H.element('figure');
                H.squareShape(figure, { cut, parts: 3, shaded: [0] });
                figure.append(H.element('figcaption', text));
                pair.append(figure);
            }
            picture.append(pair);
        } else if (index === 3) {
            // No two shaded triangles share an edge or a corner.
            H.squareShape(picture, { cut: 'triangles', parts: 32, shaded: [0, 6, 17, 22, 28] });
            caption(picture, '5/32');
        } else {
            const counts = [1, 2, 2, 3, 4];
            const slicesLeft = [3, 7, 7, 11, 13];
            const labels = index === 5 ? ['4/4 = 1', ''] : index === 6 ? ['1 whole pizza', '3/4'] : [];
            H.pizzas(picture, { slices: 4, count: counts[index - 4], left: slicesLeft[index - 4], labels });
            if (index === 4) caption(picture, '3/4');
            if (index === 5) caption(picture, '7/4');
            if (index === 6) caption(picture, '1 3/4');
            if (index === 7) {
                caption(picture, '11 ÷ 4 = 2 remainder 3');
                caption(picture, '11/4 = 2 3/4');
            }
            if (index === 8) {
                caption(picture, '3 × 4 + 1 = 13');
                caption(picture, '3 1/4 = 13/4');
            }
        }
        return () => dispose.forEach(cleanup => cleanup());
    }

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = H.element('article', '', 'fi-learn');
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 3,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;
        let dispose = () => {};

        function syncHash() {
            if (api.getCurrentSection().id === 'explanation') {
                api.setSlideHash(`learn-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(index) {
            section.update(saved => {
                saved.screen = index;
                saved.furthestScreen = Math.max(saved.furthestScreen, index);
            });
            render();
            root.querySelector('h3').focus();
        }

        function render() {
            dispose();
            root.replaceChildren();
            const heading = H.element('h3', screens[state.screen].title);
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            dispose = drawScreen(root, state.screen);
            // Still pictures have no pupil work to reset.
            api.setSectionReset('explanation', null);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === screens.length - 1) {
                section.update(saved => { saved.finished = true; });
                api.completeSection('explanation');
                api.setSectionAction('explanation', { label: 'Continue', onClick: () => api.continueSection() });
            } else {
                api.setSectionAction('explanation', { label: 'Next', onClick: () => showScreen(state.screen + 1) });
            }
            syncHash();
        }

        screens.forEach((screen, index) => api.registerHashRoute(`learn-${index + 1}`, () => {
            if (api.goToSection('explanation', { moveFocus: false }) === false) return false;
            showScreen(Math.min(index, state.furthestScreen));
        }));
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    // Later sections are intentionally left for the next review stages.
    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = root => {
        const api = window.Maths1to9Lesson;
        api.gateSection('interactive');
        root.replaceChildren(H.element('p', 'Loading…'));
        api.setSectionAction('interactive', { label: 'Check', disabled: true, onClick() {} });
    };
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
