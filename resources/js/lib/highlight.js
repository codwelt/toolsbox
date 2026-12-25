const escapeHtml = (value) => value.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

// Cada grupo de captura, en orden, recibe la clase de la misma posición.
const GRAMMARS = {
    json: [/("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(-?\b\d[\d.eE+-]*\b)|\b(true|false|null)\b/g, ['key', 'string', 'number', 'word']],
    markup: [/(<!--[\s\S]*?-->)|(<\/?[\w:-]+|\/?>|<[!?][\w-]+|\?>)|([\w:@-]+(?==["']))|("[^"]*"|'[^']*')(?=[\s/>?])/g, ['comment', 'key', 'word', 'string']],
    css: [/(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([\w-]+(?=\s*:[^{}]*[;}]))|(#[\da-fA-F]{3,8}\b|-?\b\d[\d.]*(?:%|[a-z]+)?)|(@[\w-]+)/g, ['comment', 'string', 'key', 'number', 'word']],
    script: [/(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(\d[\d_.eExXa-fA-F]*)\b|\b(async|await|break|case|catch|class|const|continue|default|delete|do|else|export|extends|false|finally|for|from|function|if|import|in|instanceof|interface|let|new|null|of|return|static|super|switch|this|throw|true|try|type|typeof|undefined|var|void|while|yield|string|number|boolean|unknown|True|False|None)\b/g, ['comment', 'string', 'number', 'word']],
    yaml: [/^(\s*(?:- )*[^\s:#][^:\n]*(?=:(?:\s|$)))|("(?:\\.|[^"\\])*"|'[^']*')|\b(true|false|null|-?\d[\d.]*)\b/gm, ['key', 'string', 'number']],
};
const LANGUAGES = { json: 'json', xml: 'markup', html: 'markup', css: 'css', js: 'script', ts: 'script', php: 'script', python: 'script', yaml: 'yaml' };

/** HTML con colores. El código se escapa siempre; los textos muy largos se dejan sin color para no trabar la página. */
export function highlight(code, language) {
    const grammar = GRAMMARS[LANGUAGES[language]];
    if (!grammar || code.length > 150000) return escapeHtml(code);
    const [pattern, classes] = grammar;
    let result = '';
    let last = 0;
    for (const match of code.matchAll(pattern)) {
        const group = classes.findIndex((_, index) => match[index + 1] !== undefined);
        if (group < 0) continue;
        result += `${escapeHtml(code.slice(last, match.index))}<span class="hl-${classes[group]}">${escapeHtml(match[0])}</span>`;
        last = match.index + match[0].length;
    }
    return result + escapeHtml(code.slice(last));
}
