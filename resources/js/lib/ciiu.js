/** Buscador de códigos CIIU: nombres oficiales más palabras de uso diario. */
import { ciiu } from './ciiuList';

/** Cómo lo dice la gente → códigos que suelen corresponder, el más común primero. */
const everyday = [
    ['tienda virtual online por internet ecommerce comercio electronico redes sociales marketplace mercado libre instagram', '4791'], ['ventas por catalogo revista', '4792'],
    ['ropa boutique almacen camisetas jeans moda', '4771 1410 4641'], ['zapatos calzado tenis bolsos', '4772'], ['tienda de barrio minimercado supermercado granero abarrotes viveres', '4711'], ['miscelanea variedades cacharreria todo a mil', '4719 4774'],
    ['restaurante comida almuerzos corrientazo', '5611 5612 5619'], ['comidas rapidas hamburguesas perros pizzeria domicilio cocina oculta', '5619 5611 5612'], ['cafeteria cafe tinto panaderia pasteleria', '5613 1081'], ['panaderia pasteleria postres reposteria tortas ponques', '1081 4729 5613'], ['bar discoteca licores cocteles', '5630'], ['licorera cigarreria', '4724'],
    ['peluqueria barberia salon de belleza unas manicure spa estetica maquillaje', '9602 9609'], ['tatuajes piercing spa masajes sauna', '9609'], ['gimnasio crossfit entrenador personal', '9311 9319 8552'],
    ['programador desarrollador software aplicaciones apps paginas web diseno web', '6201 6202 6209'], ['soporte tecnico sistemas tecnologia', '6202 6209 9511'], ['hosting nube servidores', '6311'], ['blog portal influencer creador de contenido youtube', '6312 7310 5911 9004'],
    ['marketing digital publicidad agencia community manager redes sociales', '7310 7320'], ['disenador grafico diseno interiores decoracion moda', '7410'], ['fotografo fotografia fotos', '7420'], ['videos produccion audiovisual', '5911 5912'],
    ['inmobiliaria arriendos finca raiz corredor administracion inmuebles venta de casas', '6820 6810'], ['arrendar mi casa apartamento local propio alquiler', '6810'], ['airbnb hospedaje turistico vivienda turistica alquiler por dias', '5519 5512 5514'], ['hotel hostal', '5511 5513 5519'], ['agencia de viajes turismo tours', '7911 7912 7990'],
    ['consultor consultoria asesor asesoria empresarial', '7020'], ['contador contabilidad auditor impuestos', '6920'], ['abogado juridico derecho', '6910'], ['arquitecto planos', '7111'], ['ingeniero ingenieria', '7112'], ['freelance independiente profesional servicios profesionales traductor', '7490 8299'], ['secretaria asistente virtual tramites oficina', '8211 8219 8299'],
    ['medico consultorio doctor', '8621'], ['odontologo dentista', '8622'], ['psicologo fisioterapeuta nutricionista terapeuta', '8692 8699'], ['veterinaria mascotas perros gatos', '7500 4759 4774'], ['drogueria farmacia medicamentos cosmeticos perfumeria maquillaje', '4773 4645'],
    ['profesor clases tutorias cursos academia capacitacion idiomas', '8559 8551 8560'], ['jardin infantil guarderia', '8891 8511'], ['colegio escuela', '8513 8521'],
    ['domicilios mensajero mensajeria rappi envios', '5320'], ['camion acarreos trasteos mudanzas carga', '4923'], ['taxi uber didi conductor pasajeros', '4921'], ['mecanico taller carros lavadero de autos', '4520'], ['repuestos autopartes lujos', '4530'], ['motos taller de motos', '4542 4541'], ['alquiler de carros', '7710'],
    ['construccion obra casas edificios constructora', '4111 4112 4290'], ['remodelacion acabados pintor pintura drywall enchape', '4330'], ['electricista', '4321'], ['plomero fontanero gasista aire acondicionado', '4322'], ['ferreteria materiales pinturas', '4752'], ['cerrajero soldador ornamentacion', '2511 9529'], ['carpintero muebles carpinteria', '3110 1690'],
    ['celulares computadores accesorios tecnologia', '4741'], ['reparacion de celulares', '9512'], ['reparacion de computadores', '9511'], ['electrodomesticos muebles colchones', '4754'], ['papeleria libreria utiles', '4761'], ['fotocopias impresiones', '8219 1811'], ['tipografia litografia estampados', '1811 1812'], ['segunda mano usados compraventa', '4775'],
    ['joyeria bisuteria accesorios manualidades artesanias', '3211 4774 1690'], ['velas jabones artesanales', '2023 4774'], ['flores floristeria regalos anchetas', '4774'], ['hogar cocina decoracion', '4755'], ['carniceria pescaderia pollo', '4723'], ['frutas verduras fruver', '4721'], ['huevos leche quesos', '4722 4729'],
    ['aseo limpieza', '8121 8129'], ['jardineria', '8130'], ['lavanderia', '9601'], ['vigilancia seguridad', '8010'], ['eventos fiestas logistica bodas', '8230 7729'], ['alquiler de sillas disfraces', '7729 7730'], ['musico cantante dj', '9007 9002'], ['artista pintor obras', '9005'], ['call center', '8220'], ['seguros', '6621'], ['ganaderia vacas', '0141'], ['cafe cultivo caficultor', '0123'], ['agricultor cultivo hortalizas', '0113 0150'],
    ['empleado asalariado trabajador', '0010'], ['pensionado jubilado', '0020'], ['estudiante ama de casa hogar sin actividad desempleado', '0081 0082'], ['rentista inversiones dividendos cdt', '0090'],
];

export const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = (text) => plain(text).split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !['de', 'la', 'el', 'en', 'para', 'por', 'con', 'los', 'las', 'mi', 'un', 'una', 'del', 'al', 'vendo', 'venta', 'ventas', 'vender', 'hago', 'tengo', 'negocio', 'empresa'].includes(word));
const root = (word) => word.replace(/(es|s)$/, '');

export const ciiuCount = ciiu.reduce((sum, [, , list]) => sum + list.length, 0);
const index = ciiu.flatMap(([section, name, list]) => list.map(([code, title]) => ({ code, title, section, name, text: plain(title) })));
const byCode = Object.fromEntries(index.map((item) => [item.code, item]));
const groups = everyday.map(([text, codes]) => ({ words: words(text), codes: codes.split(' ') }));
export const findCode = (code) => byCode[code] || null;

/** Devuelve las actividades ordenadas por parecido. Todas las palabras cuentan; las de uso diario pesan más. */
export function searchCiiu(query, limit = 30) {
    const digits = query.trim().replace(/\s/g, '');
    if (/^\d{1,4}$/.test(digits)) return index.filter((item) => item.code.startsWith(digits)).slice(0, limit);
    const all = [...new Set(words(query).map(root))].filter((term) => term.length > 1);
    // «tienda de ropa» debe pesar por «ropa»; «tienda» sola sí cuenta.
    const specific = all.filter((term) => !['tienda', 'almacen', 'local', 'servicio', 'servici', 'tall', 'taller', 'comercio'].includes(term));
    const terms = specific.length ? specific : all;
    if (!terms.length) return [];
    const scores = {};
    const matches = (word, term) => word === term || root(word) === term || (term.length > 3 && word.startsWith(term));
    groups.forEach((group) => {
        const hits = terms.filter((term) => group.words.some((word) => matches(word, term))).length;
        if (hits) group.codes.forEach((code, position) => (scores[code] = Math.max(scores[code] || 0, (hits / terms.length) * 100 + hits * 5 - position * 4)));
    });
    index.forEach((item) => {
        const hits = terms.filter((term) => item.text.split(/[^a-z0-9]+/).some((word) => matches(word, term))).length;
        if (hits) scores[item.code] = (scores[item.code] || 0) + (hits / terms.length) * 45 + (hits === terms.length ? 25 : 0) - item.text.length / 40;
    });
    const list = Object.entries(scores).filter(([code]) => byCode[code]).sort((a, b) => b[1] - a[1]);
    return list.filter(([, score]) => score > list[0][1] * 0.3).slice(0, limit).map(([code]) => byCode[code]);
}
/** Códigos citados en la lista de uso diario que no existen: debe estar vacía. */
export const unknownCodes = () => groups.flatMap((group) => group.codes).filter((code) => !byCode[code]);
