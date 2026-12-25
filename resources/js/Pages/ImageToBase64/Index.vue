<script setup>
import { computed, ref } from 'vue';
import { baseName, copyText, downloadText, formatBytes } from '@/lib/files';
import { createCanvas, exportCanvas, isHeic, isImageFile, loadImage } from '@/lib/images';
import DropZone from '@/Components/DropZone.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import EmptyState from '@/Components/EmptyState.vue';
import { sampleLogo } from '@/lib/samples';
import AppLayout from '../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const items = ref([]);
const activeId = ref(null);
const output = ref('uri');
const optimize = ref(false);
const error = ref('');
const copied = ref(false);
const used = ref(false);
let nextId = 0;

const outputs = [
    ['uri', 'Data URI', 'Sirve en casi todo'], ['raw', 'Solo Base64', 'Para una API'], ['html', 'HTML <img>', 'En una página'], ['css', 'CSS', 'Como fondo'], ['markdown', 'Markdown', 'En documentación'], ['json', 'JSON', 'Con nombre y medidas'],
];

const toDataUrl = (blob) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });

async function encode(file) {
    let blob = file;
    const { image, width, height, release } = await loadImage(file);
    try {
        if (isHeic(file) || (optimize.value && file.type !== 'image/svg+xml')) {
            const { canvas, context } = createCanvas(width, height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const result = await exportCanvas(canvas, 'image/webp', 0.8);
            if (isHeic(file) || result.blob.size < file.size) blob = result.blob;
        }
    } finally {
        release();
    }
    return { file, name: file.name, width, height, type: blob.type || 'application/octet-stream', bytes: blob.size, uri: await toDataUrl(blob) };
}

async function add(files) {
    error.value = '';
    for (const file of files) {
        if (!isImageFile(file)) {
            error.value = `${file.name} no es una imagen.`;
            continue;
        }
        try {
            const item = { id: ++nextId, ...(await encode(file)) };
            items.value.push(item);
            activeId.value = item.id;
        } catch {
            error.value = `No pudimos leer ${file.name}. Puede estar dañada.`;
        }
    }
}

async function reencode() {
    for (const item of items.value) Object.assign(item, await encode(item.file));
}

function remove(id) {
    items.value = items.value.filter((item) => item.id !== id);
    if (activeId.value === id) activeId.value = items.value.at(-1)?.id ?? null;
}

const active = computed(() => items.value.find((item) => item.id === activeId.value));
function snippet(item, kind) {
    const name = baseName(item.name);
    if (kind === 'raw') return item.uri.split(',')[1];
    if (kind === 'html') return `<img src="${item.uri}" width="${item.width}" height="${item.height}" alt="${name.replace(/"/g, '&quot;')}">`;
    if (kind === 'css') return `.${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^(\d)/, 'img-$1') || 'imagen'} {\n    background-image: url("${item.uri}");\n}`;
    if (kind === 'markdown') return `![${name}](${item.uri})`;
    if (kind === 'json') return JSON.stringify({ name: item.name, type: item.type, width: item.width, height: item.height, data: item.uri }, null, 2);
    return item.uri;
}
const result = computed(() => (active.value ? snippet(active.value, output.value) : ''));

async function copy() {
    copied.value = await copyText(result.value);
    used.value ||= copied.value;
    if (!copied.value) error.value = 'No se pudo copiar automáticamente. Selecciona el texto y cópialo.';
    setTimeout(() => (copied.value = false), 1600);
}
</script>

<template>
    <ToolGrid layout="preview" :steps="[['Sube una imagen', items.length > 0], ['Elige cómo la usarás', copied || used], ['Copia el código', used]]" :ready="used" @example="async () => add([await sampleLogo()])">
        <Panel :step="1" title="Sube una imagen" hint="Funciona mejor con iconos y logos pequeños.">
            <DropZone multiple paste :compact="items.length > 0" :title="items.length ? 'Agregar más imágenes' : undefined" hint="JPG, PNG, WebP, GIF, SVG, AVIF o HEIC" @files="add" />
            <ul v-if="items.length" class="file-list list-unstyled mt-3 mb-0">
                <li v-for="item in items" :key="item.id">
                    <img :src="item.uri" alt="" width="44" height="44" />
                    <button type="button" class="file-list-text btn btn-link text-start p-0 text-decoration-none" :aria-pressed="item.id === activeId" @click="activeId = item.id">
                        <span class="d-block text-truncate small" :class="item.id === activeId ? 'fw-bold' : 'fw-semibold'">{{ item.name }}</span>
                        <span class="small text-muted">{{ item.width }} × {{ item.height }} px · {{ formatBytes(item.bytes) }}</span>
                    </button>
                    <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${item.name}`" @click="remove(item.id)">Quitar</button>
                </li>
            </ul>
            <div class="form-check form-switch mt-3">
                <input id="b64-optimize" v-model="optimize" class="form-check-input" type="checkbox" @change="reencode" />
                <label class="form-check-label" for="b64-optimize">Reducir el peso (convertir a WebP)</label>
            </div>
            <div v-if="error" class="alert alert-danger small mt-3 mb-0" role="alert">{{ error }}</div>
        </Panel>
        <Panel :step="2" title="¿Dónde la vas a usar?" hint="El código cambia según el lugar.">
            <ChoiceCards v-model="output" label="Formato del resultado" :options="outputs" />
        </Panel>
        <template #result>
            <Panel :step="3" result title="Copia el código">
                <template v-if="result" #actions><button type="button" class="btn btn-sm btn-outline-primary" @click="(used = true), downloadText(result, `${baseName(active.name)}-base64.txt`)">Descargar</button></template>
                <EmptyState v-if="!result" icon="image" title="Aquí aparecerá el código" text="Sube una imagen y cópialo con un clic." />
                <template v-else>
                    <button type="button" class="btn btn-primary btn-main mb-3" @click="copy">{{ copied ? 'Copiado' : 'Copiar código' }}</button>
                    <textarea aria-label="Resultado en Base64" class="form-control font-monospace small" rows="12" :value="result" readonly data-share-skip></textarea>
                    <p class="small text-muted mt-2 mb-0">
                        {{ result.length.toLocaleString('es') }} caracteres. El Base64 ocupa cerca de un 33 % más que el archivo ({{ formatBytes(active.bytes) }}).
                        <template v-if="active.bytes > 10240"> Para imágenes de más de 10 KB suele ser mejor enlazar el archivo.</template>
                    </p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
