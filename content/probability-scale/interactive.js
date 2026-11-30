(() => {
    'use strict';

    const SLUG = document.body.dataset.lessonId;
    const initialHash = window.location.hash;
    const P = window.ProbabilityScale;

    const screens = [
        {
            title: 'Probability tells you how likely something is to happen. It\'s a number from 0 to 1.',
            draw(host) {
                P.drawScale(host, { steps: 4, labels: 'fractions', words: true });
            },
            lines: []
        },
        {
            title: 'Anything less than an even chance is unlikely. Anything more is likely.',
            draw(host) {
                P.drawScale(host, { steps: 4, labels: 'fractions', words: true, stretches: true });
            },
            lines: []
        },
        {
            title: 'Put something on the scale by how likely it is.',
            draw(host) {
                P.drawScale(host, {
                    steps: 4, labels: 'fractions', words: true,
                    dots: [
                        { value: 0, label: 'A' },
                        { value: 0.5, label: 'B' },
                        { value: 0.75, label: 'C' }
                    ]
                });
            },
            lines: [
                'A: You roll a 7 on a normal dice.',
                'B: A coin lands on heads.',
                'C: A game\'s spin wheel lands on gold. 6 of its 8 equal slices are gold.'
            ]
        },
        {
            title: 'You can write a probability as a fraction, a decimal or a percentage.',
            draw(host) {
                P.drawScale(host, { steps: 4, labels: ['fractions', 'decimals', 'percentages'] });
            },
            lines: [
                'A probability is never more than 1. That\'s why 100% is fine, but 100 is wrong.'
            ]
        },
        {
            title: 'To read a point on the scale, count the steps from 0.',
            draw(host) {
                const axisY = 18;
                const span = 600;
                const margin = 30;
                const stepX = span / 10;
                P.drawScale(host, {
                    steps: 10, labels: 'ends',
                    dots: [{ value: 0.3, label: 'A' }],
                    notes: [
                        { text: 'Each step is 0.1.', targetX: margin + stepX / 2, targetY: axisY, labelX: margin + stepX + 10, labelY: axisY - 30 },
                        { text: '3 steps, so A is 0.3.', targetX: margin + 3 * stepX, targetY: axisY, labelX: margin + 4 * stepX, labelY: axisY - 30 }
                    ]
                });
            },
            lines: []
        },
        {
            title: 'To put probabilities in order, change them all to decimals first.',
            draw(host) {
                const table = document.createElement('table');
                table.className = 'prob-order-table';
                const thead = document.createElement('thead');
                const hr = document.createElement('tr');
                const h1 = document.createElement('th');
                h1.textContent = 'Probability';
                const h2 = document.createElement('th');
                h2.textContent = 'As a decimal';
                hr.append(h1, h2);
                thead.append(hr);
                table.append(thead);
                const tbody = document.createElement('tbody');
                const rows = [
                    ['67.2%', '0.672'],
                    ['0.675', '0.675'],
                    ['2/3', '0.666…']
                ];
                rows.forEach(([p, d]) => {
                    const tr = document.createElement('tr');
                    const c1 = document.createElement('td');
                    if (p === '2/3') c1.innerHTML = P.fractionHtml(2, 3);
                    else c1.textContent = p;
                    const c2 = document.createElement('td');
                    c2.textContent = d;
                    tr.append(c1, c2);
                    tbody.append(tr);
                });
                table.append(tbody);
                host.append(table);
                const note = document.createElement('p');
                note.className = 'prob-note-small';
                note.textContent = '2 ÷ 3';
                // place under the 2/3 row's decimal? keep simple: under table
                host.append(note);
            },
            lines: [
                'Least likely to most likely: ' // handled separately
            ],
            extra(host) {
                const p = document.createElement('p');
                p.className = 'prob-bold-line';
                p.innerHTML = 'Least likely to most likely: ' + P.fractionHtml(2, 3) + ', 67.2%, 0.675';
                host.append(p);
            }
        }
    ];

    function sectionEvent(sectionId, name) {
        document.dispatchEvent(new CustomEvent(`maths1to9:section-${name}`, {
            detail: { sectionId }
        }));
    }

    async function mountLearn() {
        const root = document.createElement('article');
        root.className = 'prob-learn';
        document.getElementById('lesson-section-explanation').append(root);
        const api = window.Maths1to9Lesson;
        sectionEvent('explanation', 'gate');
        const section = await api.useSectionState('learn', {
            version: 1,
            initial: () => ({ screen: 0, furthestScreen: 0, finished: false }),
            upgrade: () => null
        });
        const state = section.state;
        section.save();

        function syncHash() {
            if (api.getCurrentSection().id === 'explanation') {
                api.setSlideHash(`learn-${state.screen + 1}`, { replace: true });
            }
        }

        function showScreen(screen) {
            section.update(s => {
                s.screen = screen;
                s.furthestScreen = Math.max(s.furthestScreen, screen);
                if (screen === screens.length - 1) s.finished = true;
            });
            render();
            const heading = root.querySelector('h3');
            if (heading) { heading.tabIndex = -1; heading.focus(); }
        }

        function render() {
            root.replaceChildren();
            const screen = screens[state.screen];
            const heading = document.createElement('h3');
            heading.dataset.screenHeading = '';
            heading.textContent = screen.title;
            root.append(heading);

            const pictureHost = document.createElement('div');
            pictureHost.className = 'prob-picture';
            screen.draw(pictureHost);
            root.append(pictureHost);

            if (screen.lines && screen.lines.length) {
                screen.lines.forEach(line => {
                    const p = document.createElement('p');
                    p.textContent = line;
                    root.append(p);
                });
            }
            if (typeof screen.extra === 'function') screen.extra(root);

            api.setSectionBack('explanation', state.screen > 0 ? {
                onClick: () => showScreen(state.screen - 1)
            } : null);

            if (state.finished) sectionEvent('explanation', 'complete');
            if (state.screen === screens.length - 1) {
                api.clearSectionAction('explanation');
            } else {
                api.setSectionAction('explanation', {
                    label: 'Next',
                    onClick: () => showScreen(state.screen + 1)
                });
            }
            syncHash();
        }

        screens.forEach((screen, index) => {
            api.registerHashRoute(`learn-${index + 1}`, () => {
                api.goToSection('explanation', { moveFocus: false });
                showScreen(Math.min(index, state.furthestScreen));
            });
        });
        document.addEventListener('maths1to9:section-change', () => queueMicrotask(syncHash));
        const requested = screens.findIndex((screen, index) => initialHash === `#learn-${index + 1}`);
        if (requested >= 0) showScreen(Math.min(requested, state.furthestScreen));
        else render();
    }

    async function mountTryIt(root) {
        // Placeholder for Stage 2.
        const api = window.Maths1to9Lesson;
        const heading = document.createElement('h3');
        heading.dataset.screenHeading = '';
        heading.textContent = 'Try it coming soon';
        root.append(heading);
    }

    window.Maths1to9Interactives ??= {};
    window.Maths1to9Interactives[SLUG] = mountTryIt;
    document.addEventListener('maths1to9:lesson-rendered', event => {
        if (event.detail?.slug === SLUG) mountLearn();
    });
})();
