/** Formatos disponibles. check(valor) devuelve un mensaje de error o ''. */
const digits = (min, max, label) => (value) => (new RegExp(`^\\d{${min},${max}}$`).test(value) ? '' : `${label} usa solo números: ${min === max ? min : `${min} o ${max}`} dígitos.`);

export function gtinCheckDigit(body) {
    const sum = [...body].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 1 : 3), 0);
    return String((10 - (sum % 10)) % 10);
}

/** GTIN: acepta el código sin dígito de control (lo calcula) o completo (lo comprueba). */
const gtin = (length, label) => ({
    check(value) {
        const problem = digits(length - 1, length, label)(value);
        if (problem || value.length < length) return problem;
        const expected = gtinCheckDigit(value.slice(0, -1));
        return expected === value.at(-1) ? '' : `El último dígito no corresponde: debería ser ${expected}.`;
    },
    complete: (value) => (value.length === length - 1 ? value + gtinCheckDigit(value) : value),
});

export const barcodeTypes = [
    { value: 'CODE128', label: 'Code 128', group: 'Uso interno y envíos', sample: 'TOOLSBOX-001', help: 'Letras, números y símbolos. El más usado en inventarios y logística.', check: (value) => (/^[\x20-\x7E]+$/.test(value) ? '' : 'Code 128 no admite tildes, eñes ni emojis.') },
    { value: 'CODE39', label: 'Code 39', group: 'Uso interno y envíos', sample: 'ACTIVO-42', help: 'Mayúsculas, números y - . $ / + %. Común en activos e industria.', normalize: (value) => value.toUpperCase(), check: (value) => (/^[0-9A-Z\-. $/+%]+$/.test(value) ? '' : 'Code 39 admite letras sin tilde, números, espacio y - . $ / + %.') },
    { value: 'EAN13', label: 'EAN-13', group: 'Productos para la venta', sample: '770123456789', help: 'El de los productos en tiendas. Escribe 12 dígitos y calculamos el último.', ...gtin(13, 'EAN-13') },
    { value: 'EAN8', label: 'EAN-8', group: 'Productos para la venta', sample: '7701234', help: 'Para empaques pequeños. 7 dígitos y calculamos el último.', ...gtin(8, 'EAN-8') },
    { value: 'UPC', label: 'UPC-A', group: 'Productos para la venta', sample: '03600029145', help: 'El de Estados Unidos y Canadá. 11 dígitos y calculamos el último.', ...gtin(12, 'UPC-A') },
    { value: 'ITF14', label: 'ITF-14', group: 'Productos para la venta', sample: '1770123456789', help: 'Para cajas y embalajes. 13 dígitos y calculamos el último.', ...gtin(14, 'ITF-14') },
    { value: 'codabar', label: 'Codabar', group: 'Otros', sample: 'A40156B', help: 'Bibliotecas y laboratorios. Empieza y termina en A, B, C o D.', normalize: (value) => value.toUpperCase(), check: (value) => (/^[A-D][0-9\-$:/.+]+[A-D]$/.test(value) ? '' : 'Codabar empieza y termina en A, B, C o D, con números o - $ : / . + en medio.') },
    { value: 'MSI10', label: 'MSI', group: 'Otros', sample: '123456', help: 'Estantes y bodegas. Solo números, con dígito de control incluido.', check: (value) => (/^\d+$/.test(value) ? '' : 'MSI usa solo números.') },
    { value: 'pharmacode', label: 'Pharmacode', group: 'Otros', sample: '1234', help: 'Empaques farmacéuticos. Un número entre 3 y 131070.', check: (value) => (/^\d+$/.test(value) && Number(value) >= 3 && Number(value) <= 131070 ? '' : 'Pharmacode es un número entre 3 y 131070.') },
];

export function prepare(type, raw) {
    const trimmed = String(raw || '').trim();
    const value = type.normalize ? type.normalize(trimmed) : ['EAN13', 'EAN8', 'UPC', 'ITF14'].includes(type.value) ? trimmed.replace(/[\s-]/g, '') : trimmed;
    if (!value) return { value, error: 'Escribe el contenido del código.' };
    const error = type.check(value);
    return { value: error ? value : (type.complete?.(value) ?? value), error };
}

export async function barcodeSvg(type, value, options) {
    const { default: JsBarcode } = await import('jsbarcode');
    const element = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(element, value, {
        format: type.value,
        width: options.barWidth,
        height: options.height,
        margin: options.margin,
        displayValue: options.showText,
        text: options.customText || undefined,
        lineColor: options.color,
        background: options.transparent ? 'transparent' : options.background,
        fontSize: options.fontSize,
        font: 'Arial, sans-serif',
        // Los EAN y UPC llevan los números entre las barras; con texto propio van debajo.
        flat: Boolean(options.customText),
    });
    const width = parseFloat(element.getAttribute('width'));
    const height = parseFloat(element.getAttribute('height'));
    element.setAttribute('width', width);
    element.setAttribute('height', height);
    return { svg: new XMLSerializer().serializeToString(element), width, height };
}
