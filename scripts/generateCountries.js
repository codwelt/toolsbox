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

// Capitales cuyo nombre en español no coincide con el de countries-list, o que allí faltan.
const capitals = {
    AD: 'Andorra la Vieja', AE: 'Abu Dabi', AF: 'Kabul', AM: 'Ereván', AT: 'Viena', AZ: 'Bakú', BD: 'Daca', BE: 'Bruselas', BG: 'Sofía', BJ: 'Porto Novo', BM: 'Hamilton',
    BO: 'Sucre', BT: 'Timbu', CD: 'Kinsasa', CH: 'Berna', CI: 'Yamusukro', CM: 'Yaundé', CN: 'Pekín', CU: 'La Habana', CY: 'Nicosia', CZ: 'Praga', DE: 'Berlín', DJ: 'Yibuti',
    DK: 'Copenhague', DM: 'Roseau', DZ: 'Argel', EE: 'Tallin', EG: 'El Cairo', ET: 'Adís Abeba', GB: 'Londres', GD: 'Saint George', GE: 'Tiflis', GH: 'Acra', GR: 'Atenas',
    GT: 'Ciudad de Guatemala', GU: 'Agaña', GF: 'Cayena', GG: 'Saint Peter Port', HK: 'Hong Kong', HT: 'Puerto Príncipe', ID: 'Yakarta', IN: 'Nueva Delhi', IE: 'Dublín', IL: 'Jerusalén', IQ: 'Bagdad',
    IR: 'Teherán', IS: 'Reikiavik', IT: 'Roma', JO: 'Amán', JP: 'Tokio', KE: 'Nairobi', KG: 'Biskek', KH: 'Nom Pen', KP: 'Pionyang', KR: 'Seúl', KW: 'Ciudad de Kuwait',
    KZ: 'Astaná', LA: 'Vientián', LK: 'Sri Jayawardenapura Kotte', LT: 'Vilna', LU: 'Luxemburgo', LY: 'Trípoli', MC: 'Mónaco', MD: 'Chisináu', MK: 'Skopie', MM: 'Naipyidó', MN: 'Ulán Bator', MO: 'Macao', MR: 'Nuakchot',
    MT: 'La Valeta', MV: 'Malé', MX: 'Ciudad de México', NC: 'Numea', NP: 'Katmandú', OM: 'Mascate', PA: 'Ciudad de Panamá', PF: 'Papeete', PG: 'Puerto Moresby',
    PH: 'Manila', PL: 'Varsovia', PS: 'Ramala', PT: 'Lisboa', RO: 'Bucarest', RS: 'Belgrado', RU: 'Moscú', SA: 'Riad', SD: 'Jartum', SE: 'Estocolmo', SG: 'Singapur',
    SI: 'Liubliana', SM: 'San Marino', SO: 'Mogadiscio', SS: 'Yuba', ST: 'Santo Tomé', SY: 'Damasco', SZ: 'Mbabane', TD: 'Yamena', TH: 'Bangkok', TJ: 'Dusambé',
    TK: '', TM: 'Asjabad', TN: 'Túnez', TT: 'Puerto España', TW: 'Taipéi', TZ: 'Dodoma', UA: 'Kiev', US: 'Washington D. C.', UZ: 'Taskent', VA: 'Ciudad del Vaticano',
    VN: 'Hanói', VU: 'Port Vila', YE: 'Saná', ZW: 'Harare', AG: 'Saint John', BH: 'Manama', EH: 'El Aaiún', AS: 'Pago Pago', PR: 'San Juan', XK: 'Pristina', FR: 'París', NL: 'Ámsterdam', NG: 'Abuya', BF: 'Uagadugú', BR: 'Brasilia', GN: 'Conakri', MW: 'Lilongüe', BI: 'Guitega', MQ: 'Fort de France',
};
const languageNames = new Intl.DisplayNames(['es'], { type: 'language' });
// Dominios que no coinciden con el código ISO o que no están en uso.
const domains = { GB: '.uk', BL: '.gp', MF: '.gp', UM: '', EH: '', XK: '', BQ: '.nl', BV: '.no', SJ: '.no' };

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
        continent: continentNames[details.continent],
        capital: capitals[iso2] ?? details.capital ?? '',
        languages: (details.languages || []).map((code) => languageNames.of(code)),
        domain: domains[iso2] ?? `.${iso2.toLowerCase()}`,
        timeZones: iso2 === 'XK' ? ['Europe/Belgrade'] : new Intl.Locale(`und-${iso2}`).timeZones || [],
    };
});

// 4. Generar archivo JS final para tu frontend
const output =
    '// Generated file. Do not edit manually.\n' +
    'export const countries = ' +
    `[\n${transformed.map((country) => `    ${JSON.stringify(country)},`).join('\n')}\n]` +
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
