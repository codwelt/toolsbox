<script setup>
import { Link } from '@inertiajs/vue3';
import ToolIcon from './ToolIcon.vue';

defineProps({
    tool: { type: Object, required: true },
    category: { type: String, default: '' },
    shareMessage: { type: String, default: '' },
    shareFailed: { type: Boolean, default: false },
    sharing: { type: Boolean, default: false },
});
defineEmits(['share']);
</script>

<template>
    <header class="tool-hero">
        <div class="container">
            <nav aria-label="Ruta de navegación" class="tool-hero-path">
                <Link href="/">ToolsBox</Link>
                <template v-if="tool.country">
                    <span aria-hidden="true">/</span>
                    <Link :href="tool.country.path">{{ tool.country.name }}</Link>
                </template>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{{ tool.name }}</span>
            </nav>

            <div class="tool-hero-main">
                <ToolIcon :name="tool.icon" class="tool-hero-icon" :class="`is-${category}`" />
                <div class="tool-hero-copy">
                    <h1>{{ tool.h1 }}</h1>
                    <p class="tool-hero-description">{{ tool.description }}</p>
                    <ul class="tool-hero-facts">
                        <li v-if="tool.country"><ToolIcon name="geo-alt" />Para {{ tool.country.name }}</li>
                        <li><ToolIcon name="check2" />Gratis</li>
                        <li><ToolIcon name="check2" />Sin registro</li>
                        <li><ToolIcon name="shield-check" />{{ tool.processing }}</li>
                    </ul>
                </div>
                <div class="tool-hero-share">
                    <button
                        type="button"
                        class="btn btn-sm share-report-btn"
                        title="El enlace incluye los datos que escribiste en la herramienta"
                        :disabled="sharing"
                        @click="$emit('share')"
                    >
                        <ToolIcon name="share" class="me-2" />Compartir
                    </button>
                </div>
            </div>
            <p v-if="shareMessage" class="tool-hero-status" :class="{ 'is-error': shareFailed }" role="status">
                {{ shareMessage }}
            </p>
        </div>
    </header>
</template>

<style scoped>
.tool-hero {
    background: var(--tb-teal);
    color: #fff;
    padding: 1rem 0 1.5rem;
}

.tool-hero-path {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.5rem;
    font-size: 0.875rem;
    color: var(--tb-mint);
    margin-bottom: 0.9rem;
}

.tool-hero-path a {
    color: #fff;
}

.tool-hero-main {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 0 1.1rem;
    align-items: start;
}

.tool-hero-icon {
    font-size: 1.7rem;
    padding: 0.75rem;
    border-radius: 0.9rem;
    background: var(--tb-mint);
    color: var(--tb-deep);
}

/* Un color por categoría, para reconocerlas de un vistazo */
.is-images { background: #ffd98a; }
.is-pdf { background: #ffb3a7; }
.is-marketing { background: #ffbfa0; }
.is-realestate { background: #f6cfa5; }
.is-legal { background: #c5d5ff; }
.is-herramientas { background: #d6ccff; }
.is-colors { background: #ffc6de; }
.is-utilities { background: #b9e3ff; }
.is-text { background: #ffe3a8; }
.is-seo { background: #c3ecb0; }
.is-co { background: #ffe08a; }
.is-ec { background: #b9d8ff; }

.tool-hero-facts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1.25rem;
    padding: 0;
    margin: 0.7rem 0 0;
    list-style: none;
    font-size: 0.925rem;
    font-weight: 600;
    color: var(--tb-mint);
}

.tool-hero-facts li {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
}

h1 {
    font-size: clamp(1.6rem, 1.2rem + 1.8vw, 2.4rem);
    font-weight: 800;
    line-height: 1.1;
    letter-spacing: -0.02em;
    margin: 0 0 0.4rem;
    text-wrap: balance;
}

.tool-hero-description {
    max-width: 65ch;
    margin: 0;
    color: #dceef0;
}

.share-report-btn {
    --bs-btn-color: #fff;
    --bs-btn-border-color: #6fa5ae;
    --bs-btn-hover-color: var(--tb-deep);
    --bs-btn-hover-bg: #fff;
    --bs-btn-hover-border-color: #fff;
    --bs-btn-active-color: var(--tb-deep);
    --bs-btn-active-bg: #fff;
    display: inline-flex;
    align-items: center;
}

.tool-hero-status {
    margin: 0.75rem 0 0;
    font-weight: 600;
    color: var(--tb-mint);
}

.tool-hero-status.is-error {
    color: #ffd2c9;
}

@media (max-width: 767.98px) {
    .tool-hero {
        padding: 0.75rem 0 1rem;
    }

    .tool-hero-main {
        grid-template-columns: minmax(0, 1fr) auto;
    }

    .tool-hero-icon {
        display: none;
    }

    .tool-hero-copy {
        display: contents;
    }

    .tool-hero-description {
        grid-column: 1 / -1;
        grid-row: 2;
        font-size: 0.95rem;
        line-height: 1.4;
    }

    .tool-hero-facts {
        grid-column: 1 / -1;
        grid-row: 3;
        gap: 0.1rem 0.9rem;
        margin-top: 0.5rem;
        font-size: 0.85rem;
    }

    .tool-hero-share {
        grid-column: 2;
        grid-row: 1;
    }
}
</style>
