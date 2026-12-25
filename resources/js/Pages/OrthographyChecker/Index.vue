<script setup>
import axios from 'axios';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { copyText, downloadText } from '@/lib/files';
import { serverErrorMessage } from '@/lib/httpError';
import Segmented from '@/Components/Segmented.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const MAX = 8000;
const DICTIONARY = 'toolsbox:corrector:diccionario';
const languages = [['es', 'Español'], ['auto', 'Detectar idioma'], ['en-US', 'Inglés (EE. UU.)'], ['en-GB', 'Inglés (Reino Unido)'], ['pt-BR', 'Portugués (Brasil)'], ['pt-PT', 'Portugués (Portugal)'], ['fr', 'Francés'], ['it', 'Italiano'], ['de-DE', 'Alemán'], ['ca-ES', 'Catalán']];

const source = ref('text');
const language = ref('es');
const picky = ref(true);
const url = ref('');
const text = ref('Este corrector señala los herrores del texto y propone como arreglarlos. Pulsa una palabra marcada para ver las sugerencias, aplícalas con un clic y copia el resultado .');
const loading = ref(false);
const error = ref('');
const feedback = ref('');
const checkedText = ref(null); // texto al que corresponden las posiciones de `matches`
const matches = ref([]);
const info = ref(null);
const selected = ref(null);
const history = ref([]);
const dictionary = ref([]);
let nextId = 0;

const stale = computed(() => checkedText.value !== null && checkedText.value !== text.value);
const visible = computed(() => matches.value.filter((match) => !match.ignored && !dictionary.value.includes(match.word.toLowerCase())));
const fixable = computed(() => visible.value.filter((match) => match.replacements.length && match.issue_type === 'misspelling'));
const groups = computed(() => {
    const totals = {};
    for (const match of visible.value) totals[match.issue_type_label] = (totals[match.issue_type_label] || 0) + 1;
    return Object.entries(totals);
});
const segments = computed(() => {
    const value = checkedText.value || '';
    const list = [];
    let cursor = 0;
    for (const match of visible.value) {
        if (match.offset < cursor) continue;
        if (match.offset > cursor) list.push({ text: value.slice(cursor, match.offset) });
        list.push({ text: value.slice(match.offset, match.offset + match.length), match });
        cursor = match.offset + match.length;
    }
    if (cursor < value.length) list.push({ text: value.slice(cursor) });
    return list;
});
const tone = (match) => ({ misspelling: 'spelling', grammar: 'grammar' })[match.issue_type] || 'style';

function notify(message) {
    feedback.value = message;
    setTimeout(() => (feedback.value = ''), 2500);
}

async function analyze() {
    error.value = '';
    const fromUrl = source.value === 'url';
    if (fromUrl ? !url.value.trim() : !text.value.trim()) {
        error.value = fromUrl ? 'Escribe la dirección de una página pública.' : 'Escribe o pega un texto antes de revisar.';
        return;
    }
    loading.value = true;
    selected.value = null;
    // Las posiciones se calculan sobre el texto sin espacios en los extremos.
    if (!fromUrl) text.value = text.value.trim();
    try {
        const { data } = await axios.post('/api/tools/orthography-checker', { ...(fromUrl ? { url: url.value.trim() } : { text: text.value }), language: language.value, picky: picky.value });
        if (fromUrl) text.value = data.original_text;
        checkedText.value = text.value;
        history.value = [];
        matches.value = data.matches
            .map((match) => ({ ...match, key: ++nextId, word: checkedText.value.slice(match.offset, match.offset + match.length) }))
            .filter((match) => match.length > 0)
            .sort((a, b) => a.offset - b.offset);
        info.value = { truncated: data.truncated, language: data.language };
    } catch (exception) {
        error.value = await serverErrorMessage(exception, 'No pudimos revisar el texto en este momento. Inténtalo de nuevo en un minuto.');
    } finally {
        loading.value = false;
    }
}

function snapshot() {
    history.value = [...history.value.slice(-29), { text: text.value, matches: matches.value }];
}
/** Sustituye un tramo y desplaza las posiciones de los avisos siguientes. */
function replaceMatch(match, replacement) {
    const end = match.offset + match.length;
    const shift = replacement.length - match.length;
    text.value = text.value.slice(0, match.offset) + replacement + text.value.slice(end);
    checkedText.value = text.value;
    matches.value = matches.value
        .filter((item) => item.key !== match.key && (item.offset + item.length <= match.offset || item.offset >= end))
        .map((item) => (item.offset >= end ? { ...item, offset: item.offset + shift } : item));
}
function apply(match, replacement) {
    snapshot();
    replaceMatch(match, replacement);
    selected.value = null;
    notify('Corrección aplicada');
}
function applyAll() {
    snapshot();
    const total = fixable.value.length;
    // De atrás hacia delante para no mover las posiciones pendientes.
    for (const match of [...fixable.value].reverse()) replaceMatch(match, match.replacements[0]);
    selected.value = null;
    notify(`${total} ${total === 1 ? 'corrección aplicada' : 'correcciones aplicadas'}`);
}
function ignore(match) {
    snapshot();
    matches.value = matches.value.map((item) => (item.word === match.word && item.id === match.id ? { ...item, ignored: true } : item));
    selected.value = null;
}
function undo() {
    const last = history.value.pop();
    if (!last) return;
    text.value = last.text;
    checkedText.value = last.text;
    matches.value = last.matches;
    selected.value = null;
}
function saveDictionary() {
    try {
        localStorage.setItem(DICTIONARY, JSON.stringify(dictionary.value));
    } catch {
        // Sin almacenamiento, el diccionario dura hasta cerrar la página.
    }
}
function learn(match) {
    dictionary.value = [...new Set([...dictionary.value, match.word.toLowerCase()])].sort((a, b) => a.localeCompare(b, 'es'));
    selected.value = null;
    saveDictionary();
}
function forget(word) {
    dictionary.value = dictionary.value.filter((item) => item !== word);
    saveDictionary();
}
async function show(match) {
    selected.value = match.key;
    await nextTick();
    document.getElementById(`match-${match.key}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
watch(stale, (value) => value && (selected.value = null));
onMounted(() => {
    try {
        const saved = JSON.parse(localStorage.getItem(DICTIONARY));
        if (Array.isArray(saved)) dictionary.value = saved.filter((word) => typeof word === 'string');
    } catch {
        // Diccionario vacío.
    }
});
</script>

<template>
    <div class="tool-page">
        <div class="container py-4">
            <div class="row g-4">
                <div class="col-lg-7">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <div class="row g-3 align-items-end mb-3">
                                <div class="col-sm-6"><Segmented v-model="source" label="Origen del texto" :options="[['text', 'Texto'], ['url', 'Página web']]" /></div>
                                <div class="col-sm-6">
                                    <label for="spell-language" class="form-label small mb-1">Idioma</label>
                                    <select id="spell-language" v-model="language" class="form-select form-select-sm"><option v-for="[value, label] in languages" :key="value" :value="value">{{ label }}</option></select>
                                </div>
                            </div>

                            <div v-if="source === 'url'" class="mb-3">
                                <label for="spell-url" class="form-label fw-semibold">Dirección de la página</label>
                                <input id="spell-url" v-model="url" type="url" class="form-control" placeholder="https://tusitio.com/pagina" @keydown.enter="analyze" />
                            </div>
                            <div v-show="source === 'text' || checkedText !== null">
                                <label for="spell-text" class="form-label fw-semibold">Texto</label>
                                <textarea id="spell-text" v-model="text" class="form-control" rows="10" :lang="language === 'auto' ? undefined : language" spellcheck="false" placeholder="Escribe o pega tu texto aquí..."></textarea>
                                <div class="d-flex justify-content-between small mt-1">
                                    <span class="text-muted">Se revisan los primeros {{ MAX.toLocaleString('es') }} caracteres.</span>
                                    <span :class="text.length > MAX ? 'text-danger fw-semibold' : 'text-muted'">{{ text.length.toLocaleString('es') }}</span>
                                </div>
                            </div>
                            <div class="form-check my-3">
                                <input id="spell-picky" v-model="picky" class="form-check-input" type="checkbox" />
                                <label for="spell-picky" class="form-check-label small">Incluir también sugerencias de estilo</label>
                            </div>
                            <div class="d-flex flex-wrap gap-2">
                                <button type="button" class="btn btn-primary" :disabled="loading" data-share-auto-run="true" @click="analyze">
                                    <span v-if="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>{{ loading ? 'Revisando…' : 'Revisar' }}
                                </button>
                                <button type="button" class="btn btn-outline-primary" :disabled="!text" @click="copyText(text).then((ok) => notify(ok ? 'Texto copiado' : 'No se pudo copiar'))">Copiar texto</button>
                                <button type="button" class="btn btn-outline-primary" :disabled="!text" @click="downloadText(text, 'texto-corregido.txt')">Descargar</button>
                                <button type="button" class="btn btn-outline-secondary" :disabled="!history.length" @click="undo">Deshacer</button>
                            </div>
                            <p class="small text-success mb-0 mt-2" role="status">{{ feedback }}</p>
                            <div v-if="error" class="alert alert-danger small mb-0 mt-2" role="alert">{{ error }}</div>
                            <p class="small text-muted mb-0 mt-2">El texto se envía al servicio público de LanguageTool para revisarlo. No pegues contraseñas ni datos confidenciales.</p>
                        </div>
                    </div>
                </div>

                <div class="col-lg-5">
                    <div class="card shadow-sm border-0">
                        <div class="card-body p-3 p-md-4">
                            <h2 class="h6 fw-bold mb-3">Revisión</h2>
                            <p v-if="checkedText === null" class="small text-muted mb-0">Pulsa «Revisar» para ver los errores marcados en el texto.</p>
                            <p v-else-if="stale" class="small mb-0">Cambiaste el texto. Pulsa «Revisar» para actualizar los avisos.</p>
                            <template v-else>
                                <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
                                    <span class="badge" :class="visible.length ? 'text-bg-warning' : 'text-bg-success'">{{ visible.length ? `${visible.length} ${visible.length === 1 ? 'aviso' : 'avisos'}` : 'Sin errores' }}</span>
                                    <span v-for="[label, total] in groups" :key="label" class="badge bg-light text-dark border">{{ label }}: {{ total }}</span>
                                    <span v-if="language === 'auto'" class="small text-muted">Idioma: {{ info.language }}</span>
                                </div>
                                <button v-if="fixable.length" type="button" class="btn btn-sm btn-outline-primary mb-3" @click="applyAll">Corregir {{ fixable.length }} {{ fixable.length === 1 ? 'falta' : 'faltas' }} de ortografía</button>
                                <div class="tool-output marked mb-3" tabindex="0" role="region" aria-label="Texto revisado"><template v-for="(segment, index) in segments" :key="index"><button v-if="segment.match" type="button" class="mark-button" :class="[tone(segment.match), { active: selected === segment.match.key }]" :aria-label="`${segment.text.trim() || 'Espacio'}: ver sugerencias`" @click="show(segment.match)">{{ segment.text }}</button><template v-else>{{ segment.text }}</template></template></div>
                                <p v-if="info.truncated" class="alert alert-warning small">El texto supera {{ MAX.toLocaleString('es') }} caracteres: solo se revisó el principio. Divide el resto para revisarlo.</p>
                                <ul class="list-unstyled mb-0 match-list">
                                    <li v-for="match in visible" :id="`match-${match.key}`" :key="match.key" class="match" :class="[tone(match), { active: selected === match.key }]">
                                        <div class="small"><strong>{{ match.word.trim() || '(espacio)' }}</strong> <span class="text-muted">· {{ match.issue_type_label }}</span></div>
                                        <div class="small text-muted mb-2">{{ match.message }}</div>
                                        <div class="d-flex flex-wrap gap-1">
                                            <button v-for="replacement in match.replacements.slice(0, 5)" :key="replacement" type="button" class="btn btn-sm btn-success py-0" @click="apply(match, replacement)">{{ replacement.trim() || '(quitar)' }}</button>
                                            <button type="button" class="btn btn-sm btn-outline-secondary py-0" @click="ignore(match)">Ignorar</button>
                                            <button v-if="match.issue_type === 'misspelling'" type="button" class="btn btn-sm btn-outline-secondary py-0" @click="learn(match)">Añadir al diccionario</button>
                                        </div>
                                    </li>
                                </ul>
                            </template>
                            <details v-if="dictionary.length" class="small mt-3">
                                <summary>Mi diccionario ({{ dictionary.length }})</summary>
                                <div class="d-flex flex-wrap gap-1 mt-2"><button v-for="word in dictionary" :key="word" type="button" class="btn btn-sm btn-light border py-0" :aria-label="`Quitar ${word} del diccionario`" @click="forget(word)">{{ word }} ×</button></div>
                            </details>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.marked { max-height: 16rem; }
.mark-button { display: inline; padding: 0; border: 0; border-bottom: 2px solid; background: none; color: inherit; font: inherit; text-align: inherit; white-space: pre-wrap; }
.mark-button.active { background: #fff3cd; }
.spelling { border-color: #dc3545; }
.grammar { border-color: #b36b00; }
.style { border-color: #0d6efd; }
.match-list { max-height: 26rem; overflow: auto; }
.match { padding: 0.6rem 0.75rem; margin-bottom: 0.5rem; border-left: 3px solid; background: #f8fafa; border-radius: 0 0.4rem 0.4rem 0; }
.match.spelling { border-color: #dc3545; }
.match.grammar { border-color: #b36b00; }
.match.style { border-color: #0d6efd; }
.match.active { background: #fff3cd; }
</style>
