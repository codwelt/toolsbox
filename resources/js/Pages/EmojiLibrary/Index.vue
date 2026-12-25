<script setup>
import { ref, computed } from 'vue';
import { emojiCategories } from '@/emoji/emojiLibrary';
import { normalizeText } from '@/lib/text';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({
    layout: AppLayout,
});

const props = defineProps({
    seo: {
        type: Object,
        required: true,
    },
});

// ---- Estado de filtros / selección ----
const search = ref('');
const activeCategoryId = ref(emojiCategories[0]?.id || null);

const selectedEmoji = ref(null);
const copyFeedback = ref('');
const history = ref([]); // historial de emojis copiados

// ---- Cálculos ----
const visibleCategories = computed(() => {
    const term = normalizeText(search.value);

    return emojiCategories.map((cat) => {
        let emojis = cat.emojis;

        if (term) {
            emojis = emojis.filter((e) => {
                const name = e.name || '';
                const nameEs = e.nameEs || '';
                const shortcode = e.shortcode || '';
                const keywords = (e.keywords || []).join(' ');
                const base = `${name} ${nameEs} ${shortcode} ${keywords}`;
                return normalizeText(base).includes(term);
            });
        }

        return {
            ...cat,
            emojis,
        };
    });
});

// ---- Historial: insertamos emoji al frente, sin duplicar, máx N ----
function pushToHistory(emoji) {
    const index = history.value.findIndex((e) => e.char === emoji.char);
    if (index !== -1) {
        history.value.splice(index, 1);
    }
    history.value.unshift(emoji);
    const MAX = 24;
    if (history.value.length > MAX) {
        history.value.splice(MAX);
    }
}

// ---- Acciones ----
async function selectEmoji(emoji) {
    selectedEmoji.value = emoji;
    copyFeedback.value = '';

    // Guardamos en historial
    pushToHistory(emoji);

    try {
        await navigator.clipboard.writeText(emoji.char);
        copyFeedback.value = `Emoji "${emoji.char}" copiado al portapapeles ✅`;
    } catch (e) {
        console.error(e);
        copyFeedback.value =
            'No se pudo copiar el emoji automáticamente. Intenta seleccionarlo y copiarlo manualmente.';
    }

    setTimeout(() => {
        copyFeedback.value = '';
    }, 2500);
}

// Scroll a la categoría al hacer clic en el icono
function scrollToCategory(catId) {
    activeCategoryId.value = catId;
    const el = document.getElementById(`category-${catId}`);
    if (!el) return;

    const offset = 120; // ajustar según el alto del header/sticky
    const top = el.getBoundingClientRect().top + window.scrollY - offset;

    window.scrollTo({
        top,
        behavior: 'smooth',
    });
}

// ---- JSON-LD SEO ----
</script>

<template>
    <div class="bg-light min-vh-100">
        <div class="container py-5">
            <!-- HERO -->
            <div class="row mb-4">
                <div class="col-lg-10 mx-auto text-center">
                    <h1 class="display-5 fw-bold mb-3">
                        {{ seo.h1 }}
                    </h1>
                    <p class="lead text-muted mb-2">
                        {{ seo.description }}
                    </p>
                    <p class="text-secondary">
                        Explora emojis organizados por categorías al estilo WhatsApp, búscalos por
                        nombre o palabra clave y cópialos con un solo clic.
                    </p>
                </div>
            </div>

            <!-- CONTENIDO PRINCIPAL -->
            <div class="row justify-content-center">
                <div class="col-lg-10">
                    <div class="card shadow-sm border-0 mb-4">
                        <div class="card-body p-4 p-md-5">
                            <div class="row g-4">
                                <!-- LADO IZQUIERDO: filtros + listado completo -->
                                <div class="col-lg-8">
                                    <!-- Toolbar sticky: filtros + categorías -->
                                    <div class="emoji-toolbar-sticky">
                                        <!-- Filtro de búsqueda -->
                                        <div class="d-flex mb-3">
                                            <div class="flex-grow-1">
                                                <input type="text" class="form-control form-control-sm" v-model="search"
                                                    placeholder="Buscar emoji en español (ej: feliz, corazón, mano)..." />
                                            </div>
                                        </div>

                                        <!-- Tabs de categorías (sticky) -->
                                        <div class="emoji-category-tabs-wrapper">
                                            <ul class="nav nav-pills nav-justified mb-2 emoji-category-tabs">
                                                <li class="nav-item" v-for="cat in visibleCategories" :key="cat.id">
                                                    <button class="nav-link py-1"
                                                        :class="{ active: cat.id === activeCategoryId }"
                                                        @click="scrollToCategory(cat.id)" type="button"
                                                        :title="cat.label">
                                                        <span class="d-block">{{ cat.icon }}</span>
                                                    </button>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>

                                    <!-- Listado completo de categorías + emojis -->
                                    <div class="emoji-categories-list mt-3">
                                        <section v-for="cat in visibleCategories" :key="cat.id"
                                            :id="`category-${cat.id}`" class="mb-4">
                                            <div class="d-flex align-items-center mb-2">
                                                <span class="me-2 fs-4">
                                                    {{ cat.icon }}
                                                </span>
                                                <h2 class="h6 fw-bold mb-0">
                                                    {{ cat.label }}
                                                </h2>
                                            </div>

                                            <div v-if="cat.emojis.length"
                                                class="emoji-library-grid border rounded p-2 bg-white">
                                                <button v-for="emoji in cat.emojis" :key="emoji.char + emoji.name"
                                                    type="button" class="btn btn-light btn-sm emoji-btn"
                                                    :title="emoji.name" @click="selectEmoji(emoji)">
                                                    {{ emoji.char }}
                                                </button>
                                            </div>
                                            <p v-else class="small text-muted mb-0">
                                                No hay emojis en esta categoría para el filtro aplicado.
                                            </p>
                                        </section>
                                    </div>

                                    <p class="small text-muted mt-2 mb-0">
                                        Haz clic sobre cualquier emoji para copiarlo al portapapeles
                                        y reutilizarlo en tus mensajes, publicaciones o páginas web.
                                    </p>
                                </div>

                                <!-- LADO DERECHO: emoji seleccionado + historial + info -->
                                <div class="col-lg-4">
                                    <div class="emoji-sidebar-sticky">
                                        <!-- Emoji seleccionado -->
                                        <h2 class="h6 fw-bold mb-3">
                                            Emoji seleccionado
                                        </h2>

                                        <div class="card border-0 shadow-sm mb-3">
                                            <div class="card-body text-center py-4">
                                                <div class="display-3 mb-2">
                                                    {{ selectedEmoji ? selectedEmoji.char : '🙂' }}
                                                </div>
                                                <p class="mb-1 fw-semibold">
                                                    {{ selectedEmoji ? selectedEmoji.name : 'Selecciona un emoji' }}
                                                </p>

                                                <!-- SHORTCODE -->
                                                <p class="small text-muted mb-1"
                                                    v-if="selectedEmoji && selectedEmoji.shortcode">
                                                    {{ selectedEmoji.shortcode }}
                                                </p>
                                                <p class="small text-muted mb-1" v-else>
                                                    Al hacer clic sobre un emoji se mostrará aquí su información.
                                                </p>

                                                <!-- KEYWORDS -->
                                                <p class="small text-muted mb-0">
                                                    {{
                                                        selectedEmoji && selectedEmoji.keywords
                                                            ? selectedEmoji.keywords.join(', ')
                                                            : ''
                                                    }}
                                                </p>
                                            </div>
                                        </div>

                                        <!-- Historial -->
                                        <section class="mb-3">
                                            <h3 class="h6 fw-bold mb-2">
                                                Historial de emojis copiados
                                            </h3>
                                            <div v-if="history.length"
                                                class="emoji-history-grid border rounded p-2 bg-white">
                                                <button v-for="emoji in history" :key="emoji.char + '-history'"
                                                    type="button" class="btn btn-light btn-sm emoji-btn"
                                                    :title="emoji.name" @click="selectEmoji(emoji)">
                                                    {{ emoji.char }}
                                                </button>
                                            </div>
                                            <p v-else class="small text-muted mb-0">
                                                Aún no hay historial. Cuando copies emojis, aparecerán aquí para
                                                reutilizarlos
                                                con un solo clic.
                                            </p>
                                        </section>

                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>

        <!-- TOAST de copiado -->
        <div class="position-fixed bottom-0 end-0 p-3" style="z-index: 1080;">
            <div v-if="copyFeedback" class="toast show align-items-center text-bg-success border-0 shadow-sm"
                role="status">
                <div class="d-flex">
                    <div class="toast-body small">
                        {{ copyFeedback }}
                    </div>
                    <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"
                        @click="copyFeedback = ''"></button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.emoji-toolbar-sticky {
    position: sticky;
    top: 0;
    z-index: 20;
    background-color: #f8f9fa;
    padding-bottom: 0.5rem;
}

/* barra de categorías */
.emoji-category-tabs-wrapper {
    border-bottom: 1px solid #e0e0e0;
}

.emoji-category-tabs .nav-link {
    font-size: 1rem;
}

/* listado principal */
.emoji-library-grid {
    max-height: 920px;
    overflow-y: auto;
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    /* menos columnas = más espacio por emoji */
    gap: 6px;
}

/* historial */
.emoji-history-grid {
    max-height: 200px;
    overflow-y: auto;
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    gap: 4px;
}

.emoji-btn {
    padding: 6px 0;
    line-height: 1.3;
    font-size: 1.8rem;
    /* 🔹 AQUÍ SE HACE GRANDE EL EMOJI */
    background-color: transparent;
    border: none;
}

.emoji-sidebar-sticky {
    position: sticky;
    top: 80px;
    /* ajusta según la altura de tu navbar/header */
}
</style>
