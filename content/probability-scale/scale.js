(() => {
    'use strict';

    function engine() { return window.Maths1to9LessonEngine; }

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

    function drawScale(host, options = {}) {
        const steps = options.steps || 4;
        const labels = Array.isArray(options.labels) ? options.labels : [options.labels || 'ends'];
        const line = document.createElement('div');
        line.className = 'prob-line';
        line.setAttribute('role', 'img');
        line.setAttribute('aria-label', `Probability scale from 0 to 1, in ${steps} equal steps.`);
        const track = document.createElement('div');
        track.className = 'prob-track';
        const ticks = document.createElement('div');
        ticks.className = 'prob-ticks';
        for (let index = 0; index <= steps; index++) {
            const tick = document.createElement('span');
            tick.style.left = `${index / steps * 100}%`;
            if (options.words && index / steps === .5) tick.className = 'prob-half';
            ticks.append(tick);
        }
        track.append(ticks);
        line.append(track);
        host.append(line);

        if (options.stretches) {
            const brackets = makeRow(track, 'prob-brackets');
            posSpan(brackets, 'Unlikely', 0, 'prob-bracket prob-bracket--left');
            posSpan(brackets, 'Likely', 50, 'prob-bracket prob-bracket--right');
        }
        (options.dots || []).forEach((dot, index) => {
            posSpan(track, '', dot.value * 100, 'prob-marker');
            posSpan(track, dot.label || String.fromCharCode(65 + index), dot.value * 100, 'prob-dot-value');
        });
        // Only the ticks draw a line. Label rows occupy their own height in
        // normal flow, including enough room for a stacked fraction.
        labels.forEach(kind => {
            const row = makeRow(track, `prob-labels${kind === 'fractions' ? ' prob-labels--fractions' : ''}`);
            for (let index = 0; index <= steps; index++) {
                const text = formatLabel(kind, index, steps);
                const fraction = kind === 'fractions' && text.includes('/');
                const html = fraction ? fractionHtml(...text.split('/')) : text;
                const label = posSpan(row, html, index / steps * 100, '', fraction);
                if (options.words && index / steps === .5) label.className = 'prob-half-label';
            }
        });
        if (options.words) {
            const words = makeRow(track, 'prob-words');
            ['Impossible', 'Even chance', 'Certain'].forEach((word, index) => {
                posSpan(words, word, index * 50, '');
            });
        }
        const notes = options.notes || [];
        if (notes.length) {
            line.classList.add('pv-notes');
            const labels = makeRow(line, 'pv-notes__labels');
            const spans = notes.map((note, index) => {
                const span = document.createElement('span');
                span.textContent = note.text;
                // Mirror the label order as well as the arrow starts, so the
                // leftward curves stay separate on their way up to the line.
                span.style.gridRow = String(notes.length - index);
                labels.append(span);
                return span;
            });
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('class', 'pv-notes__arrows');
            svg.setAttribute('aria-hidden', 'true');
            line.append(svg);
            function drawArrows() {
                if (!line.isConnected) { observer.disconnect(); return; }
                const origin = line.getBoundingClientRect();
                const axis = ticks.getBoundingClientRect();
                svg.setAttribute('width', origin.width);
                svg.setAttribute('height', origin.height);
                svg.replaceChildren();
                notes.forEach((note, index) => {
                    const label = spans[index].getBoundingClientRect();
                    const tx = axis.left + note.targetPercent / 100 * axis.width - origin.left;
                    const ty = axis.top - origin.top + 6;
                    const leftward = tx < label.left + label.width / 2 - origin.left;
                    const sx = (leftward ? label.left - 8 : label.right + 8) - origin.left;
                    const sy = label.top + label.height / 2 - origin.top;
                    const path = document.createElementNS(ns, 'path');
                    path.setAttribute('d', `M ${sx} ${sy} C ${sx + (tx - sx) * 0.55} ${sy + 3}, ${tx + 2} ${sy - (sy - ty) * 0.35}, ${tx} ${ty}`
                        + ` M ${tx - 6} ${ty + 9} L ${tx} ${ty} L ${tx + 6} ${ty + 8}`);
                    svg.append(path);
                });
            }
            const observer = new ResizeObserver(drawArrows);
            observer.observe(line);
            requestAnimationFrame(drawArrows);
        }
        return line;
    }

    function snapScale(clientX, left, width, steps) {
        const tick = Math.round((clientX - left) / width * steps);
        return Math.max(0, Math.min(steps, tick)) / steps;
    }

    // The movable Negative numbers line measures the track, then rounds to
    // the nearest step. The same control handles taps, drags and arrow keys.
    function scaleControl(line, steps, onChange) {
        const track = line.querySelector('.prob-track');
        const dot = posSpan(track, '', 0, 'prob-marker prob-input-dot');
        const answer = posSpan(track, '', 0, 'prob-marker prob-answer-dot is-correct');
        let value = null;
        let editable = true;
        line.classList.add('prob-line--movable');
        line.setAttribute('role', 'slider');
        line.setAttribute('aria-valuemin', '0');
        line.setAttribute('aria-valuemax', '1');
        line.tabIndex = 0;
        function update({ value: next, editable: canEdit, phase = 'answer', target }) {
            value = next;
            editable = canEdit;
            line.setAttribute('aria-disabled', String(!editable));
            if (value === null) line.removeAttribute('aria-valuenow');
            else line.setAttribute('aria-valuenow', String(value));
            dot.hidden = value === null;
            dot.style.left = `${(value ?? 0) * 100}%`;
            dot.classList.toggle('is-correct', phase === 'correct');
            dot.classList.toggle('is-wrong', phase === 'wrong');
            answer.hidden = phase !== 'wrong' || target === undefined;
            answer.style.left = `${(target ?? 0) * 100}%`;
        }
        function move(next) {
            if (!editable) return;
            update({ value: next, editable: true });
            onChange(next);
        }
        function fromPointer(event) {
            const rect = track.getBoundingClientRect();
            move(snapScale(event.clientX, rect.left, rect.width, steps));
        }
        let dragging = false;
        line.addEventListener('pointerdown', event => {
            if (!editable || event.button > 0) return;
            dragging = true;
            line.setPointerCapture(event.pointerId);
            fromPointer(event);
        });
        line.addEventListener('pointermove', event => { if (dragging) fromPointer(event); });
        line.addEventListener('pointerup', () => { dragging = false; });
        line.addEventListener('pointercancel', () => { dragging = false; });
        line.addEventListener('keydown', event => {
            if (!editable || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1
                : Math.round((value ?? 0) * steps) / steps + (event.key === 'ArrowRight' ? 1 : -1) / steps;
            move(Math.max(0, Math.min(steps, Math.round(next * steps))) / steps);
        });
        update({ value: null, editable: true });
        return { update, focus: () => line.focus() };
    }

    function tapScaleWidget(steps, target, pText = String(target)) {
        return {
            keepValueOnRetry: true,
            render(host, { value, editable, onChange }) {
                const line = drawScale(host, { steps, labels: 'ends' });
                const handle = scaleControl(line, steps, onChange);
                return {
                    update: next => handle.update({ ...next, target }),
                    focus: handle.focus
                };
            },
            isEmpty(value) { return value == null; },
            mark(value) {
                return value === target ? { correct: true, feedback: '' }
                    : { correct: false, feedback: `${pText} is ${Math.round(target * steps)} steps from 0.` };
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
        const { randomInt, shuffle } = engine();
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
        return question.options ? { ...question, options: engine().shuffle(question.options, random) } : { ...question };
    }

    // ---------- generators ----------
    function wordForNumber(random) {
        const { randomInt, shuffle } = engine();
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
        const { randomInt } = engine();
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
        const { randomInt } = engine();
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
        const { randomInt, shuffle } = engine();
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
        const { randomInt } = engine();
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
                unit: '%',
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
        const { randomInt } = engine();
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
        if (new Set(forms.map(form => form.value)).size !== forms.length) return orderQ(random);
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
        // The percentage-last mistake must differ from both other options.
        if (pctLastOpt === rightOpt || pctLastOpt === reverseOpt) return orderQ(random);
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
        const { randomInt, shuffle } = engine();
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
        const { randomInt } = engine();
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
        drawScale, scaleControl, snapScale, fractionHtml, gcd, reduce,
        thingReasons, thingAnswer, thingPool,
        practiceTypes, pick, prepare, generate,
        tapScaleWidget, checks
    };
})();
