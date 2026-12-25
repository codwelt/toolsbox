const BLOCKS = new Set('address article aside blockquote dd div dl dt fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section table tbody thead tfoot tr ul body'.split(' '));
const SPACED = new Set('p h1 h2 h3 h4 h5 h6 ul ol table blockquote pre dl figure'.split(' '));

function parse(html) {
    // DOMParser no ejecuta scripts ni carga imágenes del código pegado.
    const { body } = new DOMParser().parseFromString(html, 'text/html');
    body.querySelectorAll('script, style, noscript, template, head').forEach((node) => node.remove());
    return body;
}

export function htmlToText(html, { links, images, keepLines, bullets }) {
    const body = parse(html);
    if (!keepLines) {
        body.querySelectorAll('br').forEach((node) => node.replaceWith(' '));
        body.querySelectorAll('*').forEach((node) => BLOCKS.has(node.localName) && node.append(' '));
    }
    let out = '';
    const breakLine = (count) => {
        out = out.replace(/[ \t]+$/, '');
        const present = out.match(/\n*$/)[0].length;
        if (out) out += '\n'.repeat(Math.max(0, count - present));
    };
    const walk = (node, isPre, list) => {
        if (node.nodeType === 3) {
            const text = isPre ? node.nodeValue : node.nodeValue.replace(/[\s\u00a0]+/g, ' ');
            out += !isPre && /(^|\s)$/.test(out) ? text.replace(/^ /, '') : text;
            return;
        }
        if (node.nodeType !== 1) return;
        const tag = node.localName;
        if (tag === 'br') {
            out = `${out.replace(/[ \t]+$/, '')}\n`;
            return;
        }
        if (tag === 'img') {
            if (images && node.getAttribute('alt')) out += `[Imagen: ${node.getAttribute('alt')}]`;
            return;
        }
        const isBlock = BLOCKS.has(tag) && keepLines;
        const nested = (tag === 'ul' || tag === 'ol') && list;
        if (isBlock) breakLine(SPACED.has(tag) && !nested ? 2 : 1);
        if (tag === 'li' && bullets && keepLines) {
            const level = list?.level ?? 0;
            out += '  '.repeat(level) + (list?.ordered ? `${++list.index}. ` : '- ');
        }
        if ((tag === 'td' || tag === 'th') && node.previousElementSibling) out += keepLines ? '\t' : ' ';
        const start = out.length;
        const childList = tag === 'ul' || tag === 'ol' ? { ordered: tag === 'ol', index: (Number(node.getAttribute('start')) || 1) - 1, level: list ? list.level + 1 : 0 } : list;
        node.childNodes.forEach((child) => walk(child, isPre || tag === 'pre', childList));
        const href = node.getAttribute('href');
        if (tag === 'a' && links && href && !/^(#|javascript:)/i.test(href) && out.slice(start).trim() !== href.replace(/^mailto:/, '')) out += ` (${href.replace(/^mailto:/, '')})`;
        if (isBlock) breakLine(SPACED.has(tag) && !nested ? 2 : 1);
    };
    walk(body, false, null);
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function htmlToMarkdown(html) {
    const { default: Turndown } = await import('turndown');
    const service = new Turndown({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '*' });
    service.addRule('tachado', { filter: ['del', 's'], replacement: (content) => `~~${content}~~` });
    service.addRule('tabla', {
        filter: 'table',
        replacement: (_, node) => {
            const rows = [...node.rows].map((row) => [...row.cells].map((cell) => cell.textContent.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|')));
            if (!rows.length) return '';
            const width = Math.max(...rows.map((row) => row.length));
            const line = (cells) => `| ${Array.from({ length: width }, (_, index) => cells[index] ?? '').join(' | ')} |`;
            return `\n\n${[line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
        },
    });
    return service.turndown(parse(html)).trim();
}

/** Lista de enlaces sin repetir. */
export function htmlLinks(html) {
    const seen = new Set();
    return [...parse(html).querySelectorAll('a[href]')]
        .map((link) => ({ url: link.getAttribute('href').trim(), text: link.textContent.replace(/\s+/g, ' ').trim() }))
        .filter(({ url }) => url && !seen.has(url) && seen.add(url))
        .map(({ url, text }) => (text ? `${text}\t${url}` : url))
        .join('\n');
}
