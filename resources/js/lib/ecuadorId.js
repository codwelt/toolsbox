/**
 * Cédula y RUC de Ecuador. Reglas contrastadas con los datos abiertos del SRI:
 * - Cédula y RUC de persona natural (tercer dígito 0 a 6): módulo 10. El 6 también existe en personas naturales.
 * - Entidad pública (tercer dígito 6): módulo 11, verificador en la novena posición.
 * - Sociedades y extranjeros (tercer dígito 9): módulo 11, pero hay RUC reales que no lo cumplen. El SRI recomienda no usarlo para rechazar.
 */
const provinces = ['', 'Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Cotopaxi', 'Chimborazo', 'El Oro', 'Esmeraldas', 'Guayas', 'Imbabura', 'Loja', 'Los Ríos', 'Manabí', 'Morona Santiago', 'Napo', 'Pastaza', 'Pichincha', 'Tungurahua', 'Zamora Chinchipe', 'Galápagos', 'Sucumbíos', 'Orellana', 'Santo Domingo de los Tsáchilas', 'Santa Elena'];
const provinceOf = (code) => (code === '30' ? 'Registro en el exterior' : provinces[Number(code)] || '');

export function mod10(nine) {
    const sum = [...nine].reduce((total, digit, index) => {
        const value = Number(digit) * (index % 2 ? 1 : 2);
        return total + (value > 9 ? value - 9 : value);
    }, 0);
    return (10 - (sum % 10)) % 10;
}
/** Devuelve 10 cuando ningún dígito sirve. */
const mod11 = (digits, weights) => (11 - ([...digits].reduce((sum, digit, index) => sum + Number(digit) * weights[index], 0) % 11)) % 11;

/** state: ok, check (posible: hay que consultarlo) o error. */
export function checkId(text) {
    const raw = String(text ?? '').trim();
    if (!raw) return null;
    const number = raw.replace(/[\s.-]/g, '');
    const result = (state, title, detail) => ({ text: raw, number, state, title, detail, province: provinceOf(number.slice(0, 2)) });
    if (!/^\d+$/.test(number)) return result('error', 'Tiene letras o signos', 'Escribe solo números.');
    if (number.length === 9 || number.length === 12) return result('error', 'Le falta un número', 'Puede que Excel haya borrado el cero inicial: prueba agregándolo.');
    if (![10, 13].includes(number.length)) return result('error', 'La cantidad de números no es correcta', `Tiene ${number.length}: la cédula lleva 10 y el RUC, 13.`);
    if (!provinceOf(number.slice(0, 2))) return result('error', 'El inicio no es válido', 'Los dos primeros números deben ir de 01 a 24, o ser 30.');
    const third = Number(number[2]);
    const natural = third <= 6 && mod10(number.slice(0, 9)) === Number(number[9]);
    if (number.length === 10) {
        if (third > 6) return result('error', 'No parece una cédula', 'El tercer número de una cédula va de 0 a 6.');
        return natural ? result('ok', 'Cédula bien escrita', 'El último número coincide.') : result('error', 'Cédula mal escrita', `El último número debería ser ${mod10(number.slice(0, 9))}. Revisa si cambiaste alguno.`);
    }
    if (third === 9) {
        if (number.endsWith('000')) return result('error', 'RUC mal escrito', 'Los tres últimos números indican el establecimiento y no pueden ser 000.');
        return mod11(number.slice(0, 9), [4, 3, 2, 7, 6, 5, 4, 3, 2]) === Number(number[9]) ? result('ok', 'RUC bien escrito', 'Es de una sociedad o de una persona extranjera sin cédula.') : result('check', 'Puede ser válido: confírmalo en el SRI', 'No cumple el dígito verificador antiguo, pero hay RUC reales que tampoco lo cumplen.');
    }
    if (third > 6) return result('check', 'Confírmalo en el SRI', 'El tercer número no es el habitual: los RUC suelen llevar de 0 a 6, o 9.');
    const state = third === 6 && !number.endsWith('0000') && mod11(number.slice(0, 8), [3, 2, 7, 6, 5, 4, 3, 2]) === Number(number[8]);
    if (natural && !number.endsWith('000')) return result('ok', 'RUC bien escrito', state ? 'Puede ser de una persona natural o de una entidad pública.' : `Es de una persona natural. Su cédula sería ${number.slice(0, 10)}.`);
    if (state) return result('ok', 'RUC bien escrito', 'Es de una entidad pública.');
    return number.endsWith('000') ? result('error', 'RUC mal escrito', 'Los tres últimos números indican el establecimiento y no pueden ser 000.') : result('error', 'RUC mal escrito', 'El dígito verificador no coincide. Revisa si cambiaste algún número.');
}
export const idStates = { ok: 'Bien escrito', check: 'Confirmar en el SRI', error: 'Mal escrito' };
