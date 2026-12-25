// scripts/generateCountries.js

import fs from 'fs';
import path from 'path';
import { countries as countriesList } from 'countries-list';
import { fileURLToPath } from 'url';

// __dirname emulado en ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Cargar dataset base (JSON local)
const basePath = path.resolve(__dirname, 'data', 'base-countries.json');
const raw = fs.readFileSync(basePath, 'utf8');
const baseCountries = JSON.parse(raw);

// Función para convertir ISO2 a bandera emoji
function iso2ToFlag(iso2) {
    if (!iso2) return '';
    const code = iso2.toUpperCase();
    return [...code]
        .map((c) => String.fromCodePoint(0x1F1E6 + (c.charCodeAt(0) - 65)))
        .join('');
}

// 2. Continente y moneda por ISO2 (datos de countries-list, licencia MIT)
const continentNames = {
    AF: 'África',
    AN: 'Antártida',
    AS: 'Asia',
    EU: 'Europa',
    NA: 'América del Norte y Central',
    OC: 'Oceanía',
    SA: 'América del Sur',
};

// Territorios que countries-list no incluye.
const overrides = {
    BV: { continent: 'AN', currency: ['NOK'] },
    HM: { continent: 'AN', currency: ['AUD'] },
    UM: { continent: 'OC', currency: ['USD'] },
};

const currencyNames = new Intl.DisplayNames(['es'], { type: 'currency' });
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// 3. Transformar al formato que va a usar Vue
const transformed = baseCountries.map((c) => {
    const iso2 = (c.iso2 || '').toUpperCase();
    const iso3 = (c.iso3 || '').toUpperCase();

    const details = countriesList[iso2] || overrides[iso2];
    if (!details) {
        throw new Error(`Falta el continente y la moneda de ${iso2} (${c.nameES || c.name}).`);
    }
    const currencyCode = details.currency[0] || '';

    return {
        nameEn: c.nameEN || c.nameEn || c.name || '',
        nameEs: c.nameES || c.nameEs || c.name || '',
        iso2,
        iso3,
        dialCode: c.phoneCode ? '+' + c.phoneCode.replace(/\s+/g, '') : '',
        currencyCode: currencyCode,
        currencyName: currencyCode ? capitalize(currencyNames.of(currencyCode)) : '',
        flag: iso2ToFlag(iso2),
        continent: continentNames[details.continent]
    };
});

// 4. Generar archivo JS final para tu frontend
const output =
    '// Generated file. Do not edit manually.\n' +
    'export const countries = ' +
    JSON.stringify(transformed, null, 4) +
    ';\n';

const outPath = path.resolve(
    __dirname,
    '..',
    'resources',
    'js',
    'countries',
    'countries.generated.js'
);

// nos aseguramos de que el directorio exista
const outDir = path.dirname(outPath);
if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
}

fs.writeFileSync(outPath, output, 'utf8');

console.log(`✅ Countries file generated at: ${outPath}`);
