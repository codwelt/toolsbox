/*
 * Lector de JSON que conserva cada valor tal como está escrito: JSON.parse redondea los números de más
 * de 16 cifras (cédulas, identificadores) y aquí eso cambiaría los datos de la persona.
 * Se usa después de validar con JSON.parse.
 *
 * Nodo: { type: object | array | string | number | boolean | null, raw?, children?: [{ key?, node }] }
 */
export function parseTree(text) {
    const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g) || [];
    let position = 0;
    const read = () => {
        const token = tokens[position++];
        if (token === '{' || token === '[') {
            const isObject = token === '{';
            const close = isObject ? '}' : ']';
            const children = [];
            while (tokens[position] !== close) {
                if (tokens[position] === ',') position++;
                let key;
                if (isObject) {
                    key = JSON.parse(tokens[position]);
                    position += 2;
                }
                children.push({ key, node: read() });
            }
            position++;
            return { type: isObject ? 'object' : 'array', children };
        }
        const type = token[0] === '"' ? 'string' : token === 'true' || token === 'false' ? 'boolean' : token === 'null' ? 'null' : 'number';
        return { type, raw: token };
    };
    return read();
}

export function sortKeys(node) {
    if (!node.children) return node;
    const children = node.children.map((child) => ({ key: child.key, node: sortKeys(child.node) }));
    if (node.type === 'object') children.sort((a, b) => a.key.localeCompare(b.key, 'es', { numeric: true }));
    return { ...node, children };
}

export function stringify(node, indent = '', depth = 0) {
    if (!node.children) return node.raw;
    const [open, close] = node.type === 'object' ? '{}' : '[]';
    if (!node.children.length) return open + close;
    const items = node.children.map(({ key, node: child }) => (node.type === 'object' ? `${JSON.stringify(key)}:${indent ? ' ' : ''}` : '') + stringify(child, indent, depth + 1));
    if (!indent) return open + items.join(',') + close;
    const pad = indent.repeat(depth + 1);
    return `${open}\n${pad}${items.join(`,\n${pad}`)}\n${indent.repeat(depth)}${close}`;
}

export function describe(node) {
    const totals = { keys: 0, depth: 0, duplicates: [] };
    const walk = (current, depth, path) => {
        totals.depth = Math.max(totals.depth, depth);
        const seen = new Set();
        current.children?.forEach(({ key, node: child }, index) => {
            if (current.type === 'object') {
                totals.keys++;
                if (seen.has(key)) totals.duplicates.push(childPath(path, current.type, key));
                seen.add(key);
            }
            walk(child, depth + 1, childPath(path, current.type, key ?? index));
        });
    };
    walk(node, 0, '$');
    return totals;
}

export function childPath(path, type, key) {
    if (type === 'array') return `${path}[${key}]`;
    return /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
}

const plain = (node) => (node.type === 'string' ? JSON.parse(node.raw) : node.type === 'null' ? '' : node.raw);

/** Tabla con una columna por campo; los objetos anidados se separan con puntos. */
export function toTable(node) {
    let rows = node;
    if (node.type === 'object') {
        // Muchas API envuelven la lista: { "data": [ … ] }.
        const lists = node.children.filter(({ node: child }) => child.type === 'array' && child.children.some((item) => item.node.type === 'object'));
        rows = lists.length === 1 ? lists[0].node : { type: 'array', children: [{ node }] };
    }
    if (rows.type !== 'array') rows = { type: 'array', children: [{ node: rows }] };
    const columns = [];
    const records = rows.children.map(({ node: item }) => {
        const record = new Map();
        const put = (name, value) => {
            if (!columns.includes(name)) columns.push(name);
            record.set(name, value);
        };
        const flatten = (current, prefix) => {
            if (current.type === 'object' && current.children.length) current.children.forEach(({ key, node: child }) => flatten(child, prefix ? `${prefix}.${key}` : key));
            else if (current.type === 'array') put(prefix || 'valor', current.children.every(({ node: child }) => !child.children) ? current.children.map(({ node: child }) => plain(child)).join(' | ') : stringify(current));
            else put(prefix || 'valor', current.children ? '' : plain(current));
        };
        if (item.type === 'array') item.children.forEach(({ node: child }, index) => flatten(child, String(index + 1)));
        else flatten(item, '');
        return record;
    });
    return { columns, rows: records.map((record) => columns.map((name) => record.get(name) ?? '')) };
}

export function toCsv(node, delimiter = ',') {
    const { columns, rows } = toTable(node);
    const escape = (value) => (/["\n\r]/.test(value) || value.includes(delimiter) || value !== value.trim() ? `"${value.replace(/"/g, '""')}"` : value);
    return [columns, ...rows].map((row) => row.map(escape).join(delimiter)).join('\r\n');
}

const isIdentifier = (key) => /^[A-Za-z_$][\w$]*$/.test(key);
const typeName = (key) => {
    const name = key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/(?:^|[^A-Za-z0-9]+)([A-Za-z0-9]?)/g, (_, letter) => letter.toUpperCase());
    return /^[A-Za-z]/.test(name) ? name : `Tipo${name}`;
};

/** Interfaces de TypeScript a partir de un ejemplo. */
export function toTypeScript(node, root = 'Raiz') {
    const blocks = [];
    const used = new Set();
    const unique = (name) => {
        let candidate = name;
        for (let i = 2; used.has(candidate); i++) candidate = `${name}${i}`;
        used.add(candidate);
        return candidate;
    };
    const describeType = (nodes, name) => {
        const types = new Set();
        const objects = nodes.filter((item) => item.type === 'object');
        const arrays = nodes.filter((item) => item.type === 'array');
        nodes.filter((item) => !item.children).forEach((item) => types.add(item.type));
        if (objects.length) {
            const own = unique(name);
            const slot = blocks.push('') - 1;
            const fields = new Map();
            objects.forEach((item) => item.children.forEach(({ key, node: child }) => fields.set(key, [...(fields.get(key) || []), child])));
            const lines = [...fields].map(([key, values]) => `    ${isIdentifier(key) ? key : JSON.stringify(key)}${values.length < objects.length ? '?' : ''}: ${describeType(values, typeName(key))};`);
            blocks[slot] = `export interface ${own} {\n${lines.join('\n')}\n}`;
            types.add(own);
        }
        if (arrays.length) {
            const items = arrays.flatMap((item) => item.children.map(({ node: child }) => child));
            const inner = items.length ? describeType(items, name.length > 2 && name.endsWith('s') ? name.slice(0, -1) : `${name}Item`) : 'unknown';
            types.add(inner.includes('|') ? `(${inner})[]` : `${inner}[]`);
        }
        return [...types].join(' | ');
    };
    const type = describeType([node], root);
    return [node.type === 'object' ? '' : `export type ${root} = ${type};`, ...blocks].filter(Boolean).join('\n\n');
}

const phpString = (value) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/** Literal de otro lenguaje. Los números se copian tal como están escritos. */
export function toLiteral(node, language, indent = '    ', depth = 0) {
    const pad = indent.repeat(depth + 1);
    const end = indent.repeat(depth);
    if (!node.children) {
        if (node.type === 'string') return language === 'php' ? phpString(JSON.parse(node.raw)) : node.raw;
        if (language === 'python' && node.type !== 'number') return { true: 'True', false: 'False', null: 'None' }[node.raw];
        return node.raw;
    }
    const isObject = node.type === 'object';
    const [open, close] = language === 'php' ? ['[', ']'] : isObject ? ['{', '}'] : ['[', ']'];
    if (!node.children.length) return open + close;
    const items = node.children.map(({ key, node: child }) => {
        const value = toLiteral(child, language, indent, depth + 1);
        if (!isObject) return value;
        if (language === 'php') return `${phpString(key)} => ${value}`;
        if (language === 'python') return `${JSON.stringify(key)}: ${value}`;
        return `${isIdentifier(key) ? key : JSON.stringify(key)}: ${value}`;
    });
    return `${open}\n${pad}${items.join(`,\n${pad}`)}${language === 'json' ? '' : ','}\n${end}${close}`;
}

const RULES = [
    [/Expected double-quoted property name|Expected property name|expected property name/i, 'Se esperaba el nombre de una propiedad entre comillas dobles. Revisa si sobra una coma'],
    [/Expected ',' or '[}\]]'|expected ',' or/i, 'Falta una coma o un cierre de llave o corchete'],
    [/Unterminated string|unterminated string/i, 'Hay un texto con comillas sin cerrar'],
    [/Unexpected end|end of data/i, 'El JSON está incompleto: falta cerrar una llave, un corchete o unas comillas'],
    [/control character/i, 'Hay un salto de línea o un tabulador dentro de un texto. Escríbelo como \\n o \\t'],
    [/escape/i, 'Hay una barra invertida (\\) mal usada dentro de un texto'],
    [/after JSON|after JSON data/i, 'Hay contenido de más después del final del JSON'],
];

/** Error en español con línea y columna, o null si el JSON es válido. */
export function findJsonError(text) {
    try {
        JSON.parse(text);
        return null;
    } catch (error) {
        const found = error.message.match(/position (\d+)/i);
        const place = error.message.match(/line (\d+) column (\d+)/i);
        let index = found ? Number(found[1]) : null;
        if (index === null && /end/i.test(error.message)) index = text.trimEnd().length;
        let line = place ? Number(place[1]) : null;
        let column = place ? Number(place[2]) : null;
        if (index !== null && !place) {
            const before = text.slice(0, index).split('\n');
            line = before.length;
            column = before.at(-1).length + 1;
        }
        const rule = RULES.find(([pattern]) => pattern.test(error.message));
        const token = error.message.match(/Unexpected token '?(.)'?/i);
        return { message: rule?.[1] || (token ? `Símbolo inesperado "${token[1]}"` : 'El JSON no es válido'), line, column };
    }
}
