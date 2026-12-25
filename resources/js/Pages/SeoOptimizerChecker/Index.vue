<script setup>
import { computed, ref } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import Segmented from '@/Components/Segmented.vue';
import UrlAnalyzer from '@/Components/UrlAnalyzer.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const result = ref(null);
const keyword = ref('');
const preview = ref('google');
const filter = ref('all');
const brokenImage = ref('');
const feedback = ref('');

const states = { fail: ['Corregir', 'text-bg-danger'], warn: ['Mejorar', 'text-bg-warning'], ok: ['Bien', 'text-bg-success'], info: ['Dato', 'bg-light text-dark border'], skip: ['Sin comprobar', 'bg-light text-dark border'] };
const checks = computed(() => result.value?.checks || []);
const count = (status) => checks.value.filter((check) => check.status === status).length;
const pending = computed(() => checks.value.filter((check) => ['fail', 'warn'].includes(check.status)).sort((a, b) => b.weight * (b.status === 'fail' ? 2 : 1) - a.weight * (a.status === 'fail' ? 2 : 1)));
const groups = computed(() => {
    const list = new Map();
    for (const check of checks.value) {
        if (filter.value === 'pending' && !['fail', 'warn'].includes(check.status)) continue;
        if (!list.has(check.group)) list.set(check.group, []);
        list.get(check.group).push(check);
    }
    return [...list];
});
const tone = computed(() => (result.value?.score >= 85 ? 'success' : result.value?.score >= 60 ? 'warning' : 'danger'));

const cut = (text, limit) => (text.length > limit ? `${text.slice(0, limit).replace(/\s+\S*$/, '')} …` : text);
const address = computed(() => {
    try {
        const url = new URL(result.value.canonical || result.value.final_url);
        return { host: url.host, trail: [url.host, ...decodeURIComponent(url.pathname).split('/').filter(Boolean)].join(' › ') };
    } catch {
        return { host: 'tusitio.com', trail: 'tusitio.com' };
    }
});
const social = computed(() => {
    const { og, twitter, title, description } = result.value;
    return { title: og.title || twitter.title || title || address.value.host, description: og.description || twitter.description || description, image: og.image || (/^https?:/.test(twitter.image) ? twitter.image : '') };
});
const metrics = computed(() => {
    const { word_count: words, images, links, html_bytes: bytes, response_ms: time, headings } = result.value;
    return [
        ['Palabras', words.toLocaleString('es')],
        ['Encabezados', headings.length],
        ['Imágenes', images.total],
        ['Enlaces internos', links.internal],
        ['Enlaces externos', links.external],
        ['Peso del HTML', bytes === null ? '—' : `${(bytes / 1024).toLocaleString('es', { maximumFractionDigits: 0 })} KB`],
        ...(time === null ? [] : [['Respuesta', `${time.toLocaleString('es')} ms`]]),
    ];
});

const report = computed(() => {
    if (!result.value) return '';
    const lines = [`# Informe SEO de ${result.value.final_url || 'HTML pegado'}`, '', `Puntaje: ${result.value.score}/100`, ''];
    if (pending.value.length) lines.push('## Por hacer', '', ...pending.value.map((check, index) => `${index + 1}. **${check.label}**: ${check.detail}. ${check.advice}`), '');
    const all = new Map();
    for (const check of checks.value) all.set(check.group, [...(all.get(check.group) || []), check]);
    for (const [group, list] of all) lines.push(`## ${group}`, '', ...list.map((check) => `- [${states[check.status][0]}] ${check.label}: ${check.detail}`), '');
    return lines.join('\n');
});
async function copy() {
    feedback.value = (await copyText(report.value)) ? 'Informe copiado' : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 2000);
}
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <UrlAnalyzer v-model="result" endpoint="/api/tools/seo-analyzer" action="Analizar SEO" allow-html :extra="{ keyword }">
                <label for="seo-keyword" class="form-label fw-semibold mt-3">Palabra clave (opcional)</label>
                <input id="seo-keyword" v-model="keyword" type="text" maxlength="100" class="form-control" placeholder="Ej.: diseño de páginas web" />
            </UrlAnalyzer>

            <div v-if="result" class="row g-4 mt-0">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <div class="d-flex flex-wrap align-items-center gap-3">
                                <div class="score" :class="`text-bg-${tone}`"><span class="fs-3 fw-bold">{{ result.score }}</span></div>
                                <div class="flex-grow-1" style="min-width: 12rem"><h2 class="h5 fw-bold mb-1 text-break">{{ result.domain || 'HTML pegado' }}</h2><p class="small text-muted mb-0">{{ count('fail') }} por corregir · {{ count('warn') }} por mejorar · {{ count('ok') }} correctos</p></div>
                                <div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline-primary" @click="copy">Copiar informe</button><button type="button" class="btn btn-sm btn-outline-primary" @click="downloadText(report, `seo-${result.domain || 'pagina'}.md`, 'text/markdown')">Descargar</button></div>
                            </div>
                            <p class="small text-success mb-0" role="status">{{ feedback }}</p>
                            <div class="metric-grid mt-3"><div v-for="[label, value] in metrics" :key="label" class="metric"><div class="metric-value">{{ value }}</div><div class="metric-label">{{ label }}</div></div></div>
                            <p class="small text-muted mb-0 mt-3">El puntaje resume estas revisiones; no es una nota de Google ni predice posiciones.</p>
                        </div>
                    </div>

                    <div v-if="pending.length" class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Empieza por aquí</h2>
                            <ol class="mb-0 ps-3"><li v-for="check in pending.slice(0, 5)" :key="check.label" class="mb-2"><strong>{{ check.label }}.</strong> {{ check.advice }}</li></ol>
                        </div>
                    </div>

                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><h2 class="h6 fw-bold mb-0">Todas las revisiones</h2><div><Segmented v-model="filter" label="Mostrar" :options="[['all', 'Todas'], ['pending', 'Pendientes']]" /></div></div>
                            <section v-for="[group, list] in groups" :key="group" class="mb-3">
                                <h3 class="small fw-bold text-uppercase text-muted mb-1">{{ group }}</h3>
                                <div v-for="check in list" :key="check.label" class="d-flex justify-content-between gap-3 border-top py-2">
                                    <div style="min-width: 0"><div class="fw-semibold small">{{ check.label }}</div><div class="small text-muted text-break">{{ check.detail }}</div><div v-if="check.advice" class="small">{{ check.advice }}</div></div>
                                    <span class="badge align-self-start" :class="states[check.status][1]">{{ states[check.status][0] }}</span>
                                </div>
                            </section>
                            <p v-if="!groups.length" class="small text-muted mb-0">No hay nada pendiente.</p>
                        </div>
                    </div>
                </div>

                <div class="col-lg-5">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Cómo se ve al compartirla</h2>
                            <Segmented v-model="preview" label="Vista previa" :options="[['google', 'Google'], ['social', 'Redes y WhatsApp']]" />
                            <div v-if="preview === 'google'" class="google mt-3">
                                <div class="small text-truncate">{{ address.trail }}</div>
                                <div class="google-title">{{ cut(result.title || 'Sin título', 60) }}</div>
                                <div class="small google-text">{{ result.description ? cut(result.description, 155) : 'Sin meta descripción: Google elegirá un fragmento del texto.' }}</div>
                            </div>
                            <div v-else class="social mt-3">
                                <img v-if="social.image && brokenImage !== social.image" :src="social.image" alt="Imagen que se mostrará al compartir" referrerpolicy="no-referrer" @error="brokenImage = social.image" />
                                <div v-else class="social-empty small">{{ social.image ? 'No se pudo cargar la imagen de og:image' : 'Sin imagen para compartir (og:image)' }}</div>
                                <div class="p-3"><div class="small text-muted">{{ address.host }}</div><div class="fw-bold text-break">{{ cut(social.title, 90) }}</div><div class="small text-muted">{{ cut(social.description || '', 140) }}</div></div>
                            </div>
                            <p class="small text-muted mb-0 mt-2">Es una aproximación: cada servicio puede cortar o cambiar el texto.</p>
                        </div>
                    </div>

                    <div v-if="result.robots_txt" class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">¿Quién puede leer esta página?</h2>
                            <div v-for="bot in [{ agent: 'Googlebot', label: 'Buscador de Google', allowed: result.robots_txt.allows_google }, ...result.robots_txt.ai_bots]" :key="bot.agent" class="d-flex justify-content-between small border-top py-1"><span>{{ bot.label }} <span class="text-muted">({{ bot.agent }})</span></span><strong :class="bot.allowed ? 'text-success' : 'text-danger'">{{ bot.allowed ? 'Sí' : 'No' }}</strong></div>
                            <p class="small text-muted mb-0 mt-2">Según el robots.txt del sitio. Un cortafuegos puede bloquearlos aparte.</p>
                        </div>
                    </div>

                    <div v-if="result.headings.length" class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Encabezados</h2>
                            <div class="scroll small" tabindex="0" role="region" aria-label="Encabezados de la página"><div v-for="(heading, index) in result.headings" :key="index" class="text-break mb-1" :style="{ paddingLeft: `${(heading.level - 1) * 0.9}rem` }"><strong class="text-muted">H{{ heading.level }}</strong> {{ heading.text || '(vacío)' }}</div></div>
                        </div>
                    </div>
                    <div v-if="result.images.samples.length" class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Imágenes sin texto alternativo</h2>
                            <ul class="small mb-0 ps-3"><li v-for="(image, index) in result.images.samples" :key="index" class="text-break">{{ image }}</li></ul>
                            <p v-if="result.images.without_alt > result.images.samples.length" class="small text-muted mb-0 mt-2">Y {{ result.images.without_alt - result.images.samples.length }} más.</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.score { display: grid; place-items: center; width: 4.5rem; height: 4.5rem; border-radius: 50%; }
.google { padding: 1rem; border: 1px solid var(--tb-line); border-radius: 0.6rem; font-family: Arial, sans-serif; }
.google-title { color: #1a0dab; font-size: 1.2rem; line-height: 1.3; margin: 0.2rem 0; overflow-wrap: anywhere; }
.google-text { color: #4d5156; }
.social { border: 1px solid var(--tb-line); border-radius: 0.6rem; overflow: hidden; }
.social img, .social-empty { display: block; width: 100%; aspect-ratio: 1200 / 630; object-fit: cover; }
.social-empty { display: grid; place-items: center; padding: 1rem; background: #eef2f3; text-align: center; }
.scroll { max-height: 22rem; overflow: auto; }
</style>
