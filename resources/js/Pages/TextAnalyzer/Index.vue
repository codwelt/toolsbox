<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { formatDuration, readability, textStats, topPhrases } from '@/lib/textStats';
import { aiSigns, styleReport } from '@/lib/textStyle';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const text = ref(`La escritura clara transmite ideas de forma concisa y directa. Usar párrafos equilibrados y un vocabulario variado ayuda a mantener la atención.

Este analizador mide la facilidad de lectura del texto, señala las oraciones que conviene dividir porque acumulan demasiadas ideas seguidas sin dar un respiro a quien las lee, y además muestra las palabras que se repiten más de la cuenta. Pega aquí tu borrador y corrígelo mientras miras el resultado.`);
const analyzed = ref(text.value);
const fileInput = ref(null);
const feedback = ref('');
let timer;

const number = (value, digits = 0) => value.toLocaleString('es', { maximumFractionDigits: digits });
const stats = computed(() => textStats(analyzed.value));
const reading = computed(() => readability(analyzed.value));
const report = computed(() => styleReport(analyzed.value));
const signs = computed(() => aiSigns(analyzed.value));
const keywords = computed(() => [...topPhrases(analyzed.value, 1, { limit: 6, minimum: 2 }), ...topPhrases(analyzed.value, 2, { limit: 4 })]);
const variety = computed(() => (stats.value.words ? (stats.value.uniqueWords / stats.value.words) * 100 : 0));
const metrics = computed(() => [
    ['Palabras', number(stats.value.words)],
    ['Oraciones', number(stats.value.sentences)],
    ['Palabras por oración', number(stats.value.averageSentence, 1)],
    ['Sílabas por palabra', number(reading.value?.syllablesPerWord || 0, 2)],
    ['Vocabulario distinto', `${number(variety.value)} %`],
    ['Lectura', formatDuration(stats.value.words / 230)],
]);
const levels = {
    none: ['Sin indicios', 'success'],
    low: ['Un indicio leve', 'secondary'],
    medium: ['Varios indicios leves', 'warning'],
    high: ['Indicios claros', 'danger'],
};

const summary = computed(() =>
    [
        'Informe del texto',
        ...metrics.value.map(([label, value]) => `${label}: ${value}`),
        reading.value && `Facilidad de lectura (INFLESZ): ${number(reading.value.score, 1)} – ${reading.value.label}`,
        reading.value && `Índice Fernández Huerta: ${number(reading.value.fernandezHuerta, 1)}`,
        '',
        'Mejoras sugeridas',
        ...(report.value.issues.length ? report.value.issues.map((issue) => `- ${issue.title}. ${issue.advice}`) : ['- Sin observaciones']),
        '',
        `Indicios de redacción automática: ${levels[signs.value.level][0]}`,
        ...[...signs.value.strong, ...signs.value.weak].map((sign) => `- ${sign}`),
    ]
        .filter((line) => line !== null && line !== false)
        .join('\n')
);

function notify(message) {
    feedback.value = message;
    setTimeout(() => (feedback.value = ''), 2500);
}
async function openFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return notify('El archivo supera los 2 MB');
    text.value = await file.text();
}
watch(text, (value) => {
    clearTimeout(timer);
    timer = setTimeout(() => (analyzed.value = value), value.length > 10000 ? 500 : 150);
});
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <label for="analyzer-text" class="form-label fw-bold">Tu texto</label>
                            <textarea id="analyzer-text" v-model="text" class="form-control" rows="12" placeholder="Escribe o pega tu texto aquí..."></textarea>
                            <div class="d-flex flex-wrap gap-2 mt-3">
                                <button type="button" class="btn btn-primary btn-sm" :disabled="!text" @click="copyText(summary).then((ok) => notify(ok ? 'Informe copiado' : 'No se pudo copiar'))">Copiar informe</button>
                                <button type="button" class="btn btn-outline-primary btn-sm" :disabled="!text" @click="downloadText(summary, 'informe-texto.txt')">Descargar informe</button>
                                <button type="button" class="btn btn-outline-primary btn-sm" @click="fileInput.click()">Abrir archivo</button>
                                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!text" @click="text = ''">Vaciar</button>
                                <input ref="fileInput" type="file" class="d-none" accept=".txt,.md,text/*" aria-label="Abrir archivo de texto" data-share-skip @change="openFile" />
                                <span class="small text-success align-self-center" role="status">{{ feedback }}</span>
                            </div>
                        </div>
                    </div>

                    <div v-if="report.sentences.length" class="card shadow-sm border-0 mt-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-1">Oraciones largas en el texto</h2>
                            <p class="small text-muted mb-3"><span class="long">26 a 35 palabras</span> <span class="very-long">más de 35 palabras</span></p>
                            <div class="tool-output" tabindex="0" role="region" aria-label="Texto con las oraciones largas marcadas"><template v-for="(item, index) in report.sentences" :key="index"><component :is="item.level === 'ok' ? 'span' : 'mark'" :class="item.level" :title="`${item.words} palabras`">{{ item.sentence }}</component>{{ ' ' }}</template></div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-5">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Facilidad de lectura</h2>
                            <template v-if="reading">
                                <div class="d-flex align-items-baseline gap-2">
                                    <span class="display-6 fw-bold">{{ number(reading.score) }}</span><span class="text-muted">de 100</span>
                                    <span class="badge ms-auto" :class="`text-bg-${reading.tone}`">{{ reading.label }}</span>
                                </div>
                                <div class="progress my-2" style="height: 8px" aria-hidden="true"><div class="progress-bar" :class="`bg-${reading.tone}`" :style="{ width: `${reading.score}%` }"></div></div>
                                <p class="small text-muted mb-0">Nivel comparable: {{ reading.audience }}. Escala INFLESZ, pensada para español. Índice Fernández Huerta: {{ number(reading.fernandezHuerta, 1) }}.</p>
                            </template>
                            <p v-else class="small text-muted mb-0">Escribe al menos una oración.</p>
                            <div class="metric-grid mt-3">
                                <div v-for="[label, value] in metrics" :key="label" class="metric"><div class="metric-value">{{ value }}</div><div class="metric-label">{{ label }}</div></div>
                            </div>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Mejoras sugeridas</h2>
                            <ul v-if="report.issues.length" class="list-unstyled small mb-0">
                                <li v-for="issue in report.issues" :key="issue.title" class="issue mb-2" :class="`issue-${issue.tone}`"><strong class="d-block text-break">{{ issue.title }}</strong><span class="text-muted">{{ issue.advice }}</span></li>
                            </ul>
                            <p v-else class="small text-muted mb-0">{{ stats.words ? 'No encontramos nada que corregir en el estilo.' : 'Aquí aparecerán las sugerencias.' }}</p>
                            <template v-if="keywords.length">
                                <h3 class="h6 fw-bold mt-3 mb-2">Palabras y frases clave</h3>
                                <div class="d-flex flex-wrap gap-1"><span v-for="item in keywords" :key="item.phrase" class="badge bg-light text-dark border">{{ item.phrase }} · {{ item.count }}</span></div>
                            </template>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <h2 class="h6 fw-bold mb-0">¿Parece escrito con IA?</h2>
                                <span v-if="signs.enough || signs.level === 'high'" class="badge" :class="`text-bg-${levels[signs.level][1]}`">{{ levels[signs.level][0] }}</span>
                            </div>
                            <ul v-if="signs.strong.length || (signs.enough && signs.weak.length)" class="small mb-2 ps-3"><li v-for="sign in [...signs.strong, ...signs.weak]" :key="sign">{{ sign }}</li></ul>
                            <p v-else-if="!signs.enough" class="small mb-2">Hacen falta al menos 80 palabras para buscar indicios.</p>
                            <p class="small text-muted mb-0">Son indicios, no una prueba: una persona puede escribir así y una IA puede evitarlo. No lo uses para acusar a nadie.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
mark { padding: 0 0.1em; border-radius: 0.2em; }
.long { background: #fff0c2; color: inherit; }
.very-long { background: #ffd5d2; color: inherit; }
p > .long, p > .very-long { padding: 0.1em 0.5em; border-radius: 0.3em; }
.issue { padding: 0.5rem 0.75rem; border-left: 3px solid #0dcaf0; background: #f8fafa; border-radius: 0 0.4rem 0.4rem 0; }
.issue-warning { border-color: #ffc107; }
.issue-danger { border-color: #dc3545; }
</style>
