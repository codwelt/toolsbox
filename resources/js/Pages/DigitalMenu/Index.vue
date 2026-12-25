<script setup>
import { paced } from '@/lib/pace';
import TaskStatus from '@/Components/TaskStatus.vue';
import { computed, reactive, ref, watch } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import QrBlock from '@/Components/QrBlock.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadBlob, downloadText } from '@/lib/files';
import { emptyMenu, encodeMenu, filledSections, menuMarkup, menuPage, menuPdf, newItem, newSection, parseMenuList } from '@/lib/menu';
import { paperSizes, plainQr, posterSvg, svgPdf } from '@/lib/print';
import { webUrl } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const item = (id, name, description, price) => ({ id, name, description, price });
const state = reactive({
    ...emptyMenu(), name: 'Mi restaurante', subtitle: 'Cocina casera', target: 'link', url: '', paper: 'letter', poster: 'table',
    sections: [
        { id: 's1', name: 'Platos fuertes', items: [item('i1', 'Pollo a la plancha', 'Con arroz, ensalada y papas', 24000), item('i2', 'Pasta con verduras', 'Opción vegetariana', 21000)] },
        { id: 's2', name: 'Bebidas', items: [item('i3', 'Limonada natural', '', 7000)] },
    ],
});
const count = computed(() => filledSections(state).reduce((sum, section) => sum + section.items.length, 0));
const markup = computed(() => menuMarkup(state));

const link = ref('');
let request = 0;
watch(state, async () => {
    const current = ++request;
    const token = await encodeMenu(state);
    if (current === request) link.value = count.value ? `${window.location.origin}/ver-menu#${token}` : '';
}, { deep: true, immediate: typeof window !== 'undefined' });
const target = computed(() => (state.target === 'url' ? webUrl(state.url) : link.value));
// Por encima de este largo el QR queda muy denso para leerlo impreso en pequeño.
const dense = computed(() => target.value.length > 900);
const tooLong = computed(() => target.value.length > 2900);

const list = ref('');
const listOpen = ref(false);
function importList() {
    const sections = parseMenuList(list.value);
    if (!sections.length) return;
    state.sections = sections;
    listOpen.value = false;
    list.value = '';
}
function move(items, index, step) {
    const [moved] = items.splice(index, 1);
    items.splice(index + step, 0, moved);
}

const busy = ref(false);
const saved = ref(false);
const error = ref('');
async function run(action) {
    busy.value = true;
    error.value = '';
    try {
        await paced(action);
        saved.value = true;
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
const savePdf = () => run(async () => downloadBlob(await menuPdf(state, state.paper), 'menu.pdf'));
const saveHtml = () => downloadText(menuPage(state), 'menu.html', 'text/html');
const savePoster = () => run(async () => {
    const { mm } = paperSizes[state.poster];
    const svg = posterSvg({ size: mm, accent: state.accent, business: state.name, headline: 'Mira nuestro menú', text: 'Escanea el código con la cámara de tu celular', footer: '', qr: await plainQr(target.value) });
    downloadBlob(await svgPdf({ page: mm, item: mm, pages: [{ svg, items: [[0, 0]] }], dpi: 300 }), 'cartel-menu-qr.pdf');
});

const used = ref(false);
</script>

<template>
    <ToolGrid sample :steps="[['Tu negocio', !!state.name.trim()], ['Platos y precios', count > 0], ['Descarga el QR', used]]" :ready="used">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tu negocio" hint="Es lo primero que verán tus clientes.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre" class="col-sm-6"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="80" /></Field>
                    <Field v-slot="{ id }" label="Frase corta" class="col-sm-6"><input :id="id" v-model="state.subtitle" type="text" class="form-control" maxlength="100" /></Field>
                    <Field v-slot="{ id }" label="WhatsApp con indicativo" help="Agrega un botón para pedir." class="col-sm-6"><input :id="id" v-model="state.phone" type="tel" class="form-control" placeholder="+57 300 123 4567" /></Field>
                </div>
                <MoreOptions label="Dirección, moneda y color" hint="Se ven en el menú">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Dirección" class="col-sm-6"><input :id="id" v-model="state.address" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Color" class="col-sm-6"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field>
                        <Field v-slot="{ id }" label="Nota final" class="col-12"><input :id="id" v-model="state.note" type="text" class="form-control" placeholder="Ej.: precios con impuestos incluidos" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="Platos y precios" hint="Cambia los del ejemplo por los tuyos.">
                <template #actions><button type="button" class="btn btn-sm btn-outline-primary" :aria-expanded="listOpen" @click="listOpen = !listOpen">Pegar una lista</button></template>
                <div v-if="listOpen" class="mb-4">
                    <Field v-slot="{ id }" label="Escribe # para cada sección y separa con punto y coma" help="Reemplaza los platos actuales."><textarea :id="id" v-model="list" rows="6" class="form-control" placeholder="# Entradas&#10;Empanadas; Porción de cuatro; 9.000&#10;# Bebidas&#10;Café; 4.500"></textarea></Field>
                    <button type="button" class="btn btn-sm btn-primary mt-2" :disabled="!list.trim()" @click="importList">Usar esta lista</button>
                </div>
                <fieldset v-for="(section, index) in state.sections" :key="section.id" class="section">
                    <legend class="visually-hidden">Sección {{ index + 1 }}</legend>
                    <div class="d-flex gap-2 mb-2"><input v-model="section.name" type="text" class="form-control fw-bold" :aria-label="`Nombre de la sección ${index + 1}`" placeholder="Nombre de la sección" /><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!index" :aria-label="`Subir sección ${index + 1}`" @click="move(state.sections, index, -1)">Subir</button><button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar sección ${index + 1}`" @click="state.sections.splice(index, 1)">Quitar</button></div>
                    <div v-for="(dish, position) in section.items" :key="dish.id" class="dish">
                        <input v-model="dish.name" type="text" class="form-control" :aria-label="`Plato ${position + 1}`" placeholder="Plato o bebida" />
                        <NumberInput v-model="dish.price" :currency="state.currency" :aria-label="`Precio del plato ${position + 1}`" />
                        <input v-model="dish.description" type="text" class="form-control form-control-sm dish-text" :aria-label="`Descripción del plato ${position + 1}`" placeholder="Descripción (opcional)" />
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar plato ${position + 1}`" @click="section.items.splice(position, 1)">Quitar</button>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="section.items.push(newItem())">Agregar plato</button>
                </fieldset>
                <button type="button" class="btn btn-sm btn-primary mt-3" @click="state.sections.push(newSection())">Agregar sección</button>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tu menú en un QR">
                <template v-if="target">
                    <QrBlock :content="target" file-name="qr-menu" label="Código QR del menú" @downloaded="used = true" />
                    <div class="d-flex flex-wrap justify-content-center gap-2 my-3"><CopyButton :text="target" label="Copiar enlace" @copied="used = true" /><a :href="target" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary">Abrir menú</a></div>
                </template>
                <div data-share-skip><Segmented v-model="state.target" label="A dónde lleva el QR" :options="[['link', 'Menú de ToolsBox'], ['url', 'Mi propia página']]" />
                    <Field v-if="state.target === 'url'" v-slot="{ id }" label="Dirección donde publicaste el menú" class="mt-3"><input :id="id" v-model="state.url" type="url" class="form-control" placeholder="https://tunegocio.com/menu" /></Field>
                </div>
                <p v-if="state.target === 'link'" class="small text-muted mt-2">El menú va guardado dentro del enlace, sin cuenta ni base de datos. Si cambias un precio, el QR también cambia y debes reemplazarlo.</p>
                <p v-else class="small text-muted mt-2">Descarga el archivo HTML, súbelo a tu sitio y reemplázalo cuando cambies precios: el QR impreso sigue sirviendo.</p>
                <template v-if="target">
                    <p v-if="tooLong" class="small text-danger mt-2" role="alert">Tu menú es muy largo para un QR. Comparte el enlace o publica el archivo HTML en tu página.</p>
                    <p v-else-if="dense" class="small text-danger mt-2" role="status">El código tiene muchos datos: imprímelo de al menos 6 cm y pruébalo antes. Con descripciones más cortas se simplifica.</p>
                    <div v-if="!tooLong" class="row g-2 mt-3 align-items-end" data-share-skip><Field v-slot="{ id }" label="Cartel con el QR" class="col-7"><select :id="id" v-model="state.poster" class="form-select"><option v-for="(size, key) in paperSizes" :key="key" :value="key">{{ size.label }}</option></select></Field><div class="col-5"><button type="button" class="btn btn-outline-primary w-100" :disabled="busy" @click="savePoster">Descargar</button></div></div>
                </template>
            </Panel>
            <Panel title="Así se ve el menú">
                <!-- menuMarkup escapa todos los textos. -->
                <div class="preview" tabindex="0" role="region" aria-label="Vista previa del menú" v-html="markup"></div>
                <div class="row g-2 mt-2 align-items-end"><Field v-slot="{ id }" label="Hoja para imprimir" class="col-6"><select :id="id" v-model="state.paper" class="form-select" data-share-skip><option value="letter">Carta</option><option value="a4">A4</option><option value="a5">A5</option></select></Field><div class="col-6"><button type="button" class="btn btn-primary w-100" :disabled="busy || !count" @click="savePdf">Descargar PDF</button></div></div>
                <button type="button" class="btn btn-sm btn-outline-primary mt-3" :disabled="!count" @click="saveHtml">Descargar página HTML</button>
                <TaskStatus :busy="busy" text="Preparando tu menú…" :message="saved && !error ? 'Listo: el archivo está en tus descargas.' : ''" :error="error" />
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.section { padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--tb-line); }
.dish { display: grid; grid-template-columns: 1fr 10rem; gap: 0.4rem 0.5rem; padding: 0.6rem 0; }
.dish > .btn { justify-self: end; }
.preview { max-height: 32rem; overflow: auto; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
@media (max-width: 575.98px) { .dish { grid-template-columns: 1fr 8.5rem; } }
</style>
