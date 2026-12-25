<script setup>
import { paced } from '@/lib/pace';
import TaskStatus from '@/Components/TaskStatus.vue';
import { computed, reactive, ref, watch } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import LogoField from '@/Components/LogoField.vue';
import Panel from '@/Components/Panel.vue';
import QrBlock from '@/Components/QrBlock.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import EmptyState from '@/Components/EmptyState.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadBlob } from '@/lib/files';
import { reviewLink } from '@/lib/marketing';
import { paperSizes, plainQr, posterSvg, svgPdf, svgToPng } from '@/lib/print';
import { whatsappLink } from '@/lib/whatsapp';

defineOptions({ layout: AppLayout });

const state = reactive({
    source: '', business: '', headline: '¿Te gustó tu visita?', text: 'Escanea el código y cuéntalo en Google', accent: '#0a6b75', size: 'half', stars: true, tone: 'thanks',
});
const logo = ref(null);
const review = computed(() => reviewLink(state.source));
const link = computed(() => review.value.link);

const messages = {
    thanks: ['Después de la compra', 'Hola, gracias por elegir {negocio}. ¿Nos ayudas con una reseña en Google? Toma menos de un minuto: {enlace}'],
    service: ['Después de un servicio', 'Hola, esperamos que todo haya salido bien con {negocio}. Tu opinión nos ayuda a mejorar y orienta a otros clientes: {enlace}'],
    reminder: ['Recordatorio', 'Hola de nuevo. Si tienes un momento, nos encantaría leer tu opinión sobre {negocio} en Google: {enlace}. ¡Gracias!'],
};
const message = computed(() => messages[state.tone][1].replace('{negocio}', state.business.trim() || 'nuestro negocio').replace('{enlace}', link.value));

const poster = ref('');
let request = 0;
watch([state, logo, link], async () => {
    const current = ++request;
    if (!link.value) return (poster.value = '');
    const qr = await plainQr(link.value, { level: 'M' });
    if (current === request) poster.value = posterSvg({ ...state, size: paperSizes[state.size].mm, qr, logo: logo.value, footer: '' });
}, { deep: true });

const error = ref('');
const busy = ref(false);
async function download(kind) {
    error.value = '';
    busy.value = true;
    try {
        const { mm } = paperSizes[state.size];
        await paced(async () => {
            if (kind === 'png') downloadBlob(await svgToPng(poster.value, Math.round(mm[0] * 11.8), Math.round(mm[1] * 11.8)), 'cartel-resenas-google.png');
            else downloadBlob(await svgPdf({ page: mm, item: mm, pages: [{ svg: poster.value, items: [[0, 0]] }], dpi: 300 }), 'cartel-resenas-google.pdf');
        });
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}

const used = ref(false);
const saved = ref(false);
</script>

<template>
    <ToolGrid :steps="[['Pega tu enlace', !!link], ['Personaliza el cartel', !!state.business.trim()], ['Descarga y comparte', used]]" :ready="used" example-label="Ver un ejemplo" @example="() => Object.assign(state, { source: 'https://g.page/r/ejemplo123/review', business: 'Café La Montaña' })">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tu negocio en Google" hint="Pega el enlace y nosotros hacemos el resto.">
                <Field v-slot="{ id }" label="Enlace de reseñas, dirección de Google Maps o Place ID"><textarea :id="id" v-model="state.source" rows="3" class="form-control" placeholder="https://g.page/r/…/review" autocapitalize="none" spellcheck="false"></textarea></Field>
                <p v-if="review.error" class="small text-danger mt-2 mb-0" role="alert">{{ review.error }}</p>
                <details class="mt-3"><summary>¿Dónde encuentro mi enlace?</summary>
                    <ol class="mt-2 mb-0"><li>Con la cuenta que administra el negocio, busca su nombre en Google y elige «Pedir reseñas». Copia el enlace que aparece.</li><li>Si no lo administras, abre la ficha en Google Maps desde un computador y copia la dirección completa del navegador.</li></ol>
                </details>
            </Panel>
            <Panel :step="2" optional title="Cartel para tu local" hint="Imprímelo y ponlo en la caja o en las mesas.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre del negocio" class="col-sm-6"><input :id="id" v-model="state.business" type="text" class="form-control" maxlength="60" /></Field>
                    <Field v-slot="{ id }" label="Tamaño" class="col-sm-6"><select :id="id" v-model="state.size" class="form-select"><option v-for="(item, key) in paperSizes" :key="key" :value="key">{{ item.label }}</option></select></Field>
                    <LogoField v-model="logo" class="col-12" />
                </div>
                <MoreOptions label="Textos y color del cartel" hint="Ya vienen listos para usar">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Título" class="col-12"><input :id="id" v-model="state.headline" type="text" class="form-control" maxlength="60" /></Field>
                        <Field v-slot="{ id }" label="Instrucción" class="col-12"><input :id="id" v-model="state.text" type="text" class="form-control" maxlength="90" /></Field>
                        <Field v-slot="{ id }" label="Color" class="col-6"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field>
                        <div class="col-6 d-flex align-items-end"><div class="form-check"><input id="review-stars" v-model="state.stars" type="checkbox" class="form-check-input" /><label for="review-stars" class="form-check-label">Mostrar estrellas</label></div></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Descarga y comparte">
                <template v-if="link"><p class="tool-output small mb-2">{{ link }}</p><CopyButton main :text="link" label="Copiar enlace" @copied="used = true" /><a :href="link" target="_blank" rel="noopener" class="btn btn-outline-primary w-100 mt-2 mb-3">Probar enlace</a><QrBlock :content="link" file-name="qr-resenas-google" label="Código QR para dejar una reseña" /></template>
                <EmptyState v-else icon="qr-code" title="Aquí tendrás tu enlace y tu QR" text="Pega el dato de tu negocio para crear el enlace, el QR y el cartel." />
            </Panel>
            <Panel v-if="link" title="Mensaje para pedir la reseña">
                <template #actions><CopyButton :text="message" /></template>
                <select v-model="state.tone" class="form-select form-select-sm mb-2" aria-label="Tipo de mensaje" data-share-skip><option v-for="([label], key) in messages" :key="key" :value="key">{{ label }}</option></select>
                <p class="tool-output small mb-2">{{ message }}</p>
                <a :href="whatsappLink('', message)" target="_blank" rel="noopener" class="btn btn-sm btn-outline-primary">Enviar por WhatsApp</a>
                <p class="small text-muted mt-2 mb-0">Pídela a todos por igual. Google prohíbe ofrecer descuentos o regalos a cambio.</p>
            </Panel>
            <Panel v-if="poster" title="Vista previa del cartel">
                <div class="poster" role="img" aria-label="Cartel con código QR para dejar una reseña" v-html="poster"></div>
                <div class="d-flex flex-wrap gap-2 mt-3"><button type="button" class="btn btn-primary flex-fill" :disabled="busy" @click="download('pdf').then(() => (used = saved = true))">Descargar PDF</button><button type="button" class="btn btn-outline-primary flex-fill" :disabled="busy" @click="download('png').then(() => (used = saved = true))">Descargar PNG</button></div>
                <TaskStatus :busy="busy" text="Preparando tu cartel…" :message="saved && !error ? 'Listo: el cartel está en tus descargas.' : ''" :error="error" />
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.poster { max-width: 18rem; margin: 0 auto; border: 1px solid var(--tb-line); }
.poster :deep(svg) { display: block; width: 100%; height: auto; }
</style>
