(() => {
    'use strict';

    const E = window.Maths1to9LessonEngine;

    function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }

    function fractionHtml(top, bottom) {
        return `<span class="prob-frac" role="img" aria-label="${top} out of ${bottom}">` +
            `<span class="prob-frac-top">${top}</span>` +
            `<span class="prob-frac-bottom">${bottom}</span></span>`;
    }

    function reduce(n, d) {
        const g = gcd(n, d);
        return { top: n / g, bottom: d / g };
    }

    function formatLabel(kind, i, steps) {
        const v = i / steps;
        if (kind === 'fractions') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            const r = reduce(i, steps);
            return `${r.top}/${r.bottom}`;
        }
        if (kind === 'decimals') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            let s = v.toFixed(4);
            s = s.replace(/0+$/, '').replace(/\.$/, '');
            if (s === '' || s === '-0') s = '0';
            return s;
        }
        if (kind === 'percentages') {
            return `${Math.round(v * 100)}%`;
        }
        if (kind === 'ends') {
            if (i === 0) return '0';
            if (i === steps) return '1';
            return '';
        }
        return '';
    }

    function makeRow(container, className) {
        const row = document.createElement('div');
        row.className = className;
        container.append(row);
        return row;
    }

    function posSpan(row, htmlOrText, percent, className, isHtml) {
        const span = document.createElement('span');
        span.className = className;
        span.style.left = percent + '%';
        if (isHtml) span.innerHTML = htmlOrText;
        else span.textContent = htmlOrText;
        row.append(span);
        return span;
    }

    function drawScale(host, options) {
        options = options || {};
        const steps = options.steps || 4;
        const labelsOpt = options.labels == null ? 'ends' : options.labels;
        const labelRows = Array.isArray(labelsOpt)
            ? labelsOpt.slice()
            : (labelsOpt === 'ends' ? ['ends'] : [labelsOpt]);
        const words = !!options.words;
        const stretches = !!options.stretches;
        const dots = Array.isArray(options.dots) ? options.dots : [];
        const notes = Array.isArray(options.notes) ? options.notes : [];

        const container = document.createElement('div');
        container.className = 'prob-scale';
        host.append(container);

        const inner = document.createElement('div');
        inner.className = 'prob-scale__inner';
        container.append(inner);

        const noteLabels = [];
        const noteTargets = [];
        if (notes.length) {
            const notesRow = document.createElement('div');
            notesRow.className = 'prob-scale__notes-row prob-scale__notes-row--flex';
            inner.append(notesRow);
            notes.forEach((note, idx) => {
                const label = document.createElement('span');
                label.className = 'prob-scale__note';
                label.textContent = (typeof note === 'string') ? note : note.text;
                if (idx === 1 && notes.length > 1) label.style.marginLeft = 'auto';
                notesRow.append(label);
                noteLabels.push(label);
            });
        }

        const halfIndex = steps % 2 === 0 ? steps / 2 : -1;

        if (stretches) {
            const row = makeRow(inner, 'prob-scale__stretch-row');
            posSpan(row, 'Unlikely', 25, 'prob-scale__stretch-label');
            posSpan(row, 'Likely', 75, 'prob-scale__stretch-label');
        }

        if (dots.length) {
            const row = makeRow(inner, 'prob-scale__dotletters-row');
            dots.forEach((dot, idx) => {
                const letter = dot.label || String.fromCharCode(65 + idx);
                const percent = dot.value * 100;
                posSpan(row, letter, percent, 'prob-scale__dot-letter');
            });
        }

        const svgNs = 'http://www.w3.org/2000/svg';
        const VB = 1000;
        const svg = document.createElementNS(svgNs, 'svg');
        svg.setAttribute('class', 'prob-scale__svg');
        svg.setAttribute('viewBox', `0 0 ${VB} 60`);
        svg.setAttribute('preserveAspectRatio', 'none');
        const lineWrap = document.createElement('div');
        lineWrap.className = 'prob-scale__line-wrap';
        inner.append(lineWrap);
        lineWrap.append(svg);

        const axisY = 30;
        const coord = i => (i / steps) * VB;

        if (stretches) {
            const mid = coord(steps / 2);
            const gap = 6;
            const leftStart = coord(0);
            const leftEnd = mid - gap;
            const rightStart = mid + gap;
            const rightEnd = coord(steps);
            const bracketTop = axisY - 12;
            const bracketBottom = axisY - 4;
            const leftPath = `M ${leftStart} ${bracketTop} H ${leftEnd} M ${leftStart} ${bracketTop} V ${bracketBottom} M ${leftEnd} ${bracketTop} V ${bracketBottom}`;
            const rightPath = `M ${rightStart} ${bracketTop} H ${rightEnd} M ${rightStart} ${bracketTop} V ${bracketBottom} M ${rightEnd} ${bracketTop} V ${bracketBottom}`;
            const p1 = document.createElementNS(svgNs, 'path');
            p1.setAttribute('d', leftPath); p1.setAttribute('class', 'prob-scale__stretch-line'); p1.setAttribute('vector-effect', 'non-scaling-stroke'); svg.append(p1);
            const p2 = document.createElementNS(svgNs, 'path');
            p2.setAttribute('d', rightPath); p2.setAttribute('class', 'prob-scale__stretch-line'); p2.setAttribute('vector-effect', 'non-scaling-stroke'); svg.append(p2);
        }

        const axis = document.createElementNS(svgNs, 'path');
        axis.setAttribute('d', `M 0 ${axisY} H ${VB}`);
        axis.setAttribute('class', 'prob-scale__axis');
        axis.setAttribute('vector-effect', 'non-scaling-stroke');
        svg.append(axis);

        for (let i = 0; i <= steps; i++) {
            const isHalf = (i === halfIndex);
            const isEnd = (i === 0 || i === steps);
            let reach = 5;
            if (isEnd) reach = 8;
            if (isHalf && words) reach = 11;
            const tickEl = document.createElementNS(svgNs, 'path');
            tickEl.setAttribute('d', `M ${coord(i)} ${axisY - reach} V ${axisY + reach}`);
            tickEl.setAttribute('class', 'prob-scale__tick' + (isHalf && words ? ' prob-scale__tick--half' : ''));
            tickEl.setAttribute('vector-effect', 'non-scaling-stroke');
            svg.append(tickEl);
        }

        if (dots.length) {
            const dotsLayer = document.createElement('div');
            dotsLayer.className = 'prob-scale__dots-layer';
            lineWrap.append(dotsLayer);
            dots.forEach(dot => {
                const span = document.createElement('span');
                span.className = 'prob-scale__dot';
                span.style.left = (dot.value * 100) + '%';
                dotsLayer.append(span);
            });
        }

        labelRows.forEach(rowKind => {
            const row = makeRow(inner, 'prob-scale__labels-row');
            for (let i = 0; i <= steps; i++) {
                const text = formatLabel(rowKind, i, steps);
                if (text === '') continue;
                const percent = (i / steps) * 100;
                if (rowKind === 'fractions' && text.includes('/') && text !== '0' && text !== '1') {
                    const parts = text.split('/');
                    const span = document.createElement('span');
                    span.className = 'prob-scale__label prob-scale__label--frac';
                    span.style.left = percent + '%';
                    span.innerHTML = fractionHtml(parts[0], parts[1]);
                    row.append(span);
                } else {
                    posSpan(row, text, percent, 'prob-scale__label');
                }
            }
        });

        if (words) {
            const row = makeRow(inner, 'prob-scale__words-row');
            posSpan(row, 'Impossible', 0, 'prob-scale__word');
            if (halfIndex >= 0) posSpan(row, 'Even chance', 50, 'prob-scale__word');
            posSpan(row, 'Certain', 100, 'prob-scale__word');
        }

        if (notes.length) {
            const targetsLayer = document.createElement('div');
            targetsLayer.className = 'prob-scale__targets';
            // targets sit on the line, inside lineWrap
            const lw = inner.querySelector('.prob-scale__line-wrap');
            (lw || inner).append(targetsLayer);

            notes.forEach((note, idx) => {
                if (typeof note === 'string') return;
                const target = document.createElement('span');
                target.className = 'prob-scale__target';
                if (idx === 0) {
                    target.style.left = '5%';
                    target.style.top = '66.667%';
                    target.style.transform = 'translate(-50%,-50%)';
                } else {
                    target.style.left = 'calc(30% + 10px)';
                    target.style.top = 'calc(66.667% - 8px)';
                    target.style.transform = 'none';
                }
                targetsLayer.append(target);
                noteTargets.push(target);
            });

            const arrowsSvg = document.createElementNS(svgNs, 'svg');
            arrowsSvg.setAttribute('class', 'prob-scale__arrows');
            arrowsSvg.setAttribute('aria-hidden', 'true');
            inner.append(arrowsSvg);

            function drawArrows() {
                const cRect = inner.getBoundingClientRect();
                arrowsSvg.setAttribute('width', cRect.width);
                arrowsSvg.setAttribute('height', cRect.height);
                arrowsSvg.replaceChildren();
                noteLabels.forEach((label, i) => {
                    const target = noteTargets[i];
                    if (!target) return;
                    const lRect = label.getBoundingClientRect();
                    const tRect = target.getBoundingClientRect();
                    const sx = lRect.left + lRect.width / 2 - cRect.left;
                    const sy = lRect.bottom - cRect.top;
                    const tx = tRect.left + tRect.width / 2 - cRect.left;
                    const ty = tRect.top + tRect.height / 2 - cRect.top;
                    const path = document.createElementNS(svgNs, 'path');
                    const cx = (sx + tx) / 2;
                    const cy = (sy + ty) / 2 - 10;
                    path.setAttribute('d', `M ${sx} ${sy} C ${cx} ${cy}, ${tx} ${ty + 6}, ${tx} ${ty}` +
                        ` M ${tx - 5} ${ty - 6} L ${tx} ${ty} L ${tx + 5} ${ty - 6}`);
                    path.setAttribute('class', 'prob-scale__note-arrow');
                    path.setAttribute('vector-effect', 'non-scaling-stroke');
                    arrowsSvg.append(path);
                });
            }
            const ro = new ResizeObserver(() => drawArrows());
            ro.observe(inner);
            requestAnimationFrame(drawArrows);
        }

        return container;
    }

    // ---------- tap-scale widget ----------
    function tapScaleWidget(steps, target, pText) {
        pText = pText || String(target);
        return {
            keepValueOnRetry: true,
            render(host, { value, editable, onChange }) {
                const scaleHost = document.createElement('div');
                drawScale(scaleHost, { steps: steps, labels: 'ends' });
                host.append(scaleHost);
                const container = scaleHost.querySelector('.prob-scale');
                const inner = container.querySelector('.prob-scale__inner');
                const lineWrap = inner.querySelector('.prob-scale__line-wrap');
                const overlay = document.createElement('div');
                overlay.className = 'prob-try3-overlay';
                lineWrap.append(overlay);
                const dot = document.createElement('span');
                dot.className = 'prob-try3-dot';
                overlay.append(dot);
                if (value != null) dot.style.left = (value * 100) + '%';
                if (editable) {
                    for (let i = 1; i < steps; i++) {
                        const val = i / steps;
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        btn.className = 'prob-try3-tick';
                        btn.style.left = (val * 100) + '%';
                        btn.setAttribute('aria-label', String(val));
                        btn.addEventListener('click', () => {
                            dot.style.left = (val * 100) + '%';
                            dot.classList.remove('is-correct', 'is-wrong');
                            onChange(val);
                        });
                        overlay.append(btn);
                    }
                } else {
                    if (value === target) dot.classList.add('is-correct');
                    else dot.classList.add('is-wrong');
                    if (value !== target) {
                        const green = document.createElement('span');
                        green.className = 'prob-try3-dot is-correct';
                        green.style.left = (target * 100) + '%';
                        overlay.append(green);
                    }
                }
            },
            isEmpty(value) { return value == null; },
            mark(value) {
                const correct = value === target;
                if (correct) return { correct: true, feedback: '' };
                return { correct: false, feedback: `${pText} is ${Math.round(target * steps)} steps from 0.` };
                // note: p text should be used by caller; here target number
            },
            answerText(value) { return `You tapped ${value}.`; }
        };
    }

    // ---------- Practice data ----------
    const thingReasons = {
        'You roll a 0 on a normal dice.': 'A normal dice has 1 to 6. A 0 can\'t be rolled, so it\'s impossible.',
        'A coin lands on heads.': 'A coin has two sides, and each is just as likely. That\'s an even chance.',
        'A normal dice lands on an even number.': '3 of the 6 numbers are even, so it\'s an even chance.',
        'A game\'s spin wheel has 10 equal slices and 9 are blue. It lands on blue.': '9 out of 10 slices are blue, so it\'s more than an even chance. That\'s likely.',
        'A K-pop group has 5 members and 1 of them raps. A member picked at random raps.': 'Only 1 out of 5 members raps, so it\'s less than an even chance. That\'s unlikely.',
        'A game picks one of 8 maps at random. All 8 are in the city. It picks a city map.': 'All 8 maps are in the city, so it will definitely happen. That\'s certain.',
        'A football team that has won every game this season wins its next game.': 'They\'ve won every game, so winning is more than an even chance. That\'s likely.',
        'A song picked at random from a playlist of 20 is the one song you hate.': 'Only 1 song out of 20 is the one you hate, so it\'s less than an even chance. That\'s unlikely.'
    };

    const thingAnswer = {
        'You roll a 0 on a normal dice.': 'Impossible',
        'A coin lands on heads.': 'Even chance',
        'A normal dice lands on an even number.': 'Even chance',
        'A game\'s spin wheel has 10 equal slices and 9 are blue. It lands on blue.': 'Likely',
        'A K-pop group has 5 members and 1 of them raps. A member picked at random raps.': 'Unlikely',
        'A game picks one of 8 maps at random. All 8 are in the city. It picks a city map.': 'Certain',
        'A football team that has won every game this season wins its next game.': 'Likely',
        'A song picked at random from a playlist of 20 is the one song you hate.': 'Unlikely'
    };

    const thingPool = Object.keys(thingReasons);

    const practiceTypes = ['word-for-number', 'thing-word', 'read-point', 'which-letter', 'same-as', 'order', 'not-a-probability', 'tap-scale'];

    function isChoiceType(type) {
        return ['word-for-number', 'thing-word', 'which-letter', 'order', 'not-a-probability'].includes(type);
    }

    function pick(random) {
        const { randomInt, shuffle } = E;
        const baseTypes = ['word-for-number', 'thing-word', 'read-point', 'which-letter', 'same-as', 'order', 'not-a-probability'];
        const items = baseTypes.map(t => ({ type: t }));
        items.push({ type: 'tap-scale' }, { type: 'tap-scale' });
        items.push({ type: baseTypes[randomInt(0, baseTypes.length - 1, random)] });

        function order(remaining, ordered = []) {
            if (!remaining.length) return ordered;
            const last = ordered.length ? ordered[ordered.length - 1].type : null;
            const prev = ordered.length > 1 ? ordered[ordered.length - 2].type : null;
            for (let i = 0; i < remaining.length; i++) {
                const cand = remaining[i];
                // three same type in a row
                if (cand.type === last && cand.type === prev) continue;
                // three choice in a row
                if (isChoiceType(cand.type) && last && prev && isChoiceType(last) && isChoiceType(prev)) continue;
                const rest = remaining.filter((_, idx) => idx !== i);
                const res = order(rest, ordered.concat(cand));
                if (res) return res;
            }
            return null;
        }

        for (let attempt = 0; attempt < 30; attempt++) {
            const shuffled = shuffle(items.slice(), random);
            const ordered = order(shuffled);
            if (!ordered) continue;
            return ordered.map(o => ({ type: o.type, seed: randomInt(0, 4294967295, random) }));
        }
        throw new Error('Could not lay out a practice session.');
    }

    function prepare(question, random) {
        return question.options ? { ...question, options: E.shuffle(question.options, random) } : { ...question };
    }

    // ---------- generators ----------
    function wordForNumber(random) {
        const { randomInt, shuffle } = E;
        // choose p representation
        const kind = randomInt(0, 5, random);
        let p, value; // value numeric 0..1
        if (kind === 0) { p = '0'; value = 0; }
        else if (kind === 1) { p = '1'; value = 1; }
        else if (kind === 2) {
            const forms = ['1/2', '0.5', '50%'];
            p = forms[randomInt(0, 2, random)];
            value = 0.5;
        } else {
            // value 0.05..0.45 or 0.55..0.95
            const tenths = randomInt(1, 19, random);
            let v = tenths * 0.05;
            if (v === 0.5) v = 0.55;
            value = Math.round(v * 100) / 100;
            const asPct = randomInt(0, 1, random) === 1;
            p = asPct ? `${Math.round(value * 100)}%` : (value.toFixed(2).replace(/0$/, '').replace(/\.$/, '') || '0');
            if (p === '0.5') p = '0.5';
        }
        // determine word
        let correctWord;
        if (value === 0) correctWord = 'Impossible';
        else if (value === 1) correctWord = 'Certain';
        else if (value === 0.5) correctWord = 'Even chance';
        else if (value < 0.5) correctWord = 'Unlikely';
        else correctWord = 'Likely';

        const words = ['Impossible', 'Unlikely', 'Even chance', 'Likely', 'Certain'];
        // remove one wrong word at random
        const wrongWords = words.filter(w => w !== correctWord);
        const toRemove = wrongWords[randomInt(0, wrongWords.length - 1, random)];
        const opts = words.filter(w => w !== toRemove);

        const options = opts.map(w => {
            let feedback = '';
            if (w === correctWord) {
                if (correctWord === 'Impossible') feedback = 'Yes. 0 means it can\'t happen.';
                else if (correctWord === 'Certain') feedback = 'Yes. 1 means it will definitely happen.';
                else if (correctWord === 'Even chance') feedback = `Yes. ${p} is exactly 1/2.`;
                else if (correctWord === 'Unlikely') feedback = `Yes. ${p} is less than 1/2.`;
                else if (correctWord === 'Likely') feedback = `Yes. ${p} is more than 1/2.`;
            } else {
                // wrong word feedback
                if (w === 'Impossible') feedback = `Impossible is only 0. ${p} could still happen.`;
                else if (w === 'Certain') feedback = `Certain is only 1. ${p} might not happen.`;
                else if (w === 'Even chance') feedback = 'Even chance is exactly 1/2, or 0.5.';
                else if (w === 'Unlikely') {
                    if (value > 0.5) feedback = `${p} is more than 1/2, so it's likely.`;
                    else feedback = `${p} is less than 1/2, so it's unlikely.`; // shouldn't happen
                } else if (w === 'Likely') {
                    if (value < 0.5) feedback = `${p} is less than 1/2, so it's unlikely.`;
                    else feedback = `${p} is more than 1/2, so it's likely.`;
                }
                // adjust: spec specific
                if (w === 'Unlikely' && value > 0.5) feedback = `${p} is more than 1/2, so it's likely.`;
                if (w === 'Likely' && value < 0.5) feedback = `${p} is less than 1/2, so it's unlikely.`;
                if (w === 'Unlikely' && value <= 0.5 && value !== 0) {
                    // if value < 0.5, unlikely is correct not wrong; but if wrong choice unlikely for p>0.5 handled
                }
            }
            return { label: w, correct: w === correctWord, feedback };
        });

        return {
            questionType: 'word-for-number',
            input: 'choice',
            prompt: `A probability is ${p}. Which word describes it?`,
            options
        };
    }

    function thingWord(random) {
        const { randomInt } = E;
        const something = thingPool[randomInt(0, thingPool.length - 1, random)];
        const answer = thingAnswer[something];
        const reason = thingReasons[something];
        const scaleWords = ['Impossible', 'Unlikely', 'Even chance', 'Likely', 'Certain'];
        const answerIndex = scaleWords.indexOf(answer);
        // drop furthest away
        let furthest = 0; let maxDist = -1;
        for (let i = 0; i < scaleWords.length; i++) {
            const dist = Math.abs(i - answerIndex);
            if (dist >= maxDist) { maxDist = dist; furthest = i; }
        }
        const opts = scaleWords.filter((_, i) => i !== furthest);
        const options = opts.map(w => ({
            label: w,
            correct: w === answer,
            feedback: w === answer ? reason : reason
        }));
        return {
            questionType: 'thing-word',
            input: 'choice',
            prompt: `How likely is this? ${something}`,
            options
        };
    }

    function readPoint(random) {
        const { randomInt } = E;
        const steps = [4, 5, 10][randomInt(0, 2, random)];
        const i = randomInt(1, steps - 1, random);
        const answer = i / steps;
        const size = (1 / steps);
        const sizeText = steps === 4 ? '0.25' : steps === 5 ? '0.2' : '0.1';
        // decimal string
        let ansStr = answer.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
        if (ansStr === '' || ansStr === '-0') ansStr = '0';
        // for quarters etc
        if (steps === 4) ansStr = (i * 0.25).toFixed(2).replace(/0$/, '').replace(/\.$/, '');
        const wrong1 = steps; // number of steps
        const wrong2 = 1 - answer;
        const rules = [
            [String(wrong1), `There are ${steps} steps between 0 and 1, so each step is ${sizeText}, not 1.`],
            [String(wrong2.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')), 'Count from 0 on the left, not from 1.'],
        ];
        const fallback = `Each step is ${sizeText}. Count the steps from 0 to A.`;
        const figure = (host) => drawScale(host, { steps: steps, labels: 'ends', dots: [{ value: answer, label: 'A' }] });
        return {
            questionType: 'read-point',
            input: 'number',
            prompt: 'What probability does A show? Write it as a decimal.',
            answer: ansStr,
            rules: rules.map(([v, f]) => ({ value: v, feedback: f })),
            fallback,
            figure
        };
    }

    function whichLetter(random) {
        const { randomInt, shuffle } = E;
        // choose p tenth not 0.5
        let pTenth = randomInt(1, 9, random);
        if (pTenth === 5) pTenth = randomInt(1, 4, random); // avoid 0.5
        const p = pTenth / 10;
        const pComplement = 1 - p;
        // choose two other tenths distinct
        const others = [];
        const used = new Set([pTenth, Math.round(pComplement * 10)]);
        while (others.length < 2) {
            const t = randomInt(1, 9, random);
            if (used.has(t)) continue;
            used.add(t);
            others.push(t);
        }
        const tenths = [pTenth, Math.round(pComplement * 10), others[0], others[1]];
        // assign letters A-D
        const letters = ['A', 'B', 'C', 'D'];
        // shuffle positions
        const shuffled = shuffle(tenths.slice(), random);
        // map letter -> tenth
        const letterTenth = {};
        letters.forEach((L, idx) => { letterTenth[L] = shuffled[idx]; });
        // find correct letter
        const correctLetter = letters.find(L => letterTenth[L] === pTenth);
        const compLetter = letters.find(L => letterTenth[L] === Math.round(pComplement * 10));
        const pText = (p === 0.5) ? '1/2' : (pTenth % 10 === 0 ? String(p) : (pTenth / 10).toFixed(1));
        // p display as decimal/percentage/1/2
        const forms = [String(p.toFixed(1)), `${pTenth * 10}%`];
        if (p === 0.5) forms.push('1/2');
        const pDisplay = forms[randomInt(0, forms.length - 1, random)];

        const options = letters.map(L => {
            const t = letterTenth[L];
            const val = t / 10;
            let feedback = '';
            if (L === correctLetter) {
                feedback = `Yes. ${pDisplay} is ${pTenth} steps of 0.1 from 0.`;
            } else if (L === compLetter && compLetter !== correctLetter) {
                feedback = 'You counted back from 1. Count from 0 instead.';
            } else {
                feedback = `That's ${t} steps from 0, so it shows ${val.toFixed(1)}.`;
            }
            return { label: L, correct: L === correctLetter, feedback };
        });

        const figure = (host) => {
            const dots = letters.map(L => ({ value: letterTenth[L] / 10, label: L }));
            drawScale(host, { steps: 10, labels: 'ends', dots });
        };

        return {
            questionType: 'which-letter',
            input: 'choice',
            prompt: `Which letter shows ${pDisplay}?`,
            options,
            figure
        };
    }

    function sameAs(random) {
        const { randomInt } = E;
        const sub = randomInt(0, 2, random);
        if (sub === 0) {
            // decimal to percentage
            let value;
            const kind = randomInt(0, 1, random);
            if (kind === 0) {
                // 0.x5
                const x = randomInt(0, 9, random);
                value = (x * 0.1) + 0.05;
                value = Math.round(value * 100) / 100;
            } else {
                const x = randomInt(1, 9, random);
                value = x * 0.1;
            }
            const decText = value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
            const ans = Math.round(value * 100);
            return {
                questionType: 'same-as',
                input: 'number',
                prompt: `Write ${decText} as a percentage.`,
                answer: String(ans),
                rules: [{ value: decText, feedback: 'Multiply by 100 to turn a decimal into a percentage.' }],
                fallback: 'Multiply by 100 to turn a decimal into a percentage.'
            };
        } else if (sub === 1) {
            const n = randomInt(1, 99, random);
            const ans = (n / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
            const wrong1 = String(n);
            const wrong2 = String((n / 10).toFixed(1).replace(/\.0$/, ''));
            // n/10 as decimal maybe
            const wrong2val = (n / 10);
            const w2 = wrong2val.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
            return {
                questionType: 'same-as',
                input: 'number',
                prompt: `Write ${n}% as a decimal.`,
                answer: ans === '' ? '0' : ans,
                rules: [
                    { value: wrong1, feedback: 'A probability is never more than 1. Divide by 100.' },
                    { value: w2, feedback: 'Divide by 100, not 10.' }
                ],
                fallback: 'Divide by 100, not 10.'
            };
        } else {
            const fracs = ['1/2', '1/4', '3/4', '1/5', '2/5', '3/5', '4/5', '1/10', '2/10', '3/10', '4/10', '5/10', '6/10', '7/10', '8/10', '9/10'];
            // reduce? keep as given
            const f = fracs[randomInt(0, fracs.length - 1, random)];
            const parts = f.split('/');
            const top = parseInt(parts[0], 10);
            const bot = parseInt(parts[1], 10);
            const ans = (top / bot).toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
            return {
                questionType: 'same-as',
                input: 'number',
                prompt: `Write ${f} as a decimal.`,
                answer: ans,
                rules: [{ value: String(top), feedback: 'Divide the top by the bottom.' }],
                fallback: 'Divide the top by the bottom.'
            };
        }
    }

    function orderQ(random) {
        const { randomInt } = E;
        // generate three values between 0.6 and 0.8, one decimal, one percentage, one fraction
        // decimal: 0.60..0.80 (3 dp maybe)
        const dec = (randomInt(600, 780, random)) / 1000; // 0.600..0.780
        // percentage close to the decimal, so two values are within 0.02
        const pctDec = Math.round((dec + 0.012) * 1000) / 1000;
        const pctNum = pctDec * 100;
        // fraction: choose from thirds? use 2/3 (0.666) or others
        const fracs = [{ t: 2, b: 3 }, { t: 3, b: 4 }, { t: 4, b: 5 }, { t: 5, b: 7 }, { t: 7, b: 10 }];
        const fr = fracs[randomInt(0, fracs.length - 1, random)];
        const fracDec = fr.t / fr.b;
        // ensure within 0.6..0.8
        const forms = [
            { label: dec.toFixed(3).replace(/0+$/, '').replace(/\.$/, ''), value: dec },
            { label: `${pctNum.toFixed(1)}%`, value: pctDec },
            { label: `${fr.t}/${fr.b}`, value: fracDec }
        ];
        // adjust closeness: ensure at least two within 0.02 by nudging? We'll just use; may fail test rarely. Try to make pct close to dec.
        // sort by value
        const sorted = forms.slice().sort((a, b) => a.value - b.value);
        const rightOrderLabels = sorted.map(f => f.label);
        const rightDecimals = sorted.map(f => f.value.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + (f.label.includes('/') && f.label !== '2/3' ? '' : ''));
        // simpler decimal strings
        const decStr = (v) => {
            let s = v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
            if (s === '') s = '0';
            // repeating for 2/3? handle
            return s;
        };
        const decimalList = sorted.map(f => {
            if (f.label === '2/3') return '0.666…';
            return decStr(f.value);
        });
        // options
        const rightOpt = rightOrderLabels.join(', ');
        const reverseOpt = rightOrderLabels.slice().reverse().join(', ');
        // percentage last: put percentage form last
        const pctLabel = forms.find(f => f.label.includes('%')).label;
        const others = forms.filter(f => f !== forms.find(f => f.label.includes('%')));
        const pctLastOpt = others.map(f => f.label).join(', ') + ', ' + pctLabel;
        // one other random permutation
        const perms = [];
        const arr = forms.map(f => f.label);
        // generate all permutations
        function permute(a) {
            if (a.length === 1) return [a.slice()];
            const out = [];
            for (let i = 0; i < a.length; i++) {
                const rest = a.filter((_, idx) => idx !== i);
                permute(rest).forEach(p => out.push([a[i], ...p]));
            }
            return out;
        }
        const allPerms = permute(arr).map(p => p.join(', '));
        const used = new Set([rightOpt, reverseOpt, pctLastOpt]);
        let otherOpt = allPerms.find(p => !used.has(p));
        if (!otherOpt) otherOpt = allPerms[0];
        used.add(otherOpt);

        const optionsArr = [rightOpt, reverseOpt, pctLastOpt, otherOpt];
        // shuffle options? Keep right first? Spec says options: right, reverse, percentage-last, other. Order as given. But engine may shuffle via prepare? mountPractice calls prepare which shuffles options. So order randomized at runtime. Fine.
        const options = optionsArr.map(opt => {
            let feedback = '';
            if (opt === rightOpt) feedback = `Yes. As decimals: ${decimalList.join(', ')}.`;
            else if (opt === reverseOpt) feedback = 'That\'s most likely first. Start with the smallest.';
            else feedback = `Change them all to decimals first: ${sorted.map(f => {
                if (f.label === '2/3') return '0.666…';
                return decStr(f.value);
            }).join(', ')}.`;
            return { label: opt, correct: opt === rightOpt, feedback };
        });

        return {
            questionType: 'order',
            input: 'choice',
            prompt: 'Which list goes from least likely to most likely?',
            options
        };
    }

    function notAProbability(random) {
        const { randomInt, shuffle } = E;
        const wrongVals = ['1.2', '1.5', '3/2', '120%', '100', '-0.5'];
        const rightVals = ['0', '1', '0.9', '99%', '100%', '1/3', '5/8'];
        const wrong = wrongVals[randomInt(0, wrongVals.length - 1, random)];
        const rights = shuffle(rightVals.slice(), random).slice(0, 3);
        const values = shuffle([wrong, ...rights], random);
        const options = values.map(v => {
            let feedback = '';
            if (v === wrong) feedback = 'Yes. A probability can\'t be more than 1 or less than 0.';
            else if (v === '0') feedback = '0 is a probability. It means impossible.';
            else if (v === '1' || v === '100%') feedback = '1, or 100%, is a probability. It means certain.';
            else feedback = `${v} is between 0 and 1, so it can be a probability.`;
            return { label: v, correct: v === wrong, feedback };
        });
        return {
            questionType: 'not-a-probability',
            input: 'choice',
            prompt: 'Which of these can\'t be a probability?',
            options
        };
    }

    function tapScaleQ(random) {
        const { randomInt } = E;
        const steps = [10, 4][randomInt(0, 1, random)];
        const i = randomInt(1, steps - 1, random);
        const target = i / steps;
        // p text
        let pText;
        if (steps === 4 && i === 2) {
            const forms = ['1/2', '0.5', '50%'];
            pText = forms[randomInt(0, 2, random)];
        } else if (steps === 10) {
            const forms = [String(target.toFixed(1)), `${i * 10}%`];
            // fraction if possible
            const frac = `${i}/10`;
            forms.push(frac);
            pText = forms[randomInt(0, forms.length - 1, random)];
        } else {
            const frac = `${i}/${steps}`;
            const forms = [frac, target.toFixed(2).replace(/0$/, '').replace(/\.$/, ''), `${Math.round(target * 100)}%`];
            pText = forms[randomInt(0, forms.length - 1, random)];
        }
        const n = i;
        const widget = tapScaleWidget(steps, target, pText);
        return {
            questionType: 'tap-scale',
            input: 'custom',
            prompt: `Tap where ${pText} goes.`,
            widget,
            answer: target
        };
    }

    function generate(item, random) {
        switch (item.type) {
            case 'word-for-number': return wordForNumber(random);
            case 'thing-word': return thingWord(random);
            case 'read-point': return readPoint(random);
            case 'which-letter': return whichLetter(random);
            case 'same-as': return sameAs(random);
            case 'order': return orderQ(random);
            case 'not-a-probability': return notAProbability(random);
            case 'tap-scale': return tapScaleQ(random);
            default: throw new Error('unknown type ' + item.type);
        }
    }

    function checks() {
        return [
            {
                questionType: 'check-0-1',
                input: 'choice',
                prompt: "A game's prize chest only has gold and silver coins. You take one coin without looking. What is the probability it's a bronze coin?",
                options: [
                    { label: '0', correct: true, feedback: 'Yes. There are no bronze coins, so it\'s impossible.' },
                    { label: '1', correct: false, feedback: '1 means certain. There are no bronze coins at all.' },
                    { label: '1/2', correct: false, feedback: '1/2 means an even chance. There\'s no chance of bronze.' },
                    { label: '1/3', correct: false, feedback: 'There are only two colours in the chest, and bronze isn\'t one of them.' }
                ]
            },
            {
                questionType: 'check-words',
                input: 'choice',
                prompt: 'Which of these probabilities is unlikely?',
                options: [
                    { label: '0.3', correct: true, feedback: 'Yes. 0.3 is less than 1/2, so it\'s unlikely.' },
                    { label: '0.5', correct: false, feedback: '0.5 is exactly 1/2. That\'s an even chance.' },
                    { label: '0.8', correct: false, feedback: '0.8 is more than 1/2. That\'s likely.' },
                    { label: '0', correct: false, feedback: '0 is impossible. Unlikely means it could still happen.' }
                ]
            },
            {
                questionType: 'check-read-scale',
                input: 'choice',
                prompt: 'A spin wheel lands on red with probability 0.6. Which letter shows 0.6?',
                figure: (host) => drawScale(host, { steps: 10, labels: 'ends', dots: [
                    { value: 0.2, label: 'A' }, { value: 0.4, label: 'B' },
                    { value: 0.6, label: 'C' }, { value: 0.8, label: 'D' }
                ]}),
                options: [
                    { label: 'C', correct: true, feedback: 'Yes. 6 steps of 0.1 from 0.' },
                    { label: 'B', correct: false, feedback: 'B is 4 steps from 0, which is 0.4. You counted 6 steps back from 1.' },
                    { label: 'D', correct: false, feedback: 'D is 8 steps from 0, which is 0.8.' },
                    { label: 'A', correct: false, feedback: 'A is 2 steps from 0, which is 0.2.' }
                ]
            },
            {
                questionType: 'check-same',
                input: 'choice',
                prompt: 'Which of these is the same as 0.4?',
                options: [
                    { label: '40%', correct: true, feedback: 'Yes. 0.4 × 100 = 40.' },
                    { label: '4%', correct: false, feedback: '4% is 0.04. Multiply 0.4 by 100, not 10.' },
                    { label: '1/4', correct: false, feedback: '1/4 is 0.25, not 0.4.' },
                    { label: '4', correct: false, feedback: 'A probability is never more than 1.' }
                ]
            },
            {
                questionType: 'check-order',
                input: 'choice',
                prompt: 'Put these in order from least likely to most likely: 0.65, 2/3, 64%.',
                options: [
                    { label: '64%, 0.65, 2/3', correct: true, feedback: 'Yes. As decimals: 0.64, 0.65, 0.666…' },
                    { label: '2/3, 0.65, 64%', correct: false, feedback: 'That\'s most likely first. Start with the smallest.' },
                    { label: '0.65, 2/3, 64%', correct: false, feedback: '64% is 0.64, the smallest of the three.' },
                    { label: '0.65, 64%, 2/3', correct: false, feedback: '64% is 0.64, which is less than 0.65.' }
                ]
            }
        ];
    }

    window.ProbabilityScale = {
        drawScale, fractionHtml, gcd, reduce,
        thingReasons, thingAnswer, thingPool,
        practiceTypes, pick, prepare, generate,
        tapScaleWidget, checks
    };
})();
