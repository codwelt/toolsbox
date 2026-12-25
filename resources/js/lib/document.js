import { contrast, readableOn } from './color';

/**
 * Documentos de negocio (cotización, cuenta de cobro, recibo). El mismo modelo se dibuja en pantalla
 * (DocumentPreview.vue), en PDF y en Word.
 *
 * { title, number, accent, paper: 'letter' | 'a4', copies: 1 | 2, logo: { data, width, height } | null,
 *   business: { name, lines }, meta: [[etiqueta, valor]], blocks }
 * Bloques: columns { items: [{ title, lines }] } · text { title, text, bold, align, size } ·
 *   table { columns: [{ label, width, align }], rows } · totals { rows: [[etiqueta, valor, destacado]] } ·
 *   signatures { items: [{ name, lines }] } · photos { title, items: [{ data (JPEG), width, height, caption }] }
 */

// Las fuentes estándar del PDF cubren el español y los símbolos de Windows-1252; el resto (emojis) se omite.
const OUTSIDE = /[^\n\t\x20-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/gu;
export const cleanText = (value) => String(value ?? '').normalize('NFC').replace(/[\u202F\u2009\u00A0]/g, ' ').replace(/\t/g, '    ').replace(OUTSIDE, '');

/** Aplica cleanText a todo el documento, para que la vista previa muestre lo mismo que el archivo. */
export function cleanDocument(value) {
    if (typeof value === 'string') return cleanText(value);
    if (Array.isArray(value)) return value.map(cleanDocument);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, key === 'logo' || key === 'accent' || key === 'data' ? item : cleanDocument(item)]));
    return value;
}

/** Color del texto sobre el acento y versión del acento que se lee sobre blanco. */
export const accentInks = (accent) => ({ on: readableOn(accent), text: contrast(accent, '#ffffff') >= 4.5 ? accent : '#14282d' });

const fit = (logo, maxWidth, maxHeight) => {
    const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height);
    return [logo.width * scale, logo.height * scale];
};

// -------------------- PDF --------------------
const MM_PER_PT = 0.3528;
const INK = '#14282d';
const MUTED = '#4d6268';

export async function documentPdf(source) {
    const { jsPDF } = await import('jspdf');
    const doc = cleanDocument(source);
    const inks = accentInks(doc.accent);
    const pdf = new jsPDF({ unit: 'mm', format: doc.paper === 'a4' ? 'a4' : 'letter', compress: true });
    const [pageWidth, pageHeight] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const margin = 18;
    const width = pageWidth - margin * 2;
    // Original y copia comparten hoja: todo va un poco más junto.
    const compact = doc.copies === 2;
    const start = compact ? 9 : margin;
    let y = start;

    const style = (size = 10, bold = false, color = INK) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color);
    const lineHeight = (size) => size * MM_PER_PT * 1.35;
    // El signo de la moneda no se separa de su valor al cambiar de renglón.
    const split = (text, available) => String(text).split('\n').flatMap((line) => (line ? pdf.splitTextToSize(line.replace(/\$ (?=[\d_])/g, '$\u00a0'), available).map((part) => part.replace(/\u00a0/g, ' ')) : ['']));
    const newPage = () => {
        pdf.addPage();
        y = start;
    };
    const ensure = (height) => {
        if (y + height > pageHeight - start && y > start) newPage();
    };
    /** Escribe líneas y pasa de página si hace falta. */
    const write = (lines, x, { size = 10, bold = false, color = INK, align = 'left' } = {}) => {
        const height = lineHeight(size);
        for (const line of lines) {
            ensure(height);
            style(size, bold, color);
            pdf.text(line, x, y + size * MM_PER_PT, { align });
            y += height;
        }
    };

    function header() {
        const top = y;
        const rightWidth = width * 0.42;
        let leftWidth = width - rightWidth - 6;
        let left = margin;
        let logoEnd = y;
        if (doc.logo) {
            const [w, h] = fit(doc.logo, compact ? 26 : Math.min(50, leftWidth), compact ? 14 : 22);
            pdf.addImage(doc.logo.data, 'PNG', margin, y, w, h, 'logo', 'FAST');
            logoEnd = y + h;
            if (compact) {
                left += w + 4;
                leftWidth -= w + 4;
            } else y += h + 3;
        }
        style(13, true);
        write(split(doc.business.name, leftWidth), left, { size: 13, bold: true });
        style(9);
        doc.business.lines.forEach((line) => write(split(line, leftWidth), left, { size: 9, color: MUTED }));
        const leftEnd = Math.max(y, logoEnd);

        y = top;
        const right = pageWidth - margin;
        style(17, true);
        write(split(doc.title, rightWidth), right, { size: 17, bold: true, color: inks.text, align: 'right' });
        if (doc.number) write([`${doc.numberLabel || 'N.º'} ${doc.number}`], right, { size: 11, bold: true, align: 'right' });
        y += 1;
        style(9);
        doc.meta.forEach(([label, value]) => write(split(`${label}: ${value}`, rightWidth), right, { size: 9, color: MUTED, align: 'right' }));
        y = Math.max(y, leftEnd) + (compact ? 1.5 : 3);
        pdf.setDrawColor(doc.accent).setLineWidth(0.6).line(margin, y, right, y);
        y += compact ? 3.5 : 6;
    }

    const draw = {
        columns({ items }) {
            const column = width / items.length;
            const cells = items.map((item) => {
                style(10);
                return item.lines.flatMap((line) => split(line, column - 5));
            });
            ensure(lineHeight(8) + Math.max(...cells.map((lines) => lines.length)) * lineHeight(10));
            const top = y;
            let end = y;
            items.forEach((item, index) => {
                y = top;
                const x = margin + column * index;
                write([item.title], x, { size: 8, bold: true, color: inks.text });
                cells[index].forEach((line, position) => write([line], x, { size: 10, bold: position === 0 }));
                end = Math.max(end, y);
            });
            y = end + 5;
        },
        text({ title, text, bold, align = 'left', size = 10, keep = false }) {
            if (keep) ensure(32); // un subtítulo no se queda solo al final de la hoja
            if (title) {
                ensure(lineHeight(8) + lineHeight(size));
                write([title], margin, { size: 8, bold: true, color: inks.text });
            }
            style(size, bold);
            const x = align === 'center' ? pageWidth / 2 : align === 'right' ? pageWidth - margin : margin;
            write(split(text, width), x, { size, bold, align });
            y += 4;
        },
        table({ columns, rows }) {
            const total = columns.reduce((sum, column) => sum + column.width, 0);
            let cursor = margin;
            const cells = columns.map((column) => {
                const size = (column.width / total) * width;
                const cell = { ...column, x: cursor, size, anchor: column.align === 'right' ? cursor + size - 2 : cursor + 2 };
                cursor += size;
                return cell;
            });
            const row = lineHeight(9);
            const head = () => {
                pdf.setFillColor(doc.accent).rect(margin, y, width, 7, 'F');
                style(8.5, true, inks.on);
                cells.forEach((cell) => pdf.text(cell.label, cell.anchor, y + 4.7, { align: cell.align || 'left' }));
                y += 7;
            };
            ensure(7 + row + 4);
            head();
            for (const values of rows) {
                style(9);
                let lines = values.map((value, index) => split(value, cells[index].size - 4));
                let count = Math.max(...lines.map((item) => item.length));
                while (count) {
                    let room = Math.floor((pageHeight - margin - y - 4) / row);
                    // Una fila corta no se parte; una más alta que la página, sí.
                    if (room < 1 || (room < count && count * row + 4 < pageHeight - margin * 2 - 7)) {
                        newPage();
                        head();
                        room = Math.floor((pageHeight - margin - y - 4) / row);
                    }
                    const shown = Math.min(room, count);
                    style(9);
                    lines.forEach((item, index) => item.slice(0, shown).forEach((line, position) => pdf.text(line, cells[index].anchor, y + 2 + row * position + 9 * MM_PER_PT, { align: cells[index].align || 'left' })));
                    y += shown * row + 4;
                    pdf.setDrawColor('#d5e0e2').setLineWidth(0.2).line(margin, y, margin + width, y);
                    lines = lines.map((item) => item.slice(shown));
                    count -= shown;
                }
            }
            y += compact ? 2 : 5;
        },
        totals({ rows }) {
            const right = pageWidth - margin;
            ensure(rows.length * 6.5);
            for (const [label, value, strong] of rows) {
                const size = strong ? 12 : 10;
                if (strong) {
                    pdf.setDrawColor(doc.accent).setLineWidth(0.4).line(right - width * 0.5, y, right, y);
                    y += 1.8;
                }
                style(size, strong);
                pdf.text(label, right - width * 0.5, y + size * MM_PER_PT);
                pdf.text(value, right, y + size * MM_PER_PT, { align: 'right' });
                y += lineHeight(size) + 1;
            }
            y += compact ? 1 : 4;
        },
        photos({ title, items }) {
            const cell = (width - 6) / 2;
            const caption = lineHeight(8);
            let top = y;
            let row = 0;
            items.forEach((item, index) => {
                const [w, h] = fit(item, cell, 68);
                const side = index % 2;
                if (!side) {
                    const next = items[index + 1];
                    row = Math.max(h, next ? fit(next, cell, 68)[1] : 0) + caption + 5;
                    ensure(row + (index ? 0 : lineHeight(8)));
                    if (!index && title) write([title], margin, { size: 8, bold: true, color: inks.text });
                    top = y;
                }
                const x = margin + side * (cell + 6);
                pdf.addImage(item.data, 'JPEG', x, top, w, h, undefined, 'FAST');
                style(8, false, MUTED);
                pdf.text(split(item.caption || '', cell)[0] || '', x, top + h + 3.6);
                y = side || index === items.length - 1 ? top + row : top;
            });
            y += 2;
        },
        signatures({ items }) {
            ensure(compact ? 22 : 30);
            y += compact ? 10 : 14;
            const column = width / Math.max(2, items.length);
            const top = y;
            let end = y;
            items.forEach((item, index) => {
                y = top;
                const x = margin + column * index;
                pdf.setDrawColor(INK).setLineWidth(0.3).line(x, y, x + column - 10, y);
                y += 1.5;
                style(9, true);
                write(split(item.name, column - 10), x, { size: 9, bold: true });
                style(9);
                item.lines.forEach((line) => write(split(line, column - 10), x, { size: 9, color: MUTED }));
                end = Math.max(end, y);
            });
            y = end + 4;
        },
    };

    const render = () => {
        header();
        doc.blocks.forEach((block) => draw[block.type](block));
    };
    render();
    if (doc.copies === 2) {
        const half = pageHeight / 2;
        if (pdf.getNumberOfPages() === 1 && y <= half + 3) {
            pdf.setDrawColor('#8a9a9e').setLineWidth(0.2).setLineDashPattern([2, 2], 0).line(8, half, pageWidth - 8, half).setLineDashPattern([], 0);
            y = half + start;
        } else newPage();
        render();
    }

    const pages = pdf.getNumberOfPages();
    if (pages > 1 && doc.copies !== 2) {
        for (let page = 1; page <= pages; page++) {
            pdf.setPage(page);
            style(8, false, MUTED);
            pdf.text(`Página ${page} de ${pages}`, pageWidth - margin, pageHeight - 9, { align: 'right' });
        }
    }
    pdf.setProperties({ title: [doc.title, doc.number].filter(Boolean).join(' '), author: doc.business.name });
    return pdf.output('blob');
}

// -------------------- WORD --------------------
const xml = (value) => String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const TWIPS = 56.7; // por milímetro
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

function paragraph(text, { size = 10, bold = false, color = INK, align = 'left', after = 0, before = 0, top = false } = {}) {
    const run = `<w:rPr>${bold ? '<w:b/>' : ''}<w:color w:val="${color.slice(1)}"/><w:sz w:val="${size * 2}"/></w:rPr>`;
    const content = String(text).split('\n').map((line, index) => `<w:r>${run}${index ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(line)}</w:t></w:r>`).join('');
    return `<w:p><w:pPr>${top ? `<w:pBdr><w:top w:val="single" w:sz="6" w:space="4" w:color="${INK.slice(1)}"/></w:pBdr>` : ''}<w:spacing w:before="${before}" w:after="${after}"/><w:jc w:val="${align}"/></w:pPr>${content}</w:p>`;
}

function wordTable(widths, rows, { lines = '' } = {}) {
    const total = widths.reduce((sum, item) => sum + item, 0);
    const border = (side, value) => `<w:${side} w:val="${value ? 'single' : 'nil'}"${value ? ` w:sz="4" w:space="0" w:color="${value}"` : ''}/>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((side) => border(side, /H|bottom/.test(side) ? lines : '')).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((item) => `<w:gridCol w:w="${item}"/>`).join('')}</w:tblGrid>${rows
        .map(({ cells, fill, repeat }) => `<w:tr><w:trPr><w:cantSplit/>${repeat ? '<w:tblHeader/>' : ''}</w:trPr>${cells.map((cell, index) => `<w:tc><w:tcPr><w:tcW w:w="${widths[index]}" w:type="dxa"/>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}</w:tcPr>${cell}</w:tc>`).join('')}</w:tr>`)
        .join('')}</w:tbl>`;
}

function drawing(relation, id, name, size) {
    const [w, h] = size.map((value) => Math.round(value * 36000));
    return `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${id}" name="${name}" descr="${name}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relation}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

export async function documentDocx(source) {
    const { strToU8, zip } = await import('fflate');
    const doc = cleanDocument(source);
    const inks = accentInks(doc.accent);
    const [pageWidth, pageHeight] = doc.paper === 'a4' ? [11906, 16838] : [12240, 15840];
    const margin = Math.round(18 * TWIPS);
    const width = pageWidth - margin * 2;
    const files = {};
    const pictures = [];

    let logo = '';
    if (doc.logo) {
        files['word/media/logo.png'] = Uint8Array.from(atob(doc.logo.data.split(',')[1]), (char) => char.charCodeAt(0));
        logo = drawing('rId1', 1, 'Logo', fit(doc.logo, 50, 22));
    }

    const gap = paragraph('', { size: 6 });
    const blocks = {
        columns: ({ items }) => wordTable(items.map(() => Math.floor(width / items.length)), [{ cells: items.map((item) => paragraph(item.title, { size: 8, bold: true, color: inks.text }) + item.lines.map((line, index) => paragraph(line, { bold: index === 0 })).join('')) }]) + gap,
        text: ({ title, text, bold, align, size }) => (title ? paragraph(title, { size: 8, bold: true, color: inks.text }) : '') + paragraph(text, { bold, align, size, after: 160 }),
        table({ columns, rows }) {
            const total = columns.reduce((sum, column) => sum + column.width, 0);
            return wordTable(columns.map((column) => Math.floor((column.width / total) * width)), [
                { repeat: true, fill: doc.accent.slice(1), cells: columns.map((column) => paragraph(column.label, { size: 9, bold: true, color: inks.on, align: column.align })) },
                ...rows.map((values) => ({ cells: values.map((value, index) => paragraph(value, { size: 9, align: columns[index].align, before: 40, after: 40 })) })),
            ], { lines: 'D5E0E2' }) + gap;
        },
        totals: ({ rows }) => wordTable([0.4, 0.25, 0.35].map((part) => Math.floor(width * part)), rows.map(([label, value, strong]) => ({ cells: [paragraph(''), paragraph(label, { bold: strong, size: strong ? 12 : 10 }), paragraph(value, { bold: strong, size: strong ? 12 : 10, align: 'right' })] }))) + gap,
        photos({ title, items }) {
            const half = Math.floor(width / 2);
            const cells = items.map((item) => {
                const id = pictures.push(item);
                files[`word/media/foto${id}.jpg`] = Uint8Array.from(atob(item.data.split(',')[1]), (char) => char.charCodeAt(0));
                return drawing(`rFoto${id}`, 100 + id, `Foto ${id}`, fit(item, 84, 68)) + paragraph(item.caption || '', { size: 8, color: MUTED, after: 80 });
            });
            const rows = [];
            for (let index = 0; index < cells.length; index += 2) rows.push({ cells: [cells[index], cells[index + 1] || paragraph('')] });
            return (title ? paragraph(title, { size: 8, bold: true, color: inks.text }) : '') + wordTable([half, half], rows) + gap;
        },
        signatures: ({ items }) => paragraph('', { before: 700 }) + wordTable(Array(Math.max(2, items.length)).fill(Math.floor(width / Math.max(2, items.length))), [{ cells: [...items.map((item) => paragraph(item.name || ' ', { size: 9, bold: true, top: true }) + item.lines.map((line) => paragraph(line, { size: 9, color: MUTED })).join('')), ...(items.length < 2 ? [paragraph('')] : [])] }]) + gap,
    };
    const body = [
        wordTable([Math.floor(width * 0.56), Math.floor(width * 0.44)], [{
            cells: [
                logo + paragraph(doc.business.name, { size: 13, bold: true }) + doc.business.lines.map((line) => paragraph(line, { size: 9, color: MUTED })).join(''),
                paragraph(doc.title, { size: 17, bold: true, color: inks.text, align: 'right' }) + (doc.number ? paragraph(`${doc.numberLabel || 'N.º'} ${doc.number}`, { size: 11, bold: true, align: 'right' }) : '') + doc.meta.map(([label, value]) => paragraph(`${label}: ${value}`, { size: 9, color: MUTED, align: 'right' })).join(''),
            ],
        }], { lines: doc.accent.slice(1) }),
        gap,
        ...doc.blocks.map((block) => blocks[block.type](block)),
    ].join('');

    const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const text = {
        '[Content_Types].xml': `${header}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
        '_rels/.rels': `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
        'word/_rels/document.xml.rels': `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${doc.logo ? '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>' : ''}${pictures.map((_, index) => `<Relationship Id="rFoto${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/foto${index + 1}.jpg"/>`).join('')}</Relationships>`,
        'word/styles.xml': `${header}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:lang w:val="es-CO"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`,
        'word/document.xml': `${header}<w:document ${NS}><w:body>${body}<w:sectPr><w:pgSz w:w="${pageWidth}" w:h="${pageHeight}"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    };
    Object.entries(text).forEach(([name, value]) => (files[name] = strToU8(value)));
    return new Promise((resolve, reject) => zip(files, (error, data) => (error ? reject(error) : resolve(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })))));
}

// -------------------- CÁLCULO --------------------
/** items: [{ description, quantity, price }]. Descuento e impuestos en porcentaje. */
export function computeTotals({ items, discount = 0, tax = 0, withholdings = [], round }) {
    const lines = items.map((item) => round((item.quantity ?? 0) * (item.price ?? 0)));
    const subtotal = round(lines.reduce((sum, value) => sum + value, 0));
    const discountValue = round((subtotal * (discount || 0)) / 100);
    const base = round(subtotal - discountValue);
    const taxValue = round((base * (tax || 0)) / 100);
    const withheld = withholdings.map((item) => ({ ...item, value: round((base * (item.rate || 0)) / 100) }));
    return { lines, subtotal, discountValue, base, taxValue, withheld, total: round(base + taxValue - withheld.reduce((sum, item) => sum + item.value, 0)) };
}
