<script setup>
import { computed, reactive, ref } from 'vue';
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
import { termsConditions } from '@/lib/legal';
import { useLegalDocument } from '@/lib/useLegalDocument';

defineOptions({ layout: AppLayout });

const paymentKinds = Object.fromEntries(['tarjeta de crédito o débito', 'transferencia bancaria', 'PSE', 'billeteras digitales', 'efectivo', 'pago contra entrega'].map((item) => [item, item[0].toUpperCase() + item.slice(1)]));
const state = reactive({ number: '1', country: 'co', site: '', kind: 'store', payments: ['tarjeta de crédito o débito', 'transferencia bancaria'], delivery: '', warranty: '', returns: '', custom: false, accounts: false, content: false, area: '', date: '', paper: 'letter' });
const { profile, text, html, missing, document } = useLegalDocument('Términos y condiciones', state, termsConditions);
const sells = computed(() => state.kind !== 'info');

const used = ref(false);
const steps = computed(() => [
    ['Tu negocio', !!profile.name],
    ['Tu sitio', !!state.site],
    ...(sells.value ? [['Tus ventas', !!state.delivery]] : []),
    ['Tus usuarios', state.accounts || state.content],
    ['Descarga', used.value],
]);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, { site: 'example.com', kind: 'store', delivery: '2 a 5 días hábiles según la ciudad', warranty: 'Un año por defectos de fabricación', returns: 'Tienes 10 días para devolver el producto sin uso.', accounts: true });
}
</script>

<template>
    <ToolGrid wide wizard :steps="steps" :ready="used" @example="example">
        <SharedState :state="state" />
        <div data-share-skip>
            <BusinessProfile v-model="profile" title="Tu negocio" :step="1" hint="Quién está detrás del sitio." />
            <Panel :step="2" title="Tu sitio" hint="Según lo que elijas, el texto cambia." :summary="state.site">
                <div class="row g-3">
                    <div class="col-12"><Segmented v-model="state.country" label="País" :options="[['co', 'Colombia'], ['other', 'Otro país (general)']]" /></div>
                    <Field v-slot="{ id }" label="Sitio web" class="col-sm-6"><input :id="id" v-model="state.site" type="text" class="form-control" placeholder="tunegocio.com" /></Field>
                    <Field v-slot="{ id }" label="Vigentes desde" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Qué hace el sitio" class="col-12"><select :id="id" v-model="state.kind" class="form-select"><option value="store">Vende productos</option><option value="services">Vende servicios</option><option value="info">Solo informa o recibe contactos</option></select></Field>
                </div>
            </Panel>
            <Panel v-if="sells" :step="3" title="¿Cómo vendes?" hint="Pagos, entregas y garantía.">
                <CheckList v-model="state.payments" label="Medios de pago" :options="paymentKinds" />
                <div class="row g-3 mt-1">
                    <Field v-slot="{ id }" :label="state.kind === 'store' ? 'Plazo de entrega' : 'Plazo para prestar el servicio'" class="col-12"><input :id="id" v-model="state.delivery" type="text" class="form-control" placeholder="2 a 5 días hábiles según la ciudad" /></Field>
                    <Field v-if="state.country !== 'co'" v-slot="{ id }" label="Cambios y devoluciones" class="col-12"><input :id="id" v-model="state.returns" type="text" class="form-control" placeholder="Tienes 10 días para devolver el producto sin uso." /></Field>
                    <Field v-slot="{ id }" label="Garantía" class="col-12"><input :id="id" v-model="state.warranty" type="text" class="form-control" placeholder="Un año por defectos de fabricación" /></Field>
                </div>
                <div class="form-check mt-3"><input id="custom" v-model="state.custom" type="checkbox" class="form-check-input" /><label for="custom" class="form-check-label small">Vendo productos o servicios personalizados</label></div>
            </Panel>
            <Panel :step="sells ? 4 : 3" optional title="¿Qué pueden hacer tus usuarios?" hint="Marca lo que aplique. Si nada aplica, continúa.">
                <div class="form-check"><input id="accounts" v-model="state.accounts" type="checkbox" class="form-check-input" /><label for="accounts" class="form-check-label small">Los usuarios crean una cuenta</label></div>
                <div class="form-check"><input id="content" v-model="state.content" type="checkbox" class="form-check-input" /><label for="content" class="form-check-label small">Los usuarios publican comentarios, fotos u otro contenido</label></div>
            </Panel>
        </div>
        <template #result><LegalResult :step="steps.length" :document="document" :text="text" :html="html" :missing="missing" @downloaded="used = true" /></template>
    </ToolGrid>
</template>
