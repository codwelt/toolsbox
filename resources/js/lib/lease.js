/**
 * Contrato de arrendamiento para Colombia. leaseContract devuelve [[título, texto]].
 * Vivienda: Ley 820 de 2003, arts. 3, 5, 6, 8, 9, 12, 15 a 18 y 20 a 25. Local: Código de Comercio, arts. 518 a 523.
 */
import { moneyInWords } from './numberWords';
import { formatMoney } from './money';
import { longDate } from './saved';

const blank = (value, label) => String(value || '').trim() || `[${label}]`;
const person = (item, role) => `${blank(item.name, `nombre ${role}`)}, con documento ${blank(item.document, `documento ${role}`)}`;
const amount = (value, label) => (value ? `${formatMoney(value, 'COP')} (${moneyInWords(value, 'COP')})` : `[${label}]`);

export const utilities = { water: 'Acueducto y alcantarillado', power: 'Energía', gas: 'Gas natural', trash: 'Aseo', internet: 'Internet y televisión' };
export const leaseClauses = { inventory: 'El inventario hace parte del contrato', pets: 'Se permiten mascotas', visits: 'El arrendador puede visitar el inmueble con aviso previo', penalty: 'Multa por incumplir el contrato', title: 'Sirve para cobrar por vía judicial (mérito ejecutivo)' };

export function leaseContract(state) {
    const { kind, landlord, tenant, guarantor, withGuarantor, address, city, parts, use, horizontal, rent, admin, payDay, payment, start, months, points, services, clauses, penaltyMonths, area } = state;
    const home = kind === 'home';
    const has = (key) => clauses.includes(key);
    const paid = Object.entries(utilities).filter(([key]) => services.includes(key)).map(([, label]) => label.toLowerCase());
    const place = `${blank(address, 'dirección del inmueble')}, ${blank(city, 'ciudad')}`;
    const term = months ? `${months} ${months === 1 ? 'mes' : 'meses'}` : '[duración]';
    const law = home ? 'la Ley 820 de 2003' : 'el Código de Comercio y, en lo no previsto, el Código Civil';
    return [
        ['Partes', `Arrendador: ${person(landlord, 'del arrendador')}.\nArrendatario: ${person(tenant, 'del arrendatario')}.${withGuarantor ? `\nCodeudor: ${person(guarantor, 'del codeudor')}, quien responde solidariamente por las obligaciones del arrendatario${home ? '' : ', incluidas las prórrogas'}.` : ''}\nLas partes celebran este contrato, que se rige por ${law}.`],
        ['Inmueble', `El arrendador entrega en arriendo el inmueble ubicado en ${place}.${area ? ` Tiene un área aproximada de ${area} m².` : ''} ${home ? 'Se arrienda' : 'El arriendo comprende'}: ${blank(parts, 'parte arrendada, parqueaderos, depósitos y zonas compartidas')}.${horizontal ? ' El inmueble hace parte de una propiedad horizontal. El arrendatario debe cumplir el reglamento, cuya parte normativa le entrega el arrendador.' : ''}`],
        ['Uso', home ? 'El inmueble se destina exclusivamente a vivienda del arrendatario y de su familia o de las personas que convivan con él. No puede dedicarse a otra actividad sin permiso escrito del arrendador.' : `El inmueble se destina a: ${blank(use, 'actividad del negocio')}. El arrendatario debe tramitar los permisos de su actividad y verificar que el uso del suelo la autorice. Cambiar la destinación requiere permiso escrito del arrendador.`],
        ['Precio y forma de pago', `El canon mensual es de ${amount(rent, 'valor del canon')}${home ? '' : ', más el IVA cuando la ley lo exija'}. Se paga por anticipado dentro de los primeros ${payDay || '[número]'} días de cada mensualidad, así: ${blank(payment, 'medio de pago y cuenta')}. El arrendador entregará un comprobante de cada pago.${horizontal ? ` La cuota ordinaria de administración ${admin === 'tenant' ? 'la paga el arrendatario, además del canon' : 'está incluida en el canon y la paga el arrendador'}. Las cuotas extraordinarias están a cargo del arrendador.` : ''}`],
        ['Duración', `El contrato dura ${term}, contados desde el ${longDate(start) || '[fecha de inicio]'}.${home ? ' Si ninguna de las partes lo termina en la forma prevista por la ley, se prorroga en iguales condiciones y por el mismo término, siempre que ambas hayan cumplido sus obligaciones y el arrendatario acepte los reajustes autorizados.' : ' Al vencerse, se prorroga por periodos iguales si ninguna de las partes avisa por escrito que no desea continuar, sin perjuicio del derecho de renovación que el artículo 518 del Código de Comercio reconoce al empresario que ha ocupado el inmueble al menos dos años consecutivos con un mismo establecimiento.'}`],
        ['Aumento del canon', home
            ? 'Cada doce meses de ejecución bajo un mismo precio, el arrendador puede aumentar el canon hasta el 100 % de la variación del Índice de Precios al Consumidor (IPC) del año calendario inmediatamente anterior. El nuevo canon no puede superar el 1 % del valor comercial del inmueble. El arrendador informará el monto y la fecha del aumento por servicio postal autorizado o mediante notificación personal a las direcciones de este contrato.'
            : `Cada doce meses, el canon aumenta en la variación del Índice de Precios al Consumidor (IPC) del año calendario inmediatamente anterior${points ? `, más ${String(points).replace('.', ',')} puntos porcentuales` : ''}. El arrendador informará por escrito el nuevo valor.`],
        ['Servicios públicos', paid.length ? `El arrendatario paga oportunamente: ${paid.join(', ')}, desde la entrega y hasta la restitución del inmueble. Los demás servicios están a cargo del arrendador. El arrendatario no puede dejar deudas ni financiaciones a cargo del inmueble.` : 'Los servicios públicos están incluidos en el canon y los paga el arrendador.'],
        ['Entrega y estado', `El arrendador entrega el inmueble en buen estado de servicio, seguridad y sanidad.${has('inventory') ? ' Las partes firman un inventario con el estado de cada espacio, que hace parte de este contrato y servirá para compararlo al momento de la restitución.' : ''} El arrendatario lo devolverá en el mismo estado, salvo el deterioro natural por el uso legítimo.`],
        ['Reparaciones y mejoras', 'El arrendador hace las reparaciones necesarias para que el inmueble sirva a su destinación. El arrendatario hace las locativas, es decir, las que se originan en el uso normal o en su culpa. No puede hacer mejoras ni cambios sin permiso escrito; las que haga sin autorización no se le reembolsan, salvo que la ley disponga otra cosa.'],
        ['Cesión y subarriendo', home ? 'El arrendatario no puede ceder el contrato ni subarrendar sin autorización expresa y escrita del arrendador.' : 'El arrendatario no puede ceder el contrato ni subarrendar todo el inmueble sin autorización expresa del arrendador. Se exceptúan los casos que permite el artículo 523 del Código de Comercio.'],
        ...(has('pets') ? [['Mascotas', 'Se permiten mascotas. El arrendatario responde por los daños que causen y debe cumplir las normas de convivencia.']] : []),
        ...(has('visits') ? [['Visitas', 'El arrendador puede visitar el inmueble para revisar su estado, en horas razonables y con acuerdo previo del arrendatario sobre la fecha.']] : []),
        ['Terminación', home
            ? 'Las partes pueden terminar el contrato de común acuerdo en cualquier momento. Para terminarlo de forma unilateral se aplican las causales, los avisos escritos y las indemnizaciones de los artículos 22 a 25 de la Ley 820 de 2003. Por regla general, el aviso se envía por servicio postal autorizado con al menos tres meses de anticipación.'
            : 'Las partes pueden terminar el contrato de común acuerdo en cualquier momento. El arrendador también puede terminarlo por falta de pago, cambio de destinación, cesión no autorizada u otro incumplimiento grave. Cuando exista derecho de renovación, el arrendador que quiera ocupar, reconstruir o demoler el inmueble debe avisar con al menos seis meses de anticipación, según el artículo 520 del Código de Comercio.'],
        ...(has('penalty') ? [['Cláusula penal', `Quien incumpla el contrato pagará a la otra parte una suma equivalente a ${penaltyMonths || '[número]'} ${penaltyMonths === 1 ? 'canon vigente' : 'cánones vigentes'}, sin perjuicio de exigir lo que se deba por arriendo y servicios.`]] : []),
        ...(home ? [['Garantías', 'El arrendador no exige depósitos en dinero ni otras garantías reales, porque el artículo 16 de la Ley 820 de 2003 los prohíbe en vivienda urbana.']] : []),
        ...(has('title') ? [['Mérito ejecutivo', 'Este contrato presta mérito ejecutivo para cobrar los cánones, los servicios y las demás sumas a cargo de cualquiera de las partes.']] : []),
        ['Notificaciones', `Arrendador: ${blank(landlord.address, 'dirección del arrendador')}${landlord.email ? `, ${landlord.email}` : ''}.\nArrendatario: ${tenant.address || place}${tenant.email ? `, ${tenant.email}` : ''}.${withGuarantor ? `\nCodeudor: ${blank(guarantor.address, 'dirección del codeudor')}${guarantor.email ? `, ${guarantor.email}` : ''}.` : ''}\nCada parte informará a la otra cualquier cambio de dirección.`],
        ['Copias y firma', `Se firman tantos ejemplares como partes. ${home ? 'El arrendador entrega al arrendatario, y al codeudor si lo hay, una copia con firmas originales dentro de los diez días siguientes a la firma.' : 'Cada parte recibe uno.'} Fecha: ${longDate(state.date) || '[fecha de firma]'}.`],
    ];
}
export const missingFields = (sections) => [...new Set(sections.map(([, text]) => text).join('\n').match(/\[[^\]\n]+\]/g) || [])].map((item) => item.slice(1, -1));
