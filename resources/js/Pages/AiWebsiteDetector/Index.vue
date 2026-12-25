<script setup>
import { computed, ref } from 'vue';
import { copyText } from '@/lib/files';
import { textStats } from '@/lib/textStats';
import { aiSigns } from '@/lib/textStyle';
import UrlAnalyzer from '@/Components/UrlAnalyzer.vue';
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
    <div class="tool-page">
        <div class="container py-4">
            <UrlAnalyzer v-model="result" endpoint="/api/tools/ai-website-detector" action="Analizar página" />

            <div v-if="result" class="row g-4 mt-0">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <p class="small text-muted mb-1 text-break">{{ result.domain }}</p>
                            <div class="verdict" :class="`border-${verdict[1]}`"><h2 class="h5 fw-bold mb-1">{{ verdict[0] }}</h2><p class="mb-0">{{ verdict[2] }}</p></div>
                            <template v-if="result.builder_matches.length || result.meta_signals.length">
                                <h3 class="h6 fw-bold mt-3">Pruebas encontradas</h3>
                                <ul class="mb-0 ps-3">
                                    <li v-for="builder in result.builder_matches" :key="builder.name" class="mb-1"><strong>{{ builder.name }}</strong> <span class="small text-muted">({{ builder.kind === 'ai' ? 'genera páginas con IA' : 'constructor con IA opcional' }})</span><div v-for="marker in builder.markers" :key="marker" class="small text-break">{{ marker }}</div></li>
                                    <li v-for="signal in result.meta_signals" :key="signal.value"><strong>{{ signal.label }}</strong><div class="small text-break">{{ signal.value }}</div></li>
                                </ul>
                            </template>
                            <button type="button" class="btn btn-sm btn-outline-primary mt-3" @click="copy">Copiar resultado</button> <span class="small text-success" role="status">{{ feedback }}</span>
                        </div>
                    </div>
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Texto leído</h2>
                            <div v-if="result.text" class="tool-output small" style="max-height: 16rem" tabindex="0" role="region" aria-label="Texto de la página">{{ result.text.slice(0, 3000) }}{{ result.text.length > 3000 ? '…' : '' }}</div>
                            <p v-else class="small text-muted mb-0">El HTML no contiene texto: la página lo crea con JavaScript.</p>
                        </div>
                    </div>
                </div>
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Tecnologías detectadas</h2>
                            <div v-for="[group, names] in technologies" :key="group" class="mb-2"><div class="small text-muted">{{ group }}</div><span v-for="name in names" :key="name" class="badge bg-light text-dark border me-1">{{ name }}</span></div>
                            <p v-if="!technologies.length" class="small text-muted mb-0">No reconocimos ninguna tecnología habitual.</p>
                            <p v-if="result.generator" class="small mb-0 mt-2 text-break">Etiqueta generator: {{ result.generator }}</p>
                        </div>
                    </div>
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Indicios en la redacción</h2>
                            <ul v-if="textSigns.length" class="small ps-3"><li v-for="sign in textSigns" :key="sign">{{ sign }}</li></ul>
                            <p v-else class="small">{{ signs.enough ? 'El texto no muestra los rasgos más comunes.' : 'Hay muy poco texto para valorarlo.' }}</p>
                            <p class="small text-muted mb-0">{{ stats.words.toLocaleString('es') }} palabras leídas. Estos rasgos orientan, pero no prueban quién escribió el texto y no cambian el resultado.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.verdict { padding: 0.75rem 1rem; border-left: 4px solid !important; background: #f8fafa; border-radius: 0 0.6rem 0.6rem 0; }
</style>
