/** Métricas de texto compartidas por el contador y el analizador. */
import { normalizeText } from './text';

const WORD = /[\p{L}\p{N}\p{M}]+(?:['’.,\-][\p{L}\p{N}\p{M}]+)*/gu;
const STOPWORDS = new Set(
    normalizeText(`a al algo ante antes aquel aquella aquellas aquellos aqui asi aun aunque bajo bien cada casi como con contra cual cuales cuando cuanto de del desde donde dos durante e el ella ellas ellos en entre era eran eres es esa esas ese eso esos esta estaba estado estan estar estas este esto estos estoy fue fueron ha habia hace hacer hacia han hasta hay la las le les lo los mas me mi mientras mis mismo mucho muy nada ni no nos nosotros nuestra nuestras nuestro nuestros o os otra otras otro otros para pero poco por porque pues puede pueden que quien quienes se sea sean segun ser si sido sin sobre solo son su sus tal tambien tan tanto te tener tiene tienen toda todas todo todos tu tus u un una unas uno unos usted ustedes va van vez y ya yo
    the and of to in is it that for on with as are was be by this from or an at not you your we our they their have has had but can will if its which`).split(/\s+/)
);

export const getWords = (text) => text.match(WORD) || [];

/** Oraciones: corta en . ! ? … seguidos de espacio y en saltos de línea; respeta 3.5, abreviaturas comunes e iniciales. */
export function getSentences(text) {
    return text
        .replace(/\b(Sra?s?|Dra?s?|Ing|Lic|Prof|Av|etc|ej|pág|núm|vs|Ud|Uds|EE|UU|[A-ZÁÉÍÓÚÑ])\.(?=\s+\S)/g, '$1\u0001')
        .split(/(?<=[.!?…]["'”’»)]*)\s+|\n+/)
        .map((sentence) => sentence.replace(/\u0001/g, '.').trim())
        .filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));
}

export const getParagraphs = (text) => text.split(/\n+/).filter((paragraph) => paragraph.trim());

export function countGraphemes(text) {
    if (typeof Intl.Segmenter !== 'function') return [...text].length;
    let total = 0;
    for (const _ of new Intl.Segmenter('es').segment(text)) total++; // eslint-disable-line no-unused-vars
    return total;
}

export function textStats(text) {
    const words = getWords(text);
    const characters = countGraphemes(text);
    const sentences = getSentences(text);
    return {
        words: words.length,
        characters,
        charactersNoSpaces: countGraphemes(text.replace(/\s/g, '')),
        sentences: sentences.length,
        paragraphs: getParagraphs(text).length,
        lines: text ? text.split('\n').length : 0,
        uniqueWords: new Set(words.map((word) => word.toLowerCase())).size,
        averageWord: words.length ? words.reduce((sum, word) => sum + word.length, 0) / words.length : 0,
        averageSentence: sentences.length ? words.length / sentences.length : 0,
        pages: words.length / 500,
    };
}

export function formatDuration(minutes) {
    const seconds = Math.round(minutes * 60);
    if (seconds < 60) return `${seconds} s`;
    const hours = Math.floor(seconds / 3600);
    const rest = Math.floor((seconds % 3600) / 60);
    if (hours) return `${hours} h ${rest} min`;
    return seconds % 60 ? `${rest} min ${seconds % 60} s` : `${rest} min`;
}

/** Frases de `size` palabras más usadas, con su densidad. No cruza el final de una oración. */
export function topPhrases(text, size = 1, { stopwords = false, limit = 10, minimum = size > 1 ? 2 : 1 } = {}) {
    const total = getWords(text).length;
    const counts = new Map();
    for (const sentence of getSentences(text)) {
        const words = getWords(sentence).map((word) => word.toLowerCase());
        for (let i = 0; i + size <= words.length; i++) {
            const group = words.slice(i, i + size);
            const isStop = (word) => STOPWORDS.has(normalizeText(word)) || (word.length < 2 && !/\d/.test(word));
            // En frases basta con que no empiecen ni terminen en palabra vacía: "tienda de ropa" sí, "de ropa" no.
            if (!stopwords && (isStop(group[0]) || isStop(group[size - 1]))) continue;
            const phrase = group.join(' ');
            counts.set(phrase, (counts.get(phrase) || 0) + 1);
        }
    }
    return [...counts]
        .filter(([, count]) => count >= minimum)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
        .slice(0, limit)
        .map(([phrase, count]) => ({ phrase, count, density: (count / total) * 100 }));
}

/** Caracteres según X: las URL valen 23 y los emojis y alfabetos no latinos, 2. */
export function xLength(text) {
    const withoutUrls = text.replace(/https?:\/\/\S+/g, () => '\u0001'.repeat(23)).normalize('NFC');
    const segments = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('es').segment(withoutUrls)].map((item) => item.segment) : [...withoutUrls];
    return segments.reduce((sum, segment) => {
        if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment)) return sum + 2;
        return sum + [...segment].reduce((size, char) => {
            const code = char.codePointAt(0);
            const light = code <= 4351 || (code >= 8192 && code <= 8205) || (code >= 8208 && code <= 8223) || (code >= 8242 && code <= 8247);
            return size + (light ? 1 : 2);
        }, 0);
    }, 0);
}

const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;

/** Un SMS admite 160 caracteres; con á, í, ó, ú o emojis baja a 70. En varios mensajes, 153 y 67. */
export function smsInfo(text) {
    const simple = GSM.test(text);
    const length = simple ? text.length + (text.match(/[\^{}\\[~\]|€]/g) || []).length : text.length;
    const single = simple ? 160 : 70;
    return { length, limit: single, messages: length <= single ? (length ? 1 : 0) : Math.ceil(length / (simple ? 153 : 67)), simple };
}

export const textTransforms = {
    upper: (text) => text.toLocaleUpperCase('es'),
    lower: (text) => text.toLocaleLowerCase('es'),
    title: (text) => text.toLocaleLowerCase('es').replace(/(^|[\s("'“¿¡«\-])(\p{L})/gu, (_, before, letter) => before + letter.toLocaleUpperCase('es')),
    sentence: (text) => text.toLocaleLowerCase('es').replace(/(^|[.!?…]\s+|\n\s*)([^\p{L}\p{N}\n]*)(\p{L})/gu, (_, before, symbols, letter) => before + symbols + letter.toLocaleUpperCase('es')),
    spaces: (text) => text.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/ +([,.;:!?])/g, '$1').trim(),
    blankLines: (text) => text.replace(/\n(?:[^\S\n]*\n)+/g, '\n'),
    joinLines: (text) => text.replace(/([^\n])\n(?!\n)/g, '$1 ').replace(/ {2,}/g, ' '),
    duplicateLines: (text) => {
        const seen = new Set();
        return text.split('\n').filter((line) => !line.trim() || (!seen.has(line) && seen.add(line))).join('\n');
    },
    sortLines: (text) => text.split('\n').sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).join('\n'),
    accents: (text) => text.normalize('NFD').replace(/([nN])\u0303/g, '$1\u0001').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, '\u0303').normalize('NFC'),
};

/** Sílabas de una palabra en español: diptongos cuentan una, hiatos con tilde en í/ú cuentan dos. */
export function countSyllables(word) {
    const text = word
        .toLowerCase()
        .normalize('NFC')
        .replace(/qu(?=[eiéí])/g, 'q')
        .replace(/gu(?=[eiéí])/g, 'g')
        .replace(/y(?![aeiouáéíóú])/g, 'i');
    const groups = text.match(/[aeiouáéíóúüï]+(?:h[aeiouáéíóúü]+)*/g) || [];
    let total = 0;
    for (const group of groups) {
        const vowels = group.replace(/h/g, '');
        total++;
        for (let i = 1; i < vowels.length; i++) {
            const strong = (vowel) => 'aeoáéóíú'.includes(vowel);
            if (strong(vowels[i - 1]) && strong(vowels[i])) total++;
        }
    }
    return Math.max(1, total);
}

const inflesz = [
    [80, 'Muy fácil', 'Primaria, cómic', 'success'],
    [65, 'Bastante fácil', 'Prensa popular, novela sencilla', 'success'],
    [55, 'Normal', 'Prensa general', 'primary'],
    [40, 'Algo difícil', 'Prensa especializada, bachillerato', 'warning'],
    [-Infinity, 'Muy difícil', 'Textos universitarios y científicos', 'danger'],
];

/** Lecturabilidad para español: Szigriszt-Pazos con la escala INFLESZ y Fernández Huerta. */
export function readability(text) {
    const words = getWords(text).filter((word) => /\p{L}/u.test(word));
    const sentences = getSentences(text).length;
    if (!words.length || !sentences) return null;
    const syllables = words.reduce((sum, word) => sum + countSyllables(word), 0);
    const perWord = syllables / words.length;
    const perSentence = words.length / sentences;
    const score = 206.835 - 62.3 * perWord - perSentence;
    const [, label, audience, tone] = inflesz.find(([minimum]) => score >= minimum);
    const clamp = (value) => Math.min(100, Math.max(0, value));
    return { score: clamp(score), fernandezHuerta: clamp(206.84 - 60 * perWord - 1.02 * perSentence), label, audience, tone, syllablesPerWord: perWord, wordsPerSentence: perSentence };
}
