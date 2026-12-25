<script setup>
import { reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CheckList from '@/Components/CheckList.vue';
import Field from '@/Components/Field.vue';
import LegalResult from '@/Components/LegalResult.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import { fillSampleBusiness } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { dataKinds, privacyPolicy, providers, purposes } from '@/lib/legal';
import { useLegalDocument } from '@/lib/useLegalDocument';

defineOptions({ layout: AppLayout });

const state = reactive({ number: '1', country: 'co', site: '', area: '', data: ['identity', 'contact', 'browsing'], uses: ['service', 'support', 'analytics'], partners: ['hosting', 'analytics'], cookies: true, minors: false, sensitive: false, retention: '', date: '', paper: 'letter' });
const { profile, text, html, missing, document } = useLegalDocument('Política de privacidad y tratamiento de datos personales', state, privacyPolicy);

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, { site: 'example.com', area: 'Servicio al cliente', retention: 'durante 5 años' });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Tu negocio', !!profile.name], ['Tu sitio', !!state.site], ['Qué datos pides', state.data.length > 0 && state.uses.length > 0], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" />
        <div data-share-skip>
            <BusinessProfile v-model="profile" title="Tu negocio" :step="1" hint="Quien responde por los datos de los clientes." />
            <Panel :step="2" title="Tu sitio y quién atiende" hint="A quién le escriben para pedir o borrar sus datos." :summary="state.site">
                <div class="row g-3">
                    <div class="col-12"><Segmented v-model="state.country" label="País" :options="[['co', 'Colombia'], ['other', 'Otro país (general)']]" /></div>
                    <Field v-slot="{ id }" label="Sitio web" class="col-sm-6"><input :id="id" v-model="state.site" type="text" class="form-control" placeholder="tunegocio.com" /></Field>
                    <Field v-slot="{ id }" label="Quién atiende las solicitudes" class="col-sm-6"><input :id="id" v-model="state.area" type="text" class="form-control" placeholder="Servicio al cliente" /></Field>
                    <Field v-slot="{ id }" label="Vigente desde" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Cuánto guardas los datos" class="col-sm-6"><input :id="id" v-model="state.retention" type="text" class="form-control" placeholder="durante 5 años" /></Field>
                </div>
            </Panel>
            <Panel :step="3" title="¿Qué datos pides y para qué?" hint="Marca solo lo que de verdad haces." :summary="`${state.data.length} tipos de datos`">
                <CheckList v-model="state.data" label="Datos que recolectas" :options="dataKinds" />
                <CheckList v-model="state.uses" class="mt-3" label="Para qué los usas" :options="purposes" />
                <CheckList v-model="state.partners" class="mt-3" label="Proveedores que los reciben" :options="providers" />
                <fieldset class="mt-3">
                    <legend class="small fw-semibold mb-2">Casos especiales</legend>
                    <div class="form-check"><input id="cookies" v-model="state.cookies" type="checkbox" class="form-check-input" /><label for="cookies" class="form-check-label small">El sitio usa cookies</label></div>
                    <div class="form-check"><input id="minors" v-model="state.minors" type="checkbox" class="form-check-input" /><label for="minors" class="form-check-label small">Atiendo a menores de edad</label></div>
                    <div class="form-check"><input id="sensitive" v-model="state.sensitive" type="checkbox" class="form-check-input" /><label for="sensitive" class="form-check-label small">Trato datos sensibles, como los de salud</label></div>
                </fieldset>
            </Panel>
        </div>
        <template #result><LegalResult :step="4" :document="document" :text="text" :html="html" :missing="missing" @downloaded="used = true" /></template>
    </ToolGrid>
</template>
