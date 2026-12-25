<script setup>
import { Link } from '@inertiajs/vue3';
import ToolIcon from './ToolIcon.vue';

defineProps({
    content: { type: Object, required: true },
});

const formatDate = (date) =>
    new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
</script>

<template>
    <section class="tool-content">
        <div class="container">
            <div class="tool-content-grid">
                <div class="tool-content-body">
                    <h2>Qué hace esta herramienta</h2>
                    <p class="tool-content-summary">{{ content.summary }}</p>

                    <h2>{{ content.howTitle }}</h2>
                    <ol class="tool-content-steps">
                        <li v-for="step in content.steps" :key="step">{{ step }}</li>
                    </ol>

                    <h2>Preguntas frecuentes</h2>
                    <div v-for="item in content.faq" :key="item.question" class="tool-content-question">
                        <h3>{{ item.question }}</h3>
                        <p>{{ item.answer }}</p>
                    </div>
                </div>

                <aside>
                    <h2>Datos rápidos</h2>
                    <dl class="tool-content-facts">
                        <div><dt>Precio</dt><dd>Gratis</dd></div>
                        <div><dt>Registro</dt><dd>No se necesita</dd></div>
                        <div><dt>Privacidad</dt><dd>{{ content.processing }}</dd></div>
                        <div v-if="content.limit"><dt>Límite</dt><dd>{{ content.limit }}</dd></div>
                        <div>
                            <dt>Actualizado</dt>
                            <dd><time :datetime="content.updatedAt">{{ formatDate(content.updatedAt) }}</time></dd>
                        </div>
                    </dl>

                    <h2>Herramientas relacionadas</h2>
                    <ul class="tool-content-related">
                        <li v-for="tool in content.related" :key="tool.path">
                            <Link :href="tool.path"><ToolIcon :name="tool.icon" />{{ tool.name }}</Link>
                        </li>
                    </ul>

                    <template v-if="content.country">
                        <h2 class="tool-content-country">Por país</h2>
                        <ul class="tool-content-related">
                            <li v-for="tool in content.otherCountries" :key="tool.path"><Link :href="tool.path"><ToolIcon name="geo-alt" />{{ tool.country }}: {{ tool.name }}</Link></li>
                            <li><Link :href="content.country.path"><ToolIcon name="grid" />Todas las de {{ content.country.name }}</Link></li>
                        </ul>
                    </template>

                    <p v-if="content.cta" class="tool-content-cta">
                        {{ content.cta.text }} <a :href="content.cta.url">{{ content.cta.label }}</a>.
                    </p>
                </aside>
            </div>

            <div v-if="content.guides.length" class="tool-content-guides">
                <h2>Guías que te pueden servir</h2>
                <ul>
                    <li v-for="guide in content.guides" :key="guide.url">
                        <a :href="guide.url" target="_blank" rel="noopener">
                            <span>{{ guide.title }}<span class="visually-hidden"> (se abre en otra pestaña)</span></span>
                            <ToolIcon name="arrow-right" />
                        </a>
                    </li>
                </ul>
                <p>
                    Hay más en los <a href="https://codwelt.com/categorias/tutoriales/">tutoriales</a> y el
                    <a href="https://codwelt.com/categorias/blog/">blog de Codwelt</a>.
                </p>
            </div>
        </div>
    </section>
</template>

<style scoped>
.tool-content {
    background: #fff;
    border-top: 1px solid var(--tb-line);
    padding: clamp(2rem, 5vw, 4rem) 0;
}

.tool-content-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 20rem;
    gap: 2.5rem clamp(2rem, 6vw, 5rem);
    align-items: start;
}

.tool-content-body {
    max-width: 68ch;
}

h2 {
    font-size: 1.35rem;
    font-weight: 800;
    letter-spacing: -0.01em;
    margin: 0 0 0.9rem;
}

h3 {
    font-size: 1.05rem;
    font-weight: 700;
    margin: 0 0 0.35rem;
}

.tool-content-summary {
    font-size: 1.125rem;
    margin-bottom: 2.5rem;
}

.tool-content-steps {
    padding-left: 1.3rem;
    margin-bottom: 2.5rem;
}

.tool-content-steps li {
    padding-left: 0.4rem;
    margin-bottom: 0.6rem;
}

.tool-content-steps li::marker {
    font-weight: 800;
    color: var(--bs-primary);
}

.tool-content-question {
    border-top: 1px solid var(--tb-line);
    padding: 1.1rem 0;
}

.tool-content-question p {
    margin: 0;
}

.tool-content-facts {
    margin-bottom: 2.25rem;
}

.tool-content-facts div {
    display: grid;
    grid-template-columns: 6.5rem minmax(0, 1fr);
    padding: 0.55rem 0;
    border-bottom: 1px solid var(--tb-line);
}

.tool-content-facts dt {
    font-weight: 400;
    color: var(--bs-secondary-color);
}

.tool-content-facts dd {
    margin: 0;
    font-weight: 600;
}

.tool-content-related {
    list-style: none;
    padding: 0;
    margin: 0;
}

.tool-content-related a {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 44px;
    font-weight: 600;
    text-decoration: none;
}

.tool-content-related a:hover {
    text-decoration: underline;
}

.tool-content-country {
    margin-top: 2rem;
}

.tool-content-cta {
    margin: 1.75rem 0 0;
    padding-top: 1.25rem;
    border-top: 1px solid var(--tb-line);
}

.tool-content-guides {
    margin-top: 2.5rem;
    padding-top: 2rem;
    border-top: 1px solid var(--tb-line);
}

.tool-content-guides ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
    gap: 0.75rem;
    list-style: none;
    padding: 0;
    margin: 0 0 1rem;
}

.tool-content-guides li a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    height: 100%;
    min-height: 44px;
    padding: 1rem 1.1rem;
    border: 1px solid var(--tb-line);
    border-radius: 0.9rem;
    font-weight: 700;
    text-decoration: none;
}

.tool-content-guides li a:hover {
    border-color: var(--bs-primary);
    background: #f8fdfd;
}

.tool-content-guides p {
    margin: 0;
}

@media (max-width: 991.98px) {
    .tool-content-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
