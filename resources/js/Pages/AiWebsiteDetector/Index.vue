<script setup>
import { computed, ref } from 'vue';
import { copyText } from '@/lib/files';
import { textStats } from '@/lib/textStats';
import { aiSigns } from '@/lib/textStyle';
import UrlAnalyzer from '@/Components/UrlAnalyzer.vue';
import Panel from '@/Components/Panel.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const result = ref(null);
const feedback = ref('');
const verdicts = {
    evidence: ['Hay pruebas de un generador con IA', 'danger', 'El código conserva la marca de una herramienta que crea páginas a partir de instrucciones.'],
    possible: ['Usa un constructor que ofrece IA', 'warning', 'La herramienta permite generar páginas con IA, pero también diseñarlas a mano. No se puede saber cuál fue el caso.'],
    none: ['No encontramos marcas de IA', 'success', 'No demuestra que se hiciera sin IA: quien usa asistentes para programar no suele dejar rastro en el código.'],
    unknown: ['No se pudo comprobar el código', 'secondary', 'El sitio bloqueó la lectura directa y solo pudimos revisar el texto.'],
};
const verdict = computed(() => verdicts[result.value.verdict]);
const stats = computed(() => textStats(result.value.text));
const signs = computed(() => aiSigns(result.value.text));
const textSigns = computed(() => [...signs.value.strong, ...(signs.value.enough ? signs.value.weak : [])]);
const technologies = computed(() => {
    const groups = new Map();
    for (const { group, name } of result.value.technologies) groups.set(group, [...(groups.get(group) || []), name]);
    return [...groups];
});
const report = computed(() =>
    [
        `Análisis de ${result.value.final_url}`,
        `Resultado: ${verdict.value[0]}`,
        ...result.value.builder_matches.map((builder) => `- ${builder.name}: ${builder.markers.join('; ')}`),
        ...result.value.meta_signals.map((signal) => `- ${signal.label}: ${signal.value}`),
        ...technologies.value.map(([group, names]) => `${group}: ${names.join(', ')}`),
        `Indicios en el texto: ${textSigns.value.length ? textSigns.value.join('; ') : 'ninguno'}`,
    ].join('\n')
);
async function copy() {
    feedback.value = (await copyText(report.value)) ? 'Resultado copiado' : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2000);
}
</script>

<template>
    <UrlAnalyzer v-model="result" endpoint="/api/tools/ai-website-detector" action="Analizar página" result-title="Qué encontramos" icon="robot" :promises="['Si el código conserva marcas de un generador con IA', 'Qué tecnologías usa la página', 'Si la redacción muestra rasgos típicos de la IA']">
        <template #summary>
            <p class="text-muted mb-2 text-break">{{ result.domain }}</p>
            <div class="verdict" :class="`verdict-${verdict[1]}`"><p class="verdict-title">{{ verdict[0] }}</p><p class="mb-0">{{ verdict[2] }}</p></div>
            <template v-if="result.builder_matches.length || result.meta_signals.length">
                                            <h3 class="h6 fw-bold mt-3">Pruebas encontradas</h3>
                                            <ul class="mb-0 ps-3">
                                                <li v-for="builder in result.builder_matches" :key="builder.name" class="mb-1"><strong>{{ builder.name }}</strong> <span class="small text-muted">({{ builder.kind === 'ai' ? 'genera páginas con IA' : 'constructor con IA opcional' }})</span><div v-for="marker in builder.markers" :key="marker" class="small text-break">{{ marker }}</div></li>
                                                <li v-for="signal in result.meta_signals" :key="signal.value"><strong>{{ signal.label }}</strong><div class="small text-break">{{ signal.value }}</div></li>
                                            </ul>
                                        </template>
            <button type="button" class="btn btn-outline-primary w-100 mt-3" @click="copy">Copiar resultado</button>
            <p class="small text-success mb-0 mt-1" role="status">{{ feedback }}</p>
        </template>
        <template #details>
            <div class="row g-4">
                <div class="col-lg-4"><Panel title="Tecnologías detectadas"><div v-for="[group, names] in technologies" :key="group" class="mb-2"><div class="small text-muted">{{ group }}</div><span v-for="name in names" :key="name" class="badge bg-light text-dark border me-1">{{ name }}</span></div>
                    <p v-if="!technologies.length" class="small text-muted mb-0">No reconocimos ninguna tecnología habitual.</p>
                    <p v-if="result.generator" class="small mb-0 mt-2 text-break">Etiqueta generator: {{ result.generator }}</p></Panel></div>
                <div class="col-lg-4"><Panel title="Indicios en la redacción"><ul v-if="textSigns.length" class="small ps-3"><li v-for="sign in textSigns" :key="sign">{{ sign }}</li></ul>
                    <p v-else class="small">{{ signs.enough ? 'El texto no muestra los rasgos más comunes.' : 'Hay muy poco texto para valorarlo.' }}</p>
                    <p class="small text-muted mb-0">{{ stats.words.toLocaleString('es') }} palabras leídas. Estos rasgos orientan, pero no prueban quién escribió el texto y no cambian el resultado.</p></Panel></div>
                <div class="col-lg-4"><Panel title="Texto leído"><div v-if="result.text" class="tool-output small" style="max-height: 16rem" tabindex="0" role="region" aria-label="Texto de la página">{{ result.text.slice(0, 3000) }}{{ result.text.length > 3000 ? '…' : '' }}</div>
                    <p v-else class="small text-muted mb-0">El HTML no contiene texto: la página lo crea con JavaScript.</p></Panel></div>
            </div>
        </template>
    </UrlAnalyzer>
</template>

<style scoped>
.verdict { padding: 0.9rem 1rem; background: #eef2f3; border-radius: 0.7rem; }
.verdict-danger { background: #ffe1de; }
.verdict-warning { background: #fff0c2; }
.verdict-success { background: #d9f3e4; }
.verdict-title { margin-bottom: 0.25rem; font-size: 1.25rem; font-weight: 800; line-height: 1.25; }
</style>
