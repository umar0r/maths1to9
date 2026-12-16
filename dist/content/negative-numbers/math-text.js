(() => {
    'use strict';

    // Presentation only: answers and saved question data remain plain values.
    const number = '(?:[−-]?£?\\d[\\d,]*(?:\\.\\d+)?|[?□])';
    const fraction = `(?:\\d+ )?\\d+/\\d+`;
    const atom = `(?:${fraction}|\\(${number}\\)|${number})`;
    const expression = new RegExp(`${atom}(?:\\s*[+−×÷=≈<>≤≥-]\\s*${atom})+(?:\\s+remainder\\s+\\d+)?(?:\\s*=)?|${fraction}|[+−×÷=≈<>≤≥-]\\s*${atom}|${atom}\\s*=`, 'g');

    function latex(text) {
        return text.replace(/(?:(\d+) )?(\d+)\/(\d+)/g, (_, whole, top, bottom) => `${whole || ''}\\frac{${top}}{${bottom}}`)
            .replace(/(\d),(?=\d)/g, '$1{,}').replace(/£/g, '\\pounds ')
            .replace(/−/g, '-').replace(/×/g, '\\times ').replace(/÷/g, '\\div ')
            .replace(/≈/g, '\\approx ').replace(/≤/g, '\\le ').replace(/≥/g, '\\ge ')
            .replace(/□/g, '\\square ').replace(/remainder/g, '\\text{ remainder }');
    }

    function parts(value) {
        const text = String(value ?? '');
        if (/^[\s()−+×÷=-]+$/.test(text) && text.trim()) return [{ latex: latex(text), source: text }];
        if (/^(?:[−-]\d+(?:\.\d+)?|\([−-]\d+(?:\.\d+)?\))$/.test(text)) return [{ latex: latex(text), source: text }];
        const result = [];
        let offset = 0;
        for (const match of text.matchAll(expression)) {
            if (match.index > offset) result.push({ text: text.slice(offset, match.index) });
            result.push({ latex: latex(match[0]), source: match[0] });
            offset = match.index + match[0].length;
        }
        if (offset < text.length) result.push({ text: text.slice(offset) });
        return result;
    }

    function render(node, value) {
        node.replaceChildren();
        for (const part of parts(value)) {
            if (part.latex) {
                const span = document.createElement('span');
                span.setAttribute('role', 'img');
                span.setAttribute('aria-label', part.source);
                window.katex.render(part.latex, span, { throwOnError: false, output: 'html' });
                span.firstElementChild?.setAttribute('aria-hidden', 'true');
                node.append(span);
            } else node.append(document.createTextNode(part.text));
        }
        return node;
    }

    // Use only for this lesson's own markup, before it is mounted. SVG pictures
    // and number-card columns keep their existing labels and controls.
    function html(node, source) {
        const template = document.createElement('template');
        template.innerHTML = source;
        const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
        const texts = [];
        while (walker.nextNode()) {
            const text = walker.currentNode;
            if (!text.parentElement?.closest('svg, .digit-card-slot, .digit-column-table')) texts.push(text);
        }
        for (const text of texts) {
            const host = document.createElement('span');
            render(host, text.textContent);
            text.replaceWith(...host.childNodes);
        }
        node.replaceChildren(template.content);
        return node;
    }

    function textLatex(text) {
        return text.split(/(\s+)/).filter(Boolean).map(word => /\s/.test(word) ? '\\ \\allowbreak '
            : `\\text{${word.replace(/[{}$&#_%]/g, character => `\\${character}`)}}`).join('');
    }

    function engine(value) {
        if (typeof value !== 'string') return value;
        const result = parts(value);
        return result.some(part => part.latex) ? { latex: result.map(part => part.latex || textLatex(part.text)).join('') } : value;
    }

    function question(config) {
        const result = { ...config };
        for (const key of ['prompt', 'feedback', 'fallback']) if (key in result) result[key] = engine(result[key]);
        if (config.options) result.options = config.options.map(option => ({ ...option, label: engine(option.label), feedback: engine(option.feedback) }));
        if (config.rules) result.rules = config.rules.map(rule => ({ ...rule, feedback: engine(rule.feedback) }));
        if (config.widget) result.widget = { ...config.widget,
            mark(value) {
                const marked = config.widget.mark(value);
                return { ...marked, feedback: engine(marked.feedback), hint: engine(marked.hint) };
            },
            answerText(value) { return engine(config.widget.answerText(value)); }
        };
        return result;
    }

    window.LessonMath = { render, html, engine, question };
})();
