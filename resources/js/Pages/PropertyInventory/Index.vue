<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import DropZone from '@/Components/DropZone.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { createCanvas, loadImage } from '@/lib/images';
import { newItem, newRoom, roomTypes, stateName, states } from '@/lib/inventory';
import { sampleImage } from '@/lib/samples';
import { isoDate, longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const MAX_PHOTOS = 60;
const personal = ['address', 'city', 'date', 'landlord', 'tenant', 'landlordDocument', 'tenantDocument', 'meters', 'notes'];
const state = reactive({ moment: 'in', address: '', city: '', date: '', landlord: '', landlordDocument: '', tenant: '', tenantDocument: '', rooms: [], keys: null, meters: { water: '', power: '', gas: '' }, notes: '' });
/** Fotos por espacio: { [id]: [{ data, width, height, caption }] }. No salen del navegador ni se comparten. */
const photos = reactive({});
const [error, loading, used, added] = [ref(''), ref(0), ref(false), ref('living')];
onMounted(() => (state.date ||= isoDate()));

const total = computed(() => Object.values(photos).reduce((sum, list) => sum + list.length, 0));
function addRoom(type) {
    const room = newRoom(type, state.rooms);
    state.rooms.push(room);
    return room;
}
const basic = () => ['living', 'kitchen', 'bedroom', 'bathroom', 'laundry'].forEach(addRoom);
function removeRoom(index) {
    delete photos[state.rooms[index].id];
    state.rooms.splice(index, 1);
}
async function addPhotos(room, files) {
    error.value = '';
    for (const file of files) {
        if (total.value >= MAX_PHOTOS) {
            error.value = `Puedes agregar hasta ${MAX_PHOTOS} fotos.`;
            break;
        }
        loading.value++;
        try {
            const { image, width, height, release } = await loadImage(file);
            const scale = Math.min(1, 1100 / Math.max(width, height));
            const { canvas, context } = createCanvas(width * scale, height * scale);
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            release();
            (photos[room.id] ||= []).push({ data: canvas.toDataURL('image/jpeg', 0.78), width: canvas.width, height: canvas.height, caption: '' });
        } catch {
            error.value = `No se pudo abrir «${file.name}». Prueba con una foto JPG o PNG.`;
        } finally {
            loading.value--;
        }
    }
}

const done = computed(() => state.rooms.some((room) => room.items.some((item) => item.name.trim())));
const document = computed(() => {
    const meters = [['Agua', state.meters.water], ['Energía', state.meters.power], ['Gas', state.meters.gas], ['Llaves entregadas', state.keys === null ? '' : String(state.keys)]].filter(([, value]) => value);
    const moment = state.moment === 'in' ? 'entrega' : 'devolución';
    return {
        title: `Inventario de ${moment} del inmueble`, number: '', accent: '#0a6b75', paper: 'letter', logo: null,
        business: { name: state.address || 'Dirección del inmueble', lines: [state.city].filter(Boolean) }, meta: [['Fecha', longDate(state.date)]].filter(([, value]) => value),
        blocks: [
            { type: 'columns', items: [{ title: 'ARRENDADOR', lines: [state.landlord || 'Nombre del arrendador', state.landlordDocument].filter(Boolean) }, { title: 'ARRENDATARIO', lines: [state.tenant || 'Nombre del arrendatario', state.tenantDocument].filter(Boolean) }] },
            ...state.rooms.flatMap((room) => {
                const items = room.items.filter((item) => item.name.trim());
                return [
                    ...(items.length ? [{ type: 'text', text: room.name || 'Espacio', bold: true, size: 12, keep: true }, { type: 'table', columns: [{ label: 'Elemento', width: 3 }, { label: 'Cant.', width: 0.9, align: 'right' }, { label: 'Estado', width: 1.2 }, { label: 'Observaciones', width: 3 }], rows: items.map((item) => [item.name, String(item.quantity ?? 1), stateName(item.state), item.note]) }] : []),
                    ...(photos[room.id]?.length ? [{ type: 'photos', title: `FOTOS: ${(room.name || 'Espacio').toUpperCase()}`, items: photos[room.id] }] : []),
                ];
            }),
            ...(meters.length ? [{ type: 'text', text: 'Contadores y llaves', bold: true, size: 12, keep: true }, { type: 'table', columns: [{ label: 'Concepto', width: 3 }, { label: 'Lectura o cantidad', width: 2 }], rows: meters }] : []),
            ...(state.notes.trim() ? [{ type: 'text', title: 'OBSERVACIONES GENERALES', text: state.notes }] : []),
            { type: 'text', text: `Las partes revisaron el inmueble y aceptan que se ${state.moment === 'in' ? 'entrega' : 'devuelve'} en el estado descrito en este documento, que hace parte del contrato de arrendamiento.` },
            { type: 'signatures', items: [{ name: state.landlord || 'Arrendador', lines: [state.landlordDocument].filter(Boolean) }, { name: state.tenant || 'Arrendatario', lines: [state.tenantDocument].filter(Boolean) }] },
        ],
    };
});

async function example() {
    if (!state.rooms.length) basic();
    Object.assign(state, { address: 'Calle 10 # 20-30, apartamento 401', city: 'Medellín', landlord: 'Ana Ejemplo', tenant: 'Luis Ejemplo', keys: 2 });
    Object.assign(state.meters, { water: '1.254 m³', power: '8.530 kWh', gas: '412 m³' });
    const wall = state.rooms[0].items[0];
    if (wall) Object.assign(wall, { state: 'fair', note: 'Dos perforaciones pequeñas junto a la ventana' });
    if (!photos[state.rooms[0].id]?.length) await addPhotos(state.rooms[0], [await sampleImage()]);
}
</script>

<template>
    <ToolGrid wide :steps="[['El inmueble', !!state.address], ['Espacio por espacio', done], ['Contadores y llaves', state.keys !== null], ['Descarga y firma', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="personal" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué inmueble se entrega?" hint="Tus datos y tus fotos no salen de este navegador.">
                <Segmented v-model="state.moment" class="mb-3" label="Momento" :options="[['in', 'Entrega al empezar'], ['out', 'Devolución al terminar']]" />
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Dirección" class="col-sm-8"><input :id="id" v-model="state.address" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Ciudad" class="col-sm-4"><input :id="id" v-model="state.city" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Arrendador" class="col-sm-6"><input :id="id" v-model="state.landlord" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Documento del arrendador" class="col-sm-6"><input :id="id" v-model="state.landlordDocument" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Arrendatario" class="col-sm-6"><input :id="id" v-model="state.tenant" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Documento del arrendatario" class="col-sm-6"><input :id="id" v-model="state.tenantDocument" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Fecha" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="Recorre cada espacio" hint="Cada uno trae una lista de lo que conviene revisar. Cambia lo que haga falta.">
                <button v-if="!state.rooms.length" type="button" class="btn btn-primary btn-main mb-3" @click="basic"><ToolIcon name="house-door" />Empezar con los espacios básicos</button>
                <details v-for="(room, index) in state.rooms" :key="room.id" class="room">
                    <summary><strong>{{ room.name || 'Espacio' }}</strong><span class="small text-muted">{{ room.items.length }} elementos<template v-if="photos[room.id]?.length">, {{ photos[room.id].length }} {{ photos[room.id].length === 1 ? 'foto' : 'fotos' }}</template></span></summary>
                    <div class="room-body">
                        <div class="d-flex gap-2 align-items-end mb-3"><Field v-slot="{ id }" label="Nombre del espacio" class="flex-fill"><input :id="id" v-model="room.name" type="text" class="form-control" /></Field><button type="button" class="btn btn-outline-secondary" :aria-label="`Quitar ${room.name}`" @click="removeRoom(index)">Quitar</button></div>
                        <div v-for="(item, position) in room.items" :key="item.id" class="thing">
                            <input v-model="item.name" type="text" class="form-control" :aria-label="`Elemento ${position + 1} de ${room.name}`" placeholder="Elemento" />
                            <NumberInput v-model="item.quantity" :max="999" :aria-label="`Cantidad de ${item.name || 'elemento'}`" />
                            <select v-model="item.state" class="form-select" :class="`is-${item.state}`" :aria-label="`Estado de ${item.name || 'elemento'}`"><option v-for="[key, label] in states" :key="key" :value="key">{{ label }}</option></select>
                            <input v-model="item.note" type="text" class="form-control note" :aria-label="`Observaciones de ${item.name || 'elemento'}`" placeholder="Observaciones" />
                            <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${item.name || 'elemento'}`" @click="room.items.splice(position, 1)"><ToolIcon name="x-lg" /></button>
                        </div>
                        <button type="button" class="btn btn-sm btn-outline-primary mb-3" @click="room.items.push(newItem())">Agregar elemento</button>
                        <DropZone compact multiple title="Agregar fotos de este espacio" @files="addPhotos(room, $event)" />
                        <ul v-if="photos[room.id]?.length" class="photos"><li v-for="(photo, position) in photos[room.id]" :key="position"><img :src="photo.data" :alt="photo.caption || `Foto ${position + 1}`" /><input v-model="photo.caption" type="text" class="form-control form-control-sm" :aria-label="`Descripción de la foto ${position + 1}`" placeholder="Qué se ve" /><button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar foto ${position + 1}`" @click="photos[room.id].splice(position, 1)">Quitar</button></li></ul>
                    </div>
                </details>
                <p v-if="loading" class="small" role="status">Preparando las fotos…</p>
                <p v-if="error" class="small text-danger" role="alert">{{ error }}</p>
                <div class="d-flex gap-2 align-items-end mt-3"><Field v-slot="{ id }" label="Agregar un espacio" class="flex-fill"><select :id="id" v-model="added" class="form-select"><option v-for="([label], key) in roomTypes" :key="key" :value="key">{{ label }}</option></select></Field><button type="button" class="btn btn-outline-primary" @click="addRoom(added)">Agregar</button></div>
            </Panel>
            <Panel :step="3" optional title="Contadores, llaves y notas" hint="Evita cobros de consumos que no son tuyos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Contador de agua" class="col-6"><input :id="id" v-model="state.meters.water" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Contador de energía" class="col-6"><input :id="id" v-model="state.meters.power" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Contador de gas" class="col-6"><input :id="id" v-model="state.meters.gas" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Llaves entregadas" class="col-6"><NumberInput :id="id" v-model="state.keys" :max="999" /></Field>
                    <Field v-slot="{ id }" label="Observaciones generales" class="col-12"><textarea :id="id" v-model="state.notes" rows="2" class="form-control grows"></textarea></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <DocumentResult :step="4" title="Descarga y fírmalo" :document="document" :file-name="`Inventario ${state.address}`" missing="Impriman dos copias, o fírmenlo como PDF, el mismo día de la entrega. Las fotos ayudan, pero la firma de ambas partes es la que da fuerza al documento." @downloaded="used = true" />
        </template>
    </ToolGrid>
</template>

<style scoped>
.room { margin-bottom: 0.6rem; border: 1px solid var(--tb-line); border-radius: 0.8rem; }
.room summary { display: flex; justify-content: space-between; align-items: center; gap: 1rem; min-height: 48px; padding: 0.5rem 1rem; cursor: pointer; }
.room-body { padding: 0.5rem 1rem 1rem; }
.thing { display: grid; grid-template-columns: minmax(0, 1fr) 4.2rem 7rem 2.6rem; grid-template-areas: 'name qty state remove' 'note note note note'; gap: 0.4rem; padding-bottom: 0.75rem; margin-bottom: 0.75rem; border-bottom: 1px solid var(--tb-line); }
.thing .note { grid-area: note; }
.thing > button { grid-area: remove; display: grid; place-items: center; padding: 0; }
.is-fair { background-color: #fff3cf; }
.is-bad { background-color: #fbe4e6; }
.photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr)); gap: 0.75rem; padding: 0; margin: 0.75rem 0 0; list-style: none; }
.photos li { display: grid; gap: 0.35rem; align-content: start; }
.photos img { width: 100%; height: 6.5rem; object-fit: cover; border-radius: 0.5rem; }
@media (max-width: 420px) { .thing { grid-template-columns: 4.2rem minmax(0, 1fr) 2.6rem; grid-template-areas: 'name name name' 'qty state remove' 'note note note'; } .thing > :first-child { grid-area: name; } }
</style>
