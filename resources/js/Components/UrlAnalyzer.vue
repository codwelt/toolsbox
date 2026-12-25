<script setup>
import axios from 'axios';
import { ref, useId } from 'vue';
import { serverErrorMessage } from '@/lib/httpError';
import EmptyState from '@/Components/EmptyState.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';

/** Herramientas que analizan una página, por dirección o pegando su HTML. Ranuras: summary (el veredicto) y details. */
const props = defineProps({
    endpoint: { type: String, required: true },
    action: { type: String, default: 'Analizar' },
    allowHtml: { type: Boolean, default: false },
    resultTitle: { type: String, default: 'Tu resultado' },
    icon: { type: String, default: 'search' },
    promises: { type: Array, default: () => [] }, // qué va a saber la persona, antes de analizar
    extra: { type: Object, default: () => ({}) }, // datos adicionales de la petición
});
const result = defineModel({ type: Object, default: null });
const id = useId();
const mode = ref('url');
const url = ref('');
const html = ref('');
const loading = ref(false);
const error = ref('');

async function run() {
    error.value = '';
    const pasted = props.allowHtml && mode.value === 'html';
    if (pasted ? !html.value.trim() : !url.value.trim()) {
        error.value = pasted ? 'Pega el código HTML de la página.' : 'Escribe la dirección de la página, por ejemplo https://tusitio.com';
        return;
    }
    loading.value = true;
    result.value = null;
    try {
        const { data } = await axios.post(props.endpoint, { ...props.extra, ...(pasted ? { html: html.value } : { url: url.value.trim() }) });
        result.value = data;
    } catch (exception) {
        error.value = await serverErrorMessage(exception, 'No pudimos leer la página. Puede que no responda o que bloquee las visitas automáticas.');
    } finally {
        loading.value = false;
    }
}

function example() {
    mode.value = 'url';
    url.value = 'https://codwelt.com';
    return run();
}
</script>

<template>
    <ToolGrid :steps="[['Escribe la dirección', !!result], ['Lee el resultado', !!result]]" :ready="!!result" @example="example">
        <Panel :step="1" title="¿Qué página revisamos?" hint="La tuya o cualquiera que sea pública.">
            <form novalidate @submit.prevent="run">
                <div v-if="allowHtml" class="mb-3"><Segmented v-model="mode" label="Origen de la página" :options="[['url', 'Dirección web'], ['html', 'Pegar HTML']]" /></div>
                <template v-if="mode === 'url'">
                    <label :for="`${id}-url`" class="form-label fw-semibold">Dirección de la página</label>
                    <input :id="`${id}-url`" v-model="url" data-share-key="url" type="url" inputmode="url" class="form-control form-control-lg" placeholder="https://tusitio.com" autocomplete="url" />
                </template>
                <template v-else>
                    <label :for="`${id}-html`" class="form-label fw-semibold">Código HTML</label>
                    <textarea :id="`${id}-html`" v-model="html" data-share-key="html" data-share-legacy="textarea:v-" class="form-control font-monospace small" rows="8" spellcheck="false" placeholder="<!doctype html>…"></textarea>
                    <p class="form-text mb-0">Útil para páginas sin publicar o con acceso restringido. El código se envía a nuestro servidor solo para analizarlo y no se guarda.</p>
                </template>
                <slot />
                <button type="submit" class="btn btn-primary btn-main mt-3" :disabled="loading" data-share-auto-run="true">
                    <span v-if="loading" class="spinner-border spinner-border-sm" aria-hidden="true"></span>{{ loading ? 'Analizando…' : action }}
                </button>
                <p class="visually-hidden" role="status">{{ loading ? 'Analizando la página' : result ? 'Análisis terminado' : '' }}</p>
                <div v-if="error" class="alert alert-danger mb-0 mt-3" role="alert">{{ error }}</div>
            </form>
        </Panel>
        <template #result>
            <Panel :step="2" result :title="result ? resultTitle : loading ? 'Leyendo la página…' : 'Qué vas a saber'">
                <slot v-if="result" name="summary" />
                <EmptyState v-else-if="loading" :icon="icon" title="Suele tardar unos segundos" text="No cierres esta página." />
                <ul v-else class="promises">
                    <li v-for="text in promises" :key="text"><ToolIcon name="check2-circle" />{{ text }}</li>
                </ul>
                <div v-if="result?.used_fallback" class="alert alert-warning small mt-3 mb-0">El sitio no permitió la lectura directa. Usamos un lector público que solo entrega el texto, así que parte de los datos no se pudo comprobar{{ allowHtml ? '. Para un análisis completo, pega el HTML de la página' : '' }}.</div>
            </Panel>
        </template>
        <template v-if="result" #below><slot name="details" /></template>
    </ToolGrid>
</template>

<style scoped>
.promises { display: grid; gap: 0.9rem; padding: 0; margin: 0; font-size: 1.05rem; list-style: none; }
.promises li { display: flex; gap: 0.7rem; line-height: 1.4; }
.promises :deep(svg) { flex: none; margin-top: 0.2rem; color: var(--bs-primary); }
</style>
