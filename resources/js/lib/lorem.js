/** Texto de relleno en latín o español. Con la misma semilla siempre sale el mismo texto. */
const latin = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum at vero eos accusamus iusto odio dignissimos ducimus blanditiis praesentium voluptatum deleniti atque corrupti quos dolores quas molestias'.split(' ');
const OPENING = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const spanish = [
    'La mañana empezó con una luz suave sobre los tejados del barrio.', 'En la mesa quedaban dos tazas de café y un cuaderno abierto.', 'Nadie recordaba quién había dejado la ventana entreabierta.', 'El camino bordeaba el río durante varios kilómetros.', 'A lo lejos se escuchaba el rumor de una ciudad que despertaba.',
    'Las hojas secas cubrían el sendero que llevaba hasta la casa.', 'Durante la tarde llegaron visitas de todas partes.', 'Cada habitación guardaba una historia distinta.', 'El viento cambió de dirección y trajo olor a lluvia.', 'Sobre el escritorio había mapas, cartas y una lámpara antigua.',
    'La conversación se alargó hasta que cayó la noche.', 'Los colores del mercado llenaban la plaza entera.', 'Con el tiempo aprendieron a distinguir cada sonido del bosque.', 'La puerta de madera necesitaba una mano de pintura.', 'Un perro dormía a la sombra del único árbol del patio.',
    'El tren pasó puntual, como todos los días.', 'Alguien silbaba una melodía al otro lado de la calle.', 'Las montañas aparecían y desaparecían entre las nubes.', 'En el jardín crecían plantas que nadie había sembrado.', 'La biblioteca abría temprano y cerraba cuando salía el último lector.',
    'Había algo tranquilo en la forma en que se movía el agua.', 'Preparar el viaje les llevó más tiempo que el propio recorrido.', 'Al final del pasillo se encendió una luz.', 'El reloj de la torre marcaba una hora equivocada desde hacía años.', 'Una fila de barcas esperaba quieta junto al muelle.',
    'Las primeras gotas cayeron sobre el toldo de la panadería.', 'Todo parecía más sencillo visto desde la colina.', 'Guardaron las fotografías en una caja de lata.', 'La cocina olía a pan recién hecho y a canela.', 'Nada en aquel lugar tenía prisa.',
];

function generator(seed) {
    let state = (seed * 2654435761) >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function createLorem({ seed = 1, language = 'latin', classic = true }) {
    const random = generator(seed);
    const between = (min, max) => min + Math.floor(random() * (max - min + 1));
    let first = classic && language === 'latin';
    let pool = [];
    let previous = '';
    const word = () => {
        let next;
        do next = latin[between(0, latin.length - 1)];
        while (next === previous);
        return (previous = next);
    };
    const words = (count) => Array.from({ length: count }, word);

    function sentence() {
        if (first) {
            first = false;
            return OPENING;
        }
        if (language === 'spanish') {
            // Se reparten todas las frases antes de repetir alguna.
            if (!pool.length) pool = spanish.map((text) => [random(), text]).sort((a, b) => a[0] - b[0]).map(([, text]) => text);
            return pool.pop();
        }
        const list = words(between(6, 15));
        if (list.length > 9) list[between(3, list.length - 5)] += ',';
        return `${capitalize(list.join(' '))}.`;
    }
    const paragraph = (min, max) => Array.from({ length: between(min, max) }, sentence).join(' ');
    const title = () => (language === 'spanish' ? sentence().split(' ').slice(0, 5).join(' ').replace(/[.,]?(?: (?:el|la|los|las|un|una|de|del|a|al|en|con|y|que|sobre|por|quién|su))*[.,]?$/, '') : capitalize(words(between(3, 5)).join(' ')));
    const exactWords = (count) => {
        const list = [];
        while (list.length < count) list.push(...sentence().split(' '));
        return `${list.slice(0, count).join(' ').replace(/[.,]$/, '')}.`;
    };
    const exactCharacters = (count) => {
        let text = sentence();
        while (text.length < count) text += ` ${sentence()}`;
        return text.slice(0, count).replace(/\s$/, '.');
    };
    return { sentence, paragraph, title, exactWords, exactCharacters, item: () => (language === 'spanish' ? sentence().replace(/\.$/, '') : capitalize(words(between(4, 8)).join(' '))) };
}

export function generateLorem({ mode, count, size, titles, format, ...options }) {
    const lorem = createLorem(options);
    const times = (make) => Array.from({ length: count }, make);
    const html = format === 'html';
    const markdown = format === 'markdown';
    if (mode === 'list') {
        const items = times(lorem.item);
        return html ? `<ul>\n${items.map((item) => `    <li>${item}</li>`).join('\n')}\n</ul>` : items.map((item) => `${markdown ? '-' : '•'} ${item}`).join('\n');
    }
    if (mode === 'paragraphs') {
        const [min, max] = { short: [2, 3], medium: [4, 6], long: [7, 10] }[size];
        return times(() => {
            // El párrafo se crea antes que el título para que "Lorem ipsum…" abra el texto y no el encabezado.
            const body = lorem.paragraph(min, max);
            const heading = titles ? lorem.title() : '';
            if (html) return `${heading ? `<h2>${heading}</h2>\n` : ''}<p>${body}</p>`;
            return `${heading ? `${markdown ? '## ' : ''}${heading}\n\n` : ''}${body}`;
        }).join(html ? '\n' : '\n\n');
    }
    const text = mode === 'sentences' ? times(lorem.sentence).join(' ') : mode === 'words' ? lorem.exactWords(count) : lorem.exactCharacters(count);
    return html ? `<p>${text}</p>` : text;
}
