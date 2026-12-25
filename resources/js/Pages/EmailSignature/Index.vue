<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { signatureHtml, signatureText } from '@/lib/signature';
import { webUrl } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({
    name: 'Laura Gómez', role: 'Directora comercial', company: 'Tu empresa', phone: '', whatsapp: '', email: '', website: '', address: '', image: '',
    instagram: '', facebook: '', linkedin: '', tiktok: '', youtube: '', design: 'side', accent: '#0a6b75', size: 14, buttonText: '', buttonUrl: '', note: '',
});
const networks = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['linkedin', 'LinkedIn'], ['tiktok', 'TikTok'], ['youtube', 'YouTube']];
const html = computed(() => signatureHtml(state));
const text = computed(() => signatureText(state));
const badLinks = computed(() => ['website', 'image', 'buttonUrl', ...networks.map(([key]) => key)].some((key) => state[key].trim() && !webUrl(state[key])));

const status = ref('');
async function copyRich() {
    try {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html.value], { type: 'text/html' }), 'text/plain': new Blob([text.value], { type: 'text/plain' }) })]);
        status.value = 'Firma copiada. Pégala en la configuración de tu correo.';
    } catch {
        status.value = 'Este navegador no permite copiarla con formato. Selecciona la vista previa y cópiala, o usa el código HTML.';
    }
}
const download = () => downloadText(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Firma</title></head><body>${html.value}</body></html>`, 'firma-correo.html', 'text/html');

const used = ref(false);
</script>

<template>
    <ToolGrid layout="half" sample :steps="[['Tus datos', !!state.name.trim()], ['Elige el diseño', true], ['Cópiala en tu correo', used]]" :ready="used">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tus datos" hint="Llena solo lo que quieras mostrar.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre" class="col-sm-6"><input :id="id" v-model="state.name" type="text" class="form-control" autocomplete="name" /></Field>
                    <Field v-slot="{ id }" label="Cargo" class="col-sm-6"><input :id="id" v-model="state.role" type="text" class="form-control" autocomplete="organization-title" /></Field>
                    <Field v-slot="{ id }" label="Empresa" class="col-sm-6"><input :id="id" v-model="state.company" type="text" class="form-control" autocomplete="organization" /></Field>
                    <Field v-slot="{ id }" label="Teléfono" class="col-sm-6"><input :id="id" v-model="state.phone" type="tel" class="form-control" autocomplete="tel" /></Field>
                    <Field v-slot="{ id }" label="WhatsApp con indicativo" class="col-sm-6"><input :id="id" v-model="state.whatsapp" type="tel" class="form-control" placeholder="+57 300 123 4567" /></Field>
                    <Field v-slot="{ id }" label="Correo" class="col-sm-6"><input :id="id" v-model="state.email" type="email" class="form-control" autocomplete="email" /></Field>
                    <Field v-slot="{ id }" label="Sitio web" class="col-sm-6"><input :id="id" v-model="state.website" type="url" class="form-control" placeholder="tunegocio.com" /></Field>
                </div>
                <MoreOptions label="Foto, logo y dirección" hint="El logo debe estar publicado en internet">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Dirección" class="col-sm-6"><input :id="id" v-model="state.address" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Dirección web del logo o la foto" help="Debe estar publicada en internet, por ejemplo en tu sitio: los correos no muestran imágenes guardadas en tu equipo." class="col-12"><input :id="id" v-model="state.image" type="url" class="form-control" placeholder="https://tunegocio.com/logo.png" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="Elige el diseño">
                <div>
                    <Segmented v-model="state.design" label="Diseño" :options="[['side', 'Lateral'], ['stack', 'Vertical'], ['simple', 'Sencilla']]" />
                    <div class="row g-3 my-1"><Field v-slot="{ id }" label="Color" class="col-6"><input :id="id" v-model="state.accent" type="color" class="form-control form-control-color w-100" /></Field><Field v-slot="{ id }" label="Tamaño de letra" class="col-6"><select :id="id" v-model="state.size" class="form-select"><option :value="12">Pequeña</option><option :value="14">Normal</option><option :value="16">Grande</option></select></Field></div>
                </div>
            </Panel>
            <Panel optional title="Redes, botón y nota" hint="Pega los enlaces de tus perfiles.">
                <div class="row g-3">
                    <Field v-for="[key, label] in networks" :key="key" v-slot="{ id }" :label="`Enlace de ${label}`" class="col-sm-6"><input :id="id" v-model="state[key]" type="url" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Texto del botón" class="col-sm-6"><input :id="id" v-model="state.buttonText" type="text" class="form-control" placeholder="Agenda una cita" /></Field>
                    <Field v-slot="{ id }" label="Enlace del botón" class="col-sm-6"><input :id="id" v-model="state.buttonUrl" type="url" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Aviso legal o nota" class="col-12"><textarea :id="id" v-model="state.note" rows="2" class="form-control"></textarea></Field>
                </div>
                <p v-if="badLinks" class="small text-danger mt-2 mb-0" role="alert">Alguno de los enlaces no es válido y no se incluirá.</p>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Cópiala en tu correo">
                <!-- signatureHtml escapa todos los datos y solo admite enlaces http, https, mailto y tel. -->
                <div class="signature" tabindex="0" role="region" aria-label="Vista previa de la firma" v-html="html"></div>
                <button type="button" class="btn btn-primary btn-main mt-3" @click="copyRich().then(() => (used = true))">Copiar firma</button>
                <div class="d-flex flex-wrap gap-2 mt-2"><CopyButton :text="html" label="Copiar HTML" @copied="used = true" /><button type="button" class="btn btn-sm btn-outline-primary" @click="download">Descargar HTML</button></div>
                <p class="small mt-2 mb-0" role="status">{{ status }}</p>
                <details class="mt-3" open><summary class="fw-semibold">Cómo instalarla</summary><ul class="mt-2 mb-0"><li><strong>Gmail:</strong> Configuración, Ver todos los ajustes, General, Firma. Pega y guarda los cambios.</li><li><strong>Outlook:</strong> Configuración, Correo, Redactar y responder (en algunas versiones, Cuentas y Firmas). Pega y guarda.</li><li><strong>Apple Mail:</strong> Ajustes, Firmas. Desmarca «Usar siempre mi tipo de letra» y pega.</li></ul></details>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.signature { padding: 1rem; overflow-x: auto; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
</style>
