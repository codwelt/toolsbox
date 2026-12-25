<script setup>
import { computed, ref } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import UrlAnalyzer from '@/Components/UrlAnalyzer.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const result = ref(null);
const onlyContent = ref(false);
const onlyIssues = ref(false);
const feedback = ref('');
const areas = { nav: 'Menú', header: 'Cabecera', footer: 'Pie', aside: 'Lateral' };

const visible = computed(() => (result.value?.headings || []).filter((heading) => (!onlyContent.value || heading.area === 'content') && (!onlyIssues.value || heading.issues.length)));
const withIssues = computed(() => (result.value?.headings || []).filter((heading) => heading.issues.length).length);
const tone = computed(() => (result.value?.score >= 85 ? 'success' : result.value?.score >= 60 ? 'warning' : 'danger'));
const advice = computed(() => (result.value?.checks || []).filter((check) => !check.ok));

const text = (heading) => heading.text || '(vacío)';
const outline = computed(() => visible.value.map((heading) => `${'  '.repeat(heading.level - 1)}H${heading.level} ${text(heading)}`).join('\n'));
const markdown = computed(() => visible.value.map((heading) => `${'#'.repeat(heading.level)} ${text(heading)}`).join('\n\n'));
function csv() {
    const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;
    const rows = visible.value.map((heading) => [heading.position, `H${heading.level}`, heading.text, areas[heading.area] || 'Contenido', heading.issues.join('; ')].map(cell).join(','));
    downloadText(`\ufeff${['orden,nivel,texto,zona,avisos', ...rows].join('\r\n')}`, 'encabezados.csv', 'text/csv');
}
async function copy(value) {
    feedback.value = (await copyText(value)) ? 'Copiado' : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2000);
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <UrlAnalyzer v-model="result" endpoint="/api/tools/seo-heading-structure" action="Analizar encabezados" allow-html />

            <div v-if="result" class="row g-4 mt-0">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-1">Esquema de la página</h2>
                            <p v-if="result.title" class="small text-muted mb-3 text-break">Título en Google: {{ result.title }}</p>
                            <template v-if="result.headings.length">
                                <div class="d-flex flex-wrap gap-3 mb-3">
                                    <div class="form-check mb-0"><input id="headings-content" v-model="onlyContent" class="form-check-input" type="checkbox" /><label for="headings-content" class="form-check-label small">Ocultar menú, cabecera y pie</label></div>
                                    <div class="form-check mb-0"><input id="headings-issues" v-model="onlyIssues" class="form-check-input" type="checkbox" /><label for="headings-issues" class="form-check-label small">Solo con avisos ({{ withIssues }})</label></div>
                                </div>
                                <ol class="outline">
                                    <li v-for="heading in visible" :key="heading.position" :class="{ problem: heading.issues.length }" :style="{ marginLeft: `calc(${heading.level - 1} * clamp(0.5rem, 2vw, 1.25rem))` }">
                                        <span class="level">H{{ heading.level }}</span>
                                        <div style="min-width: 0"><span class="text-break" :class="{ 'text-muted': !heading.text }">{{ text(heading) }}</span> <span v-if="heading.from_image" class="badge bg-light text-dark border">alt de una imagen</span> <span v-if="areas[heading.area]" class="badge bg-light text-dark border">{{ areas[heading.area] }}</span><div v-for="issue in heading.issues" :key="issue" class="small issue">{{ issue }}</div></div>
                                    </li>
                                </ol>
                                <p v-if="!visible.length" class="small text-muted">Ningún encabezado cumple los filtros.</p>
                                <div class="d-flex flex-wrap gap-2 mt-3">
                                    <button type="button" class="btn btn-sm btn-primary" :disabled="!visible.length" @click="copy(outline)">Copiar esquema</button>
                                    <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!visible.length" @click="copy(markdown)">Copiar Markdown</button>
                                    <button type="button" class="btn btn-sm btn-outline-primary" :disabled="!visible.length" @click="csv">Descargar CSV</button>
                                    <span class="small text-success align-self-center" role="status">{{ feedback }}</span>
                                </div>
                            </template>
                            <p v-else class="mb-0">No hay encabezados H1 a H6 en el HTML. Si los ves en el navegador, la página los crea con JavaScript.</p>
                        </div>
                    </div>
                </div>
                <div class="col-lg-5">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <div class="d-flex justify-content-between align-items-center mb-3"><h2 class="h6 fw-bold mb-0 text-break">{{ result.domain || 'HTML pegado' }}</h2><span class="badge fs-6" :class="`text-bg-${tone}`">{{ result.score }}/100</span></div>
                            <div class="counts"><div v-for="level in 6" :key="level" class="metric text-center"><div class="metric-value">{{ result.counts[`h${level}`] }}</div><div class="metric-label">H{{ level }}</div></div></div>
                        </div>
                    </div>
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Revisión</h2>
                            <div v-for="check in result.checks" :key="check.label" class="d-flex justify-content-between gap-3 border-top py-2">
                                <div><div class="fw-semibold small">{{ check.label }}</div><div class="small text-muted">{{ check.detail }}</div><div v-if="check.advice" class="small">{{ check.advice }}</div></div>
                                <span class="badge align-self-start" :class="check.ok ? 'text-bg-success' : 'text-bg-warning'">{{ check.ok ? 'Bien' : 'Mejorar' }}</span>
                            </div>
                            <p v-if="!advice.length" class="small mb-0 mt-2">La estructura está bien ordenada.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.outline { max-height: 40rem; overflow: auto; padding: 0; margin: 0; list-style: none; }
.outline li { display: flex; gap: 0.6rem; padding: 0.35rem 0.5rem; border-left: 3px solid var(--tb-line); margin-bottom: 0.25rem; }
.outline li.problem { border-color: #ffc107; background: #fffaf0; }
.level { flex: none; font-weight: 700; color: #5b6670; }
.issue { color: #7a4b00; }
.counts { display: grid; grid-template-columns: repeat(6, 1fr); gap: 0.35rem; }
.counts .metric { padding: 0.5rem 0.2rem; }
</style>
