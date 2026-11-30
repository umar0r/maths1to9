(() => {
    'use strict';

    const SLUG = 'probability-from-two-way-tables';
    const initialHash = window.location.hash;
    const { tables, fractionHtml, drawTable } = window.Maths1to9TwoWayTables;
    const screens = [
        {
            title: 'This is a two-way table. It counts pupils in two ways: by their year, and by how they play games.',
            table: 'games',
            notes: [
                { text: 'A row goes across.', target: { rowHeader: 0 }, side: 'left' },
                { text: 'A column goes down.', target: { colHeader: 1 }, side: 'top' },
                { text: '12 pupils in Year 11 play on a console.', target: { row: 1, col: 0 }, side: 'bottom' }
            ]
        },
        {
            title: 'The chance of picking a Year 10 pupil who plays on PC is how many there are, out of all the pupils in the table.',
            table: 'games', highlight: [{ row: 0, col: 1 }],
            line: 'All the pupils: 14 + 6 + 12 + 8 = 40.',
            sum: `P(Year 10 and PC) = ${fractionHtml(6, 40)}`
        },
        {
            title: 'If you want a whole row or column, add up its numbers first.',
            table: 'games', highlight: [{ col: 1 }],
            line: '6 + 8 = 14 pupils play on PC.',
            sum: `P(PC) = ${fractionHtml(14, 40)}`
        },
        {
            title: 'Some tables give you the totals. The number in the bottom right corner is the total for the whole table.',
            table: 'fans', highlight: [{ row: 2, col: 2 }, { row: 2, col: 1 }],
            notes: [{ text: 'This goes on the bottom of the fraction.', target: { row: 2, col: 2 }, side: 'bottom' }],
            sum: `P(child) = ${fractionHtml(18, 50)}`
        },
        {
            title: 'If the question asks for the simplest form, divide the top and bottom by the same number.',
            line: "3 and 20 can't both be divided by anything else, so",
            simplest: true
        }
    ];

    async function mountLearn() {
        const api = window.Maths1to9Lesson;
        const root = document.createElement('article');
        root.className = 'prob-learn';
        document.getElementById('lesson-section-explanation').append(root);
        api.gateSection('explanation');
        const section = await api.useSectionState('learn', {
            version: 2,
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
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.textContent = screen.title;
            heading.dataset.screenHeading = '';
            heading.tabIndex = -1;
            root.append(heading);
            if (screen.table) {
                const view = drawTable(root, tables[screen.table], screen);
                dispose = () => view.destroy();
            }
            if (screen.simplest) {
                const picture = document.createElement('div');
                picture.className = 'prob-simplify';
                picture.innerHTML = `${fractionHtml(6, 40)}<span class="prob-divide-arrow">` +
                    '<span>÷ 2</span><span aria-hidden="true">⟶</span><span>÷ 2</span></span>' + fractionHtml(3, 20);
                root.append(picture);
            }
            if (screen.line) {
                const line = document.createElement('p');
                if (screen.simplest) line.innerHTML = `${screen.line} ${fractionHtml(3, 20)} is the simplest form.`;
                else line.textContent = screen.line;
                root.append(line);
            }
            if (screen.sum) {
                const sum = document.createElement('p');
                sum.className = 'prob-sum';
                sum.innerHTML = screen.sum;
                root.append(sum);
            }
            // These still pictures have no pupil work to reset.
            api.setSectionReset('explanation', null);
            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);
            if (state.screen === screens.length - 1) {
                section.update(saved => { saved.finished = true; });
                api.completeSection('explanation');
                api.setSectionAction('explanation', { label: 'Continue', onClick: () => api.continueSection() });
            } else api.setSectionAction('explanation', {
                label: 'Next', onClick: () => showScreen(state.screen + 1)
            });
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

    // Stage 1 leaves the later sections gated until their content is built.
    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = root => {
        const api = window.Maths1to9Lesson;
        api.gateSection('interactive');
        const message = document.createElement('p');
        message.textContent = 'Try it is not ready yet.';
        root.append(message);
        api.setSectionReset('interactive', null);
        api.setSectionBack('interactive', null);
        api.setSectionAction('interactive', { label: 'Continue', disabled: true, onClick() {} });
    };
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
