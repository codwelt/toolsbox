<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { formatDuration, smsInfo, textStats, textTransforms, topPhrases, xLength } from '@/lib/textStats';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const sample = `La tecnología cambia rápido. Conocer cuántas palabras, caracteres y oraciones tiene un texto ayuda a planificar artículos y publicaciones.

Esta herramienta calcula el tiempo de lectura, los párrafos y las palabras más usadas mientras escribes.`;
const text = ref(sample);
const analyzed = ref(sample); // va un instante detrás de lo que se escribe, para no frenar con textos largos
const phraseSize = ref(1);
const withStopwords = ref(false);
const readingSpeed = ref(230);
const speakingSpeed = ref(140);
const goal = ref('');
const history = ref([]);
const feedback = ref('');
const keepDraft = ref(false);
const fileInput = ref(null);
const DRAFT = 'toolsbox:contador:borrador';
let timer;

const stats = computed(() => textStats(analyzed.value));
const phrases = computed(() => topPhrases(analyzed.value, phraseSize.value, { stopwords: withStopwords.value }));
const number = (value, digits = 0) => value.toLocaleString('es', { maximumFractionDigits: digits });
const metrics = computed(() => [
    ['Palabras', number(stats.value.words)],
    ['Caracteres', number(stats.value.characters)],
    ['Sin espacios', number(stats.value.charactersNoSpaces)],
    ['Oraciones', number(stats.value.sentences)],
    ['Párrafos', number(stats.value.paragraphs)],
    ['Líneas', number(stats.value.lines)],
    ['Lectura', formatDuration(stats.value.words / (readingSpeed.value || 230))],
    ['En voz alta', formatDuration(stats.value.words / (speakingSpeed.value || 140))],
]);
const details = computed(() => [
    ['Palabras distintas', number(stats.value.uniqueWords)],
    ['Letras por palabra', number(stats.value.averageWord, 1)],
    ['Palabras por oración', number(stats.value.averageSentence, 1)],
    ['Páginas (500 palabras)', number(stats.value.pages, 1)],
]);
const limits = computed(() => {
    const length = stats.value.characters;
    const sms = smsInfo(analyzed.value);
    return [
        ['Título en Google', length, 60],
        ['Meta descripción', length, 155],
        ['Publicación en X', xLength(analyzed.value), 280],
        ['Texto de Instagram', length, 2200],
        ['Publicación en LinkedIn', length, 3000],
        ['Título en YouTube', length, 100],
        [sms.simple ? 'SMS' : 'SMS con tildes o emojis', sms.length, sms.limit, sms.messages > 1 ? `${sms.messages} mensajes` : ''],
    ].map(([label, used, limit, note]) => ({ label, used, limit, note, percent: Math.min(100, (used / limit) * 100), over: used > limit }));
});
const goalPercent = computed(() => (Number(goal.value) > 0 ? Math.min(100, (stats.value.words / Number(goal.value)) * 100) : 0));

const transforms = [
    ['upper', 'MAYÚSCULAS'],
    ['lower', 'minúsculas'],
    ['sentence', 'Tipo oración'],
    ['title', 'Cada Palabra'],
    ['spaces', 'Quitar espacios de más'],
    ['blankLines', 'Quitar líneas vacías'],
    ['joinLines', 'Unir líneas cortadas'],
    ['duplicateLines', 'Quitar líneas repetidas'],
    ['sortLines', 'Ordenar líneas'],
    ['accents', 'Quitar tildes'],
];

function notify(message) {
    feedback.value = message;
    setTimeout(() => (feedback.value = ''), 2500);
}
function replaceText(next) {
    if (next === text.value) return notify('No había nada que cambiar');
    history.value = [...history.value.slice(-19), text.value];
    text.value = next;
}
const undo = () => history.value.length && (text.value = history.value.pop());

async function openFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return notify('El archivo supera los 5 MB');
    replaceText(await file.text());
}

function saveDraft() {
    try {
        keepDraft.value ? localStorage.setItem(DRAFT, text.value) : localStorage.removeItem(DRAFT);
    } catch {
        // Sin almacenamiento disponible la herramienta funciona igual.
    }
}
watch(text, (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        analyzed.value = value;
        if (keepDraft.value) saveDraft();
    }, value.length > 20000 ? 300 : 30);
});
watch(keepDraft, saveDraft);
onMounted(() => {
    try {
        const draft = localStorage.getItem(DRAFT);
        if (draft === null) return;
        keepDraft.value = true;
        if (text.value === sample) text.value = draft;
    } catch {
        // Sin almacenamiento no hay borrador que recuperar.
    }
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-8">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <div class="metric-grid mb-3" role="group" aria-label="Métricas del texto">
                                <div v-for="[label, value] in metrics" :key="label" class="metric">
                                    <div class="metric-value">{{ value }}</div>
                                    <div class="metric-label">{{ label }}</div>
                                </div>
                            </div>

                            <label for="counter-text" class="visually-hidden">Texto</label>
                            <textarea id="counter-text" v-model="text" class="form-control" rows="13" placeholder="Escribe o pega tu texto aquí..."></textarea>

                            <div class="d-flex flex-wrap gap-2 mt-3">
                                <button type="button" class="btn btn-primary btn-sm" :disabled="!text" @click="copyText(text).then((ok) => notify(ok ? 'Texto copiado' : 'No se pudo copiar'))">Copiar</button>
                                <button type="button" class="btn btn-outline-primary btn-sm" @click="fileInput.click()">Abrir archivo</button>
                                <button type="button" class="btn btn-outline-primary btn-sm" :disabled="!text" @click="downloadText(text, 'texto.txt')">Descargar TXT</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!history.length" @click="undo">Deshacer</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!text" @click="replaceText('')">Vaciar</button>
                                <input ref="fileInput" type="file" class="d-none" accept=".txt,.md,.csv,.srt,.html,text/*" aria-label="Abrir archivo de texto" data-share-skip @change="openFile" />
                                <span class="small text-success align-self-center" role="status">{{ feedback }}</span>
                            </div>
                            <div class="form-check mt-3 mb-0">
                                <input id="counter-draft" v-model="keepDraft" class="form-check-input" type="checkbox" data-share-skip />
                                <label for="counter-draft" class="form-check-label small">Guardar borrador en este navegador</label>
                            </div>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0 mt-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Convertir y limpiar</h2>
                            <div class="d-flex flex-wrap gap-2">
                                <button v-for="[key, label] in transforms" :key="key" type="button" class="btn btn-outline-primary btn-sm" :disabled="!text" @click="replaceText(textTransforms[key](text))">{{ label }}</button>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-4">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Palabras más usadas</h2>
                            <Segmented v-model="phraseSize" label="Tamaño de la frase" :options="[[1, '1 palabra'], [2, '2'], [3, '3']]" />
                            <div class="form-check mt-2">
                                <input id="counter-stopwords" v-model="withStopwords" class="form-check-input" type="checkbox" />
                                <label for="counter-stopwords" class="form-check-label small">Incluir artículos y preposiciones</label>
                            </div>
                            <table v-if="phrases.length" class="table table-sm small mb-0 mt-2">
                                <thead><tr><th scope="col">Texto</th><th scope="col" class="text-end">Veces</th><th scope="col" class="text-end">Densidad</th></tr></thead>
                                <tbody>
                                    <tr v-for="item in phrases" :key="item.phrase">
                                        <td class="text-break">{{ item.phrase }}</td>
                                        <td class="text-end">{{ item.count }}</td>
                                        <td class="text-end">{{ number(item.density, 1) }} %</td>
                                    </tr>
                                </tbody>
                            </table>
                            <p v-else class="small text-muted mb-0 mt-2">{{ phraseSize > 1 ? 'Ninguna frase se repite.' : 'Escribe un texto para ver sus palabras clave.' }}</p>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">¿Cabe en…?</h2>
                            <div v-for="item in limits" :key="item.label" class="mb-2">
                                <div class="d-flex justify-content-between small">
                                    <span>{{ item.label }}</span>
                                    <span :class="item.over ? 'text-danger fw-semibold' : 'text-muted'">{{ number(item.used) }} / {{ number(item.limit) }}<template v-if="item.note"> · {{ item.note }}</template></span>
                                </div>
                                <div class="progress" style="height: 5px" aria-hidden="true">
                                    <div class="progress-bar" :class="item.over ? 'bg-danger' : 'bg-success'" :style="{ width: `${item.percent}%` }"></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Detalles y objetivo</h2>
                            <div v-for="[label, value] in details" :key="label" class="d-flex justify-content-between small mb-1"><span>{{ label }}</span><strong>{{ value }}</strong></div>
                            <div class="row g-2 mt-2">
                                <div class="col-6">
                                    <label for="counter-reading" class="form-label small">Lectura (pal./min)</label>
                                    <input id="counter-reading" v-model.number="readingSpeed" type="number" min="50" max="1000" class="form-control form-control-sm" />
                                </div>
                                <div class="col-6">
                                    <label for="counter-speaking" class="form-label small">Voz (pal./min)</label>
                                    <input id="counter-speaking" v-model.number="speakingSpeed" type="number" min="50" max="400" class="form-control form-control-sm" />
                                </div>
                                <div class="col-12">
                                    <label for="counter-goal" class="form-label small">Objetivo de palabras</label>
                                    <input id="counter-goal" v-model="goal" type="number" min="1" class="form-control form-control-sm" placeholder="Ej.: 800" />
                                </div>
                            </div>
                            <template v-if="goalPercent">
                                <div class="progress mt-2" style="height: 8px" aria-hidden="true"><div class="progress-bar" :class="{ 'bg-success': goalPercent === 100 }" :style="{ width: `${goalPercent}%` }"></div></div>
                                <p class="small text-muted mb-0 mt-1">{{ goalPercent === 100 ? 'Objetivo cumplido' : `Faltan ${number(goal - stats.words)} palabras` }}</p>
                            </template>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
