<script setup>
import { Link, usePage } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import AppLayout from './../../Layouts/AppLayout.vue';
import AdSlot from '@/Components/AdSlot.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { normalizeText } from '@/lib/text';
import mascotUrl from '../../../images/mascot.webp';

defineOptions({
    layout: AppLayout,
});

const props = defineProps({
    heading: { type: String, required: true },
    about: { type: String, required: true },
    faq: { type: Array, required: true },
    popular: { type: Array, required: true },
    guides: { type: Array, required: true },
});

const page = usePage();
const search = ref('');

const allTools = computed(() => page.props.toolCategories.flatMap((category) => category.items));
const countries = computed(() => page.props.toolCategories.filter((category) => category.path));
const popularTools = computed(() => props.popular.map((key) => allTools.value.find((tool) => tool.key === key)));

const visibleCategories = computed(() => {
    const term = normalizeText(search.value);
    if (!term) return page.props.toolCategories;

    return page.props.toolCategories
        .map((category) => ({
            ...category,
            items: category.items.filter((tool) =>
                normalizeText(`${tool.name} ${tool.description} ${category.label}`).includes(term)
            ),
        }))
        .filter((category) => category.items.length);
});
</script>

<template>
    <div>
        <header class="home-hero">
            <div class="container home-hero-grid">
                <div>
                    <h1>{{ heading }}</h1>
                    <p class="home-hero-lead">
                        {{ allTools.length }} utilidades para negocios, imágenes, código, textos y SEO. Abre una y úsala, sin crear
                        una cuenta.
                    </p>
                    <label for="home-search" class="visually-hidden">Buscar una herramienta</label>
                    <div class="home-search">
                        <ToolIcon name="search" />
                        <input
                            id="home-search"
                            v-model="search"
                            type="search"
                            autocomplete="off"
                            placeholder="¿Qué necesitas hacer? Ej.: cotización, QR"
                        />
                    </div>
                    <ul class="home-popular" aria-label="Más usadas">
                        <li v-for="tool in popularTools" :key="tool.key">
                            <Link :href="tool.path">{{ tool.name }}</Link>
                        </li>
                    </ul>
                </div>
                <img :src="mascotUrl" alt="" width="300" height="300" class="home-mascot" />
            </div>
        </header>

        <section class="home-tools">
            <div class="container">
                <nav v-if="!search" class="home-countries" aria-label="Herramientas por país">
                    <strong>Con las reglas de tu país:</strong>
                    <Link v-for="country in countries" :key="country.key" :href="country.path"><ToolIcon name="geo-alt" />{{ country.label }}<small>{{ country.items.length }} herramientas</small></Link>
                </nav>

                <p v-if="!visibleCategories.length" class="home-empty" role="status">
                    No encontramos herramientas para «{{ search }}».
                    <button type="button" class="btn btn-outline-primary btn-sm" @click="search = ''">Ver todas</button>
                </p>

                <section v-for="category in visibleCategories" :key="category.key" class="home-category">
                    <h2 v-if="category.path"><Link :href="category.path">Herramientas para {{ category.label }}</Link></h2>
                    <h2 v-else>{{ category.label }}</h2>
                    <ul>
                        <li v-for="tool in category.items" :key="tool.key">
                            <Link :href="tool.path" class="home-tool">
                                <ToolIcon :name="tool.icon" class="home-tool-icon" />
                                <span>
                                    <strong>{{ tool.name }}</strong>
                                    <span class="home-tool-description">{{ tool.description }}</span>
                                </span>
                            </Link>
                        </li>
                    </ul>
                </section>
            </div>
        </section>

        <AdSlot name="content" />

        <section class="home-guides">
            <div class="container">
                <h2>Guías para hacer crecer tu negocio</h2>
                <div class="home-guides-grid">
                    <div v-for="group in guides" :key="group.title">
                        <h3><ToolIcon :name="group.icon" class="home-tool-icon" />{{ group.title }}</h3>
                        <ul>
                            <li v-for="guide in group.guides" :key="guide.url">
                                <a :href="guide.url">{{ guide.title }}</a>
                            </li>
                        </ul>
                    </div>
                </div>
                <div class="home-guides-more">
                    <a href="https://codwelt.com/categorias/tutoriales/" class="btn btn-outline-primary">Ver todos los tutoriales</a>
                    <a href="https://codwelt.com/portafolio/" class="btn btn-outline-primary">Ver proyectos de Codwelt</a>
                    <a href="https://codwelt.com/cotiza-tu-pagina-web-y-tienda-virtual/" class="btn btn-primary">Cotizar mi proyecto</a>
                </div>
            </div>
        </section>

        <section class="home-about">
            <div class="container home-about-grid">
                <div>
                    <h2>Qué es ToolsBox</h2>
                    <p>{{ about }}</p>
                    <p class="mb-0">
                        <a href="https://codwelt.com/">Conoce Codwelt</a> ·
                        <a href="https://github.com/codwelt/toolsbox">Código en GitHub</a>
                    </p>
                </div>
                <div>
                    <div v-for="item in faq" :key="item.question" class="home-question">
                        <h3>{{ item.question }}</h3>
                        <p>{{ item.answer }}</p>
                    </div>
                </div>
            </div>
        </section>
    </div>
</template>

<style scoped>
.home-hero {
    background: var(--tb-teal);
    color: #fff;
    padding: clamp(2rem, 5vw, 4rem) 0;
}

.home-hero-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 2rem;
    align-items: center;
}

h1 {
    font-size: clamp(2.1rem, 1.4rem + 3vw, 3.4rem);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.03em;
    margin-bottom: 1rem;
    text-wrap: balance;
}

.home-hero-lead {
    font-size: 1.15rem;
    max-width: 52ch;
    color: #dceef0;
    margin-bottom: 1.5rem;
}

.home-search {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    max-width: 38rem;
    padding: 0 1.1rem;
    background: #fff;
    color: var(--bs-secondary-color);
    border-radius: 0.9rem;
}

.home-search:focus-within {
    outline: 3px solid var(--tb-amber);
    outline-offset: 2px;
}

.home-search input {
    flex: 1;
    min-width: 0;
    height: 3.5rem;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 1.05rem;
    color: var(--bs-body-color);
}

.home-popular {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    list-style: none;
    padding: 0;
    margin: 0.9rem 0 0;
}

.home-popular a {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    color: #fff;
    text-decoration-color: var(--tb-amber);
    text-underline-offset: 0.3em;
}

.home-mascot {
    width: clamp(180px, 24vw, 300px);
    height: auto;
}

.home-tools {
    background: var(--tb-ground);
    padding: clamp(2rem, 4vw, 3.5rem) 0;
}

.home-countries {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1rem;
    margin-bottom: 2.25rem;
}

.home-countries a {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 48px;
    padding: 0.4rem 1.1rem;
    background: #fff;
    border: 1px solid var(--tb-line);
    border-radius: 0.9rem;
    font-weight: 700;
    text-decoration: none;
}

.home-countries a:hover {
    border-color: var(--bs-primary);
}

.home-countries small {
    font-weight: 400;
    color: var(--bs-secondary-color);
}

.home-category + .home-category {
    margin-top: 2.5rem;
}

h2 {
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    margin-bottom: 1rem;
}

.home-category ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
    gap: 0.75rem;
    list-style: none;
    padding: 0;
    margin: 0;
}

.home-tool {
    display: flex;
    gap: 1rem;
    height: 100%;
    padding: 1.1rem;
    background: #fff;
    border: 1px solid var(--tb-line);
    border-radius: 0.9rem;
    color: inherit;
    text-decoration: none;
    transition: border-color 0.15s ease, background-color 0.15s ease;
}

.home-tool:hover {
    border-color: var(--bs-primary);
    background: #f8fdfd;
}

.home-tool-icon {
    align-self: start;
    font-size: 1.35rem;
    padding: 0.65rem;
    border-radius: 0.7rem;
    background: #dff1f1;
    color: var(--bs-primary);
}

.home-tool strong {
    display: block;
    font-weight: 700;
    margin-bottom: 0.2rem;
}

.home-tool-description {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    font-size: 0.9rem;
    color: var(--bs-secondary-color);
}

.home-empty {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    align-items: center;
}

.home-guides {
    background: var(--tb-ground);
    padding: clamp(2rem, 4vw, 3.5rem) 0;
}

.home-guides-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
    gap: 2rem;
}

.home-guides h3 {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 1.05rem;
    font-weight: 700;
    margin-bottom: 0.5rem;
}

.home-guides .home-tool-icon {
    align-self: auto;
    font-size: 1.1rem;
}

.home-guides ul {
    list-style: none;
    padding: 0;
    margin: 0;
}

.home-guides li a {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0.4rem 0;
    line-height: 1.35;
    text-underline-offset: 0.25em;
}

.home-guides-more {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 1.75rem;
}

.home-guides-more .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 44px;
}

.home-about {
    background: #fff;
    padding: clamp(2rem, 5vw, 4rem) 0;
}

.home-about-grid {
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    gap: 2rem clamp(2rem, 6vw, 5rem);
}

.home-question {
    border-bottom: 1px solid var(--tb-line);
    padding-bottom: 1.1rem;
    margin-bottom: 1.1rem;
}

.home-question h3 {
    font-size: 1.05rem;
    font-weight: 700;
}

.home-question p {
    margin: 0;
}

@media (max-width: 767.98px) {
    .home-hero-grid,
    .home-about-grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .home-mascot {
        display: none;
    }

    .home-tool {
        padding: 0.9rem;
    }
}
</style>
