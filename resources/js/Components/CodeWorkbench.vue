<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { copyText, downloadText, formatBytes } from '@/lib/files';
import { highlight } from '@/lib/highlight';
import Segmented from '@/Components/Segmented.vue';

/**
 * Entrada y resultado de las herramientas de código.
 * process(texto, { mode, indent }) devuelve { output, language?, extension?, error?: { message, line, column }, note? }.
 */
const props = defineProps({
    inputTitle: { type: String, required: true },
    outputTitle: { type: String, required: true },
    action: { type: String, default: 'Formatear y validar' },
    placeholder: { type: String, default: '' },
    accept: { type: String, default: '' },
    fileName: { type: String, default: 'resultado' },
    language: { type: String, default: '' },
    mime: { type: String, default: 'text/plain' },
    modes: { type: Array, default: () => [] },
    hasIndent: { type: Boolean, default: true },
    historyKey: { type: String, default: '' },
    process: { type: Function, required: true },
    watchOptions: { type: Object, default: null },
});
const input = defineModel({ type: String, required: true });
const mode = defineModel('mode', { type: String, default: '' });
const emit = defineEmits(['result']);

const LIVE_LIMIT = 300000;
const indentName = ref('4');
const indent = computed(() => ({ 2: '  ', 4: '    ', tab: '\t' })[indentName.value]);
const result = ref({ output: '' });
const isWorking = ref(false);
const copied = ref(false);
const fileError = ref('');
const isDragging = ref(false);
const numbers = ref(null);
const editor = ref(null);
const scrollTop = ref(0);
const lineCount = computed(() => input.value.split('\n').length);
const numberText = computed(() => Array.from({ length: lineCount.value }, (_, index) => index + 1).join('\n'));
const colored = computed(() => highlight(result.value.output, result.value.language || props.language));
const size = (text) => new Blob([text]).size;

let runId = 0;
async function run({ save = true } = {}) {
    const id = ++runId;
    copied.value = false;
    if (!input.value.trim()) {
        result.value = { output: '' };
        emit('result', result.value);
        return;
    }
    isWorking.value = true;
    let next;
    try {
        next = await props.process(input.value, { mode: mode.value, indent: indent.value });
    } catch (error) {
        console.error(error);
        next = { output: '', error: { message: 'No pudimos procesar el contenido. Revisa que esté completo.' } };
    }
    if (id !== runId) return;
    result.value = next;
    isWorking.value = false;
    emit('result', next);
    if (save && next.output && !next.error) remember();
}

let timer;
function schedule() {
    clearTimeout(timer);
    // Los archivos grandes solo se procesan al pulsar el botón.
    if (input.value.length < LIVE_LIMIT) timer = setTimeout(() => run({ save: false }), 350);
}
watch(input, schedule);
watch([mode, indentName, () => props.watchOptions], () => run({ save: false }), { deep: true });

async function openFile(file) {
    isDragging.value = false;
    fileError.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
        fileError.value = 'El archivo supera 20 MB.';
        return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
        input.value = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        // Archivos antiguos de Windows.
        input.value = new TextDecoder('windows-1252').decode(bytes);
    }
    run();
}

function goToError() {
    const { line, column } = result.value.error;
    const start = input.value.split('\n').slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0) + Math.max(0, (column || 1) - 1);
    editor.value.focus();
    editor.value.setSelectionRange(start, start + 1);
    editor.value.scrollTop = Math.max(0, (line - 6) * 22);
}

function onScroll(event) {
    scrollTop.value = event.target.scrollTop;
    if (numbers.value) numbers.value.scrollTop = event.target.scrollTop;
}

async function copy() {
    copied.value = await copyText(result.value.output);
    setTimeout(() => (copied.value = false), 1500);
}

// La marca inicial (BOM) hace que Excel muestre bien las tildes.
const download = () => downloadText((result.value.extension === 'csv' ? '\uFEFF' : '') + result.value.output, `${props.fileName}.${result.value.extension || 'txt'}`, result.value.mime || props.mime);

function reuse() {
    input.value = result.value.output;
}

// -------------------- HISTORIAL --------------------
const history = ref([]);
function remember() {
    if (!props.historyKey || input.value.length > 100000) return;
    history.value = [{ input: input.value, timestamp: Date.now() }, ...history.value.filter((item) => item.input !== input.value)].slice(0, 10);
    try {
        sessionStorage.setItem(props.historyKey, JSON.stringify(history.value));
    } catch {
        // Sin espacio o sin permiso: el historial solo dura mientras la página está abierta.
    }
}
function clearHistory() {
    history.value = [];
    sessionStorage.removeItem(props.historyKey);
}

onMounted(() => {
    try {
        const saved = JSON.parse(sessionStorage.getItem(props.historyKey) || '[]');
        if (Array.isArray(saved)) history.value = saved.filter((item) => typeof item?.input === 'string');
    } catch {
        history.value = [];
    }
    run({ save: false });
});
onBeforeUnmount(() => clearTimeout(timer));
defineExpose({ run });
</script>

<template>
    <div class="container py-4">
        <div class="card shadow-sm border-0 mb-4">
            <div class="card-body p-3 d-flex flex-wrap gap-3 align-items-center">
                <div v-if="modes.length" class="flex-grow-1"><Segmented v-model="mode" label="Resultado" wrap :options="modes" /></div>
                <div v-if="hasIndent" class="d-flex align-items-center gap-2">
                    <label for="code-indent" class="small fw-semibold">Sangría</label>
                    <select id="code-indent" v-model="indentName" class="form-select form-select-sm w-auto">
                        <option value="2">2 espacios</option>
                        <option value="4">4 espacios</option>
                        <option value="tab">Tabulador</option>
                    </select>
                </div>
                <slot name="options" />
            </div>
        </div>

        <div class="row g-4">
            <div class="col-lg-6">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-body d-flex flex-column">
                        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
                            <h2 class="h5 mb-0">{{ inputTitle }}</h2>
                            <div class="d-flex flex-wrap gap-2">
                                <label class="btn btn-sm btn-outline-secondary mb-0 position-relative">Abrir archivo<input type="file" class="visually-hidden" :accept="accept" @change="openFile($event.target.files[0]); $event.target.value = ''" /></label>
                                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!input" @click="input = ''">Limpiar</button>
                                <button type="button" class="btn btn-sm btn-primary" :disabled="!input.trim()" @click="run()">{{ action }}</button>
                            </div>
                        </div>
                        <div class="code-editor" :class="{ 'is-dragging': isDragging }" @dragover.prevent="isDragging = true" @dragleave="isDragging = false" @drop.prevent="openFile($event.dataTransfer?.files[0])">
                            <div v-if="result.error?.line" class="code-error-line" :style="{ top: `${10 + (result.error.line - 1) * 22 - scrollTop}px` }"></div>
                            <pre ref="numbers" class="code-numbers" aria-hidden="true">{{ numberText }}</pre>
                            <textarea ref="editor" v-model="input" :aria-label="inputTitle" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" :placeholder="placeholder" @scroll="onScroll"></textarea>
                        </div>
                        <div v-if="fileError" class="alert alert-danger small mt-3 mb-0" role="alert">{{ fileError }}</div>
                        <div v-if="result.error" class="alert alert-warning small mt-3 mb-0" role="alert">
                            <p class="mb-0 fw-semibold">{{ result.error.message }}<template v-if="result.error.line"> (línea {{ result.error.line }}, columna {{ result.error.column }})</template>.</p>
                            <div class="d-flex flex-wrap gap-2 mt-2">
                                <button v-if="result.error.line" type="button" class="btn btn-sm btn-outline-secondary" @click="goToError">Ir al error</button>
                                <slot name="error" :error="result.error" />
                            </div>
                        </div>
                        <p v-else-if="input.length >= 300000" class="small text-muted mt-2 mb-0">Archivo grande: pulsa el botón para actualizar el resultado.</p>
                    </div>
                </div>
            </div>

            <div class="col-lg-6">
                <div class="card shadow-sm border-0 h-100">
                    <div class="card-body d-flex flex-column">
                        <div class="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
                            <h2 class="h5 mb-0">{{ outputTitle }}</h2>
                            <div class="d-flex flex-wrap gap-2">
                                <button type="button" class="btn btn-sm btn-primary" :disabled="!result.output" @click="copy">{{ copied ? 'Copiado' : 'Copiar' }}</button>
                                <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!result.output" @click="download">Descargar</button>
                                <button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!result.output" title="Pasar el resultado a la entrada" @click="reuse">Usar como entrada</button>
                            </div>
                        </div>
                        <div class="flex-grow-1 position-relative" :aria-busy="isWorking">
                            <slot name="output" :result="result">
                                <pre v-if="result.output" class="tool-output code-output" tabindex="0" :aria-label="outputTitle" v-html="colored"></pre>
                                <p v-else class="code-empty">El resultado aparecerá aquí.</p>
                            </slot>
                        </div>
                        <p v-if="result.output" class="small text-muted mt-2 mb-0">
                            {{ formatBytes(size(input)) }} → {{ formatBytes(size(result.output)) }}<template v-if="result.note"> · {{ result.note }}</template>
                        </p>
                        <p class="small text-muted mt-2 mb-0">Se procesa en tu navegador; no subimos ni guardamos tu contenido.</p>
                    </div>
                </div>
            </div>
        </div>

        <slot />

        <details v-if="historyKey && history.length" class="card shadow-sm border-0 mt-4">
            <summary class="p-3 fw-semibold">Historial de esta sesión ({{ history.length }})</summary>
            <ul class="list-group list-group-flush">
                <li v-for="item in history" :key="item.timestamp" class="list-group-item small d-flex gap-3 align-items-center">
                    <span class="flex-grow-1 text-truncate"><strong>{{ new Date(item.timestamp).toLocaleTimeString('es') }}</strong> {{ item.input.slice(0, 160) }}</span>
                    <button type="button" class="btn btn-outline-primary btn-sm" @click="input = item.input">Restaurar</button>
                </li>
            </ul>
            <div class="p-3"><button type="button" class="btn btn-sm btn-outline-secondary" @click="clearHistory">Borrar historial</button></div>
        </details>
    </div>
</template>

<style scoped>
.code-editor {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 420px;
    overflow: hidden;
    background: #fff;
    border: 1px solid #b4c6ca;
    border-radius: 0.6rem;
}

.code-editor:focus-within {
    border-color: var(--bs-primary);
    box-shadow: 0 0 0 3px rgba(var(--bs-primary-rgb), 0.2);
}

.code-editor.is-dragging {
    background: #e8f3f3;
}

.code-numbers,
.code-editor textarea {
    margin: 0;
    padding: 10px;
    font: 14px/22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.code-numbers {
    flex: none;
    min-width: 46px;
    overflow: hidden;
    text-align: right;
    color: #5b7076;
    background: #f3f7f7;
    border-right: 1px solid var(--tb-line);
    user-select: none;
}

.code-editor textarea {
    position: relative;
    flex: 1;
    min-width: 0;
    resize: none;
    background: transparent;
    border: 0;
    outline: 0;
}

.code-error-line {
    position: absolute;
    right: 0;
    left: 0;
    height: 22px;
    background: rgba(251, 191, 36, 0.35);
    pointer-events: none;
}

.code-output {
    max-height: 620px;
    min-height: 420px;
    font: 14px/22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.code-empty {
    display: grid;
    place-items: center;
    min-height: 420px;
    margin: 0;
    color: var(--bs-secondary-color);
    background: #f8fafa;
    border: 1px solid var(--tb-line);
    border-radius: 0.6rem;
}

.code-output :deep(.hl-key) {
    color: #0b4f5c;
}

.code-output :deep(.hl-string) {
    color: #9a3412;
}

.code-output :deep(.hl-number) {
    color: #6d28d9;
}

.code-output :deep(.hl-word) {
    color: #be123c;
}

.code-output :deep(.hl-comment) {
    color: #5b7076;
    font-style: italic;
}

@media (max-width: 767.98px) {
    .code-editor,
    .code-output,
    .code-empty {
        min-height: 280px;
    }

    .code-editor textarea,
    .code-numbers {
        font-size: 16px;
    }
}
</style>
