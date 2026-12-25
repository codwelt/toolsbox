<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import Panel from '@/Components/Panel.vue';
import PdfPicker from '@/Components/PdfPicker.vue';
import SignaturePad from '@/Components/SignaturePad.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import { samplePdf } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baseName, downloadBlob, formatBytes } from '@/lib/files';
import { createCanvas } from '@/lib/images';
import { pageSize, renderPage, stampPdf } from '@/lib/pdf';
import { isoDate, longDate, newId } from '@/lib/saved';
import { usePdfTask } from '@/lib/usePdfTask';

defineOptions({ layout: AppLayout });

const file = shallowRef(null);
const page = ref(1);
const items = ref([]); // { id, page, x, y, width, height, image, label } de 0 a 1 sobre la página
const selected = ref('');
const note = ref('');
const stage = ref(null);
const sheet = ref(null);
const aspect = ref(1.3); // alto / ancho de la página visible
const message = ref('');
const signed = ref(false);
const picker = ref(null);
const { busy, progress, error, run } = usePdfTask();
let version = 0;

function open(next) {
    file.value?.pdf.close();
    file.value = next;
    items.value = [];
    page.value = 1;
    message.value = '';
    error.value = '';
    signed.value = false;
    draw();
}
async function draw() {
    await nextTick();
    const current = ++version;
    const result = await renderPage(file.value.pdf, page.value, { width: 1300 });
    if (current !== version || !sheet.value) return;
    aspect.value = result.height / result.width;
    sheet.value.replaceChildren(result.canvas);
}
watch(page, draw);
onBeforeUnmount(() => {
    version = -1;
    file.value?.pdf.close();
});

const visible = computed(() => items.value.filter((item) => item.page === page.value));
const clamp = (value, max) => Math.min(Math.max(0, value), Math.max(0, max));

function place({ data, ratio }, label, width) {
    const height = width / ratio / aspect.value;
    // Cada elemento nuevo va debajo del anterior; si ya no cabe, arriba de la hoja.
    const last = visible.value.at(-1);
    const next = last ? last.y + last.height + 0.01 : 0.7;
    const y = next + height <= 1 ? next : clamp(last ? 0.05 : next, 1 - height);
    const item = { id: newId(), page: page.value, x: clamp(last?.x ?? 0.1, 1 - width), y, width, height, image: data, label };
    items.value.push(item);
    selected.value = item.id;
    message.value = '';
}
function addText(text) {
    const size = 60;
    const measure = createCanvas(10, 10).context;
    measure.font = `${size}px Helvetica, Arial, sans-serif`;
    const { canvas, context } = createCanvas(measure.measureText(text).width + 12, size * 1.4);
    context.font = measure.font;
    context.fillStyle = '#14282d';
    context.textBaseline = 'middle';
    context.fillText(text, 6, canvas.height / 2);
    const ratio = canvas.width / canvas.height;
    place({ data: canvas.toDataURL('image/png'), ratio }, `Texto: ${text}`, Math.min(0.8, 0.024 * ratio));
}

let action = null;
function grab(event, item, resize) {
    selected.value = item.id;
    const box = stage.value.getBoundingClientRect();
    action = { item, resize, box, startX: event.clientX, startY: event.clientY, from: { ...item } };
    event.currentTarget.setPointerCapture(event.pointerId);
}
function drag(event) {
    if (!action) return;
    const { item, resize, box, from } = action;
    const x = (event.clientX - action.startX) / box.width;
    const y = (event.clientY - action.startY) / box.height;
    if (resize) scale(item, (from.width + x) / from.width, from);
    else Object.assign(item, { x: clamp(from.x + x, 1 - item.width), y: clamp(from.y + y, 1 - item.height) });
}
function scale(item, factor, from = { ...item }) {
    const limit = Math.min((1 - item.x) / from.width, (1 - item.y) / from.height);
    const value = Math.min(Math.max(0.03 / from.width, factor), limit);
    Object.assign(item, { width: from.width * value, height: from.height * value });
}
function onKey(event, item) {
    const step = event.shiftKey ? 0.03 : 0.006;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) Object.assign(item, { x: clamp(item.x + moves[event.key][0], 1 - item.width), y: clamp(item.y + moves[event.key][1], 1 - item.height) });
    else if (event.key === '+') scale(item, 1.08);
    else if (event.key === '-') scale(item, 0.92);
    else if (event.key === 'Delete' || event.key === 'Backspace') remove(item);
    else return;
    event.preventDefault();
}
const remove = (item) => (items.value = items.value.filter((other) => other.id !== item.id));
/** Repite el elemento en las demás páginas con el mismo tamaño real, aunque la hoja tenga otra forma. */
async function repeat(item) {
    const { pdf } = file.value;
    const from = await pageSize(pdf, item.page);
    for (let number = 1; number <= pdf.pages; number++) {
        if (items.value.some((other) => other.page === number && other.image === item.image)) continue;
        const to = await pageSize(pdf, number);
        if (file.value?.pdf !== pdf) return;
        let width = (item.width * from.width) / to.width;
        let height = (item.height * from.height) / to.height;
        const fit = Math.min(1, 1 / width, 1 / height);
        width *= fit;
        height *= fit;
        items.value.push({ ...item, id: newId(), page: number, width, height, x: clamp(item.x, 1 - width), y: clamp(item.y, 1 - height) });
    }
}
const active = computed(() => visible.value.find((item) => item.id === selected.value));

async function save() {
    const blob = await run(() => stampPdf(file.value.pdf, items.value));
    if (!blob) return;
    downloadBlob(blob, `${baseName(file.value.name)}-firmado.pdf`);
    signed.value = true;
    message.value = `Listo: ${formatBytes(blob.size)}. Abre el archivo y revisa la firma antes de enviarlo.`;
}
</script>

<template>
    <ToolGrid :steps="[['Abre el documento', !!file], ['Haz tu firma', items.length > 0], ['Ubícala y descarga', signed]]" :ready="signed" @example="async () => picker.add([await samplePdf('contrato-de-ejemplo.pdf', 2)])">
        <Panel :step="1" :title="file ? 'Tu documento' : 'Abre el documento'" :hint="file ? 'Arrastra la firma hasta su lugar.' : 'Un contrato, una carta o un formulario en PDF.'">
            <PdfPicker ref="picker" :compact="!!file" :title="file ? 'Abrir otro PDF' : ''" @open="open" />
            <template v-if="file">
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 my-3">
                    <strong class="small text-break">{{ file.name }}</strong>
                    <div class="d-flex align-items-center gap-2"><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="page === 1" @click="page--">Anterior</button><span class="small" aria-live="polite">Página {{ page }} de {{ file.pdf.pages }}</span><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="page === file.pdf.pages" @click="page++">Siguiente</button></div>
                </div>
                <div ref="stage" class="stage" :style="{ aspectRatio: 1 / aspect }">
                    <div ref="sheet" class="sheet"></div>
                    <div v-for="item in visible" :key="item.id" class="mark" :class="{ active: item.id === selected }" role="group" tabindex="0" :aria-label="`${item.label}. Muévela con las flechas, cambia el tamaño con más y menos, o bórrala con Suprimir.`" :style="{ left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.width * 100}%`, height: `${item.height * 100}%` }" @focus="selected = item.id" @keydown="onKey($event, item)" @pointerdown.prevent="grab($event, item, false)" @pointermove="drag" @pointerup="action = null" @pointercancel="action = null">
                        <img :src="item.image" alt="" draggable="false" />
                        <span class="handle" @pointerdown.prevent.stop="grab($event, item, true)" @pointermove.stop="drag" @pointerup.stop="action = null" @pointercancel="action = null"></span>
                    </div>
                </div>
                <div v-if="active" class="d-flex flex-wrap gap-2 mt-3">
                    <button type="button" class="btn btn-sm btn-outline-secondary" @click="scale(active, 0.9)">Más pequeña</button><button type="button" class="btn btn-sm btn-outline-secondary" @click="scale(active, 1.1)">Más grande</button>
                    <button v-if="file.pdf.pages > 1" type="button" class="btn btn-sm btn-outline-secondary" @click="repeat(active)">Repetir en todas las páginas</button><button type="button" class="btn btn-sm btn-outline-danger" @click="remove(active)">Quitar</button>
                </div>
                <p v-else class="small text-muted mt-3 mb-0">Crea la firma y arrástrala hasta su lugar.</p>
            </template>
        </Panel>
        <template #result>
            <Panel :step="2" title="Haz tu firma" hint="Dibújala con el dedo o el ratón, escríbela o sube una foto."><SignaturePad @create="file ? place($event, 'Firma', 0.3) : (error = 'Primero abre el PDF que vas a firmar.')" /></Panel>
            <Panel optional title="Agrega la fecha o un texto">
                <form class="d-flex gap-2" data-share-skip @submit.prevent="addText(note.trim()), (note = '')"><input v-model="note" type="text" class="form-control" maxlength="90" aria-label="Texto para agregar" placeholder="Nombre, cargo o documento" /><button type="submit" class="btn btn-outline-primary" :disabled="!file || !note.trim()">Agregar</button></form>
                <button type="button" class="btn btn-sm btn-outline-primary mt-2" :disabled="!file" @click="addText(longDate(isoDate()))">Agregar fecha de hoy</button>
            </Panel>
            <Panel :step="3" result title="Descarga el PDF firmado">
                <button type="button" class="btn btn-primary btn-main" :disabled="!items.length || busy" @click="save">{{ busy ? 'Creando…' : 'Descargar PDF firmado' }}</button>
                <TaskStatus :busy="busy" text="Firmando tu documento…" :progress="progress" :message="message" :error="error" />
                <p v-if="!items.length" class="mt-3 mb-0">{{ file ? 'Primero agrega tu firma en el paso 2.' : 'Primero abre el documento en el paso 1.' }}</p>
                <p class="small text-muted mt-3 mb-0">Agrega la imagen de tu firma. No es una firma digital con certificado.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.stage { position: relative; width: 100%; overflow: hidden; background: #fff; border: 1px solid var(--tb-line); box-shadow: 0 2px 10px rgba(6, 42, 51, 0.12); }
.sheet :deep(canvas) { display: block; width: 100%; height: auto; }
.mark { position: absolute; touch-action: none; cursor: move; outline: 1px dashed transparent; }
.mark:hover, .mark.active { outline-color: #0a6b75; }
.mark:focus-visible { outline: 2px solid #0a6b75; }
.mark img { display: block; width: 100%; height: 100%; user-select: none; }
.handle { display: none; position: absolute; right: -9px; bottom: -9px; width: 20px; height: 20px; touch-action: none; cursor: nwse-resize; background: #0a6b75; border: 3px solid #fff; border-radius: 50%; }
.active .handle { display: block; }
</style>
