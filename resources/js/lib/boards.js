import { contrast, readableOn } from './color';
import { cleanText } from './document';

/** Una idea por línea. */
export const ideas = (text) => String(text || '').split('\n').map((line) => line.replace(/^[\s•*-]+/, '').trim()).filter(Boolean);

/** Lienzo Canvas: posición de cada bloque en una cuadrícula de 10 × 6 (de arriba abajo, 2 + 2 + 2). */
export const canvasBlocks = [
    { key: 'segments', title: 'Segmentos de clientes', ask: '¿Para quién creas valor? ¿Quiénes son tus clientes más importantes?', box: [8, 0, 2, 4] },
    { key: 'value', title: 'Propuesta de valor', ask: '¿Qué problema resuelves? ¿Por qué te elegirían a ti?', box: [4, 0, 2, 4] },
    { key: 'channels', title: 'Canales', ask: '¿Cómo te conocen, compran y reciben tu producto?', box: [6, 2, 2, 2] },
    { key: 'relations', title: 'Relación con clientes', ask: '¿Cómo los atiendes y haces que vuelvan?', box: [6, 0, 2, 2] },
    { key: 'revenue', title: 'Fuentes de ingresos', ask: '¿Por qué te pagan, cuánto y cada cuánto?', box: [5, 4, 5, 2] },
    { key: 'resources', title: 'Recursos clave', ask: '¿Qué personas, equipos, marca o dinero necesitas?', box: [2, 2, 2, 2] },
    { key: 'activities', title: 'Actividades clave', ask: '¿Qué debes hacer muy bien todos los días?', box: [2, 0, 2, 2] },
    { key: 'partners', title: 'Socios clave', ask: '¿Qué proveedores o aliados hacen posible el negocio?', box: [0, 0, 2, 4] },
    { key: 'costs', title: 'Estructura de costos', ask: '¿Cuáles son tus gastos más grandes?', box: [0, 4, 5, 2] },
];

export const swotBlocks = [
    { key: 'strengths', title: 'Fortalezas', ask: '¿Qué haces mejor que los demás? ¿Qué valoran tus clientes?', box: [0, 0, 5, 3], color: '#0b6b3a', side: 'Dentro del negocio, a favor' },
    { key: 'weaknesses', title: 'Debilidades', ask: '¿Qué te falta? ¿De qué se quejan tus clientes?', box: [5, 0, 5, 3], color: '#a33b12', side: 'Dentro del negocio, en contra' },
    { key: 'opportunities', title: 'Oportunidades', ask: '¿Qué cambia afuera que puedas aprovechar?', box: [0, 3, 5, 3], color: '#0b5c86', side: 'Fuera del negocio, a favor' },
    { key: 'threats', title: 'Amenazas', ask: '¿Qué de afuera podría quitarte ventas?', box: [5, 3, 5, 3], color: '#7a3c8f', side: 'Fuera del negocio, en contra' },
];
export const swotPlans = [
    { key: 'so', title: 'Atacar: fortalezas + oportunidades', ask: '¿Cómo usas lo que haces bien para aprovechar lo que cambia afuera?', box: [0, 0, 5, 3], color: '#0b6b3a' },
    { key: 'wo', title: 'Mejorar: debilidades + oportunidades', ask: '¿Qué debes corregir para no perder la oportunidad?', box: [5, 0, 5, 3], color: '#0b5c86' },
    { key: 'st', title: 'Defender: fortalezas + amenazas', ask: '¿Con qué fortaleza reduces cada amenaza?', box: [0, 3, 5, 3], color: '#7a3c8f' },
    { key: 'wt', title: 'Cuidar: debilidades + amenazas', ask: '¿Qué riesgo debes atender primero?', box: [5, 3, 5, 3], color: '#a33b12' },
];

/** Cada página: { title, name, blocks, values }. Los bloques vacíos muestran su pregunta, así el PDF también sirve como plantilla. */
export async function boardPdf({ pages, accent, paper }) {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ unit: 'mm', format: paper, orientation: 'landscape', compress: true });
    const [W, H] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const [margin, top] = [10, 25];
    const font = (size, bold, color) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    const cell = [(W - margin * 2) / 10, (H - top - margin) / 6];
    pages.forEach((page, number) => {
        if (number) pdf.addPage();
        font(17, true, contrast(accent, '#ffffff') >= 4.5 ? accent : '#14282d');
        pdf.text(cleanText(page.title), margin, 16);
        font(11, false, '#4d6268');
        pdf.text(pdf.splitTextToSize(cleanText(page.name), W / 2)[0] || '', W - margin, 16, { align: 'right' });
        for (const block of page.blocks) {
            const [x, y, w, h] = [margin + block.box[0] * cell[0], top + block.box[1] * cell[1], block.box[2] * cell[0], block.box[3] * cell[1]];
            const color = block.color || accent;
            pdf.setFillColor(color).rect(x, y, w, 7, 'F');
            pdf.setDrawColor('#8a9a9e').setLineWidth(0.25).rect(x, y, w, h);
            font(9, true, readableOn(color));
            pdf.text(cleanText(block.title), x + 2.5, y + 4.8);
            const items = ideas(page.values[block.key]);
            const texts = items.length ? items.map((item) => `• ${cleanText(item)}`) : [block.ask];
            // El texto se reduce hasta que quepa en su bloque.
            let size = items.length ? 10.5 : 8.5;
            let lines = [];
            for (; size >= 5; size -= 0.5) {
                font(size, false, items.length ? '#14282d' : '#5b6c71');
                lines = texts.flatMap((text) => pdf.splitTextToSize(text, w - 5));
                if (lines.length * size * 0.42 <= h - 11) break;
            }
            const room = Math.max(1, Math.floor((h - 11) / (size * 0.42)));
            if (lines.length > room) lines = [...lines.slice(0, room - 1), '…'];
            lines.forEach((line, index) => pdf.text(line, x + 2.5, y + 11 + index * size * 0.42));
        }
    });
    pdf.setProperties({ title: cleanText(`${pages[0].title} ${pages[0].name}`) });
    return pdf.output('blob');
}

/** El mismo contenido como documento de texto, para descargarlo en Word. */
export const boardDocument = ({ pages, accent, paper }) => ({
    title: pages[0].title, number: '', accent, paper, logo: null, business: { name: pages[0].name || 'Mi negocio', lines: [] }, meta: [],
    blocks: pages.flatMap((page, index) => [
        ...(index ? [{ type: 'text', text: page.title, bold: true, size: 13 }] : []),
        ...page.blocks.map((block) => ({ type: 'text', title: block.title.toUpperCase(), text: ideas(page.values[block.key]).map((item) => `• ${item}`).join('\n') || block.ask })),
    ]),
});
export const boardText = (pages) => pages.flatMap((page) => page.blocks.map((block) => `${block.title}\n${ideas(page.values[block.key]).map((item) => `- ${item}`).join('\n') || '-'}`)).join('\n\n');
