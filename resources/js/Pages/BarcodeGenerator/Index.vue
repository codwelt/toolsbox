<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { barcodeSvg, barcodeTypes, prepare } from '@/lib/barcode';
import { contrast, luminance } from '@/lib/color';
import { createZip, downloadBlob, downloadText } from '@/lib/files';
import { createCanvas, exportCanvas } from '@/lib/images';
import { drawSvg } from '@/lib/qr';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const mode = ref('one');
const typeValue = ref('CODE128');
const text = ref('TOOLSBOX-001');
const many = ref('');
const options = reactive({ barWidth: 2, height: 90, margin: 12, showText: true, customText: '', color: '#000000', background: '#ffffff', transparent: false, fontSize: 18 });
const scale = ref(4);
const label = reactive({ columns: 3, title: '' });

const type = computed(() => barcodeTypes.find((item) => item.value === typeValue.value));
const groups = computed(() => [...new Set(barcodeTypes.map((item) => item.group))].map((name) => ({ name, items: barcodeTypes.filter((item) => item.group === name) })));

const entries = computed(() =>
    many.value.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 500).map((line) => {
        // "código; nombre" permite pegar dos columnas de una hoja de cálculo.
        const [code, ...name] = line.split(/[;\t]/);
        return { ...prepare(type.value, code), name: name.join(' ').trim() };
    })
);
const valid = computed(() => entries.value.filter((entry) => !entry.error));
const invalid = computed(() => entries.value.filter((entry) => entry.error));
const current = computed(() => (mode.value === 'one' ? prepare(type.value, text.value) : valid.value[0] || { value: '', error: entries.value.length ? invalid.value[0].error : 'Escribe un código por línea.' }));

function changeType() {
    if (prepare(type.value, text.value).error) text.value = type.value.sample;
}

const warning = computed(() => {
    const paper = options.transparent ? '#ffffff' : options.background;
    if (luminance(options.color) > luminance(paper)) return 'Las barras son más claras que el fondo: los lectores no lo reconocerán.';
    if (contrast(options.color, paper) < 5) return 'Hay poco contraste entre las barras y el fondo.';
    // El láser de muchos lectores es rojo: las barras rojas se ven blancas.
    const [r, g] = [parseInt(options.color.slice(1, 3), 16), parseInt(options.color.slice(3, 5), 16)];
    return r > 140 && r > g * 2 ? 'Muchos lectores usan luz roja y no ven las barras rojas. Usa negro o azul oscuro.' : '';
});

const preview = ref('');
const error = ref('');
const status = ref('');
const isWorking = ref(false);
let renderId = 0;

const settings = (entry) => ({ ...options, barWidth: Math.max(1, options.barWidth || 2), height: Math.max(10, options.height || 90), margin: Math.max(0, options.margin || 0), customText: mode.value === 'one' ? options.customText.trim() : entry?.name ? `${entry.value}  ${entry.name}` : '' });

async function render() {
    const id = ++renderId;
    if (current.value.error) {
        preview.value = '';
        error.value = current.value.error;
        return;
    }
    try {
        const { svg } = await barcodeSvg(type.value, current.value.value, settings(current.value));
        if (id !== renderId) return;
        preview.value = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        error.value = '';
    } catch {
        if (id !== renderId) return;
        preview.value = '';
        error.value = 'Ese contenido no es válido para este tipo de código.';
    }
}

let timer;
watch([mode, typeValue, text, many, options], () => {
    clearTimeout(timer);
    timer = setTimeout(render, 120);
}, { deep: true });
onMounted(render);
onBeforeUnmount(() => clearTimeout(timer));

async function toImage(entry, format = 'image/png') {
    const { svg, width, height } = await barcodeSvg(type.value, entry.value, settings(entry));
    const image = await drawSvg(svg);
    const { canvas, context } = createCanvas(width * scale.value, height * scale.value);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return (await exportCanvas(canvas, format, 1)).blob;
}

async function work(task) {
    isWorking.value = true;
    status.value = '';
    try {
        await task();
    } catch (reason) {
        console.error(reason);
        status.value = 'No se pudo crear el archivo.';
    } finally {
        isWorking.value = false;
    }
}

const fileName = (entry) => `${type.value.label.toLowerCase().replace(/\s/g, '-')}-${entry.value.replace(/[^\w-]+/g, '_').slice(0, 40)}`;
const download = (format) =>
    work(async () => {
        if (format === 'svg') downloadText((await barcodeSvg(type.value, current.value.value, settings(current.value))).svg, `${fileName(current.value)}.svg`, 'image/svg+xml');
        else downloadBlob(await toImage(current.value, format), `${fileName(current.value)}.${format === 'image/png' ? 'png' : 'jpg'}`);
    });

const downloadMany = (format) =>
    work(async () => {
        const items = [];
        for (const entry of valid.value) {
            const blob = format === 'svg' ? new Blob([(await barcodeSvg(type.value, entry.value, settings(entry))).svg]) : await toImage(entry);
            items.push({ name: `${fileName(entry)}.${format}`, blob });
        }
        downloadBlob(await createZip(items), 'codigos-de-barras.zip');
        status.value = `ZIP listo con ${items.length} códigos.`;
    });

async function copyImage() {
    try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': toImage(current.value) })]);
        status.value = 'Imagen copiada.';
    } catch {
        status.value = 'Tu navegador no permitió copiar. Usa Descargar.';
    }
}

/** Hoja de etiquetas: se imprime desde un marco aparte para no llevarse el resto de la página. */
const printLabels = () =>
    work(async () => {
        const list = mode.value === 'many' ? valid.value : Array.from({ length: label.columns * 8 }, () => current.value);
        const labels = [];
        for (const entry of list) labels.push((await barcodeSvg(type.value, entry.value, settings(entry))).svg);
        const frame = document.createElement('iframe');
        frame.title = 'Etiquetas para imprimir';
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
        document.body.appendChild(frame);
        const page = frame.contentDocument;
        page.head.innerHTML = `<style>@page{margin:10mm}body{margin:0;display:grid;grid-template-columns:repeat(${label.columns},1fr);gap:6mm;font:12px Arial}div{break-inside:avoid;text-align:center}svg{max-width:100%;height:auto}</style>`;
        labels.forEach((svg) => {
            const cell = page.createElement('div');
            if (label.title.trim()) {
                const title = page.createElement('p');
                title.style.margin = '0';
                title.textContent = label.title.trim();
                cell.append(title);
            }
            const holder = page.createElement('span');
            holder.innerHTML = svg;
            const drawing = holder.querySelector('svg');
            drawing.setAttribute('viewBox', `0 0 ${drawing.getAttribute('width')} ${drawing.getAttribute('height')}`);
            cell.append(holder);
            page.body.append(cell);
        });
        frame.contentWindow.addEventListener('afterprint', () => setTimeout(() => frame.remove(), 500));
        frame.contentWindow.focus();
        frame.contentWindow.print();
    });
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-6">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-4 d-grid gap-3">
                            <Segmented v-model="mode" label="Cantidad de códigos" :options="[['one', 'Un código'], ['many', 'Varios a la vez']]" />
                            <div>
                                <label for="barcode-type" class="form-label small fw-semibold">Tipo de código</label>
                                <select id="barcode-type" v-model="typeValue" class="form-select" @change="changeType">
                                    <optgroup v-for="group in groups" :key="group.name" :label="group.name">
                                        <option v-for="item in group.items" :key="item.value" :value="item.value">{{ item.label }}</option>
                                    </optgroup>
                                </select>
                                <p class="small text-muted mt-1 mb-0">{{ type.help }}</p>
                            </div>
                            <div v-if="mode === 'one'">
                                <label for="barcode-text" class="form-label small fw-semibold">Contenido</label>
                                <input id="barcode-text" v-model="text" type="text" class="form-control" autocomplete="off" :aria-invalid="Boolean(error)" aria-describedby="barcode-error" />
                            </div>
                            <div v-else>
                                <label for="barcode-many" class="form-label small fw-semibold">Un código por línea (hasta 500)</label>
                                <textarea id="barcode-many" v-model="many" class="form-control font-monospace" rows="7" placeholder="770123456789; Café 500 g&#10;770123456790; Café 250 g"></textarea>
                                <p class="small text-muted mt-1 mb-0">Puedes pegar dos columnas de Excel: código y nombre.</p>
                                <div v-if="valid.length && invalid.length" class="alert alert-warning small mt-2 mb-0">{{ invalid.length }} sin generar. {{ invalid[0].value }}: {{ invalid[0].error }}</div>
                            </div>
                            <div v-if="error" id="barcode-error" class="alert alert-danger small mb-0" role="alert">{{ error }}</div>

                            <div class="row g-3">
                                <div class="col-6 col-sm-4">
                                    <label for="barcode-width" class="form-label small fw-semibold">Grosor de barra</label>
                                    <input id="barcode-width" v-model.number="options.barWidth" type="number" class="form-control" min="1" max="6" />
                                </div>
                                <div class="col-6 col-sm-4">
                                    <label for="barcode-height" class="form-label small fw-semibold">Alto (px)</label>
                                    <input id="barcode-height" v-model.number="options.height" type="number" class="form-control" min="10" max="400" />
                                </div>
                                <div class="col-6 col-sm-4">
                                    <label for="barcode-margin" class="form-label small fw-semibold">Margen (px)</label>
                                    <input id="barcode-margin" v-model.number="options.margin" type="number" class="form-control" min="0" max="80" />
                                </div>
                            </div>
                            <div class="d-flex flex-wrap gap-4 align-items-end">
                                <div>
                                    <label for="barcode-color" class="form-label small fw-semibold">Barras</label>
                                    <input id="barcode-color" v-model="options.color" type="color" class="form-control form-control-color" />
                                </div>
                                <div>
                                    <label for="barcode-background" class="form-label small fw-semibold">Fondo</label>
                                    <input id="barcode-background" v-model="options.background" type="color" class="form-control form-control-color" :disabled="options.transparent" />
                                </div>
                                <div class="form-check"><input id="barcode-transparent" v-model="options.transparent" class="form-check-input" type="checkbox" /><label for="barcode-transparent" class="form-check-label">Fondo transparente</label></div>
                                <div class="form-check"><input id="barcode-show" v-model="options.showText" class="form-check-input" type="checkbox" /><label for="barcode-show" class="form-check-label">Mostrar números</label></div>
                            </div>
                            <div v-if="mode === 'one' && options.showText">
                                <label for="barcode-custom" class="form-label small fw-semibold">Texto propio bajo las barras (opcional)</label>
                                <input id="barcode-custom" v-model="options.customText" type="text" class="form-control" placeholder="Por ejemplo: Café molido 500 g" />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-6">
                    <div class="card shadow-sm border-0 preview-card">
                        <div class="card-body p-4 d-grid gap-3">
                            <h2 class="h5 mb-0">Vista previa</h2>
                            <div class="barcode-stage" :class="{ checkerboard: options.transparent }">
                                <img v-if="preview" :src="preview" :alt="`Código de barras ${type.label}: ${current.value}`" />
                                <p v-else class="text-muted mb-0">Escribe un contenido válido para ver el código.</p>
                            </div>
                            <p v-if="preview && current.value !== text.trim() && mode === 'one'" class="small mb-0">Código completo: <strong class="font-monospace">{{ current.value }}</strong></p>
                            <div v-if="warning" class="alert alert-warning small mb-0">{{ warning }}</div>

                            <div class="d-flex flex-wrap align-items-center gap-2">
                                <label for="barcode-scale" class="small fw-semibold">Resolución de la imagen</label>
                                <select id="barcode-scale" v-model.number="scale" class="form-select form-select-sm w-auto">
                                    <option :value="1">Normal</option>
                                    <option :value="4">Alta (4×)</option>
                                    <option :value="8">Para imprimir (8×)</option>
                                </select>
                            </div>
                            <div v-if="mode === 'one'" class="d-grid gap-2">
                                <button type="button" class="btn btn-primary" :disabled="!preview || isWorking" @click="download('image/png')">Descargar PNG</button>
                                <div class="d-flex gap-2">
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!preview || isWorking" @click="download('svg')">SVG</button>
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!preview || isWorking" @click="download('image/jpeg')">JPG</button>
                                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!preview || isWorking" @click="copyImage">Copiar</button>
                                </div>
                            </div>
                            <div v-else class="d-flex gap-2">
                                <button type="button" class="btn btn-primary flex-fill" :disabled="!valid.length || isWorking" @click="downloadMany('png')">ZIP con {{ valid.length }} PNG</button>
                                <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!valid.length || isWorking" @click="downloadMany('svg')">ZIP con SVG</button>
                            </div>
                            <fieldset class="border-top pt-3">
                                <legend class="fs-6 fw-bold">Hoja de etiquetas</legend>
                                <div class="row g-2 align-items-end">
                                    <div class="col-4">
                                        <label for="barcode-columns" class="form-label small">Columnas</label>
                                        <select id="barcode-columns" v-model.number="label.columns" class="form-select">
                                            <option v-for="number in 5" :key="number" :value="number">{{ number }}</option>
                                        </select>
                                    </div>
                                    <div class="col-8">
                                        <label for="barcode-title" class="form-label small">Título en cada etiqueta</label>
                                        <input id="barcode-title" v-model="label.title" type="text" class="form-control" placeholder="Opcional" />
                                    </div>
                                </div>
                                <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="!preview || isWorking" @click="printLabels">Imprimir o guardar en PDF</button>
                            </fieldset>
                            <p v-if="status" class="small mb-0" role="status">{{ status }}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.barcode-stage {
    display: grid;
    place-items: center;
    min-height: 210px;
    padding: 1rem;
    background-color: #f8fafa;
    border-radius: 0.8rem;
}

.barcode-stage img {
    max-width: 100%;
}
</style>
