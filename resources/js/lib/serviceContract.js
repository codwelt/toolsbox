/**
 * Contrato de prestación de servicios. serviceContract devuelve [[título, texto]].
 * Colombia: Código Civil, arts. 1495, 1602 y 2063 a 2069; Ley 23 de 1982, arts. 20, 30 y 183 (obras por encargo, con los cambios de la
 * Ley 1450 de 2011); Ley 1581 de 2012 (datos personales) y Decreto 1072 de 2015 (riesgos laborales).
 */
import { blank } from './letters';
import { formatMoney } from './money';
import { moneyInWords } from './numberWords';
import { longDate } from './saved';

export const contractClauses = {
    confidential: 'La información del cliente es confidencial', rights: 'El cliente queda con los derechos de lo que se entregue', data: 'Se manejan datos personales de clientes o empleados',
    expenses: 'El cliente reembolsa viajes y otros gastos aprobados', penalty: 'Multa por incumplir', title: 'Sirve para cobrar por vía judicial (mérito ejecutivo)',
};
const person = (item, role) => `${blank(item.name, `nombre ${role}`)}, con documento ${blank(item.document, `documento ${role}`)}`;
const list = (text) => text.split('\n').map((line) => line.replace(/^[\s•-]+/, '').trim()).filter(Boolean).map((line) => `• ${line}`).join('\n');
const days = (value) => `${value || '[número]'} ${value === 1 ? 'día' : 'días'}`;

export function serviceContract({ country, client, provider, service, deliverables, place, pay, value, currency, vat, advance, payDays, payment, start, end, notice, clauses, penaltyPercent, city, date }) {
    const colombia = country === 'co';
    const has = (key) => clauses.includes(key);
    const money = value ? `${formatMoney(value, currency)} (${moneyInWords(value, currency, { full: true })})` : '[valor]';
    const taxes = vat ? ', más el IVA' : ', con los impuestos que correspondan según la ley';
    const how = {
        total: `El valor total es de ${money}${taxes}. ${advance ? `Se paga así: ${advance} % al firmar y ${100 - advance} % al recibir a satisfacción lo acordado.` : 'Se paga al recibir a satisfacción lo acordado.'}`,
        month: `El cliente paga ${money} por cada mes de servicio${taxes}. Si el servicio empieza o termina durante el mes, se paga en proporción a los días.`,
        hour: `El cliente paga ${money} por cada hora de servicio${taxes}. Cada mes, el contratista presenta la relación de las horas trabajadas.`,
    }[pay];
    return [
        ['Partes', `Cliente: ${person(client, 'del cliente')}.\nContratista: ${person(provider, 'del contratista')}.`],
        ['Objeto', `El contratista se compromete a prestar el siguiente servicio: ${blank(service, 'descripción del servicio')}.`],
        ['Actividades y entregas', list(deliverables) || '[actividades o entregas]'],
        ['Precio y forma de pago', `${how} El pago se hace dentro de los ${days(payDays)} siguientes a la presentación de la factura o cuenta de cobro, por este medio: ${blank(payment, 'medio de pago y cuenta')}.${colombia ? ' El cliente practica las retenciones que ordene la ley.' : ''}`],
        ['Duración', `El contrato va desde el ${longDate(start) || '[fecha de inicio]'} hasta ${longDate(end) ? `el ${longDate(end)}` : 'que se entregue lo acordado'}. Las partes pueden prorrogarlo por escrito.`],
        ['Independencia', `El contratista presta el servicio con autonomía técnica y administrativa, organiza su tiempo y usa sus propios medios. ${place.trim() ? `El servicio se presta en: ${place.trim()}. ` : ''}Este contrato no crea una relación laboral entre las partes ni da derecho a salario o prestaciones sociales.`],
        ['Obligaciones del contratista', list(`Prestar el servicio con calidad y en los plazos acordados.\nInformar a tiempo cualquier situación que afecte el trabajo.\nCorregir sin costo lo que no cumpla con lo acordado.${colombia ? '\nEstar al día en salud, pensión y riesgos laborales, y entregar los soportes cuando el cliente los pida.' : '\nCumplir sus obligaciones tributarias y de seguridad social.'}`)],
        ['Obligaciones del cliente', list(`Entregar la información y los accesos necesarios.\nRevisar las entregas y responder con prontitud.\nPagar en los plazos acordados.${colombia ? '\nAfiliar al contratista a riesgos laborales cuando el contrato dure más de un mes, y pagar ese aporte si la actividad es de riesgo IV o V.' : ''}`)],
        ...(has('expenses') ? [['Gastos', 'El cliente reembolsa los gastos de viaje, materiales u otros que haya aprobado antes por escrito, contra la entrega de los soportes. Los demás gastos son del contratista.']] : []),
        ...(has('confidential') ? [['Confidencialidad', 'El contratista guarda reserva sobre la información que conozca por este contrato y la usa solo para prestar el servicio. Esta obligación continúa durante dos años después de la terminación. No aplica a la información pública ni a la que deba entregar por orden de una autoridad.']] : []),
        ...(has('rights') ? [['Derechos de autor', `Una vez pagado el precio, el contratista cede al cliente los derechos patrimoniales sobre las obras creadas para este contrato, para usarlas, reproducirlas, transformarlas y publicarlas en cualquier medio, en todos los países y por el tiempo que permita la ley. El contratista conserva sus derechos morales y las herramientas o materiales que ya eran suyos.${colombia ? ' Para que la cesión tenga efecto frente a terceros, puede registrarse ante la Dirección Nacional de Derecho de Autor.' : ''}`]] : []),
        ...(has('data') ? [['Datos personales', `El contratista trata los datos personales que reciba solo por encargo del cliente y para prestar el servicio, los protege y los devuelve o elimina al terminar. ${colombia ? 'Ambas partes cumplen la Ley 1581 de 2012.' : 'Ambas partes cumplen la ley de protección de datos de su país.'}`]] : []),
        ['Terminación', `El contrato termina al cumplirse el objeto o el plazo, por acuerdo de las partes o por incumplimiento grave que no se corrija dentro de los cinco días hábiles siguientes a un aviso escrito. Cualquiera de las partes puede terminarlo antes, con un aviso escrito de ${days(notice)} de anticipación. En todos los casos, el cliente paga lo ejecutado hasta la fecha.`],
        ...(has('penalty') ? [['Cláusula penal', `Quien incumpla el contrato paga a la otra parte el ${penaltyPercent || '[porcentaje]'} % ${pay === 'total' ? 'del valor total' : 'de lo facturado durante la vigencia'}, sin perjuicio de lo que se deba por el servicio.`]] : []),
        ...(has('title') ? [['Mérito ejecutivo', 'Este contrato presta mérito ejecutivo para cobrar las sumas claras, expresas y exigibles que se deriven de él.']] : []),
        ['Diferencias', `Las partes intentan resolver sus diferencias mediante diálogo directo durante quince días. Si no llegan a un acuerdo, acuden a conciliación antes de iniciar un proceso. Se aplica la ley de ${colombia ? 'Colombia' : '[país]'}.`],
        ['Notificaciones y firma', `Cliente: ${blank(client.contact, 'correo o dirección del cliente')}.\nContratista: ${blank(provider.contact, 'correo o dirección del contratista')}.\nLas partes firman en ${blank(city, 'ciudad')}, el ${longDate(date) || '[fecha de firma]'}.`],
    ];
}
