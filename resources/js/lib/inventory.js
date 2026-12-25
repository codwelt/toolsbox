import { newId } from './saved';

export const states = [['good', 'Bueno'], ['fair', 'Regular'], ['bad', 'Malo']];
export const stateName = (key) => states.find(([value]) => value === key)?.[1] || '';

/** Qué suele revisarse en cada espacio. */
export const roomTypes = {
    living: ['Sala y comedor', ['Paredes y pintura', 'Piso', 'Techo', 'Puerta principal y cerradura', 'Ventanas y vidrios', 'Lámparas y bombillos', 'Tomas e interruptores']],
    kitchen: ['Cocina', ['Paredes y enchape', 'Piso', 'Mesón y lavaplatos', 'Grifería', 'Muebles y cajones', 'Estufa', 'Horno', 'Campana extractora', 'Tomas e interruptores']],
    bedroom: ['Habitación', ['Paredes y pintura', 'Piso', 'Puerta y cerradura', 'Clóset', 'Ventanas y vidrios', 'Lámpara', 'Tomas e interruptores']],
    bathroom: ['Baño', ['Enchape y piso', 'Sanitario', 'Lavamanos', 'Ducha y grifería', 'División de baño', 'Espejo y accesorios', 'Desagües']],
    laundry: ['Zona de ropas', ['Lavadero', 'Llaves y desagües', 'Calentador', 'Piso y paredes']],
    outside: ['Balcón, patio o terraza', ['Piso', 'Barandas', 'Paredes', 'Desagües']],
    parking: ['Parqueadero o depósito', ['Espacio asignado', 'Puerta o cortina', 'Iluminación']],
    shop: ['Local u oficina', ['Fachada y aviso', 'Cortina o puerta de entrada', 'Vitrina y vidrios', 'Paredes y pintura', 'Piso', 'Iluminación', 'Tomas e interruptores', 'Baño']],
    custom: ['Otro espacio', []],
};
export const newItem = (name = '', state = 'good') => ({ id: newId(), name, quantity: 1, state, note: '' });
export function newRoom(type, rooms = []) {
    const [name, items] = roomTypes[type];
    const same = rooms.filter((room) => room.type === type).length;
    return { id: newId(), type, name: same ? `${name} ${same + 1}` : name, items: (items.length ? items : ['']).map((item) => newItem(item)) };
}
