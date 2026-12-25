<script setup>
import { paced } from '@/lib/pace';
import TaskStatus from '@/Components/TaskStatus.vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import Field from '@/Components/Field.vue';
import LogoField from '@/Components/LogoField.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { createZip, downloadBlob, downloadText } from '@/lib/files';
import { cardBack, cardDesigns, cardFront, cardSizes, gridPositions, paperSizes, plainQr, svgPdf, svgToPng } from '@/lib/print';
import { buildContent } from '@/lib/qr';
import { webUrl } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ name: 'Laura Gómez', role: 'Directora comercial', company: 'Tu empresa', phone: '300 123 4567', email: 'laura@tuempresa.com', website: 'tuempresa.com', address: '', design: 'band', accent: '#0a6b75', size: 'latin', paper: 'letter', back: 'contact', caption: 'Escanéame y guarda mi contacto' });
const logo = ref(null);

const contact = computed(() => {
    const [firstName, ...rest] = state.name.trim().split(/\s+/);
    return buildContent('vcard', { firstName, lastName: rest.join(' '), org: state.company, jobTitle: state.role, mobile: state.phone, workPhone: '', cardEmail: state.email, cardUrl: webUrl(state.website), address: state.address, note: '' });
});
const mm = computed(() => cardSizes[state.size].mm);
const front = ref('');
const back = ref('');
let request = 0;
async function draw(bleed = 0) {
    const qrContent = state.back === 'contact' ? contact.value : state.back === 'web' ? webUrl(state.website) : '';
    const options = { size: mm.value, design: state.design, accent: state.accent, card: state, logo: logo.value, bleed };
    const qr = qrContent ? await plainQr(qrContent, { margin: 0 }) : '';
    return [cardFront(options), state.back === 'none' ? '' : cardBack({ ...options, qr, caption: state.caption })];
}
async function refresh() {
    const current = ++request;
    const result = await draw().catch(() => null);
    if (result && current === request) [front.value, back.value] = result;
}
onMounted(refresh);
watch([state, logo], refresh, { deep: true });

const busy = ref(false);
const error = ref('');
async function run(action) {
    busy.value = true;
    error.value = '';
    try {
        await paced(action);
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
const perSheet = computed(() => gridPositions(paperSizes[state.paper].mm, mm.value).length);
const sheet = () => run(async () => {
    const page = paperSizes[state.paper].mm;
    const items = gridPositions(page, mm.value);
    const sides = (await draw()).filter(Boolean);
    downloadBlob(await svgPdf({ page, item: mm.value, pages: sides.map((svg) => ({ svg, items })), cutMarks: true }), 'tarjetas-para-imprimir.pdf');
});
const press = () => run(async () => {
    const page = mm.value.map((value) => value + 6);
    const sides = (await draw(3)).filter(Boolean);
    downloadBlob(await svgPdf({ page, item: page, pages: sides.map((svg) => ({ svg, items: [[0, 0]] })), dpi: 600 }), 'tarjeta-para-imprenta.pdf');
});
const image = () => run(async () => {
    const size = mm.value.map((value) => Math.round(value * 20));
    const items = [{ name: 'tarjeta-frente.png', blob: await svgToPng(front.value, ...size) }];
    if (!back.value) return downloadBlob(items[0].blob, items[0].name);
    items.push({ name: 'tarjeta-reverso.png', blob: await svgToPng(back.value, ...size) });
    downloadBlob(await createZip(items), 'tarjeta-de-presentacion.zip');
});
const saveContact = () => downloadText(contact.value.replace(/\n/g, '\r\n'), 'contacto.vcf', 'text/vcard');

const used = ref(false);
</script>

<template>
    <ToolGrid wide sample :steps="[['Tus datos', !!state.name.trim()], ['Elige el diseño', true], ['Descarga e imprime', used]]" :ready="used">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tus datos" hint="Mira cómo cambia la tarjeta mientras escribes.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre" class="col-sm-6"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="60" /></Field>
                    <Field v-slot="{ id }" label="Cargo o profesión" class="col-sm-6"><input :id="id" v-model="state.role" type="text" class="form-control" maxlength="60" /></Field>
                    <Field v-slot="{ id }" label="Empresa" class="col-sm-6"><input :id="id" v-model="state.company" type="text" class="form-control" maxlength="60" /></Field>
                    <Field v-slot="{ id }" label="Teléfono" class="col-sm-6"><input :id="id" v-model="state.phone" type="tel" class="form-control" maxlength="40" /></Field>
                    <Field v-slot="{ id }" label="Correo" class="col-sm-6"><input :id="id" v-model="state.email" type="email" class="form-control" maxlength="80" /></Field>
                    <Field v-slot="{ id }" label="Sitio web" class="col-sm-6"><input :id="id" v-model="state.website" type="text" class="form-control" maxlength="80" /></Field>
                    <Field v-slot="{ id }" label="Dirección" class="col-12"><input :id="id" v-model="state.address" type="text" class="form-control" maxlength="90" /></Field>
                    <LogoField v-model="logo" class="col-12" />
                </div>
            </Panel>
            <Panel :step="2" title="Elige el diseño">
                <Segmented v-model="state.design" label="Diseño" wrap :options="cardDesigns" />
                <div class="row g-3 mt-0">
                    <Field v-slot="{ id }" label="Color" class="col-sm-6"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field>
                </div>
                <MoreOptions label="Medida y reverso" hint="Tarjeta latina, con QR para guardar tu contacto">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Medida" class="col-sm-6"><select :id="id" v-model="state.size" class="form-select"><option v-for="(size, key) in cardSizes" :key="key" :value="key">{{ size.label }}</option></select></Field>
                        <Field v-slot="{ id }" label="Reverso" class="col-sm-6"><select :id="id" v-model="state.back" class="form-select"><option value="contact">QR para guardar el contacto</option><option value="web">QR hacia el sitio web</option><option value="plain">Solo la marca</option><option value="none">Sin reverso</option></select></Field>
                        <Field v-if="state.back !== 'none'" v-slot="{ id }" label="Texto del reverso" class="col-sm-6"><input :id="id" v-model="state.caption" type="text" class="form-control" maxlength="80" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Descarga tu tarjeta">
                <div class="card-face" role="img" aria-label="Frente de la tarjeta" v-html="front"></div>
                <div v-if="back" class="card-face mt-3" role="img" aria-label="Reverso de la tarjeta" v-html="back"></div>
                <button type="button" class="btn btn-primary btn-main mt-3" :disabled="busy" @click="sheet().then(() => (used = true))">PDF con {{ perSheet }} tarjetas para imprimir</button>
                <div class="row g-2 mt-1 align-items-end">
                    <Field v-slot="{ id }" label="Imprimir en casa" class="col-6"><select :id="id" v-model="state.paper" class="form-select" data-share-skip><option value="letter">Hoja carta</option><option value="a4">Hoja A4</option></select></Field>
                    <div class="col-6"><button type="button" class="btn btn-outline-primary w-100" :disabled="busy" @click="press().then(() => (used = true))">PDF para imprenta</button></div>
                </div>
                <div class="d-flex flex-wrap gap-2 mt-3"><button type="button" class="btn btn-sm btn-outline-primary" :disabled="busy" @click="image().then(() => (used = true))">Imagen PNG</button><button type="button" class="btn btn-sm btn-outline-primary" :disabled="!contact" @click="saveContact">Contacto (.vcf)</button></div>
                <p class="small text-muted mt-3 mb-0">El PDF para imprenta agrega 3 mm de sangrado por lado. Al imprimir en casa, usa el tamaño real (100 %) y dos caras.</p>
                <TaskStatus :busy="busy" text="Preparando tus tarjetas…" :message="used && !error ? 'Listo: el archivo está en tus descargas.' : ''" :error="error" />
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.card-face { aspect-ratio: 9 / 5; max-width: 32rem; margin-inline: auto; }
.card-face :deep(svg) { display: block; width: 100%; height: auto; border: 1px solid var(--tb-line); border-radius: 0.3rem; }
</style>
