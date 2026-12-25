<script setup>
import axios from 'axios';
import { Link, usePage } from '@inertiajs/vue3';
import { computed, nextTick, ref, watch } from 'vue';

import AdSlot from '@/Components/AdSlot.vue';
import SocialLinks from '@/Components/SocialLinks.vue';
import ToolContent from '@/Components/ToolContent.vue';
import ToolHero from '@/Components/ToolHero.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import { normalizeText } from '@/lib/text';
import footerColumns from '../../catalog/footer.json';
import logoUrl from '../../images/logo.webp';

const page = usePage();

// Categorías + tools compartidos desde Laravel
const toolCategories = computed(() => page.props.toolCategories || []);

const countries = computed(() => toolCategories.value.filter((category) => category.path));

const menuOpen = ref(false);
const menuButton = ref(null);

const closeMenu = (returnFocus = false) => {
    menuOpen.value = false;
    if (returnFocus) menuButton.value?.focus();
};

const searchQuery = ref('');

const currentPath = computed(() => {
    const url = page.url || '/';
    return url.split('?')[0];
});

const isToolActive = (tool) => {
    if (!tool?.path) return false;
    return currentPath.value === tool.path;
};

const activeTool = computed(() => {
    for (const category of toolCategories.value) {
        const match = (category.items || []).find((tool) => isToolActive(tool));
        if (match) return match;
    }

    return null;
});

const activeCategory = computed(() => toolCategories.value.find((category) => (category.items || []).some(isToolActive))?.key || '');

const allTools = computed(() => {
    return toolCategories.value.flatMap((category) =>
        (category.items || []).map((tool) => ({
            ...tool,
            categoryLabel: category.label,
        }))
    );
});

const searchResults = computed(() => {
    const term = normalizeText(searchQuery.value);
    if (term.length < 2) return [];

    return allTools.value
        .filter((tool) => {
            const name = normalizeText(tool.name);
            const desc = normalizeText(tool.description);
            return name.includes(term) || desc.includes(term);
        })
        .slice(0, 10);
});

const showSearchResults = computed(() => normalizeText(searchQuery.value).length >= 2);

const clearSearch = () => {
    searchQuery.value = '';
};

const SHARE_QUERY_KEY = 'report';
const shareStatus = ref(null);
const shareMessage = ref('');
const shareSubmitting = ref(false);
const lastAppliedShareToken = ref('');
let shareMessageTimeout = null;

const updateShareMessage = (status, message) => {
    if (shareMessageTimeout) {
        clearTimeout(shareMessageTimeout);
    }

    shareStatus.value = status;
    shareMessage.value = message;
    shareMessageTimeout = setTimeout(() => {
        shareStatus.value = null;
        shareMessage.value = '';
    }, 4500);
};

const isShareableField = (field) => {
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) {
        return false;
    }

    if (field.disabled || field.closest('[data-share-skip]')) {
        return false;
    }

    if (field instanceof HTMLInputElement) {
        const blockedTypes = ['button', 'file', 'hidden', 'image', 'password', 'reset', 'submit'];
        if (blockedTypes.includes((field.type || '').toLowerCase())) {
            return false;
        }
    }

    return true;
};

const getShareableFields = () => {
    if (typeof document === 'undefined') {
        return [];
    }

    return Array.from(document.querySelectorAll('main input, main textarea, main select')).filter(isShareableField);
};

const getFieldKey = (field, index) => {
    const explicitKey = field.getAttribute('data-share-key');
    if (explicitKey) {
        return explicitKey;
    }

    const type = field instanceof HTMLInputElement ? field.type || 'input' : field.tagName.toLowerCase();
    // Los id "…-campo-N" solo unen etiqueta y campo: usarlos aquí invalidaría los enlaces ya compartidos.
    const id = field.getAttribute('id');
    if (id && !id.includes('-campo-')) {
        // Sin la posición, el campo se encuentra aunque aparezcan o desaparezcan otros.
        return `${type}:${id}`;
    }

    return `${type}:${field.getAttribute('name') || 'field'}:${index}`;
};

const getFieldKeys = (field, index, values) => {
    const key = getFieldKey(field, index);
    // data-share-legacy: comienzo de la clave que tenía el campo en los enlaces antiguos.
    const legacy = field.getAttribute('data-share-legacy');
    const previous = legacy ? Object.keys(values).filter((name) => name.startsWith(legacy)).slice(0, 1) : [];
    return [key, ...(key.split(':').length === 2 ? [`${key}:${index}`] : []), ...previous];
};

const encodeSharePayload = (payload) => {
    const utf8 = new TextEncoder().encode(JSON.stringify(payload));
    let binary = '';
    utf8.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });

    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

const decodeSharePayload = (encodedPayload) => {
    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
};

const collectCurrentReportState = () => {
    const fields = getShareableFields();
    if (!fields.length) {
        return null;
    }

    const values = {};
    fields.forEach((field, index) => {
        const key = getFieldKey(field, index);

        if (field instanceof HTMLInputElement && (field.type === 'checkbox' || field.type === 'radio')) {
            values[key] = field.checked;
            return;
        }

        if (field instanceof HTMLSelectElement && field.multiple) {
            values[key] = Array.from(field.selectedOptions).map((option) => option.value);
            return;
        }

        values[key] = field.value;
    });

    return {
        version: 1,
        path: currentPath.value,
        values,
    };
};

const triggerAutoRunFromSharedReport = async () => {
    if (typeof document === 'undefined') {
        return false;
    }

    await nextTick();
    const trigger = document.querySelector('main [data-share-auto-run="true"]');
    if (!(trigger instanceof HTMLElement) || trigger.hasAttribute('disabled')) {
        return false;
    }

    trigger.click();
    return true;
};

const applyFieldValue = (field, value) => {
    const notify = (name) => field.dispatchEvent(new Event(name, { bubbles: true }));

    if (field instanceof HTMLInputElement && (field.type === 'checkbox' || field.type === 'radio')) {
        field.checked = Boolean(value);
        notify('change');
        return;
    }

    if (field instanceof HTMLSelectElement && field.multiple && Array.isArray(value)) {
        Array.from(field.options).forEach((option) => {
            option.selected = value.includes(option.value);
        });
        notify('change');
        return;
    }

    field.value = value ?? '';
    notify('input');
    notify('change');
};

const applySharedReportState = async (encodedPayload) => {
    if (!encodedPayload) {
        return false;
    }

    const parsed = decodeSharePayload(encodedPayload);
    if (!parsed || typeof parsed !== 'object' || !parsed.values || typeof parsed.values !== 'object') {
        return false;
    }
    if (parsed.path && parsed.path !== currentPath.value) {
        return false;
    }

    // Algunos campos solo aparecen después de elegir una opción: se repite hasta completarlos todos.
    const applied = new Set();
    for (let pass = 0; pass < 5; pass++) {
        await nextTick();
        const before = applied.size;
        getShareableFields().forEach((field, index) => {
            const key = getFieldKeys(field, index, parsed.values).find((candidate) => candidate in parsed.values);
            if (key && !applied.has(key)) {
                applied.add(key);
                applyFieldValue(field, parsed.values[key]);
            }
        });
        if (applied.size === before) break;
    }

    if (!applied.size) {
        return false;
    }

    await triggerAutoRunFromSharedReport();

    return true;
};

const restoreSharedReportFromUrl = async () => {
    if (typeof window === 'undefined') {
        return;
    }

    const url = new URL(window.location.href);
    const token = url.searchParams.get(SHARE_QUERY_KEY);
    if (!token || token === lastAppliedShareToken.value) {
        return;
    }

    try {
        const restored = await applySharedReportState(token);
        lastAppliedShareToken.value = token;

        if (restored) {
            updateShareMessage('success', 'Se cargó la consulta compartida.');
        } else {
            updateShareMessage('error', 'Este enlace se creó con otra versión de la herramienta y no se pudo cargar.');
        }
    } catch {
        lastAppliedShareToken.value = token;
        updateShareMessage('error', 'El enlace compartido no es válido o está incompleto.');
    }
};

const shareCurrentReport = async () => {
    if (typeof window === 'undefined' || shareSubmitting.value) {
        return;
    }

    try {
        shareSubmitting.value = true;

        const reportState = collectCurrentReportState();
        if (!reportState) {
            updateShareMessage('error', 'No hay datos del informe para compartir todavía.');
            return;
        }

        const encodedState = encodeSharePayload(reportState);
        const shareUrl = new URL(window.location.href);
        shareUrl.searchParams.set(SHARE_QUERY_KEY, encodedState);

        const shareUrlString = shareUrl.toString();
        if (shareUrlString.length > 7800) {
            updateShareMessage('error', 'El informe es muy grande para compartir por enlace. Reduce la consulta e intenta de nuevo.');
            return;
        }

        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(shareUrlString);
            updateShareMessage('success', 'Enlace copiado. Incluye los datos que escribiste.');
            return;
        }

        window.prompt('Copia y comparte este enlace:', shareUrlString);
        updateShareMessage('success', 'Copia manualmente la URL del informe.');
    } catch (error) {
        if (error?.name !== 'AbortError') {
            updateShareMessage('error', 'No se pudo copiar la URL del informe. Intenta nuevamente.');
        }
    } finally {
        shareSubmitting.value = false;
    }
};

watch(
    currentPath,
    async () => {
        closeMenu();
        clearSearch();
        await restoreSharedReportFromUrl();
    },
    { immediate: true }
);

const FEEDBACK_ENDPOINT = '/api/tools/color-feedback';
const feedbackModalOpen = ref(false);
const feedbackMessageInput = ref('');
const feedbackEmailInput = ref('');
const feedbackSubmitting = ref(false);
const feedbackStatus = ref(null);
const feedbackError = ref('');

const openFeedbackModal = () => {
    feedbackModalOpen.value = true;
    feedbackStatus.value = null;
    feedbackError.value = '';
};

const closeFeedbackModal = () => {
    if (feedbackSubmitting.value) {
        return;
    }

    feedbackModalOpen.value = false;
    feedbackStatus.value = null;
};

const submitFeedback = async () => {
    const message = feedbackMessageInput.value.trim();

    if (!message) {
        feedbackError.value = 'Escribe tu duda, queja o solicitud antes de enviar.';
        feedbackStatus.value = 'error';
        return;
    }

    feedbackSubmitting.value = true;
    feedbackError.value = '';
    feedbackStatus.value = null;

    try {
        await axios.post(FEEDBACK_ENDPOINT, {
            message,
            path: currentPath.value,
            email: feedbackEmailInput.value.trim() || null,
        });

        feedbackStatus.value = 'success';
        feedbackMessageInput.value = '';
        feedbackEmailInput.value = '';
    } catch (error) {
        feedbackStatus.value = 'error';
        feedbackError.value =
            error.response?.data?.message ||
            'No pudimos enviar tu mensaje. Intenta nuevamente en unos minutos.';
    } finally {
        feedbackSubmitting.value = false;
    }
};
</script>

<template>
    <div class="min-vh-100 d-flex flex-column">
        <a href="#contenido" class="visually-hidden-focusable skip-link">Saltar al contenido</a>

        <section class="site-social" aria-label="Redes sociales de Codwelt">
            <div class="container site-social-bar">
                <p>Síguenos</p>
                <SocialLinks />
            </div>
        </section>

        <div class="site-header" @keydown.esc="closeMenu(true)">
            <div class="container site-header-bar">
                <Link href="/" class="site-brand">
                    <img :src="logoUrl" alt="" width="52" height="52" />
                    <span>ToolsBox</span>
                </Link>

                <button
                    ref="menuButton"
                    type="button"
                    class="btn site-menu-button"
                    :aria-expanded="menuOpen"
                    aria-controls="menu-herramientas"
                    @click="menuOpen = !menuOpen"
                >
                    <ToolIcon :name="menuOpen ? 'x-lg' : 'grid'" />Herramientas
                </button>

                <div v-if="currentPath !== '/'" class="site-search" @keydown.esc="clearSearch">
                    <ToolIcon name="search" class="site-search-icon" />
                    <input
                        v-model="searchQuery"
                        type="search"
                        class="form-control"
                        aria-label="Buscar herramienta"
                        placeholder="Buscar herramienta"
                        autocomplete="off"
                    />
                    <div v-if="showSearchResults" class="site-search-results">
                        <Link v-for="tool in searchResults" :key="tool.key" :href="tool.path" @click="clearSearch">
                            <ToolIcon :name="tool.icon" />
                            <span>{{ tool.name }}</span>
                            <small>{{ tool.categoryLabel }}</small>
                        </Link>
                        <p v-if="!searchResults.length">No encontramos herramientas para «{{ searchQuery }}».</p>
                    </div>
                </div>
            </div>

            <nav v-show="menuOpen" id="menu-herramientas" class="site-menu" aria-label="Herramientas">
                <div class="container site-menu-grid">
                    <div v-for="category in toolCategories" :key="category.key">
                        <p class="site-menu-title"><Link v-if="category.path" :href="category.path" @click="closeMenu()">Para {{ category.label }}</Link><template v-else>{{ category.label }}</template></p>
                        <ul>
                            <li v-for="tool in category.items" :key="tool.key">
                                <Link
                                    :href="tool.path"
                                    :aria-current="isToolActive(tool) ? 'page' : null"
                                    @click="closeMenu()"
                                >
                                    {{ tool.name }}
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>
            </nav>
        </div>

        <!-- Contenido -->
        <main id="contenido" class="flex-fill">
            <ToolHero
                v-if="page.props.toolContent"
                :tool="page.props.toolContent"
                :category="activeCategory"
                :share-message="shareMessage"
                :share-failed="shareStatus === 'error'"
                :sharing="shareSubmitting"
                @share="shareCurrentReport"
            />
            <slot />
            <template v-if="page.props.toolContent">
                <AdSlot :key="`tool${currentPath}`" name="tool" />
                <ToolContent :content="page.props.toolContent" />
                <AdSlot :key="`content${currentPath}`" name="content" />
            </template>
        </main>

        <footer class="site-footer">
            <div class="container site-footer-grid">
                <div>
                    <p class="site-footer-name">ToolsBox</p>
                    <p>Herramientas web gratuitas de <a href="https://codwelt.com/">Codwelt</a>.</p>
                    <button type="button" class="btn btn-sm site-footer-button" @click="openFeedbackModal">
                        Enviar sugerencia o pedir ayuda
                    </button>
                </div>
                <div class="site-footer-community">
                    <p class="site-footer-title">Únete a la comunidad de Codwelt</p>
                    <p>Síguenos en nuestras redes y cuéntanos qué herramienta te hace falta.</p>
                    <SocialLinks labels />
                </div>
            </div>
            <div class="container site-footer-columns">
                <div v-for="column in footerColumns" :key="column.title">
                    <p class="site-footer-title">{{ column.title }}</p>
                    <ul class="site-footer-links">
                        <li v-for="link in column.links" :key="link.url"><a :href="link.url">{{ link.label }}</a></li>
                    </ul>
                </div>
                <div>
                    <p class="site-footer-title">ToolsBox</p>
                    <ul class="site-footer-links">
                        <li><Link href="/">Todas las herramientas</Link></li>
                        <li v-for="country in countries" :key="country.key"><Link :href="country.path">Herramientas para {{ country.label }}</Link></li>
                        <li><a href="https://codwelt.com/politica-privacidad/">Política de privacidad</a></li>
                        <li v-if="page.props.hasAdsPolicy"><Link href="/publicidad-y-cookies">Publicidad y cookies</Link></li>
                    </ul>
                </div>
            </div>
            <div class="container site-footer-legal">© {{ new Date().getFullYear() }} Codwelt S.A.S.</div>
        </footer>
        <div
            v-if="feedbackModalOpen"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style="background: rgba(15, 23, 42, 0.85); z-index: 1100;"
            role="dialog"
            aria-modal="true"
            @click.self="closeFeedbackModal"
        >
            <div class="modal-dialog w-100" style="max-width: 540px;">
                <div class="modal-content rounded-4 shadow-lg border-0 position-relative bg-white">
                    <button
                        type="button"
                        class="btn-close position-absolute top-0 end-0 m-3"
                        aria-label="Cerrar"
                        @click="closeFeedbackModal"
                    ></button>
                    <div class="modal-body p-4">
                        <h3 class="h5 fw-bold mb-3">Cuéntanos qué necesitas</h3>
                        <p class="small text-muted mb-3">
                            Describe tu duda, queja o solicitud para que el equipo pueda ayudarte en minutos.
                        </p>
                        <form @submit.prevent="submitFeedback">
                            <div class="mb-3">
                                <label class="form-label fw-semibold" for="layoutFeedbackMessage">Mensaje</label>
                                <textarea
                                    id="layoutFeedbackMessage"
                                    class="form-control"
                                    rows="4"
                                    placeholder="Escribe aquí tus dudas, quejas o solicitudes..."
                                    v-model="feedbackMessageInput"
                                ></textarea>
                            </div>
                            <div class="mb-3">
                                <label class="form-label fw-semibold" for="layoutFeedbackEmail">Correo electrónico (opcional)</label>
                                <input
                                    id="layoutFeedbackEmail"
                                    type="email"
                                    class="form-control"
                                    placeholder="correo@ejemplo.com"
                                    v-model="feedbackEmailInput"
                                />
                            </div>
                            <p
                                class="small mb-3"
                                :class="feedbackStatus === 'success' ? 'text-success' : feedbackStatus === 'error' ? 'text-danger' : 'text-muted'"
                            >
                                {{
                                    feedbackStatus === 'success'
                                        ? 'Gracias, tu mensaje fue enviado y pronto te respondemos.'
                                        : feedbackStatus === 'error'
                                        ? feedbackError || 'No pudimos enviar tu mensaje. Intenta nuevamente.'
                                        : 'Tu mensaje llega directo al equipo. Te escribimos en breve.'
                                }}
                            </p>
                            <div class="d-flex justify-content-end gap-2">
                                <button type="button" class="btn btn-outline-secondary" @click="closeFeedbackModal" :disabled="feedbackSubmitting">
                                    Cerrar
                                </button>
                                <button type="submit" class="btn btn-primary" :disabled="feedbackSubmitting">
                                    <span
                                        v-if="feedbackSubmitting"
                                        class="spinner-border spinner-border-sm me-2"
                                        role="status"
                                        aria-hidden="true"
                                    ></span>
                                    Enviar mensaje
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.skip-link:focus {
    position: absolute;
    z-index: 1100;
    padding: 0.75rem 1rem;
    background: #fff;
}

.site-social {
    background: var(--tb-deep);
    color: #fff;
}

.site-social-bar {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    min-height: 40px;
}

.site-social-bar p {
    margin: 0;
    font-size: 0.875rem;
    font-weight: 600;
}

.site-header {
    position: relative;
    z-index: 1040;
    background: #fff;
    border-bottom: 1px solid var(--tb-line);
}

.site-header-bar {
    display: flex;
    align-items: center;
    gap: 1rem;
    min-height: 68px;
}

.site-brand {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.3rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--tb-deep);
    text-decoration: none;
}

.site-menu-button {
    --bs-btn-color: var(--tb-deep);
    --bs-btn-hover-bg: #dff1f1;
    --bs-btn-active-bg: #dff1f1;
    --bs-btn-hover-color: var(--tb-deep);
    --bs-btn-active-color: var(--tb-deep);
    display: inline-flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 44px;
}

.site-search {
    position: relative;
    flex: 0 1 22rem;
    margin-left: auto;
}

.site-search input {
    padding-left: 2.5rem;
    min-height: 44px;
}

.site-search-icon {
    position: absolute;
    left: 0.9rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--bs-secondary-color);
}

.site-search-results {
    position: absolute;
    top: calc(100% + 0.4rem);
    left: 0;
    right: 0;
    max-height: 60vh;
    overflow: auto;
    background: #fff;
    border: 1px solid var(--tb-line);
    border-radius: 0.8rem;
    box-shadow: 0 16px 32px rgba(6, 42, 51, 0.16);
}

.site-search-results a {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    min-height: 48px;
    padding: 0.4rem 1rem;
    color: inherit;
    text-decoration: none;
}

.site-search-results a:hover,
.site-search-results a:focus-visible {
    background: #eaf6f6;
}

.site-search-results small,
.site-search-results p {
    color: var(--bs-secondary-color);
}

.site-search-results p {
    margin: 0;
    padding: 1rem;
}

.site-menu {
    position: absolute;
    left: 0;
    right: 0;
    top: 100%;
    max-height: calc(100vh - 108px);
    overflow: auto;
    background: #fff;
    border-bottom: 1px solid var(--tb-line);
    box-shadow: 0 16px 32px rgba(6, 42, 51, 0.16);
    padding: 1.5rem 0;
}

.site-menu-grid {
    columns: 4 13rem;
    column-gap: 2rem;
}

.site-menu-grid > div {
    break-inside: avoid;
    margin-bottom: 1.25rem;
}

.site-menu-title {
    font-weight: 800;
    margin: 0 0 0.25rem;
}

.site-menu ul,
.site-footer-links {
    list-style: none;
    padding: 0;
    margin: 0;
}

.site-menu a {
    display: flex;
    align-items: center;
    min-height: 34px;
    color: inherit;
    text-decoration: none;
}

.site-menu a:hover,
.site-menu a[aria-current] {
    color: var(--bs-primary);
    text-decoration: underline;
    text-underline-offset: 0.25em;
}

.site-menu a[aria-current] {
    font-weight: 700;
}

.site-footer {
    background: var(--tb-deep);
    color: #d3e5e7;
    padding: 2.5rem 0 1.5rem;
}

.site-footer-title {
    font-weight: 800;
    color: #fff;
    margin-bottom: 0.25rem;
}

.site-footer-community {
    flex: 0 1 25rem;
}

.site-footer a {
    color: #fff;
}

.site-footer-grid {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2rem;
}

.site-footer-columns {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
    gap: 1.75rem 2rem;
    margin-top: 2rem;
    padding-top: 2rem;
    border-top: 1px solid rgba(255, 255, 255, 0.18);
}

.site-footer-name {
    font-size: 1.3rem;
    font-weight: 800;
    color: #fff;
    margin-bottom: 0.25rem;
}

.site-footer-links a {
    text-decoration: none;
    padding: 0.3rem 0;
    line-height: 1.3;
    display: inline-flex;
    align-items: center;
    min-height: 36px;
}

.site-footer-links a:hover,
.site-footer-links a:focus-visible {
    text-decoration: underline;
    text-underline-offset: 0.25em;
}

.site-footer-button {
    --bs-btn-color: #fff;
    --bs-btn-border-color: #6fa5ae;
    --bs-btn-hover-bg: #fff;
    --bs-btn-hover-color: var(--tb-deep);
    display: inline-flex;
    align-items: center;
}

.site-footer-legal {
    margin-top: 1.5rem;
    font-size: 0.875rem;
}

@media (max-width: 767.98px) {
    .site-social-bar {
        justify-content: space-between;
    }

    .site-footer-community {
        flex-basis: 100%;
    }

    .site-footer-links a {
        min-height: 44px;
    }

    .site-footer-columns {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.75rem 1rem;
    }

    .site-header-bar {
        flex-wrap: wrap;
        gap: 0.4rem 0.75rem;
        padding-block: 0.4rem 0.6rem;
    }

    .site-brand img {
        width: 40px;
        height: 40px;
    }

    .site-menu-button {
        margin-left: auto;
    }

    .site-search {
        flex: 1 0 100%;
        margin: 0;
    }

    .site-menu a {
        min-height: 44px;
    }
}

@media (max-width: 349.98px) {
    .site-social-bar {
        justify-content: center;
    }

    .site-social-bar p {
        display: none;
    }
}
</style>
