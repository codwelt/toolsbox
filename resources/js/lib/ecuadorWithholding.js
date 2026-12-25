/**
 * Retenciones del SRI de Ecuador a residentes. REVISAR CUANDO CAMBIE LA RESOLUCIÓN.
 *
 * Renta: Resolución NAC-DGERCGC26-00000009 (desde el 1 de marzo de 2026) y tabla de códigos del SRI. Transporte: NAC-DGERCGC26-00000028.
 * IVA: Resolución NAC-DGERCGC20-00000061 y su reforma NAC-DGERCGC23-00000026.
 */
// company: tarifa y código cuando vende una sociedad. person: cuando vende una persona natural. good: es un bien.
const both = (rate, code) => ({ person: [rate, code], company: [rate, code] });
export const sriConcepts = [
    { key: 'goods', label: 'Productos, equipos y otros bienes', good: true, ...both(2, '312') },
    { key: 'labor', label: 'Servicios donde pesa la mano de obra', person: [3, '307'], company: [3, '3440'] },
    { key: 'professional', label: 'Servicios profesionales con título', professional: true, person: [10, '303'], company: [5, '303A'] },
    { key: 'intellect', label: 'Servicios de conocimiento sin título', person: [10, '304'], company: [5, '303A'] },
    { key: 'commission', label: 'Comisiones', person: [10, '304A'], company: [5, '3482'] },
    { key: 'teaching', label: 'Docencia', person: [10, '304E'], company: [3, '3440'] },
    { key: 'art', label: 'Artistas', person: [10, '304D'], company: [3, '3440'] },
    { key: 'sport', label: 'Deportistas, entrenadores y árbitros', person: [10, '304C'], company: [3, '3440'] },
    { key: 'influencer', label: 'Imagen e influencers', ...both(10, '308') },
    { key: 'ads', label: 'Publicidad y medios', ...both(3, '309') },
    { key: 'freight', label: 'Transporte de carga o privado de pasajeros', ...both(1, '310') },
    { key: 'rent', label: 'Arriendo de inmuebles', rent: true, ...both(10, '320') },
    { key: 'leasing', label: 'Arrendamiento mercantil (leasing)', ...both(2, '319') },
    { key: 'insurance', label: 'Seguros', ...both(2, '322') },
    { key: 'building', label: 'Construcción', building: true, ...both(2, '343B') },
    { key: 'farm', label: 'Productos del campo, al productor', good: true, ...both(1, '312A') },
    { key: 'farmTrade', label: 'Productos del campo, al comercializador', good: true, ...both(1.75, '312C') },
    { key: 'power', label: 'Energía eléctrica', good: true, ...both(2, '343A') },
    { key: 'royalty', label: 'Regalías y propiedad intelectual', ...both(10, '314') },
    { key: 'other', label: 'Otros servicios', ...both(3, '3440') },
];
export const getSriConcept = (key) => sriConcepts.find((item) => item.key === key) || sriConcepts[0];
export const sellers = { person: 'Persona natural', company: 'Sociedad', emprendedor: 'RIMPE emprendedor', popular: 'RIMPE negocio popular' };
export const buyers = { agent: 'Agente de retención', special: 'Contribuyente especial', public: 'Entidad pública' };
export const vatRates = [15, 5, 0];

const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Porcentaje de IVA que se retiene y su razón. */
export function vatShare({ concept, buyer, seller, specialSeller, books, cash, settlement }) {
    if (settlement) return [100, 'Toda liquidación de compra lleva el 100 %.'];
    if (buyer === 'public') return [100, 'Las entidades públicas calificadas retienen el 100 %.'];
    if (seller === 'emprendedor' && !cash) return [0, 'No se retiene IVA al RIMPE emprendedor cuando se le paga por medios electrónicos.'];
    if (specialSeller) return buyer === 'special' ? [concept.good ? 10 : 20, 'Entre contribuyentes especiales.'] : [0, 'No se retiene IVA a un contribuyente especial.'];
    if (concept.building) return [30, 'La construcción lleva siempre el 30 %.'];
    if (seller !== 'company' && concept.professional) return [100, 'Honorarios de una persona con título superior.'];
    if (seller !== 'company' && concept.rent && !books) return [100, 'Arriendo de una persona que no lleva contabilidad.'];
    return concept.good ? [30, 'Compra de bienes.'] : [70, 'Compra de servicios.'];
}

export function sriWithholding(input) {
    const { value, vat, seller, settlement } = input;
    const concept = getSriConcept(input.concept);
    const [rate, code] = settlement ? [3, '311'] : seller === 'popular' ? [0, '332'] : seller === 'emprendedor' ? [1, '343'] : concept[seller];
    // El negocio popular emite notas de venta sin IVA desglosado.
    const tax = seller === 'popular' && !settlement ? 0 : round(((value || 0) * (vat || 0)) / 100);
    const [share, reason] = tax ? vatShare({ ...input, concept }) : [0, ''];
    const income = round(((value || 0) * rate) / 100);
    const held = round((tax * share) / 100);
    return { concept, rate, code, tax, share, reason, income, held, total: round(income + held), invoice: round((value || 0) + tax), net: round((value || 0) + tax - income - held) };
}
