<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CheckList from '@/Components/CheckList.vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DropZone from '@/Components/DropZone.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadBlob } from '@/lib/files';
import { photoData } from '@/lib/images';
import { paced } from '@/lib/pace';
import { plainQr, svgToPng } from '@/lib/print';
import { chatLink, features, headline, operations, propertyTypes, sheetPdf, sheetText } from '@/lib/propertySheet';
import { fillSampleBusiness, sampleHome } from '@/lib/samples';
import { newId, webUrl } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const MAX = 17;
const state = reactive({
    type: 'Apartamento', operation: 'sale', title: '', city: '', zone: '', code: '', price: null, rent: null, admin: null, currency: 'COP',
    area: null, land: null, rooms: null, baths: null, parking: null, stratum: null, floor: '', age: '', features: [], extra: '', description: '', link: '', paper: 'letter', number: '1', date: '',
});
const { profile } = useBusinessDocument('ficha', state);
const photos = ref([]);
const [photoError, loading] = [ref(''), ref(0)];
const url = computed(() => webUrl(state.link));
const text = computed(() => sheetText({ ...state, link: url.value }, profile));
const started = computed(() => !!(state.city || state.zone || state.price || state.rent || photos.value.length));

async function addPhotos(files) {
    photoError.value = '';
    for (const file of files) {
        if (photos.value.length >= MAX) {
            photoError.value = `Puedes agregar hasta ${MAX} fotos.`;
            break;
        }
        loading.value++;
        try {
            photos.value.push({ id: newId(), ...(await photoData(file, 1400)) });
        } catch {
            photoError.value = `No se pudo abrir «${file.name}». Prueba con una foto JPG o PNG.`;
        } finally {
            loading.value--;
        }
    }
}
const move = (index, to) => photos.value.splice(to, 0, ...photos.value.splice(index, 1));

const dataUrl = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
});
async function build() {
    const target = url.value || chatLink(profile.phone, state.currency);
    const qr = target ? await dataUrl(await svgToPng(await plainQr(target), 500, 500)).catch(() => '') : '';
    return sheetPdf(state, profile, photos.value, qr);
}

// La vista previa es el mismo PDF, dibujado como imagen cuando la persona deja de escribir.
const [preview, previewError] = [ref(''), ref(false)];
let [timer, request] = [0, 0];
async function draw() {
    const current = ++request;
    try {
        const { openPdf, renderPage } = await import('@/lib/pdf');
        const pdf = await openPdf(await build());
        const { canvas } = await renderPage(pdf, 1, { width: 900 });
        if (current === request) [preview.value, previewError.value] = [canvas.toDataURL('image/jpeg', 0.85), false];
        pdf.close();
    } catch {
        if (current === request) previewError.value = true;
    }
}
watch([state, profile, photos], () => {
    clearTimeout(timer);
    if (started.value) timer = setTimeout(draw, 500);
}, { deep: true });
onBeforeUnmount(() => (clearTimeout(timer), request++));

const [busy, done, error, used] = [ref(false), ref(''), ref(''), ref(false)];
async function save() {
    busy.value = true;
    [done.value, error.value] = ['', ''];
    try {
        await paced(async () => downloadBlob(await build(), 'ficha-del-inmueble.pdf'));
        done.value = 'Listo: la ficha está en tus descargas.';
        used.value = true;
    } catch {
        error.value = 'No se pudo crear la ficha. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
async function example() {
    fillSampleBusiness(profile);
    Object.assign(state, { type: 'Apartamento', operation: 'sale', city: 'Medellín', zone: 'Laureles', code: 'A-104', price: 420000000, admin: 380000, area: 78, rooms: 3, baths: 2, parking: 1, stratum: 5, floor: '7', features: ['lift', 'guard', 'balcony', 'kitchen', 'closets', 'laundry', 'gym'], description: 'Apartamento iluminado, con balcón y vista a la ciudad. Está cerca de parques, supermercados y transporte. Listo para habitar.' });
    if (!photos.value.length) await addPhotos(await sampleHome());
}
</script>

<template>
    <ToolGrid wide :steps="[['El inmueble', !!(state.city || state.zone) && !!(state.price || state.rent)], ['Las fotos', photos.length > 0], ['Tu contacto', !!profile.name], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['number', 'date']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué inmueble ofreces?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Tipo" class="col-6"><select :id="id" v-model="state.type" class="form-select"><option v-for="type in propertyTypes" :key="type">{{ type }}</option></select></Field>
                    <Field v-slot="{ id }" label="Oferta" class="col-6"><select :id="id" v-model="state.operation" class="form-select"><option v-for="(label, key) in operations" :key="key" :value="key">{{ label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Barrio o zona" class="col-6"><input :id="id" v-model="state.zone" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Ciudad" class="col-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                    <Field v-if="['sale', 'both'].includes(state.operation)" v-slot="{ id }" label="Precio de venta" class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
                    <Field v-if="state.operation !== 'sale'" v-slot="{ id }" :label="state.operation === 'season' ? 'Precio por noche' : 'Canon mensual'" class="col-sm-6"><NumberInput :id="id" v-model="state.rent" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Administración" class="col-sm-6"><NumberInput :id="id" v-model="state.admin" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Área" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.area" unit="m²" /></Field>
                    <Field v-slot="{ id }" label="Habitaciones" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.rooms" :max="99" /></Field>
                    <Field v-slot="{ id }" label="Baños" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.baths" :max="99" /></Field>
                    <Field v-slot="{ id }" label="Parqueaderos" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.parking" :max="99" /></Field>
                    <Field v-slot="{ id }" label="Descripción" class="col-12"><textarea :id="id" v-model="state.description" rows="3" class="form-control grows" maxlength="1500" placeholder="Qué lo hace especial y qué hay cerca"></textarea></Field>
                </div>
                <MoreOptions label="Características y otros datos" hint="Estrato, piso, ascensor, balcón…">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Área del lote" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.land" unit="m²" /></Field>
                        <Field v-slot="{ id }" label="Estrato" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.stratum" :max="6" /></Field>
                        <Field v-slot="{ id }" label="Piso" class="col-6 col-sm-3"><input :id="id" v-model="state.floor" type="text" class="form-control" maxlength="12" /></Field>
                        <Field v-slot="{ id }" label="Antigüedad" class="col-6 col-sm-3"><input :id="id" v-model="state.age" type="text" class="form-control" maxlength="18" placeholder="5 años" /></Field>
                        <CheckList v-model="state.features" class="col-12" label="Características" :options="features" />
                        <Field v-slot="{ id }" label="Otras, una por línea" class="col-12"><textarea :id="id" v-model="state.extra" rows="2" class="form-control"></textarea></Field>
                        <Field v-slot="{ id }" label="Título propio" help="Si lo dejas vacío, se escribe solo." class="col-sm-6"><input :id="id" v-model="state.title" type="text" class="form-control" maxlength="90" :placeholder="headline(state)" /></Field>
                        <Field v-slot="{ id }" label="Código" class="col-6 col-sm-3"><input :id="id" v-model="state.code" type="text" class="form-control" maxlength="16" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6 col-sm-3"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="Agrega las fotos" :hint="`La primera es la principal. Hasta ${MAX}; no se suben a internet.`">
                <DropZone multiple title="Elegir fotos" @files="addPhotos" />
                <p v-if="loading" class="small mt-2 mb-0" role="status">Preparando fotos…</p>
                <p v-if="photoError" class="small text-danger mt-2 mb-0" role="alert">{{ photoError }}</p>
                <ul v-if="photos.length" class="photos"><li v-for="(photo, index) in photos" :key="photo.id"><img :src="photo.data" :alt="`Foto ${index + 1}`" /><span v-if="!index" class="main">Principal</span><div class="d-flex gap-1"><button v-if="index" type="button" class="btn btn-sm btn-outline-primary flex-fill" :aria-label="`Poner la foto ${index + 1} de primera`" @click="move(index, 0)">Primera</button><button type="button" class="btn btn-sm btn-outline-secondary flex-fill" :aria-label="`Quitar foto ${index + 1}`" @click="photos.splice(index, 1)">Quitar</button></div></li></ul>
            </Panel>
            <BusinessProfile v-model="profile" title="Tu contacto" id-label="NIT o documento (no aparece)" :step="3" hint="Va al pie de la ficha, con tu logo y tu color." />
            <Panel title="Código QR" hint="Lleva al anuncio completo. Sin enlace, abre tu WhatsApp. Fuera de Colombia, escribe el teléfono con + e indicativo.">
                <Field v-slot="{ id }" label="Enlace del anuncio (opcional)"><input :id="id" v-model="state.link" type="url" class="form-control" placeholder="https://tuinmobiliaria.com/inmueble" /></Field>
                <p v-if="state.link && !url" class="small text-danger mt-2 mb-0" role="alert">Revisa el enlace: debe ser una dirección web.</p>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result title="Descarga la ficha">
                <button type="button" class="btn btn-primary btn-main" :disabled="busy || !started" @click="save"><ToolIcon name="download" />Descargar PDF</button>
                <CopyButton class="w-100 mt-2" :text="started ? text : ''" label="Copiar texto para WhatsApp" />
                <TaskStatus :busy="busy" text="Armando la ficha…" :message="done" :error="error" />
                <Field v-slot="{ id }" label="Hoja" class="mt-3" data-share-skip><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                <img v-if="preview && started" :src="preview" alt="Vista previa de la primera hoja de la ficha" class="sheet" />
                <p v-else-if="previewError" class="small text-muted mt-3 mb-0">No se pudo mostrar la vista previa, pero puedes descargar el PDF.</p>
                <p v-else class="text-muted mt-3 mb-0">Escribe los datos o agrega una foto para ver la ficha.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 0.75rem; padding: 0; margin: 1rem 0 0; list-style: none; }
.photos li { position: relative; }
.photos img { width: 100%; height: 6rem; object-fit: cover; margin-bottom: 0.3rem; border-radius: 0.5rem; }
.main { position: absolute; top: 0.3rem; left: 0.3rem; padding: 0.1rem 0.45rem; font-size: 0.75rem; font-weight: 700; color: #fff; background: #0a4f5c; border-radius: 0.3rem; }
.sheet { display: block; width: 100%; margin-top: 1rem; border: 1px solid var(--tb-line); border-radius: 0.4rem; }
</style>
