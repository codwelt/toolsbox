/** Formatea JSON ya validado sin pasar por números de JavaScript, para no perder dígitos. */
export function formatJsonText(text, indent = '    ') {
    const tokens = text.match(/"(?:\\.|[^"\\])*"?|[{}[\],:]|[^\s{}[\],:"]+/g) || [];
    let out = '';
    let depth = 0;
    const newline = () => `\n${indent.repeat(depth)}`;

    tokens.forEach((token, index) => {
        const previous = tokens[index - 1];
        if (token === '{' || token === '[') {
            out += token;
            depth++;
            const next = tokens[index + 1];
            if (next !== undefined && next !== '}' && next !== ']') out += newline();
        } else if (token === '}' || token === ']') {
            depth = Math.max(0, depth - 1);
            if (previous !== '{' && previous !== '[') out += newline();
            out += token;
        } else if (token === ',') {
            out += `,${newline()}`;
        } else if (token === ':') {
            out += ': ';
        } else {
            out += token;
        }
    });

    return out.trimEnd();
}

/** Sangría para XML ya validado. Las etiquetas con texto se dejan intactas. */
export function formatXmlText(xml, indent = '    ') {
    const tokens = xml.match(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^[>]|\[[\s\S]*?\])*>|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/gi) || [];
    const isClose = (t) => t.startsWith('</');
    const isOpen = (t) => /^<[^!?/]/.test(t) && !t.endsWith('/>');
    const isText = (t) => !t.startsWith('<') || t.startsWith('<![CDATA[');

    const lines = [];
    let depth = 0;
    let i = 0;
    const push = (value) => lines.push(indent.repeat(depth) + value);

    while (i < tokens.length) {
        const token = tokens[i];
        if (isText(token) && !token.trim()) {
            i++;
            continue;
        }

        if (isOpen(token)) {
            // Si el elemento contiene texto directo, se copia completo para no alterar su valor.
            let level = 1;
            let mixed = false;
            let end = i + 1;
            for (; end < tokens.length && level > 0; end++) {
                const current = tokens[end];
                if (level === 1 && isText(current) && (current.trim() || isClose(tokens[end + 1] || '')) && (current.trim() || end === i + 1)) mixed = true;
                if (isOpen(current)) level++;
                else if (isClose(current)) level--;
            }
            const empty = isClose(tokens[i + 1] || '');
            if (mixed || empty) {
                push(tokens.slice(i, end).join(''));
                i = end;
                continue;
            }
            push(token);
            depth++;
        } else if (isClose(token)) {
            depth = Math.max(0, depth - 1);
            push(token);
        } else {
            push(token.trim());
        }
        i++;
    }

    return lines.join('\n');
}

const VOID_TAGS = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const OPTIONAL_CLOSE = new Set('li p dt dd option optgroup tr td th thead tbody tfoot colgroup rt rp html head body'.split(' '));

function position(text, index) {
    const before = text.slice(0, index).split('\n');
    return { index, line: before.length, column: before[before.length - 1].length + 1 };
}

/** Primer error de estructura del HTML, aceptando lo que HTML5 permite (etiquetas vacías, cierres opcionales…). */
export function findHtmlError(html) {
    const pattern = /<!--[\s\S]*?(?:-->|$)|<!doctype[^>]*>|<\/?([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^'">])*)(>|$)/gi;
    const stack = [];
    let foreign = 0;
    let match;

    while ((match = pattern.exec(html))) {
        const [raw, name, attributes, end] = match;
        if (raw.startsWith('<!--')) {
            if (!raw.endsWith('-->')) return { message: 'Hay un comentario sin cerrar', ...position(html, match.index) };
            continue;
        }
        if (!name) continue;

        const tag = name.toLowerCase();
        if (end !== '>') return { message: `La etiqueta <${tag}> no está completa`, ...position(html, match.index) };

        if (raw.startsWith('</')) {
            if (VOID_TAGS.has(tag)) continue;
            while (stack.length && stack[stack.length - 1].tag !== tag && OPTIONAL_CLOSE.has(stack[stack.length - 1].tag)) stack.pop();
            const open = stack[stack.length - 1];
            if (!open || open.tag !== tag) {
                const message = open
                    ? `Se cierra </${tag}>, pero <${open.tag}> sigue abierta`
                    : `Se cierra </${tag}>, pero no estaba abierta`;
                return { message, ...position(html, match.index) };
            }
            stack.pop();
            if (tag === 'svg' || tag === 'math') foreign--;
            continue;
        }

        if (VOID_TAGS.has(tag) || (foreign && attributes.trimEnd().endsWith('/'))) continue;
        if (tag === 'svg' || tag === 'math') {
            if (attributes.trimEnd().endsWith('/')) continue;
            foreign++;
        }
        stack.push({ tag, index: match.index });

        if (['script', 'style', 'textarea', 'title'].includes(tag)) {
            const close = new RegExp(`</${tag}\\s*>`, 'gi');
            close.lastIndex = pattern.lastIndex;
            const found = close.exec(html);
            if (!found) return { message: `Falta cerrar <${tag}>`, ...position(html, match.index) };
            pattern.lastIndex = found.index;
        }
    }

    const pending = stack.filter((item) => !OPTIONAL_CLOSE.has(item.tag)).pop();
    return pending ? { message: `Falta cerrar <${pending.tag}>`, ...position(html, pending.index) } : null;
}

/** Errores de estructura del CSS: llaves, comillas, comentarios y declaraciones sin ":". */
export function findCssErrors(css) {
    const errors = [];
    const braces = [];
    let parens = 0;
    let statement = '';
    let statementStart = 0;
    const report = (message, index) => {
        const { line, column } = position(css, index);
        errors.push(`${message} (línea ${line}, columna ${column}).`);
    };
    const checkDeclaration = () => {
        const value = statement.trim();
        if (braces.length && value && !value.startsWith('@') && !/^[-\w$*]+\s*:\s*\S/.test(value)) {
            report(`"${value.slice(0, 40)}" no es una declaración válida`, statementStart);
        }
    };

    for (let i = 0; i < css.length; i++) {
        const ch = css[i];
        if (ch === '/' && css[i + 1] === '*') {
            const end = css.indexOf('*/', i + 2);
            if (end === -1) {
                report('Hay un comentario sin cerrar', i);
                return errors;
            }
            i = end + 1;
            continue;
        }
        if (!statement.trim()) statementStart = i;
        if (ch === '\\') {
            statement += css.slice(i, i + 2);
            i++;
            continue;
        }
        if (ch === '"' || ch === "'") {
            let end = i + 1;
            while (end < css.length && css[end] !== ch && css[end] !== '\n') end += css[end] === '\\' ? 2 : 1;
            if (css[end] !== ch) {
                report('Hay un texto con comillas sin cerrar', i);
                return errors;
            }
            statement += css.slice(i, end + 1);
            i = end;
            continue;
        }
        if (ch === '(') parens++;
        if (ch === ')') parens = Math.max(0, parens - 1);
        if (parens && ch !== '{' && ch !== '}') {
            statement += ch;
            continue;
        }
        if (ch === '{') {
            braces.push(i);
            statement = '';
        } else if (ch === '}') {
            if (parens) report('Falta cerrar un paréntesis', statementStart);
            parens = 0;
            checkDeclaration();
            if (!braces.length) report('Sobra una llave de cierre "}"', i);
            braces.pop();
            statement = '';
        } else if (ch === ';') {
            checkDeclaration();
            statement = '';
        } else {
            statement += ch;
        }
    }

    if (parens) report('Falta cerrar un paréntesis', statementStart);
    if (braces.length) report('Falta cerrar una llave "{"', braces[braces.length - 1]);
    return errors;
}

/** Error de sintaxis de JavaScript (módulos y scripts), o null. Nunca ejecuta el código. */
export async function findJsError(code) {
    const { parse } = await import('acorn');
    const options = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true };
    try {
        parse(code, { ...options, sourceType: 'module' });
        return null;
    } catch (moduleError) {
        try {
            parse(code, { ...options, sourceType: 'script' });
            return null;
        } catch (scriptError) {
            const error = /^\s*(import|export)\b/m.test(code) ? moduleError : scriptError;
            return { message: error.message.replace(/\s*\(\d+:\d+\)$/, ''), index: error.pos, line: error.loc.line, column: error.loc.column + 1 };
        }
    }
}

export async function beautify(kind, code, indent = '    ') {
    const { default: library } = await import('js-beautify');
    const options = {
        indent_size: indent === '\t' ? 1 : indent.length,
        indent_char: indent[0],
        end_with_newline: false,
        max_preserve_newlines: 2,
    };
    if (kind === 'html') return library.html(code, { ...options, wrap_line_length: 0, indent_inner_html: true, extra_liners: [] });
    if (kind === 'css') return library.css(code, options);
    return library.js(code, { ...options, e4x: true });
}

/** Quita comentarios y espacios repetidos sin tocar pre, textarea, script ni style. */
export function minifyHtml(html) {
    const kept = [];
    const text = html.replace(/<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>/gi, (match) => `\u0000${kept.push(match) - 1}\u0000`);
    return text
        .replace(/<!--(?!\[if|<!)[\s\S]*?-->/g, '')
        .replace(/\s+/g, ' ')
        // Entre etiquetas de bloque el espacio no se ve; entre las de texto sí.
        .replace(/ ?(<\/?(?:!doctype|html|head|body|meta|link|title|div|section|article|header|footer|main|nav|aside|ul|ol|li|dl|dt|dd|table|thead|tbody|tfoot|tr|td|th|p|h[1-6]|form|fieldset|figure|figcaption|hr|br|option|select)\b(?:"[^"]*"|'[^']*'|[^'">])*>) ?/gi, '$1')
        .replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)])
        .trim();
}

export function minifyXml(xml) {
    return xml
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/>\s+</g, '><')
        .trim();
}

/** XML ya validado a un objeto. Los atributos llevan @ y el texto suelto queda en #text. */
export function xmlToObject(element) {
    const result = {};
    for (const { name, value } of element.attributes) result[`@${name}`] = value;
    let text = '';
    for (const node of element.childNodes) {
        if (node.nodeType === 3 || node.nodeType === 4) text += node.nodeValue;
        if (node.nodeType !== 1) continue;
        const value = xmlToObject(node);
        if (!Object.hasOwn(result, node.nodeName)) result[node.nodeName] = value;
        else if (Array.isArray(result[node.nodeName])) result[node.nodeName].push(value);
        else result[node.nodeName] = [result[node.nodeName], value];
    }
    text = text.trim();
    if (!Object.keys(result).length) return text;
    if (text) result['#text'] = text;
    return result;
}

/** Quita comentarios y espacios sin reescribir reglas ni valores, para no perder CSS moderno (anidado, @layer…). */
export function minifyCss(css) {
    const kept = [];
    return css
        // Los textos y las url() pueden contener // o espacios que sí importan.
        .replace(/\/\*!?[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\(\s*[^"')\s][^)]*\)|\/\/[^\n]*/gi, (match) =>
            match.startsWith('/*!') || !match.startsWith('/') ? `\u0000${kept.push(match) - 1}\u0000` : match.startsWith('/*') ? ' ' : ''
        )
        .replace(/\s+/g, ' ')
        .replace(/ ?([{};,]) ?/g, '$1')
        .replace(/: /g, ':')
        .replace(/;+}/g, '}')
        .replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)])
        .trim();
}
