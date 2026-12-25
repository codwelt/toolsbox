<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DropZone from '@/Components/DropZone.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import QrBlock from '@/Components/QrBlock.vue';
import SharedState from '@/Components/SharedState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { attachCart, cartOptions, catalogMarkup, catalogPage, catalogPdf, emptyCatalog, encodeCatalog, imageUrl, newProduct } from '@/lib/catalog';
import { downloadBlob, downloadText } from '@/lib/files';
import { photoData } from '@/lib/images';
import { filledSections, newSection, parseMenuList } from '@/lib/menu';
import { paced } from '@/lib/pace';

defineOptions({ layout: AppLayout });

const product = (id, name, description, price) => ({ id, name, description, price, image: '' });
const state = reactive({
    ...emptyCatalog(), name: 'Mi tienda', subtitle: 'Elige y pide por WhatsApp', paper: 'letter',
    sections: [
        { id: 's1', name: 'Bolsos', items: [product('p1', 'Bolso de tela', 'Con cierre y bolsillo interior', 48000), product('p2', 'Morral pequeño', 'Resistente al agua', 89000)] },
        { id: 's2', name: 'Accesorios', items: [product('p3', 'Llavero tejido', 'Hecho a mano', 12000)] },
    ],
});
/** Fotos del equipo por producto. No se suben ni viajan en el enlace: solo van en el PDF y en el archivo HTML. */
const photos = reactive({});
const count = computed(() => filledSections(state).reduce((sum, section) => sum + section.items.length, 0));
const phone = computed(() => state.phone.replace(/\D/g, ''));
const localPhotos = computed(() => Object.keys(photos).length);

const link = ref('');
let request = 0;
watch(state, async () => {
    const current = ++request;
    const token = await encodeCatalog(state);
    if (current === request) link.value = count.value ? `${window.location.origin}/ver-catalogo#${token}` : '';
}, { deep: true, immediate: typeof window !== 'undefined' });
const tooLong = computed(() => link.value.length > 2900);
const dense = computed(() => link.value.length > 900);

// La vista previa funciona como el catálogo real, con carrito incluido.
const preview = ref(null);
const markup = computed(() => catalogMarkup(state, photos));
const connect = () => preview.value && attachCart(preview.value, cartOptions(state));
onMounted(connect);
watch(markup, () => nextTick(connect));

const photoError = ref('');
async function addPhoto(item, [file]) {
    photoError.value = '';
    try {
        photos[item.id] = await photoData(file, 700);
    } catch {
        photoError.value = `No se pudo abrir «${file.name}». Prueba con una foto JPG o PNG.`;
    }
}
function removeProduct(section, index) {
    delete photos[section.items[index].id];
    section.items.splice(index, 1);
}
const list = ref('');
const listOpen = ref(false);
function importList() {
    const sections = parseMenuList(list.value).map((section) => ({ ...section, items: section.items.map((item) => newProduct(item)) }));
    if (!sections.length) return;
    Object.keys(photos).forEach((id) => delete photos[id]);
    state.sections = sections;
    [listOpen.value, list.value] = [false, ''];
}

const [busy, done, error, used] = [ref(false), ref(''), ref(''), ref(false)];
async function save(kind) {
    busy.value = true;
    [done.value, error.value] = ['', ''];
    try {
        await paced(async () => (kind === 'pdf' ? downloadBlob(await catalogPdf(state, photos, state.paper), 'catalogo.pdf') : downloadText(catalogPage(state, photos), 'catalogo.html', 'text/html')));
        done.value = 'Listo: el archivo está en tus descargas.';
        used.value = true;
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <ToolGrid sample :steps="[['Tu negocio', !!phone], ['Tus productos', count > 0], ['Comparte', used]]" :ready="used">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tu negocio" hint="Los pedidos llegan al WhatsApp que escribas aquí.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre" class="col-sm-6"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="80" /></Field>
                    <Field v-slot="{ id }" label="WhatsApp con indicativo" class="col-sm-6"><input :id="id" v-model="state.phone" type="tel" class="form-control" placeholder="+57 300 123 4567" /></Field>
                    <Field v-slot="{ id }" label="Frase corta" class="col-12"><input :id="id" v-model="state.subtitle" type="text" class="form-control" maxlength="100" /></Field>
                </div>
                <p v-if="!phone" class="small text-muted mt-2 mb-0" role="status">Sin WhatsApp el catálogo se ve, pero no recibe pedidos.</p>
                <p v-else-if="phone.length < 10" class="small text-danger mt-2 mb-0" role="alert">Revisa el número: incluye el indicativo del país, como 57 para Colombia.</p>
                <MoreOptions label="Dirección, envíos, moneda y color" hint="Se ven en el catálogo">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Dirección" class="col-sm-6"><input :id="id" v-model="state.address" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Envíos y formas de pago" class="col-sm-8"><input :id="id" v-model="state.note" type="text" class="form-control" placeholder="Ej.: envíos a todo el país, pago contra entrega" /></Field>
                        <Field v-slot="{ id }" label="Color" class="col-sm-4"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="Tus productos" hint="Cambia los del ejemplo por los tuyos.">
                <template #actions><button type="button" class="btn btn-sm btn-outline-primary" :aria-expanded="listOpen" @click="listOpen = !listOpen">Pegar una lista</button></template>
                <div v-if="listOpen" class="mb-4">
                    <Field v-slot="{ id }" label="Escribe # para cada categoría y separa con punto y coma" help="Reemplaza los productos actuales."><textarea :id="id" v-model="list" rows="6" class="form-control" placeholder="# Camisetas&#10;Camiseta básica; Algodón, tallas S a XL; 35.000&#10;# Gorras&#10;Gorra negra; 28.000"></textarea></Field>
                    <button type="button" class="btn btn-sm btn-primary mt-2" :disabled="!list.trim()" @click="importList">Usar esta lista</button>
                </div>
                <fieldset v-for="(section, index) in state.sections" :key="section.id" class="section">
                    <legend class="visually-hidden">Categoría {{ index + 1 }}</legend>
                    <div class="d-flex gap-2 mb-2"><input v-model="section.name" type="text" class="form-control fw-bold" :aria-label="`Nombre de la categoría ${index + 1}`" placeholder="Nombre de la categoría" /><button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar categoría ${index + 1}`" @click="section.items.forEach((item) => delete photos[item.id]), state.sections.splice(index, 1)">Quitar</button></div>
                    <div v-for="(item, position) in section.items" :key="item.id" class="product">
                        <input v-model="item.name" type="text" class="form-control" :aria-label="`Producto ${position + 1}`" placeholder="Producto" />
                        <NumberInput v-model="item.price" :currency="state.currency" :aria-label="`Precio del producto ${position + 1}`" />
                        <input v-model="item.description" type="text" class="form-control form-control-sm wide" :aria-label="`Descripción del producto ${position + 1}`" placeholder="Tallas, colores o material (opcional)" />
                        <details class="wide">
                            <summary>{{ photos[item.id] || imageUrl(item.image) ? 'Cambiar la foto' : 'Agregar una foto' }}</summary>
                            <div class="pt-2">
                                <div v-if="photos[item.id]" class="d-flex align-items-center gap-2 mb-2"><img :src="photos[item.id].data" alt="Foto elegida" class="thumb" /><button type="button" class="btn btn-sm btn-outline-secondary" @click="delete photos[item.id]">Quitar foto</button></div>
                                <DropZone v-else compact title="Elegir una foto" @files="(files) => addPhoto(item, files)" />
                                <Field v-slot="{ id }" label="O el enlace de una foto ya publicada" help="Es la única que se ve en el enlace y en el QR." class="mt-2"><input :id="id" v-model="item.image" type="url" class="form-control form-control-sm" placeholder="https://tutienda.com/foto.jpg" /></Field>
                                <p v-if="item.image && !imageUrl(item.image)" class="small text-danger mb-0" role="alert">El enlace debe empezar por https://</p>
                            </div>
                        </details>
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar producto ${position + 1}`" @click="removeProduct(section, position)">Quitar</button>
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-primary" @click="section.items.push(newProduct())">Agregar producto</button>
                </fieldset>
                <p v-if="photoError" class="small text-danger" role="alert">{{ photoError }}</p>
                <button type="button" class="btn btn-sm btn-primary mt-3" @click="state.sections.push(newSection('', [newProduct()]))">Agregar categoría</button>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Comparte tu catálogo">
                <template v-if="link">
                    <CopyButton main :text="link" label="Copiar enlace del catálogo" @copied="used = true" />
                    <a :href="link" target="_blank" rel="noopener" class="btn btn-outline-primary w-100 mt-2">Abrir catálogo</a>
                    <p v-if="tooLong" class="small text-danger mt-2 mb-0" role="alert">Tienes muchos productos para un QR. Usa el enlace, el PDF o el archivo HTML.</p>
                    <QrBlock v-else class="mt-3" :content="link" file-name="qr-catalogo" label="Código QR del catálogo" @downloaded="used = true" />
                    <p v-if="dense && !tooLong" class="small text-danger mt-2 mb-0" role="status">El código tiene muchos datos: imprímelo de al menos 6 cm y pruébalo antes.</p>
                    <p class="small text-muted mt-2">El catálogo va guardado dentro del enlace, sin cuenta ni base de datos. Si cambias un precio, comparte el enlace nuevo.</p>
                </template>
                <p v-if="localPhotos" class="notice" role="status">{{ localPhotos === 1 ? 'La foto que elegiste no viaja' : `Las ${localPhotos} fotos que elegiste no viajan` }} en el enlace. Para mostrarlas, usa el PDF o publica el archivo HTML.</p>
                <div class="row g-2 mt-1 align-items-end">
                    <Field v-slot="{ id }" label="Hoja del PDF" class="col-5" data-share-skip><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    <div class="col-7"><button type="button" class="btn btn-outline-primary w-100" :disabled="busy || !count" @click="save('pdf')"><ToolIcon name="download" /> Descargar PDF</button></div>
                    <div class="col-12"><button type="button" class="btn btn-outline-primary w-100" :disabled="busy || !count" @click="save('html')">Descargar página HTML</button></div>
                </div>
                <TaskStatus :busy="busy" text="Preparando tu catálogo…" :message="done" :error="error" />
            </Panel>
            <Panel title="Así lo ven tus clientes" hint="Prueba el botón + para armar un pedido.">
                <!-- catalogMarkup escapa todos los textos. -->
                <div ref="preview" class="preview" tabindex="0" role="region" aria-label="Vista previa del catálogo" data-share-skip v-html="markup"></div>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.section { padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--tb-line); }
.product { display: grid; grid-template-columns: 1fr 10rem; gap: 0.4rem 0.5rem; padding: 0.6rem 0; }
.product .wide { grid-column: 1 / -1; }
.product details { grid-row: 3; }
.product > .btn { z-index: 1; grid-row: 3; grid-column: 2; align-self: start; justify-self: end; }
.product summary { display: inline-block; padding: 0.35rem 0; font-size: 0.9rem; font-weight: 600; color: var(--tb-teal-bright); cursor: pointer; }
.thumb { width: 4rem; height: 4rem; object-fit: cover; border-radius: 0.5rem; }
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
.preview { max-height: 36rem; overflow: auto; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
@media (max-width: 575.98px) { .product { grid-template-columns: 1fr 8.5rem; } }
</style>
