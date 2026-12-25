<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { countries } from '@/countries/countries.generated';
import { copyText, downloadText } from '@/lib/files';
import { normalizeText } from '@/lib/text';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const collator = new Intl.Collator('es');
const search = ref('');
const continent = ref('');
const currency = ref('');
const view = ref('cards');
const sort = reactive({ key: 'nameEs', ascending: true });
const open = ref('');
const feedback = ref('');
const now = ref(null); // solo en el navegador: la hora no puede ir en el HTML pregenerado
let clock;

const items = countries.map((country) => ({
    ...country,
    search: normalizeText([country.nameEs, country.nameEn, country.iso2, country.iso3, country.dialCode, country.currencyCode, country.currencyName, country.capital, country.domain, ...country.languages].join(' ')),
}));
const continents = [...new Set(countries.map((country) => country.continent))].sort(collator.compare);
const currencies = [...new Map(countries.filter((country) => country.currencyCode).map((country) => [country.currencyCode, country.currencyName]))].sort((a, b) => collator.compare(a[1], b[1]));
const columns = [['nameEs', 'País'], ['capital', 'Capital'], ['iso2', 'ISO 2'], ['iso3', 'ISO 3'], ['dialCode', 'Indicativo'], ['currencyCode', 'Moneda'], ['continent', 'Continente']];

const result = computed(() => {
    const term = normalizeText(search.value);
    const exact = term.replace(/^00/, '+');
    const list = items.filter((country) => (!continent.value || country.continent === continent.value) && (!currency.value || country.currencyCode === currency.value) && (!term || country.search.includes(term) || country.dialCode === exact));
    const direction = sort.ascending ? 1 : -1;
    const value = (country) => (sort.key === 'dialCode' ? Number(country.dialCode.slice(1)) || Infinity : country[sort.key]);
    list.sort((a, b) => direction * (sort.key === 'dialCode' ? value(a) - value(b) || 0 : collator.compare(value(a), value(b))));
    if (!term) return list;
    // Quien escribe un código espera ver primero ese país.
    const rank = (country) => ([country.iso2, country.iso3, country.dialCode, country.dialCode.slice(1), country.nameEs, country.nameEn].some((field) => normalizeText(field) === exact) ? 0 : normalizeText(country.nameEs).startsWith(term) ? 1 : 2);
    return list.map((country) => [rank(country), country]).sort((a, b) => a[0] - b[0]).map(([, country]) => country);
});

function sortBy(key) {
    if (sort.key === key) sort.ascending = !sort.ascending;
    else Object.assign(sort, { key, ascending: true });
}
/** Zonas agrupadas por la hora que marcan ahora mismo. */
function localTimes(country) {
    if (!now.value) return [];
    const times = new Map();
    for (const timeZone of country.timeZones) {
        try {
            const part = (options) => new Intl.DateTimeFormat('es', { timeZone, ...options });
            const offset = part({ timeZoneName: 'shortOffset' }).formatToParts(now.value).find((item) => item.type === 'timeZoneName').value.replace('GMT', 'UTC');
            if (!times.has(offset)) times.set(offset, `${part({ weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(now.value)} (${offset === 'UTC' ? 'UTC+0' : offset})`);
        } catch {
            // Zona que este navegador no conoce.
        }
    }
    return [...times.values()];
}
async function copy(text, label) {
    feedback.value = (await copyText(text)) ? `${label} copiado: ${text.length > 40 ? 'listo para pegar' : text}` : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2200);
}

const fields = [['nameEs', 'nombre'], ['nameEn', 'nombre_ingles'], ['iso2', 'iso2'], ['iso3', 'iso3'], ['dialCode', 'indicativo'], ['currencyCode', 'moneda'], ['currencyName', 'nombre_moneda'], ['capital', 'capital'], ['continent', 'continente'], ['languages', 'idiomas'], ['domain', 'dominio']];
const plain = (country) => Object.fromEntries(fields.map(([key, name]) => [name, key === 'languages' ? country.languages.join(', ') : country[key]]));
function exportAs(type) {
    const rows = result.value.map(plain);
    if (type === 'json') return downloadText(JSON.stringify(rows, null, 2), 'paises.json', 'application/json');
    if (type === 'select') return copy(`<select name="pais">\n${result.value.map((country) => `    <option value="${country.iso2}">${country.nameEs}</option>`).join('\n')}\n</select>`, 'Menú HTML');
    const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;
    const names = fields.map(([, name]) => name);
    downloadText(`\ufeff${[names.join(','), ...rows.map((row) => names.map((name) => cell(row[name])).join(','))].join('\r\n')}`, 'paises.csv', 'text/csv');
}
onMounted(() => {
    now.value = new Date();
    clock = setInterval(() => (now.value = new Date()), 30000);
});
onBeforeUnmount(() => clearInterval(clock));
</script>

<template>
    <ToolGrid layout="single">
        <Panel title="Busca un país" hint="Por nombre, capital, código, indicativo o moneda. Toca un dato para copiarlo.">
            <label for="country-search" class="visually-hidden">Buscar</label>
            <input id="country-search" v-model="search" type="search" class="form-control form-control-lg" placeholder="País, capital, código, +57, peso…" />
            <div class="row g-3 align-items-end mt-0">
                <div class="col-sm-6 col-lg-4"><label for="country-continent" class="form-label fw-semibold">Continente</label><select id="country-continent" v-model="continent" class="form-select"><option value="">Todos</option><option v-for="name in continents" :key="name" :value="name">{{ name }}</option></select></div>
                <div class="col-sm-6 col-lg-4"><label for="country-currency" class="form-label fw-semibold">Moneda</label><select id="country-currency" v-model="currency" class="form-select"><option value="">Todas</option><option v-for="[code, name] in currencies" :key="code" :value="code">{{ name }} ({{ code }})</option></select></div>
                <div class="col-lg-4"><Segmented v-model="view" label="Vista" :options="[['cards', 'Fichas'], ['table', 'Tabla']]" /></div>
            </div>
            <div class="d-flex flex-wrap align-items-center gap-2 my-3">
                <strong class="me-auto">{{ result.length }} {{ result.length === 1 ? 'resultado' : 'países y territorios' }}</strong>
                <span class="small text-muted">Llévate la lista:</span>
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!result.length" @click="exportAs('csv')">Descargar CSV</button>
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!result.length" @click="exportAs('json')">Descargar JSON</button>
                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!result.length" @click="exportAs('select')">Copiar menú HTML</button>
            </div>
            <p class="small text-success mb-2" role="status">{{ feedback }}</p>
            <div v-if="view === 'table'" class="table-responsive list-scroll" tabindex="0" role="region" aria-label="Tabla de países">
                                    <table class="table table-sm align-middle small mb-0">
                                        <thead><tr><th v-for="[key, label] in columns" :key="key" scope="col" :aria-sort="sort.key === key ? (sort.ascending ? 'ascending' : 'descending') : undefined"><button type="button" class="btn btn-sm p-0 fw-bold text-nowrap" @click="sortBy(key)">{{ label }} {{ sort.key === key ? (sort.ascending ? '▲' : '▼') : '' }}</button></th></tr></thead>
                                        <tbody>
                                            <tr v-for="country in result" :key="country.iso2">
                                                <th scope="row" class="fw-semibold">{{ country.flag }} {{ country.nameEs }}</th><td>{{ country.capital || '—' }}</td><td>{{ country.iso2 }}</td><td>{{ country.iso3 }}</td><td class="text-nowrap">{{ country.dialCode || '—' }}</td><td>{{ country.currencyCode || '—' }}</td><td>{{ country.continent }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                                <div v-else class="country-grid list-scroll" tabindex="0" role="region" aria-label="Fichas de países">
                                    <article v-for="country in result" :key="country.iso2" class="country">
                                        <div class="d-flex gap-2 align-items-start">
                                            <span class="fs-2 lh-1" aria-hidden="true">{{ country.flag }}</span>
                                            <div style="min-width: 0"><h3 class="h6 fw-bold mb-0">{{ country.nameEs }}</h3><p class="small text-muted mb-0">{{ country.capital ? `Capital: ${country.capital}` : country.continent }}</p></div>
                                        </div>
                                        <div class="d-flex flex-wrap gap-1 mt-2">
                                            <button v-if="country.dialCode" type="button" class="btn btn-sm btn-primary py-0" :aria-label="`Copiar indicativo de ${country.nameEs}: ${country.dialCode}`" @click="copy(country.dialCode, 'Indicativo')">{{ country.dialCode }}</button>
                                            <button v-for="[key, label] in [['iso2', 'ISO 2'], ['iso3', 'ISO 3'], ['currencyCode', 'Moneda']].filter(([key]) => country[key])" :key="key" type="button" class="btn btn-sm btn-light border py-0" :title="label" :aria-label="`Copiar ${label} de ${country.nameEs}: ${country[key]}`" @click="copy(country[key], label)">{{ country[key] }}</button>
                                            <button type="button" class="btn btn-sm btn-link py-0" :aria-expanded="open === country.iso2" :aria-label="`${open === country.iso2 ? 'Ocultar' : 'Ver'} detalles de ${country.nameEs}`" @click="open = open === country.iso2 ? '' : country.iso2">{{ open === country.iso2 ? 'Menos' : 'Más' }}</button>
                                        </div>
                                        <dl v-if="open === country.iso2" class="small mb-0 mt-2">
                                            <template v-for="[label, value] in [['En inglés', country.nameEn], ['Continente', country.continent], ['Moneda', country.currencyName], ['Idiomas', country.languages.join(', ')], ['Dominio', country.domain], ['Hora local', localTimes(country).join(' · ')], ['Bandera', country.flag]].filter(([, value]) => value)" :key="label"><dt>{{ label }}</dt><dd class="mb-1 text-break">{{ value }}</dd></template>
                                        </dl>
                                    </article>
                                </div>
                                <p v-if="!result.length" class="text-muted mb-0 mt-3">No hay resultados. Prueba con otro nombre o quita los filtros.</p>
        </Panel>
    </ToolGrid>
</template>

<style scoped>
.list-scroll { max-height: 46rem; overflow: auto; }
.country-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); gap: 0.75rem; align-items: start; }
.country { padding: 0.85rem; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
dt { color: #5b6670; font-weight: 500; }
thead th { position: sticky; top: 0; background: #fff; }
</style>
