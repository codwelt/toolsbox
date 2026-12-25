const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function rgbToHex({ r, g, b }) {
    return `#${[r, g, b].map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function hexToRgb(hex) {
    const value = parseInt(hex.slice(1), 16);
    return { r: value >> 16, g: (value >> 8) & 255, b: value & 255 };
}

/** Acepta hex de 3 o 6 cifras (con o sin #), rgb(), hsl() y cmyk(). Devuelve HEX o null. */
export function parseColor(input) {
    const text = String(input || '').trim().toLowerCase();
    const hex = text.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (hex) {
        const digits = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1];
        return `#${digits.toUpperCase()}`;
    }
    const call = text.match(/^(rgba?|hsla?|cmyk)\(?([^)]*)\)?$/) || text.match(/^()(\d+[\s,]+\d+[\s,]+\d+)$/);
    if (!call) return null;
    const numbers = (call[2].match(/-?\d+(\.\d+)?/g) || []).map(Number);
    if (call[1].startsWith('hsl') && numbers.length >= 3) {
        return rgbToHex(hslToRgb({ h: ((numbers[0] % 360) + 360) % 360, s: clamp(numbers[1], 0, 100), l: clamp(numbers[2], 0, 100) }));
    }
    if (call[1] === 'cmyk' && numbers.length === 4) {
        const [c, m, y, k] = numbers.map((value) => clamp(value, 0, 100) / 100);
        return rgbToHex({ r: 255 * (1 - c) * (1 - k), g: 255 * (1 - m) * (1 - k), b: 255 * (1 - y) * (1 - k) });
    }
    if (numbers.length >= 3 && numbers.slice(0, 3).every((value) => value >= 0 && value <= 255)) {
        return rgbToHex({ r: numbers[0], g: numbers[1], b: numbers[2] });
    }
    return null;
}

export function rgbToHsl({ r, g, b }) {
    const [red, green, blue] = [r / 255, g / 255, b / 255];
    const max = Math.max(red, green, blue);
    const min = Math.min(red, green, blue);
    const delta = max - min;
    const l = (max + min) / 2;
    if (!delta) return { h: 0, s: 0, l: l * 100 };
    let h = max === red ? ((green - blue) / delta) % 6 : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
    h = (h * 60 + 360) % 360;
    return { h, s: (delta / (1 - Math.abs(2 * l - 1))) * 100, l: l * 100 };
}

export function hslToRgb({ h, s, l }) {
    const chroma = (s / 100) * Math.min(l / 100, 1 - l / 100);
    const channel = (n) => {
        const k = (n + h / 30) % 12;
        return 255 * (l / 100 - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
    return { r: Math.round(channel(0)), g: Math.round(channel(8)), b: Math.round(channel(4)) };
}

export function rgbToHsv({ r, g, b }) {
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return { h: rgbToHsl({ r, g, b }).h, s: max ? ((max - min) / max) * 100 : 0, v: (max / 255) * 100 };
}

export function rgbToCmyk({ r, g, b }) {
    const k = 1 - Math.max(r, g, b) / 255;
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    const channel = (value) => ((1 - value / 255 - k) / (1 - k)) * 100;
    return { c: channel(r), m: channel(g), y: channel(b), k: k * 100 };
}

const linear = (value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export function rgbToOklch({ r, g, b }) {
    const [red, green, blue] = [linear(r), linear(g), linear(b)];
    const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
    const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
    const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const c = Math.hypot(A, B);
    return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c, h: c < 0.0005 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}

export function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Relación de contraste WCAG, de 1 a 21. */
export function contrast(first, second) {
    const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (high + 0.05) / (low + 0.05);
}

export function readableOn(hex) {
    return luminance(hex) > 0.179 ? '#000000' : '#FFFFFF';
}

export function formats(hex) {
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb);
    const hsv = rgbToHsv(rgb);
    const cmyk = rgbToCmyk(rgb);
    const oklch = rgbToOklch(rgb);
    const n = Math.round;
    return [
        ['HEX', hex],
        ['RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`],
        ['HSL', `hsl(${n(hsl.h) % 360}, ${n(hsl.s)}%, ${n(hsl.l)}%)`],
        ['HSV', `hsv(${n(hsv.h) % 360}, ${n(hsv.s)}%, ${n(hsv.v)}%)`],
        ['CMYK', `cmyk(${n(cmyk.c)}%, ${n(cmyk.m)}%, ${n(cmyk.y)}%, ${n(cmyk.k)}%)`],
        ['OKLCH', `oklch(${(oklch.l * 100).toFixed(1)}% ${oklch.c.toFixed(3)} ${oklch.h.toFixed(1)})`],
    ].map(([label, value]) => ({ label, value }));
}

/** Escala de 11 tonos (50 a 950), con el color elegido en su lugar más cercano. */
export function shades(hex) {
    const { h, s, l } = rgbToHsl(hexToRgb(hex));
    const steps = { 50: 97, 100: 94, 200: 86, 300: 76, 400: 64, 500: 53, 600: 44, 700: 36, 800: 28, 900: 21, 950: 13 };
    const nearest = Object.keys(steps).reduce((best, key) => (Math.abs(steps[key] - l) < Math.abs(steps[best] - l) ? key : best), '500');
    return Object.entries(steps).map(([step, lightness]) => ({
        step,
        isBase: step === nearest,
        hex: step === nearest ? hex : rgbToHex(hslToRgb({ h, s, l: lightness })),
    }));
}

/** Colores dominantes por corte de la mediana. data: píxeles RGBA. */
export function dominantColors(data, count) {
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 128) pixels.push([data[i], data[i + 1], data[i + 2]]);
    if (!pixels.length) return [];
    const range = (box) => {
        const spread = [0, 1, 2].map((c) => {
            let min = 255;
            let max = 0;
            for (const pixel of box) {
                if (pixel[c] < min) min = pixel[c];
                if (pixel[c] > max) max = pixel[c];
            }
            return max - min;
        });
        const channel = spread.indexOf(Math.max(...spread));
        return { channel, size: spread[channel] };
    };
    let boxes = [pixels];
    // Se crean más grupos de los pedidos y luego se unen los parecidos, para no repetir casi el mismo color.
    while (boxes.length < count * 3) {
        const scored = boxes.map((box, index) => ({ index, ...range(box), weight: range(box).size * Math.cbrt(box.length) }));
        const target = scored.sort((a, b) => b.weight - a.weight)[0];
        if (!target.size) break;
        const box = boxes[target.index].sort((a, b) => a[target.channel] - b[target.channel]);
        const middle = box.length >> 1;
        boxes.splice(target.index, 1, box.slice(0, middle), box.slice(middle));
        boxes = boxes.filter((item) => item.length);
    }
    const groups = boxes.map((box) => ({ size: box.length, color: [0, 1, 2].map((c) => box.reduce((sum, pixel) => sum + pixel[c], 0) / box.length) }));
    while (groups.length > count) {
        let best = [0, 1, Infinity];
        for (let i = 0; i < groups.length; i++) {
            for (let j = i + 1; j < groups.length; j++) {
                const distance = Math.hypot(...groups[i].color.map((value, c) => value - groups[j].color[c]));
                if (distance < best[2]) best = [i, j, distance];
            }
        }
        const [first, second] = [groups[best[0]], groups[best[1]]];
        const size = first.size + second.size;
        groups[best[0]] = { size, color: first.color.map((value, c) => (value * first.size + second.color[c] * second.size) / size) };
        groups.splice(best[1], 1);
    }
    const total = groups.reduce((sum, group) => sum + group.size, 0);
    return groups
        .sort((a, b) => b.size - a.size)
        .map(({ size, color: [r, g, b] }) => ({ hex: rgbToHex({ r, g, b }), percent: Math.round((size / total) * 100) }));
}
