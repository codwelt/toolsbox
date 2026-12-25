/**
 * Pagaré y letra de cambio para Colombia. Código de Comercio: arts. 621 y 709 (pagaré), 671 (letra), 622 (espacios en blanco),
 * 632 a 639 (aval), 789 (prescripción), 884 (intereses). Cuotas y aceleración: Ley 45 de 1990, art. 69.
 */
import { formatMoney, formatPercent } from './money';
import { moneyInWords } from './numberWords';
import { amortize } from './pricing';
import { isDateText, isoDate, longDate } from './saved';

const LINE = '____________________';
const fill = (value, blank) => String(value || '').trim() || blank;
const amount = (value, currency) => (value ? `${formatMoney(value, currency)} (${moneyInWords(value, currency, { full: true })})` : `$ ${LINE} (${LINE}${LINE})`);
const who = (person, role) => `${fill(person.name, `[nombre ${role}]`)}, con documento ${fill(person.document, `[documento ${role}]`)}`;

/** Suma meses sin pasar al mes siguiente: 31 de enero más un mes es el último día de febrero. */
export function addMonths(iso, months) {
    if (!isDateText(iso)) return '';
    const [year, month, day] = iso.split('-').map(Number);
    const last = new Date(year, month + months, 0).getDate();
    return isoDate(new Date(year, month - 1 + months, Math.min(day, last)));
}

/** Plan de cuotas mensuales iguales; rate es el interés mensual en porcentaje. */
export function installmentPlan({ value, count, rate, first, round }) {
    if (!value || !count) return null;
    const plan = amortize({ amount: value, rate: (rate || 0) / 100, periods: Math.min(120, count), round });
    return { ...plan, rows: plan.rows.map((row, index) => ({ ...row, date: addMonths(first, index) })) };
}

/** Párrafos del título. Los datos obligatorios que faltan van entre corchetes. */
export function promissoryNote({ kind, debtor, guarantor, withGuarantor, creditor, value, currency, mode, due, count, first, rate, late, lateRate, city, place, acceleration, blank }, plan) {
    const signers = withGuarantor ? `${who(debtor, 'del deudor')}, y ${who(guarantor, 'del codeudor')}, obligados solidariamente` : who(debtor, 'del deudor');
    const plural = withGuarantor;
    const payAt = fill(place, fill(city, '[ciudad de pago]'));
    const sum = blank ? `$ ${LINE} (${LINE}${LINE})` : value ? amount(value, currency) : '[valor]';
    const dueText = blank ? LINE : longDate(due) || '[fecha de pago]';
    const lateText = late === 'max' ? 'Desde el vencimiento y hasta el pago se causan intereses de mora a la tasa máxima que permita la ley.' : `Desde el vencimiento y hasta el pago se causan intereses de mora del ${formatPercent(lateRate || 0)} mensual, sin pasar de la tasa máxima que permita la ley.`;
    const interest = rate ? `Durante el plazo se causan intereses del ${formatPercent(rate)} mensual vencido, sin pasar del máximo legal.` : 'Durante el plazo no se cobran intereses.';

    if (kind === 'bill') {
        return [
            `Señor(a): ${fill(debtor.name, '[nombre del deudor]')}, con documento ${fill(debtor.document, '[documento del deudor]')}.`,
            `El ${dueText} se servirá usted pagar en ${payAt}, por esta única letra de cambio, a la orden de ${who(creditor, 'del acreedor')}, la suma de ${sum}.`,
            `${interest} ${lateText}`,
            ...(withGuarantor ? [`${who(guarantor, 'del codeudor')}, firma como avalista del aceptante por el valor total de esta letra.`] : []),
            `Girada en ${fill(city, '[ciudad]')}.`,
        ];
    }
    const once = mode === 'once' || blank;
    const payment = plan?.rows[0]?.payment;
    return [
        `${signers}, ${plural ? 'prometemos' : 'prometo'} pagar de manera incondicional, a la orden de ${who(creditor, 'del acreedor')}, o de quien represente sus derechos, la suma de ${sum}.`,
        once
            ? `El pago se hará en ${payAt}, en una sola fecha: el ${dueText}.${blank ? '' : ` ${interest}`}`
            : `El pago se hará en ${payAt}, en ${count || '[número]'} cuotas mensuales${payment ? ` de ${amount(payment, currency)} cada una` : ''}${plan && plan.rows.at(-1).payment !== payment ? `, salvo la última, de ${formatMoney(plan.rows.at(-1).payment, currency)}` : ''}. La primera se paga el ${longDate(first) || '[fecha de la primera cuota]'} y las demás, el mismo día de cada mes, o el último si ese mes no lo tiene. ${interest}`,
        lateText,
        ...(!once && acceleration ? ['Si no se paga una cuota en su fecha, el acreedor puede exigir de inmediato el saldo total de la deuda, sin perjuicio de los intereses de mora.'] : []),
        `${plural ? 'Los firmantes renunciamos' : 'El firmante renuncia'} a la presentación para el pago, al protesto y al aviso de rechazo. Los gastos de cobranza se pagan solo si se causan y se demuestran.`,
    ];
}

/** Carta de instrucciones para llenar un pagaré firmado en blanco (art. 622). */
export const instructionLetter = ({ debtor, creditor, reason }) => [
    `Señores ${fill(creditor.name, '[nombre del acreedor]')}:`,
    `${who(debtor, 'del deudor')}, autorizo a llenar los espacios en blanco del pagaré que firmo en la misma fecha, sin aviso previo, con estas instrucciones:`,
    '1. El valor será el que deba por capital, intereses y gastos de cobranza demostrados en la fecha en que se llene.',
    '2. La fecha de vencimiento será el día en que se llene el pagaré.',
    '3. Solo se podrá llenar si dejo de cumplir una o más de las obligaciones que respalda.',
    `4. El pagaré respalda esta obligación: ${fill(reason, '[negocio o crédito que respalda]')}.`,
    'El pagaré llenado de acuerdo con estas instrucciones presta mérito ejecutivo. Recibo copia de esta carta y del pagaré.',
];
