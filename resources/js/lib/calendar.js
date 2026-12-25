import { namedHolidays, shiftDate, weekday } from './holidays';
import { accentInks, cleanText } from './document';

export const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const dayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const shortDays = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];
export const weekHeader = (first) => Array.from({ length: 7 }, (_, index) => (first + index) % 7);
export const shortDay = (day) => shortDays[day];
export const dayLabel = (date) => `${dayNames[weekday(date)]} ${Number(date.slice(8))} de ${monthNames[Number(date.slice(5, 7)) - 1].toLowerCase()}`;

/** Celdas de un mes: null para los espacios vacíos. first: 1 = lunes, 0 = domingo. */
export function monthCells(year, month, first, country) {
    const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const holidays = namedHolidays(country, year);
    const cells = Array((weekday(start) - first + 7) % 7).fill(null);
    const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    for (let day = 0; day < count; day++) {
        const date = shiftDate(start, day);
        cells.push({ day: day + 1, date, holiday: holidays.get(date) || '', sunday: weekday(date) === 0 });
    }
    while (cells.length % 7) cells.push(null);
    return cells;
}

/** Fines de semana de tres días o más que forman los festivos: [[desde, hasta, días]]. */
export function longWeekends(country, year) {
    const holidays = namedHolidays(country, year);
    const free = (date) => holidays.has(date) || [0, 6].includes(weekday(date));
    const found = new Map();
    for (const date of holidays.keys()) {
        let [from, to] = [date, date];
        while (free(shiftDate(from, -1))) from = shiftDate(from, -1);
        while (free(shiftDate(to, 1))) to = shiftDate(to, 1);
        const length = Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1;
        if (length >= 3) found.set(from, [from, to, length]);
    }
    return [...found.values()];
}

const RED = '#b02a37';
/** layout: 'year' (una hoja) o 'months' (una hoja por mes, con espacio para escribir). */
export async function calendarPdf({ year, country, countryName, first, layout, paper, accent, name, logo }) {
    const { jsPDF } = await import('jspdf');
    const months = layout === 'months';
    const pdf = new jsPDF({ unit: 'mm', format: paper, orientation: months ? 'landscape' : 'portrait', compress: true });
    const [W, H] = [pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight()];
    const margin = 12;
    const inks = accentInks(accent);
    const text = (value, x, y, size, { bold = false, color = '#14282d', align = 'left', maxWidth } = {}) => pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(color).text(cleanText(value), x, y, { align, maxWidth });
    const header = (title) => {
        pdf.setFillColor(accent).rect(0, 0, W, 24, 'F');
        text(title, margin, 16, 24, { bold: true, color: inks.on });
        let right = W - margin;
        if (logo) {
            const scale = Math.min(40 / logo.width, 16 / logo.height);
            const [w, h] = [logo.width * scale, logo.height * scale];
            pdf.setFillColor('#ffffff').roundedRect(right - w - 2, 12 - h / 2 - 1, w + 4, h + 2, 1.5, 1.5, 'F').addImage(logo.data, 'PNG', right - w, 12 - h / 2, w, h, 'logo', 'FAST');
            right -= w + 7;
        }
        if (name) text(name, right, 14, 13, { bold: true, color: inks.on, align: 'right' });
    };
    const week = weekHeader(first);
    if (months) {
        monthNames.forEach((month, index) => {
            if (index) pdf.addPage(paper, 'landscape');
            header(`${month} ${year}`);
            const cells = monthCells(year, index, first, country);
            const [width, top] = [(W - margin * 2) / 7, 36];
            const height = (H - top - margin) / (cells.length / 7);
            week.forEach((day, column) => text(dayNames[day], margin + width * (column + 0.5), 32, 10, { bold: true, align: 'center', color: day ? inks.text : RED }));
            cells.forEach((cell, position) => {
                const [x, y] = [margin + (position % 7) * width, top + Math.floor(position / 7) * height];
                if (cell?.holiday) pdf.setFillColor('#fbe4e6').rect(x, y, width, height, 'F');
                pdf.setDrawColor('#c3d0d3').setLineWidth(0.2).rect(x, y, width, height);
                if (!cell) return;
                text(String(cell.day), x + 2.5, y + 7.5, 16, { bold: true, color: cell.holiday || cell.sunday ? RED : '#14282d' });
                if (cell.holiday) text(cell.holiday, x + 2.5, y + 12.5, 7.5, { color: RED, maxWidth: width - 4 });
            });
        });
    } else {
        header(`Calendario ${year}`);
        const holidays = [...namedHolidays(country, year)];
        const listHeight = holidays.length ? 9 + Math.ceil(holidays.length / 2) * 4.6 : 0;
        const gap = 7;
        const [width, height] = [(W - margin * 2 - gap * 2) / 3, (H - 30 - margin - listHeight) / 4];
        monthNames.forEach((month, index) => {
            const [x, y] = [margin + (index % 3) * (width + gap), 31 + Math.floor(index / 3) * height];
            text(month, x, y + 3, 11, { bold: true, color: inks.text });
            const [cell, row] = [width / 7, (height - 12) / 7];
            week.forEach((day, column) => text(shortDays[day], x + cell * (column + 0.5), y + 8.5, 7, { align: 'center', color: day ? '#4d6268' : RED }));
            monthCells(year, index, first, country).forEach((item, position) => {
                if (!item) return;
                const [cx, cy] = [x + cell * ((position % 7) + 0.5), y + 8.5 + row * (Math.floor(position / 7) + 1)];
                if (item.holiday) pdf.setFillColor(RED).circle(cx, cy - 1.1, Math.min(row, cell) * 0.47, 'F');
                text(String(item.day), cx, cy, 8.5, { align: 'center', bold: Boolean(item.holiday), color: item.holiday ? '#ffffff' : item.sunday ? RED : '#14282d' });
            });
        });
        const top = H - margin - listHeight + 6;
        if (holidays.length) text(`${country === 'co' || country === 'mx' ? 'Festivos' : 'Feriados'} de ${countryName}`, margin, top, 10, { bold: true, color: inks.text });
        holidays.forEach(([date, holiday], index) => {
            const half = Math.ceil(holidays.length / 2);
            const label = dayLabel(date);
            text(`${label[0].toUpperCase()}${label.slice(1)}: ${holiday.replace('(trasladado del', '(por el')}`, margin + (index >= half ? (W - margin * 2) / 2 : 0), top + 5 + (index % half) * 4.6, 8);
        });
    }
    pdf.setProperties({ title: `Calendario ${year}` });
    return pdf.output('blob');
}

/** Archivo para Google Calendar, Outlook y el calendario del iPhone. */
export function calendarIcs(country, year) {
    const plain = (date) => date.replace(/-/g, '');
    const events = [...namedHolidays(country, year)].flatMap(([date, name]) => ['BEGIN:VEVENT', `UID:${plain(date)}-${country}@toolsbox.codwelt.com`, `DTSTAMP:${plain(date)}T000000Z`, `DTSTART;VALUE=DATE:${plain(date)}`, `DTEND;VALUE=DATE:${plain(shiftDate(date, 1))}`, `SUMMARY:${name}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']);
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ToolsBox//Festivos//ES', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
