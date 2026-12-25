<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import QrBlock from '@/Components/QrBlock.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { utmChannels, utmUrl } from '@/lib/marketing';

defineOptions({ layout: AppLayout });

const state = reactive({ url: '', source: 'instagram', medium: 'social', campaign: '', term: '', content: '', id: '', clean: true, channels: ['instagram', 'facebook', 'whatsapp', 'email'] });
const link = computed(() => (state.source.trim() && state.medium.trim() ? utmUrl(state.url, { source: state.source, medium: state.medium, campaign: state.campaign, term: state.term, content: state.content, id: state.id }, state.clean) : ''));
const several = computed(() => utmChannels.filter((item) => state.channels.includes(item.key)).map((item) => ({ ...item, link: utmUrl(state.url, { source: item.source, medium: item.medium, campaign: state.campaign, term: state.term, content: item.key === 'stories' ? 'historias' : state.content, id: state.id }, state.clean) })));
const problem = computed(() => (state.url && !utmUrl(state.url, {}) ? 'Escribe una dirección válida, por ejemplo https://tunegocio.com/oferta.' : ''));
const csv = () => downloadText(`\ufeffCanal;Enlace\n${several.value.map((item) => `${item.label};"${item.link}"`).join('\n')}`, 'enlaces-utm.csv', 'text/csv');
const preset = ref('');
function usePreset(item) {
    preset.value = item.key;
    Object.assign(state, { source: item.source, medium: item.medium });
}
</script>

<template>
    <ToolGrid>
        <SharedState :state="state" />
        <Panel title="Datos de la campaña" data-share-skip>
            <div class="row g-3">
                <Field v-slot="{ id }" label="Página de destino" class="col-12"><input :id="id" v-model="state.url" type="url" inputmode="url" class="form-control" placeholder="https://tunegocio.com/oferta" /></Field>
                <p v-if="problem" class="small text-danger mt-1 mb-0" role="alert">{{ problem }}</p>
                <div class="col-12"><p class="small fw-semibold mb-1">Dónde la vas a publicar</p><div class="d-flex flex-wrap gap-2"><button v-for="item in utmChannels" :key="item.key" type="button" class="btn btn-sm btn-outline-secondary" :aria-pressed="preset === item.key" @click="usePreset(item)">{{ item.label }}</button></div></div>
                <Field v-slot="{ id }" label="Fuente (utm_source)" help="De dónde viene: instagram, google." class="col-sm-6"><input :id="id" v-model="state.source" type="text" class="form-control" autocapitalize="none" /></Field>
                <Field v-slot="{ id }" label="Medio (utm_medium)" help="Tipo de canal: social, email, cpc." class="col-sm-6"><input :id="id" v-model="state.medium" type="text" class="form-control" autocapitalize="none" /></Field>
                <Field v-slot="{ id }" label="Campaña (utm_campaign)" help="Un nombre que reconozcas luego." class="col-12"><input :id="id" v-model="state.campaign" type="text" class="form-control" placeholder="Ej.: rebajas de enero" /></Field>
            </div>
            <details class="mt-3"><summary>Más parámetros</summary>
                <div class="row g-3 mt-0">
                    <Field v-slot="{ id }" label="Contenido (utm_content)" help="Para distinguir dos anuncios iguales." class="col-sm-6"><input :id="id" v-model="state.content" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Término (utm_term)" help="La palabra clave pagada." class="col-sm-6"><input :id="id" v-model="state.term" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Identificador (utm_id)" class="col-sm-6"><input :id="id" v-model="state.id" type="text" class="form-control" /></Field>
                </div>
            </details>
            <div class="form-check mt-3"><input id="utm-clean" v-model="state.clean" type="checkbox" class="form-check-input" /><label for="utm-clean" class="form-check-label">Pasar a minúsculas y quitar tildes y espacios (recomendado)</label></div>
        </Panel>
        <template #result>
            <Panel title="Tu enlace">
                <template #actions><CopyButton :text="link" /></template>
                <template v-if="link"><p class="tool-output mb-3">{{ link }}</p><QrBlock :content="link" file-name="qr-campana" /></template>
                <p v-else class="text-muted mb-0">Escribe la página de destino, la fuente y el medio.</p>
            </Panel>
        </template>
        <template #below>
            <Panel title="Un enlace por canal" data-share-skip>
                <template v-if="state.url && !problem" #actions><button type="button" class="btn btn-sm btn-outline-primary" :disabled="!several.length" @click="csv">Descargar CSV</button></template>
                <div class="d-flex flex-wrap gap-3 mb-3"><div v-for="item in utmChannels" :key="item.key" class="form-check mb-0"><input :id="`channel-${item.key}`" v-model="state.channels" type="checkbox" class="form-check-input" :value="item.key" /><label :for="`channel-${item.key}`" class="form-check-label">{{ item.label }}</label></div></div>
                <ul v-if="state.url && !problem" class="list-unstyled mb-0"><li v-for="item in several" :key="item.key" class="d-flex flex-wrap align-items-center gap-2 border-top py-2"><strong class="channel">{{ item.label }}</strong><span class="flex-fill text-break small link">{{ item.link }}</span><CopyButton :text="item.link" /></li></ul>
                <p v-else class="text-muted mb-0">Escribe la página de destino para crear todos a la vez.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.channel { width: 11rem; }
.link { flex-basis: 16rem; }
</style>
