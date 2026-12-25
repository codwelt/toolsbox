/**
 * Carta laboral, certificado de ingresos y carta de renuncia. Cada función devuelve los párrafos; los datos que faltan van entre corchetes.
 * Colombia: Código Sustantivo del Trabajo, art. 57 (num. 7) para el certificado y art. 47, modificado por la Ley 2466 de 2025, para el preaviso.
 */
import { formatMoney } from './money';
import { moneyInWords } from './numberWords';
import { longDate } from './saved';

export const blank = (value, label) => String(value || '').trim() || `[${label}]`;
const date = (value, label) => longDate(value) || `[${label}]`;
const amount = (value, currency) => (value ? `${formatMoney(value, currency)} (${moneyInWords(value, currency, { full: true })})` : '[valor mensual]');
const sentence = (text) => (/[.!?]$/.test(text) ? text : `${text}.`);

export const contractKinds = { indefinite: 'a término indefinido', fixed: 'a término fijo', work: 'por obra o labor', apprentice: 'de aprendizaje' };

/** kind: active, former, contractor o self (quien trabaja por su cuenta certifica sus propios ingresos). */
export function workCertificate({ kind, company, person, personDocument, position, contract, start, end, withPay, pay, currency, withDuties, duties, addressee, purpose, city, date: issued }) {
    const who = `${blank(person, 'nombre de la persona')}, con documento ${blank(personDocument, 'documento')}`;
    const role = blank(position, kind === 'self' || kind === 'contractor' ? 'servicio que presta' : 'cargo');
    const since = date(start, 'fecha de inicio');
    const until = date(end, 'fecha de terminación');
    const main = {
        active: `Certificamos que ${who}, trabaja en ${company} desde el ${since}, con un contrato ${contractKinds[contract]}, en el cargo de ${role}.`,
        former: `Certificamos que ${who}, trabajó en ${company} desde el ${since} hasta el ${until}, con un contrato ${contractKinds[contract]}, en el cargo de ${role}.`,
        contractor: `Certificamos que ${who}, tiene un contrato de prestación de servicios con ${company} desde el ${since}${end ? ` y hasta el ${until}` : ''}. Su objeto es: ${role}.`,
        self: `Yo, ${who}, certifico que trabajo de forma independiente desde el ${since} en la siguiente actividad: ${role}.`,
    }[kind];
    const pays = { active: 'Su salario mensual es de', former: 'Su último salario mensual fue de', contractor: 'Sus honorarios mensuales son de', self: 'Mis ingresos mensuales promedio son de' }[kind];
    return [
        `${blank(addressee, 'destinatario')}:`,
        main,
        ...(withPay ? [`${pays} ${amount(pay, currency)}.`] : []),
        ...(withDuties ? [`${kind === 'former' ? 'Sus funciones principales fueron' : kind === 'self' ? 'Mis actividades principales son' : kind === 'contractor' ? 'Sus actividades principales son' : 'Sus funciones principales son'}: ${sentence(blank(duties, 'funciones'))}`] : []),
        `${kind === 'self' ? 'Firmo esta certificación' : 'Esta certificación se expide a solicitud de la persona interesada'}${purpose.trim() ? `, para ${sentence(purpose.trim())}` : '.'} ${blank(city, 'ciudad')}, ${date(issued, 'fecha')}.`,
        'Atentamente,',
    ];
}

/** tone: simple, thanks o now (sin preaviso). */
export function resignation({ tone, company, boss, position, last, reason, handover, person }) {
    const day = date(last, 'último día de trabajo');
    const body = tone === 'now'
        ? `Presento mi renuncia voluntaria al cargo de ${blank(position, 'cargo')}. Por motivos personales no puedo cumplir un periodo de preaviso, así que mi último día de trabajo será el ${day}.`
        : `Presento mi renuncia voluntaria al cargo de ${blank(position, 'cargo')}. Mi último día de trabajo será el ${day}.`;
    return [
        `Señores\n${blank(company, 'empresa')}${boss.trim() ? `\nAtención: ${boss.trim()}` : ''}`,
        'Asunto: renuncia voluntaria',
        `Cordial saludo.\n\n${body}`,
        ...(reason.trim() ? [`Tomo esta decisión por la siguiente razón: ${sentence(reason.trim())}`] : []),
        ...(handover ? ['Hasta esa fecha entregaré mis pendientes, documentos y equipos, y ayudaré a que otra persona asuma mis tareas.'] : []),
        ...(tone === 'thanks' ? ['Agradezco la confianza, el apoyo del equipo y lo que aprendí durante este tiempo. Les deseo muchos éxitos.'] : []),
        'Solicito la liquidación de mis salarios y prestaciones, y el certificado laboral.',
        'Atentamente,',
        blank(person, 'tu nombre'),
    ];
}
