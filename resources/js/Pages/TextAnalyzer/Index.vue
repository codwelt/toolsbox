<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { formatDuration, readability, textStats, topPhrases } from '@/lib/textStats';
import { aiSigns, styleReport } from '@/lib/textStyle';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import EmptyState from '@/Components/EmptyState.vue';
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
    <ToolGrid sample :steps="[['Pega tu texto', !!stats.words], ['Mira qué mejorar', !!stats.words]]" :ready="!!stats.words">
        <Panel :step="1" title="Pega tu texto" hint="Lo revisamos mientras escribes, sin enviarlo a ningún lado.">
            <template #actions>
                <button type="button" class="btn btn-outline-primary btn-sm" @click="fileInput.click()">Abrir archivo</button>
                <button type="button" class="btn btn-outline-secondary btn-sm" :disabled="!text" @click="text = ''">Vaciar</button>
            </template>
            <label for="analyzer-text" class="visually-hidden">Tu texto</label>
            <textarea id="analyzer-text" v-model="text" class="form-control" rows="11" placeholder="Escribe o pega tu texto aquí..."></textarea>
            <input ref="fileInput" type="file" class="d-none" accept=".txt,.md,text/*" aria-label="Abrir archivo de texto" data-share-skip @change="openFile" />
        </Panel>
        <Panel title="Mejoras sugeridas" hint="Empieza por la primera."><ul v-if="report.issues.length" class="list-unstyled small mb-0">
                <li v-for="issue in report.issues" :key="issue.title" class="issue mb-2" :class="`issue-${issue.tone}`"><strong class="d-block text-break">{{ issue.title }}</strong><span class="text-muted">{{ issue.advice }}</span></li>
            </ul>
            <p v-else class="small text-muted mb-0">{{ stats.words ? 'No encontramos nada que corregir en el estilo.' : 'Aquí aparecerán las sugerencias.' }}</p>
            <template v-if="keywords.length">
                <h3 class="h6 fw-bold mt-3 mb-2">Palabras y frases clave</h3>
                <div class="d-flex flex-wrap gap-1"><span v-for="item in keywords" :key="item.phrase" class="badge bg-light text-dark border">{{ item.phrase }} · {{ item.count }}</span></div>
            </template></Panel>
        <Panel v-if="report.sentences.length" title="Oraciones largas en el texto" hint="Divide las marcadas en dos o tres más cortas."><p class="small text-muted mb-3"><span class="long">26 a 35 palabras</span> <span class="very-long">más de 35 palabras</span></p>
            <div class="tool-output" tabindex="0" role="region" aria-label="Texto con las oraciones largas marcadas"><template v-for="(item, index) in report.sentences" :key="index"><component :is="item.level === 'ok' ? 'span' : 'mark'" :class="item.level" :title="`${item.words} palabras`">{{ item.sentence }}</component>{{ ' ' }}</template></div></Panel>
        <template #result>
            <Panel :step="2" result title="¿Es fácil de leer?">
                <template v-if="reading">
                    <ResultHero label="Facilidad de lectura" :value="`${number(reading.score)} de 100`" :note="`${reading.label}. Nivel comparable: ${reading.audience}`" />
                    <div class="progress my-3" style="height: 10px" aria-hidden="true"><div class="progress-bar" :class="`bg-${reading.tone}`" :style="{ width: `${reading.score}%` }"></div></div>
                </template>
                <EmptyState v-else icon="graph-up" title="Aquí verás la nota de tu texto" text="Escribe al menos una oración." />
                <div class="metric-grid">
                    <div v-for="[label, value] in metrics" :key="label" class="metric"><div class="metric-value">{{ value }}</div><div class="metric-label">{{ label }}</div></div>
                </div>
                <div class="d-flex flex-wrap gap-2 mt-3">
                    <button type="button" class="btn btn-primary flex-fill" :disabled="!text" @click="copyText(summary).then((ok) => notify(ok ? 'Informe copiado' : 'No se pudo copiar'))">Copiar informe</button>
                    <button type="button" class="btn btn-outline-primary flex-fill" :disabled="!text" @click="downloadText(summary, 'informe-texto.txt')">Descargar informe</button>
                </div>
                <p class="small text-success mb-0 mt-1" role="status">{{ feedback }}</p>
                <p v-if="reading" class="small text-muted mb-0 mt-2">Escala INFLESZ, pensada para español. Índice Fernández Huerta: {{ number(reading.fernandezHuerta, 1) }}.</p>
            </Panel>
            <Panel title="¿Parece escrito con IA?">
                <template #actions><span v-if="signs.enough || signs.level === 'high'" class="badge fs-6" :class="`text-bg-${levels[signs.level][1]}`">{{ levels[signs.level][0] }}</span></template>
                <ul v-if="signs.strong.length || (signs.enough && signs.weak.length)" class="small mb-2 ps-3"><li v-for="sign in [...signs.strong, ...signs.weak]" :key="sign">{{ sign }}</li></ul>
                                            <p v-else-if="!signs.enough" class="small mb-2">Hacen falta al menos 80 palabras para buscar indicios.</p>
                                            <p class="small text-muted mb-0">Son indicios, no una prueba: una persona puede escribir así y una IA puede evitarlo. No lo uses para acusar a nadie.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
mark { padding: 0 0.1em; border-radius: 0.2em; }
.long { background: #fff0c2; color: inherit; }
.very-long { background: #ffd5d2; color: inherit; }
p > .long, p > .very-long { padding: 0.1em 0.5em; border-radius: 0.3em; }
.issue { padding: 0.65rem 0.85rem; background: #e6f4f8; border-radius: 0.6rem; }
.issue-warning { background: #fff3cf; }
.issue-danger { background: #ffe1de; }
</style>
