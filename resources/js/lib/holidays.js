/**
 * Festivos por país. REVISAR CADA AÑO: las leyes cambian y Argentina fija sus puentes por decreto.
 *
 * Colombia: Ley 51 de 1983 y Ley 2578 de 2026 (9 de julio, desde 2026). México: Ley Federal del Trabajo, art. 74.
 * Perú: Decreto Legislativo 713; el traslado a los lunes era solo un proyecto de ley en diciembre de 2026.
 * Argentina: Ley 27.399; no incluye los días puente ni el traslado opcional de los que caen en fin de semana.
 * Ecuador: Código del Trabajo, art. 65, y LOSEP, disposición general cuarta (reforma de 2016); decretos 249, 354 y 507 de 2026.
 */
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const iso = (date) => date.toISOString().slice(0, 10);
export const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(utc(value).getTime());
export const shiftDate = (value, days) => iso(new Date(utc(value).getTime() + days * 86400000));
/** 0 = domingo … 6 = sábado. */
export const weekday = (value) => utc(value).getUTCDay();
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);

export function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const value = h + l - 7 * m + 114;
    return `${year}-${String(Math.floor(value / 31)).padStart(2, '0')}-${String((value % 31) + 1).padStart(2, '0')}`;
}

const nextMonday = (date) => shiftDate(date, (8 - weekday(date)) % 7);
const nthMonday = (year, month, nth) => shiftDate(nextMonday(`${year}-${month}-01`), (nth - 1) * 7);

const rules = {
    co: (year, sunday) => [
        ['01-01', 'Año Nuevo'], [nextMonday(`${year}-01-06`), 'Reyes Magos'], [nextMonday(`${year}-03-19`), 'San José'],
        [shiftDate(sunday, -3), 'Jueves Santo'], [shiftDate(sunday, -2), 'Viernes Santo'], ['05-01', 'Día del Trabajo'],
        [shiftDate(sunday, 43), 'Ascensión del Señor'], [shiftDate(sunday, 64), 'Corpus Christi'], [shiftDate(sunday, 71), 'Sagrado Corazón'],
        [nextMonday(`${year}-06-29`), 'San Pedro y San Pablo'], ...(year >= 2026 ? [[nextMonday(`${year}-07-09`), 'Virgen de Chiquinquirá']] : []),
        ['07-20', 'Día de la Independencia'], ['08-07', 'Batalla de Boyacá'], [nextMonday(`${year}-08-15`), 'Asunción de la Virgen'],
        [nextMonday(`${year}-10-12`), 'Día de la Diversidad Étnica y Cultural'], [nextMonday(`${year}-11-01`), 'Todos los Santos'],
        [nextMonday(`${year}-11-11`), 'Independencia de Cartagena'], ['12-08', 'Inmaculada Concepción'], ['12-25', 'Navidad'],
    ],
    mx: (year) => [
        ['01-01', 'Año Nuevo'], [nthMonday(year, '02', 1), 'Día de la Constitución'], [nthMonday(year, '03', 3), 'Natalicio de Benito Juárez'],
        ['05-01', 'Día del Trabajo'], ['09-16', 'Día de la Independencia'], ...((year - 2024) % 6 === 0 ? [['10-01', 'Transmisión del Poder Ejecutivo']] : []),
        [nthMonday(year, '11', 3), 'Día de la Revolución'], ['12-25', 'Navidad'],
    ],
    pe: (year, sunday) => [
        ['01-01', 'Año Nuevo'], [shiftDate(sunday, -3), 'Jueves Santo'], [shiftDate(sunday, -2), 'Viernes Santo'], ['05-01', 'Día del Trabajo'],
        ['06-07', 'Batalla de Arica y Día de la Bandera'], ['06-29', 'San Pedro y San Pablo'], ['07-23', 'Día de la Fuerza Aérea'], ['07-28', 'Fiestas Patrias'],
        ['07-29', 'Fiestas Patrias'], ['08-06', 'Batalla de Junín'], ['08-30', 'Santa Rosa de Lima'], ['10-08', 'Combate de Angamos'],
        ['11-01', 'Todos los Santos'], ['12-08', 'Inmaculada Concepción'], ['12-09', 'Batalla de Ayacucho'], ['12-25', 'Navidad'],
    ],
    ar: (year, sunday) => {
        // Martes y miércoles pasan al lunes anterior; jueves y viernes, al siguiente.
        const moved = (day) => shiftDate(`${year}-${day}`, { 2: -1, 3: -2, 4: 4, 5: 3 }[weekday(`${year}-${day}`)] || 0);
        return [
            ['01-01', 'Año Nuevo'], [shiftDate(sunday, -48), 'Carnaval'], [shiftDate(sunday, -47), 'Carnaval'], ['03-24', 'Día de la Memoria'],
            ['04-02', 'Día del Veterano y de los Caídos en Malvinas'], [shiftDate(sunday, -2), 'Viernes Santo'], ['05-01', 'Día del Trabajador'], ['05-25', 'Revolución de Mayo'],
            [moved('06-17'), 'Paso a la Inmortalidad de Güemes'], ['06-20', 'Día de la Bandera'], ['07-09', 'Día de la Independencia'], [moved('08-17'), 'Paso a la Inmortalidad de San Martín'],
            [moved('10-12'), 'Día del Respeto a la Diversidad Cultural'], [moved('11-20'), 'Día de la Soberanía Nacional'], ['12-08', 'Inmaculada Concepción'], ['12-25', 'Navidad'],
        ];
    },
    ec: (year, sunday) => {
        // Martes pasa al lunes; miércoles y jueves, al viernes; sábado, al viernes; domingo, al lunes.
        const rest = (day, name, date = shiftDate(`${year}-${day}`, { 0: 1, 2: -1, 3: 2, 4: 1, 6: -1 }[weekday(`${year}-${day}`)] || 0)) => [date, date === `${year}-${day}` ? name : `${name} (trasladado del ${Number(day.slice(3))} de ${{ '05': 'mayo', '08': 'agosto', 10: 'octubre', 11: 'noviembre' }[day.slice(0, 2)]})`];
        // El 2 y el 3 de noviembre son seguidos y tienen su propia regla.
        const [first, second] = { 0: ['11-04', '11-03'], 2: ['11-02', '11-01'], 3: ['11-04', '11-03'], 5: ['11-02', '11-01'], 6: ['11-01', '11-04'] }[weekday(`${year}-11-02`)] || ['11-02', '11-03'];
        return [
            ['01-01', 'Año Nuevo'], [shiftDate(sunday, -48), 'Carnaval'], [shiftDate(sunday, -47), 'Carnaval'], [shiftDate(sunday, -2), 'Viernes Santo'],
            rest('05-01', 'Día del Trabajo'), rest('05-24', 'Batalla de Pichincha'), rest('08-10', 'Primer Grito de Independencia'), rest('10-09', 'Independencia de Guayaquil'),
            rest('11-02', 'Día de los Difuntos', `${year}-${first}`), rest('11-03', 'Independencia de Cuenca', `${year}-${second}`), ['12-25', 'Navidad'],
            ...(year === 2026 ? [['01-02', 'Descanso por decreto'], ['04-30', 'Descanso por decreto'], ['11-20', 'Descanso por decreto']] : []),
        ];
    },
    other: () => [],
};
export const countries = { co: 'Colombia', mx: 'México', pe: 'Perú', ar: 'Argentina', ec: 'Ecuador', other: 'Otro país' };
export const holidayNotes = {
    co: 'Incluye el festivo del 9 de julio, creado por la Ley 2578 de 2026.',
    mx: 'Son los descansos obligatorios de la Ley Federal del Trabajo. No incluye jornadas electorales.',
    pe: 'Fechas del Decreto Legislativo 713. En diciembre de 2026 había un proyecto de ley para mover algunas al lunes: confirma si se aprobó.',
    ar: 'No incluye los días puente, que se fijan por decreto, ni el posible traslado de los feriados que caen en fin de semana.',
    ec: 'Muestra el día de descanso, con los traslados que fija la ley. No incluye feriados locales ni los días que se agreguen por decreto. Navidad de 2027 y Año Nuevo de 2028 caen sábado: su traslado estaba por confirmar en diciembre de 2026.',
    other: 'Agrega tú los festivos de tu país.',
};

const cache = {};
/** Mapa fecha → nombre. Si dos festivos caen el mismo día, los une. */
export function namedHolidays(country, year) {
    const key = `${country}${year}`;
    if (cache[key]) return cache[key];
    const result = new Map();
    for (const [day, name] of rules[country](year, easter(year))) {
        const date = day.length === 5 ? `${year}-${day}` : day;
        result.set(date, result.has(date) ? `${result.get(date)} y ${name}` : name);
    }
    return (cache[key] = new Map([...result].sort(([a], [b]) => (a < b ? -1 : 1))));
}

// -------------------- Días hábiles --------------------
/** rules: { country, saturday (el sábado se trabaja), extra: fechas que tampoco se trabajan } */
export function dayKind(date, { country, saturday = false, extra = [] }) {
    const holiday = namedHolidays(country, Number(date.slice(0, 4))).get(date);
    if (holiday) return { off: true, kind: 'holiday', name: holiday };
    if (extra.includes(date)) return { off: true, kind: 'extra', name: 'Día que agregaste' };
    const day = weekday(date);
    if (day === 0 || (day === 6 && !saturday)) return { off: true, kind: 'weekend', name: day ? 'Sábado' : 'Domingo' };
    return { off: false, kind: 'work', name: '' };
}

/** Cuenta los días entre dos fechas. includeStart: la primera fecha también cuenta. */
export function countDays(from, to, options, includeStart = false) {
    const result = { calendar: 0, work: 0, weekend: 0, skipped: [] };
    for (let date = includeStart ? from : shiftDate(from, 1); date <= to; date = shiftDate(date, 1)) {
        const { kind, name } = dayKind(date, options);
        result.calendar++;
        if (kind === 'work') result.work++;
        else if (kind === 'weekend') result.weekend++;
        else result.skipped.push([date, name]);
    }
    return result;
}

/** Avanza (o retrocede, con step = -1) cierta cantidad de días hábiles. */
export function addWorkdays(from, amount, options, { step = 1, includeStart = false } = {}) {
    let date = includeStart ? shiftDate(from, -step) : from;
    let left = Math.floor(amount);
    const skipped = [];
    while (left > 0) {
        date = shiftDate(date, step);
        const { kind, name } = dayKind(date, options);
        if (kind === 'work') left--;
        else if (kind !== 'weekend') skipped.push([date, name]);
    }
    return { date, skipped };
}
