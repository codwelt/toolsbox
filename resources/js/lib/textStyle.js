/** Revisión de estilo para el analizador de texto (español). */
import { getSentences, getWords, topPhrases } from './textStats';
import { normalizeText } from './text';

const FILLERS = ['a nivel de', 'en base a', 'a día de hoy', 'el hecho de que', 'con el fin de', 'a la hora de', 'en relación con', 'cabe destacar', 'cabe mencionar', 'hay que tener en cuenta', 'es decir', 'en definitiva', 'de cara a', 'llevar a cabo', 'en el marco de', 'debido al hecho de que'];
const STOCK = ['en el mundo actual', 'en la era digital', 'en un mundo cada vez más', 'es importante destacar', 'es importante tener en cuenta', 'cabe destacar que', 'en conclusión', 'en resumen', 'desempeña un papel crucial', 'juega un papel fundamental', 'juega un papel crucial', 'no solo', 'sino también', 'descubre cómo', 'sumérgete', 'desbloquea', 'lleva tu', 'al siguiente nivel', 'un sinfín de', 'una amplia gama de', 'sin lugar a dudas', 'un abanico de', 'potenciar', 'optimizar'];
const LEFTOVERS = [
    [/como (?:modelo de lenguaje|(?:una )?inteligencia artificial)|as an ai language model/i, 'Menciona ser un modelo de lenguaje o una IA'],
    [/utm_source=(?:chatgpt|openai|copilot|perplexity)[\w.]*/i, 'Tiene enlaces copiados desde un asistente de IA'],
    [/:?contentReference\[oaicite|oai_citation|\bturn\d+(?:search|view)\d+/i, 'Conserva marcas de citas de ChatGPT'],
    [/^(?:claro|por supuesto|¡claro!?)[,!.:]? (?:aquí|aqui) (?:tienes|está)/im, 'Empieza como la respuesta de un asistente («Claro, aquí tienes…»)'],
    [/\[(?:tu nombre|nombre de la empresa|inserta[^\]]*|insertar[^\]]*)\]/i, 'Quedan espacios sin completar, como [tu nombre]'],
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findList(text, list) {
    return list
        .map((phrase) => ({ phrase, count: (text.match(new RegExp(`(?<![\\p{L}])${escape(phrase)}(?![\\p{L}])`, 'giu')) || []).length }))
        .filter((item) => item.count);
}

export function sentenceDetails(text) {
    return getSentences(text).map((sentence) => {
        const words = getWords(sentence).length;
        return { sentence, words, level: words > 35 ? 'very-long' : words > 25 ? 'long' : 'ok' };
    });
}

export function styleReport(text) {
    const sentences = sentenceDetails(text);
    const words = getWords(text);
    const adverbs = words.filter((word) => /\p{L}{3,}mente$/iu.test(word));
    // Ser + participio: aproximación suficiente para señalar dónde mirar.
    const passive = text.match(/(?<!\p{L})(?:es|son|fue|fueron|era|eran|será|serán|sido|ser|siendo)\s+\p{L}+(?:ad|id)[oa]s?(?!\p{L})/giu) || [];
    const fillers = findList(text, FILLERS);
    const repeated = topPhrases(text, 1, { limit: 8, minimum: 3 }).filter((item) => item.density >= 2);

    const starts = new Map();
    for (const { sentence } of sentences) {
        const first = normalizeText(getWords(sentence)[0]);
        if (first) starts.set(first, (starts.get(first) || 0) + 1);
    }
    const [repeatedStart] = [...starts].filter(([, count]) => count >= 4 && count / sentences.length > 0.3).sort((a, b) => b[1] - a[1]);
    const veryLong = sentences.filter((item) => item.level === 'very-long').length;
    const long = sentences.filter((item) => item.level === 'long').length;

    const issues = [
        veryLong && { tone: 'danger', title: `${veryLong} ${veryLong === 1 ? 'oración muy larga' : 'oraciones muy largas'} (más de 35 palabras)`, advice: 'Divide cada una en dos o tres ideas.' },
        long && { tone: 'warning', title: `${long} ${long === 1 ? 'oración larga' : 'oraciones largas'} (26 a 35 palabras)`, advice: 'Comprueba si alguna subordinada puede ir aparte.' },
        repeated.length && { tone: 'warning', title: `Palabras muy repetidas: ${repeated.map((item) => `${item.phrase} (${item.count})`).join(', ')}`, advice: 'Usa sinónimos u omite las que se sobreentienden, salvo que sean tu palabra clave.' },
        adverbs.length >= 2 && adverbs.length / words.length > 0.015 && { tone: 'warning', title: `Adverbios en -mente: ${[...new Set(adverbs.map((word) => word.toLowerCase()))].slice(0, 8).join(', ')}`, advice: 'Quita los que no cambien el significado.' },
        passive.length >= 2 && { tone: 'info', title: `Posible voz pasiva: ${[...new Set(passive.map((item) => item.toLowerCase()))].slice(0, 5).join(', ')}`, advice: 'La voz activa suele ser más directa.' },
        fillers.length && { tone: 'info', title: `Expresiones que se pueden acortar: ${fillers.map((item) => `«${item.phrase}»`).join(', ')}`, advice: 'Muchas se resumen en una sola palabra.' },
        repeatedStart && { tone: 'info', title: `${repeatedStart[1]} oraciones empiezan por «${repeatedStart[0]}»`, advice: 'Alterna los comienzos para dar ritmo.' },
    ].filter(Boolean);
    return { sentences, issues };
}

/** Indicios de redacción automática. No calcula una probabilidad: ningún método puede asegurarla. */
export function aiSigns(text) {
    const strong = LEFTOVERS.filter(([pattern]) => pattern.test(text)).map(([, label]) => label);
    const weak = [];
    const words = getWords(text).length;
    const stock = findList(text, STOCK);
    const stockTotal = stock.reduce((sum, item) => sum + item.count, 0);
    if (stockTotal >= 3 && stockTotal / words > 0.008) weak.push(`Frases hechas frecuentes en textos automáticos: ${stock.map((item) => `«${item.phrase}»`).slice(0, 6).join(', ')}`);
    const lengths = getSentences(text).map((sentence) => getWords(sentence).length);
    if (lengths.length >= 8) {
        const mean = lengths.reduce((a, b) => a + b, 0) / lengths.length;
        const deviation = Math.sqrt(lengths.reduce((sum, length) => sum + (length - mean) ** 2, 0) / lengths.length);
        if (deviation / mean < 0.3) weak.push('Casi todas las oraciones miden lo mismo');
    }
    const dashes = (text.match(/\w\s?—\s?\w/g) || []).length;
    if (dashes >= 3 && dashes / words > 0.006) weak.push(`Uso muy frecuente de la raya (—): ${dashes} veces`);
    const bold = (text.match(/^\s*(?:[-*•]|\d+\.)\s+\*\*[^*]+\*\*\s*:/gm) || []).length + (text.match(/^#{1,4} /gm) || []).length;
    if (bold >= 3) weak.push('Conserva formato Markdown (** o #) de una respuesta copiada');

    const level = strong.length ? 'high' : weak.length >= 2 ? 'medium' : weak.length ? 'low' : 'none';
    return { level, strong, weak, enough: words >= 80 };
}
