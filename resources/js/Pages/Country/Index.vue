<script setup>
import { Link } from '@inertiajs/vue3';
import AdSlot from '@/Components/AdSlot.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ country: { type: Object, required: true } });

const formatDate = (date) => new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
</script>

<template>
    <div>
        <header class="hero">
            <div class="container">
                <nav aria-label="Ruta de navegación" class="path"><Link href="/">ToolsBox</Link><span aria-hidden="true">/</span><span aria-current="page">{{ country.name }}</span></nav>
                <h1>{{ country.h1 }}</h1>
                <p>{{ country.summary }}</p>
            </div>
        </header>
        <section class="tools">
            <div class="container">
                <section v-for="section in country.sections" :key="section.label" class="group">
                    <h2>{{ section.label }}</h2>
                    <ul class="cards">
                        <li v-for="tool in section.items" :key="tool.key">
                            <Link :href="tool.path"><ToolIcon :name="tool.icon" class="icon" /><span><strong>{{ tool.name }}</strong><small>{{ tool.description }}</small></span></Link>
                        </li>
                    </ul>
                </section>
            </div>
        </section>
        <AdSlot :key="country.code" name="content" />
        <section class="info">
            <div class="container info-grid">
                <div>
                    <h2>Valores de {{ country.name }} que usamos</h2>
                    <div class="table-responsive" tabindex="0" role="region" :aria-label="`Valores de ${country.name}`">
                        <table class="table">
                            <thead><tr><th scope="col">Dato</th><th scope="col" class="text-end">2026</th><th scope="col" class="text-end">2027</th></tr></thead>
                            <tbody><tr v-for="[label, before, now] in country.figures" :key="label"><th scope="row">{{ label }}</th><td class="text-end">{{ before }}</td><td class="text-end">{{ now }}</td></tr></tbody>
                        </table>
                    </div>
                    <p class="small text-muted">{{ country.figures_note }} Actualizado el <time :datetime="country.updated_at">{{ formatDate(country.updated_at) }}</time>.</p>
                    <p class="small mb-0">Fuentes: <template v-for="([label, url], index) in country.sources" :key="label">{{ index ? ', ' : '' }}<a v-if="url" :href="url" target="_blank" rel="noopener">{{ label }}</a><template v-else>{{ label }}</template></template>.</p>
                </div>
                <div>
                    <h2>Preguntas frecuentes</h2>
                    <div v-for="item in country.faq" :key="item.question" class="question"><h3>{{ item.question }}</h3><p>{{ item.answer }}</p></div>
                </div>
            </div>
        </section>
        <section class="tools">
            <div class="container">
                <h2>También te sirven en {{ country.name }}</h2>
                <ul class="cards">
                    <li v-for="tool in country.general" :key="tool.key">
                        <Link :href="tool.path"><ToolIcon :name="tool.icon" class="icon" /><span><strong>{{ tool.name }}</strong><small>{{ tool.description }}</small></span></Link>
                    </li>
                </ul>
                <p class="others"><Link href="/">Ver todas las herramientas</Link><Link v-for="other in country.others" :key="other.path" :href="other.path">Herramientas para {{ other.name }}</Link></p>
            </div>
        </section>
    </div>
</template>

<style scoped>
.hero { background: var(--tb-teal); color: #fff; padding: 1rem 0 clamp(1.5rem, 4vw, 2.75rem); }
.path { display: flex; gap: 0.5rem; margin-bottom: 0.9rem; font-size: 0.875rem; color: var(--tb-mint); }
.path a { color: #fff; }
h1 { font-size: clamp(1.7rem, 1.2rem + 2.2vw, 2.7rem); font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; text-wrap: balance; }
.hero p { max-width: 68ch; margin: 0; font-size: 1.1rem; color: #dceef0; }
.tools { background: var(--tb-ground); padding: clamp(1.75rem, 4vw, 3rem) 0; }
.group + .group { margin-top: 2.25rem; }
h2 { font-size: 1.4rem; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 1rem; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); gap: 0.75rem; margin: 0; padding: 0; list-style: none; }
.cards a { display: flex; gap: 1rem; height: 100%; padding: 1.1rem; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.9rem; color: inherit; text-decoration: none; }
.cards a:hover { border-color: var(--bs-primary); background: #f8fdfd; }
.cards strong { display: block; margin-bottom: 0.2rem; }
.cards small { font-size: 0.9rem; color: var(--bs-secondary-color); }
.icon { align-self: start; padding: 0.65rem; font-size: 1.35rem; color: var(--bs-primary); background: #dff1f1; border-radius: 0.7rem; }
.info { background: #fff; padding: clamp(2rem, 5vw, 4rem) 0; }
.info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 2.5rem clamp(2rem, 6vw, 5rem); }
.info th[scope='row'] { font-weight: 400; }
.info td { font-weight: 600; white-space: nowrap; }
.question { padding-bottom: 1.1rem; margin-bottom: 1.1rem; border-bottom: 1px solid var(--tb-line); }
.question h3 { font-size: 1.05rem; font-weight: 700; }
.question p { margin: 0; }
.others { display: flex; flex-wrap: wrap; gap: 0.25rem 1.5rem; margin: 1.5rem 0 0; }
.others a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 700; }
</style>
