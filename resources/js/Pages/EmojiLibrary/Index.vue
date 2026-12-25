<script setup>
import { computed, onMounted, ref } from 'vue';
import { emojiCategories } from '@/emoji/emojiLibrary';
import { copyText } from '@/lib/files';
import { normalizeText } from '@/lib/text';
import ToolGrid from '@/Components/ToolGrid.vue';
import Panel from '@/Components/Panel.vue';
import EmptyState from '@/Components/EmptyState.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const STORAGE = 'toolsbox:emojis';
const tones = [['', 'Sin tono', '✋'], ['🏻', 'Claro', '✋🏻'], ['🏼', 'Claro medio', '✋🏼'], ['🏽', 'Medio', '✋🏽'], ['🏾', 'Oscuro medio', '✋🏾'], ['🏿', 'Oscuro', '✋🏿']];

const search = ref('');
const category = ref('all');
const tone = ref('');
const composing = ref(false);
const composed = ref('');
const selected = ref(null);
const recent = ref([]);
const favorites = ref([]);
const feedback = ref('');

const index = emojiCategories.map((group) => ({
    ...group,
    emojis: group.emojis.map((emoji) => ({ ...emoji, search: normalizeText(`${emoji.name} ${emoji.shortcode} ${emoji.keywords.join(' ')}`) })),
}));
const byChar = new Map(index.flatMap((group) => group.emojis.map((emoji) => [emoji.char, emoji])));

const groups = computed(() => {
    const terms = normalizeText(search.value).split(/\s+/).filter(Boolean);
    return index
        .filter((group) => category.value === 'all' || group.id === category.value)
        .map((group) => {
            if (!terms.length) return group;
            const found = group.emojis.filter((emoji) => emoji.char === search.value.trim() || terms.every((term) => emoji.search.includes(term)));
            // Primero los que llevan la palabra en el nombre.
            const score = (emoji) => (normalizeText(emoji.name).split(' ').includes(terms[0]) ? 0 : 1);
            return { ...group, emojis: found.sort((a, b) => score(a) - score(b)) };
        })
        .filter((group) => group.emojis.length);
});
const total = computed(() => groups.value.reduce((sum, group) => sum + group.emojis.length, 0));
const withTone = (emoji) => (tone.value && emoji.toned ? emoji.toned.replaceAll('🏽', tone.value) : emoji.char);
const current = computed(() => (selected.value ? withTone(selected.value) : ''));
const saved = (list) => list.map((char) => byChar.get(char)).filter(Boolean);

const details = computed(() => {
    if (!current.value) return [];
    const codes = [...current.value].map((char) => char.codePointAt(0).toString(16).toUpperCase());
    return [
        ['Unicode', codes.map((code) => `U+${code}`).join(' ')],
        ['HTML', codes.map((code) => `&#x${code};`).join('')],
        ['CSS', `content: "${codes.map((code) => `\\${code}`).join(' ')}";`],
        ['JavaScript', `"${codes.map((code) => `\\u{${code}}`).join('')}"`],
        ['Código corto', selected.value.shortcode],
    ];
});

function store() {
    try {
        localStorage.setItem(STORAGE, JSON.stringify({ recent: recent.value, favorites: favorites.value, tone: tone.value }));
    } catch {
        // Sin almacenamiento, la lista dura hasta cerrar la página.
    }
}
async function copy(text, message = `${text} copiado`) {
    feedback.value = (await copyText(text)) ? message : 'No se pudo copiar';
    setTimeout(() => (feedback.value = ''), 1800);
}
function choose(emoji) {
    selected.value = emoji;
    recent.value = [emoji.char, ...recent.value.filter((char) => char !== emoji.char)].slice(0, 32);
    store();
    if (composing.value) composed.value += withTone(emoji);
    else copy(withTone(emoji));
}
function toggleFavorite() {
    const { char } = selected.value;
    favorites.value = favorites.value.includes(char) ? favorites.value.filter((item) => item !== char) : [char, ...favorites.value];
    store();
}
function setTone(value) {
    tone.value = value;
    store();
}
onMounted(() => {
    try {
        const data = JSON.parse(localStorage.getItem(STORAGE)) || {};
        const valid = (list) => (Array.isArray(list) ? list.filter((char) => byChar.has(char)) : []);
        recent.value = valid(data.recent);
        favorites.value = valid(data.favorites);
        if (tones.some(([value]) => value === data.tone)) tone.value = data.tone;
    } catch {
        // Se empieza sin recientes.
    }
});
</script>

<template>
    <ToolGrid :steps="[['Busca un emoji', !!search || !!selected], ['Tócalo para copiarlo', !!selected], ['Pégalo donde quieras', !!selected]]" :ready="!!selected">
        <Panel :step="1" title="Busca un emoji" hint="Escribe lo que sientes o lo que quieres mostrar.">
            <label for="emoji-search" class="visually-hidden">Buscar emoji</label>
            <input id="emoji-search" v-model="search" type="search" class="form-control form-control-lg mb-2" placeholder="Buscar en español: feliz, corazón, cumpleaños…" />
            <div class="d-flex flex-wrap gap-2 mb-3"><button v-for="word in ['feliz', 'corazón', 'cumpleaños', 'comida', 'trabajo', 'aprobado']" :key="word" type="button" class="btn btn-sm btn-outline-primary" @click="search = word">{{ word }}</button></div>
            <div class="d-flex flex-wrap gap-1 mb-3" role="group" aria-label="Categorías">
                                            <button type="button" class="btn btn-sm" :class="category === 'all' ? 'btn-primary' : 'btn-light border'" :aria-pressed="category === 'all'" @click="category = 'all'">Todos</button>
                                            <button v-for="group in index" :key="group.id" type="button" class="btn btn-sm" :class="category === group.id ? 'btn-primary' : 'btn-light border'" :aria-pressed="category === group.id" :aria-label="group.label" :title="group.label" @click="category = group.id">{{ group.icon }}</button>
                                        </div>
            <div class="d-flex flex-wrap align-items-center gap-3 mb-3">
                                            <div class="d-flex align-items-center gap-1" role="group" aria-label="Tono de piel">
                                                <button v-for="[value, label, sample] in tones" :key="label" type="button" class="btn btn-sm px-1 py-0 fs-5" :class="tone === value ? 'btn-outline-primary active-tone' : 'border-0'" :aria-label="`Tono de piel: ${label}`" :aria-pressed="tone === value" :title="label" @click="setTone(value)">{{ sample }}</button>
                                            </div>
                                            <div class="form-check form-switch mb-0">
                                                <input id="emoji-compose" v-model="composing" class="form-check-input" type="checkbox" role="switch" />
                                                <label for="emoji-compose" class="form-check-label small">Juntar varios antes de copiar</label>
                                            </div>
                                        </div>
            <div v-if="composing" class="input-group mb-3">
                                            <input v-model="composed" type="text" class="form-control fs-5" aria-label="Emojis reunidos" placeholder="Pulsa los emojis que quieras juntar" />
                                            <button type="button" class="btn btn-primary" :disabled="!composed" @click="copy(composed, 'Emojis copiados')">Copiar</button>
                                            <button type="button" class="btn btn-outline-secondary" :disabled="!composed" @click="composed = ''">Vaciar</button>
                                        </div>
            <p class="mb-2">{{ total.toLocaleString('es') }} emojis · pulsa uno para {{ composing ? 'añadirlo' : 'copiarlo' }}</p>
            <div class="emoji-scroll" tabindex="0" role="region" aria-label="Lista de emojis">
                                            <section v-for="group in groups" :key="group.id" class="emoji-group mb-3">
                                                <h3 class="h6 fw-bold">{{ group.label }}</h3>
                                                <div class="emoji-grid"><button v-for="emoji in group.emojis" :key="emoji.char" type="button" class="emoji" :class="{ selected: selected?.char === emoji.char }" :aria-label="emoji.name" :title="emoji.name" @click="choose(emoji)">{{ withTone(emoji) }}</button></div>
                                            </section>
                                            <p v-if="!groups.length" class="text-muted mb-0">No encontramos emojis para «{{ search }}». Prueba con otra palabra.</p>
                                        </div>
        </Panel>
        <template #result>
            <Panel :step="2" result title="Emoji seleccionado">
                <template v-if="selected">
                                                    <div class="text-center">
                                                        <div class="display-3">{{ current }}</div>
                                                        <p class="fw-semibold mb-2 first-upper">{{ selected.name }}</p>
                                                        <div class="d-flex justify-content-center gap-2 mb-3">
                                                            <button type="button" class="btn btn-sm btn-primary" @click="copy(current)">Copiar</button>
                                                            <button type="button" class="btn btn-sm btn-outline-primary" :aria-pressed="favorites.includes(selected.char)" @click="toggleFavorite">{{ favorites.includes(selected.char) ? '★ Quitar de favoritos' : '☆ Favorito' }}</button>
                                                        </div>
                                                    </div>
                                                    <div v-for="[label, value] in details" :key="label" class="d-flex align-items-center gap-2 border-top py-1 small">
                                                        <div class="flex-grow-1" style="min-width: 0"><div class="text-muted">{{ label }}</div><code class="d-block text-break">{{ value }}</code></div>
                                                        <button type="button" class="btn btn-sm btn-light border py-0" :aria-label="`Copiar ${label}`" @click="copy(value, `${label} copiado`)">Copiar</button>
                                                    </div>
                                                </template>
                <EmptyState v-else icon="emoji-smile" title="Toca un emoji" text="Se copia solo. Aquí verás su nombre y sus códigos." />
                <p class="small text-success fw-semibold mb-0 mt-2" role="status">{{ feedback }}</p>
            </Panel>
            <Panel v-for="[title, list, empty] in [['Favoritos', favorites, 'Marca con ☆ los que más uses.'], ['Recientes', recent, 'Aquí quedarán los últimos que copies.']]" :key="title" :title="title">
                <div v-if="list.length" class="emoji-grid"><button v-for="emoji in saved(list)" :key="emoji.char" type="button" class="emoji" :aria-label="emoji.name" :title="emoji.name" @click="choose(emoji)">{{ withTone(emoji) }}</button></div>
                <p v-else class="small text-muted mb-0">{{ empty }}</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.emoji-scroll { max-height: 40rem; overflow: auto; }
.emoji-group { content-visibility: auto; contain-intrinsic-size: auto 30rem; }
.emoji-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr)); gap: 0.15rem; }
.emoji { min-height: 2.75rem; padding: 0; border: 1px solid transparent; border-radius: 0.5rem; background: none; font-size: 1.7rem; line-height: 1.2; }
.emoji:hover, .emoji.selected { background: #eef6f6; border-color: var(--tb-line); }
.active-tone { background: #eef6f6; }
.first-upper::first-letter { text-transform: uppercase; }
@media (min-width: 992px) { .emoji-side { position: sticky; top: 5rem; } }
</style>
