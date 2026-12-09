(() => {
    'use strict';

    const SLUG = 'frequency-trees';
    const initialHash = window.location.hash;
    const H = window.FrequencyTrees;
    let dispose = () => {};

    const screens = [
        {
            title: 'A frequency tree splits a group into smaller groups and shows how many are in each.',
            line: 'These are the 40 pupils from the table. Each box shows how many pupils, not a probability.'
        },
        {
            title: 'The numbers on each split add up to the number they came from.',
            line: 'In Year 10, 14 play on a console and 6 play on PC. 14 + 6 = 20.',
            note: { text: '14 + 6 = 20', target: 'year-10', side: 'top' }
        },
        {
            title: 'To fill a gap, take away.',
            line: '20 pupils are in Year 11 and 12 play on a console, so 20 − 12 = 8 play on PC.',
            note: { text: '20 − 12 = 8', target: 'year-11-pc', side: 'bottom' }
        },
        {
            title: 'The chance of picking a pupil who plays on PC is the PC pupils out of all 40.',
            line: '6 + 8 = 14, so P(PC) = ', fraction: [14, 40],
            ring: ['pupils', 'year-10-pc', 'year-11-pc']
        },
        {
            title: 'If you only pick from Year 10, the bottom number is 20, not 40.',
            line: "6 of the 20 Year 10 pupils play on PC, so it's ", fraction: [6, 20],
            shade: 'year-10'
        }
    ];

    function drawScreen(root, screen) {
        const line = H.element('p', screen.line);
        if (screen.fraction) {
            const fraction = H.element('span');
            fraction.innerHTML = H.fractionHtml(...screen.fraction);
            line.append(fraction, document.createTextNode('.'));
        }
        root.append(line);
        const picture = H.element('div', '', 'freq-tree-picture');
        root.append(picture);
        const view = H.drawFreqTree(picture, H.pupilTree(), { ring: screen.ring, shade: screen.shade });
        const disposeNote = screen.note
            ? H.treeNote(picture, view, screen.note.text, screen.note.target, screen.note.side)
            : () => {};
        return () => { disposeNote(); view.dispose(); };
    }

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'freq-tree-learn';
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 1,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;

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
            dispose = () => {};
            root.replaceChildren();
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = screen.title;
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            dispose = drawScreen(root, screen) || (() => {});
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

        screens.forEach((screen, index) => {
            api.registerHashRoute(`learn-${index + 1}`, () => {
                if (api.goToSection('explanation', { moveFocus: false }) === false) return false;
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    function mountTryIt(root) {
        const api = window.Maths1to9Lesson;
        root.append(H.element('h3', 'Try it is coming later.'));
        api.gateSection('interactive');
        api.setSectionReset('interactive', null);
        api.setSectionBack('interactive', null);
        api.setSectionAction('interactive', { label: 'Check', disabled: true, onClick() {} });
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
