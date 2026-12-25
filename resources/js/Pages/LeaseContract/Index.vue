<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import CheckList from '@/Components/CheckList.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { leaseClauses, leaseContract, missingFields, utilities } from '@/lib/lease';
import { formatMoney } from '@/lib/money';
import { isoDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const person = () => ({ name: '', document: '', address: '', phone: '', email: '' });
const personal = ['landlord', 'tenant', 'guarantor', 'address', 'city', 'payment', 'date', 'use'];
const state = reactive({
    kind: 'home', landlord: person(), tenant: person(), guarantor: person(), withGuarantor: false, address: '', city: '', parts: '', use: '', area: null, horizontal: false,
    rent: null, admin: 'landlord', payDay: 5, payment: '', start: '', months: 12, points: null, services: ['water', 'power', 'gas', 'trash'], clauses: ['inventory', 'title'], penaltyMonths: 2, date: '', paper: 'letter',
});
onMounted(() => (state.date ||= isoDate()));

const people = computed(() => [['landlord', 'Quien arrienda (arrendador)'], ['tenant', 'Quien toma en arriendo (arrendatario)'], ...(state.withGuarantor ? [['guarantor', 'Codeudor']] : [])]);
const title = computed(() => (state.kind === 'home' ? 'Contrato de arrendamiento de vivienda urbana' : 'Contrato de arrendamiento de local comercial'));
const sections = computed(() => leaseContract(state));
const missing = computed(() => missingFields(sections.value));
const text = computed(() => [title.value.toUpperCase(), ...sections.value.map(([heading, body], index) => `${index + 1}. ${heading}\n${body}`)].join('\n\n'));
const signer = (key, role) => ({ name: state[key].name || role, lines: [state[key].name && role, state[key].document, state[key].phone].filter(Boolean) });
const document = computed(() => ({
    title: title.value, number: '', accent: '#0a6b75', paper: state.paper, logo: null,
    business: { name: state.address || 'Dirección del inmueble', lines: [state.city].filter(Boolean) }, meta: [],
    blocks: [
        ...sections.value.map(([heading, body], index) => ({ type: 'text', title: `${index + 1}. ${heading.toUpperCase()}`, text: body, size: 10 })),
        { type: 'signatures', items: [signer('landlord', 'Arrendador'), signer('tenant', 'Arrendatario')] },
        ...(state.withGuarantor ? [{ type: 'signatures', items: [signer('guarantor', 'Codeudor')] }] : []),
    ],
}));
const used = ref(false);
function example() {
    Object.assign(state.landlord, { name: 'Ana Ejemplo', document: 'C.C. 10.000.001', address: 'Carrera 1 # 2-03, Medellín', phone: '300 000 0001', email: 'ana@example.com' });
    Object.assign(state.tenant, { name: 'Luis Ejemplo', document: 'C.C. 10.000.002', address: '', phone: '300 000 0002', email: 'luis@example.com' });
    Object.assign(state, { address: 'Calle 10 # 20-30, apartamento 401', city: 'Medellín', parts: 'apartamento de tres habitaciones, un parqueadero y uso de las zonas comunes', horizontal: true, rent: 1800000, payment: 'transferencia a la cuenta que indique el arrendador', start: '2027-02-01', use: 'venta de ropa' });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Tipo de contrato', true], ['Las personas', !!(state.landlord.name && state.tenant.name)], ['El inmueble', !!state.address], ['Precio y fechas', !!(state.rent && state.start)], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="personal" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué vas a arrendar?" hint="Las reglas cambian: la vivienda tiene su propia ley." :summary="state.kind === 'home' ? 'Vivienda' : 'Local u oficina'">
                <ChoiceCards v-model="state.kind" label="Tipo de inmueble" :options="[['home', 'Vivienda', 'Casa, apartamento o apartaestudio', 'house-door'], ['shop', 'Local u oficina', 'Para un negocio', 'shop']]" />
                <div class="form-check mt-3"><input id="with-guarantor" v-model="state.withGuarantor" type="checkbox" class="form-check-input" /><label for="with-guarantor" class="form-check-label">Hay un codeudor</label></div>
            </Panel>
            <Panel :step="2" title="¿Quiénes firman?" hint="No guardamos estos datos ni se incluyen al compartir." :summary="[state.landlord.name, state.tenant.name].filter(Boolean).join(' y ')">
                <fieldset v-for="[key, label] in people" :key="key" class="person">
                    <legend>{{ label }}</legend>
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Nombre o razón social" class="col-sm-6"><input :id="id" v-model="state[key].name" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Tipo y número de documento" class="col-sm-6"><input :id="id" v-model="state[key].document" type="text" class="form-control" autocomplete="off" placeholder="C.C. 10.000.001" /></Field>
                        <Field v-slot="{ id }" label="Dirección para avisos" :help="key === 'tenant' ? 'Vacía: la del inmueble.' : ''" class="col-12"><input :id="id" v-model="state[key].address" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Teléfono" class="col-sm-6"><input :id="id" v-model="state[key].phone" type="tel" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Correo" class="col-sm-6"><input :id="id" v-model="state[key].email" type="email" class="form-control" autocomplete="off" /></Field>
                    </div>
                </fieldset>
            </Panel>
            <Panel :step="3" title="¿Cómo es el inmueble?" :summary="[state.address, state.city].filter(Boolean).join(', ')">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Dirección" class="col-sm-8"><input :id="id" v-model="state.address" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Ciudad" class="col-sm-4"><input :id="id" v-model="state.city" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Qué se entrega" class="col-12"><textarea :id="id" v-model="state.parts" rows="2" class="form-control grows" placeholder="Apartamento de dos habitaciones, un parqueadero y uso de zonas comunes"></textarea></Field>
                    <Field v-if="state.kind === 'shop'" v-slot="{ id }" label="Actividad del negocio" class="col-sm-8"><input :id="id" v-model="state.use" type="text" class="form-control" placeholder="Venta de ropa" /></Field>
                    <Field v-slot="{ id }" label="Área" class="col-sm-4"><NumberInput :id="id" v-model="state.area" unit="m²" /></Field>
                </div>
                <div class="form-check my-3"><input id="horizontal" v-model="state.horizontal" type="checkbox" class="form-check-input" /><label for="horizontal" class="form-check-label">Está en un edificio o conjunto con administración</label></div>
                <CheckList v-model="state.services" label="Servicios que paga el arrendatario" :options="utilities" />
            </Panel>
            <Panel :step="4" title="Precio, fechas y acuerdos" :summary="state.rent ? `${formatMoney(state.rent, 'COP')} al mes` : ''">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Canon mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.rent" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Días de plazo para pagar" help="Los primeros días de cada mes de contrato." class="col-sm-6"><NumberInput :id="id" v-model="state.payDay" :max="30" /></Field>
                    <Field v-slot="{ id }" label="Cómo se paga" class="col-12"><input :id="id" v-model="state.payment" type="text" class="form-control" placeholder="Transferencia a la cuenta de ahorros…" /></Field>
                    <Field v-slot="{ id }" label="Inicio" class="col-sm-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Duración" class="col-sm-6"><NumberInput :id="id" v-model="state.months" unit="meses" :max="600" /></Field>
                    <Field v-if="state.kind === 'shop'" v-slot="{ id }" label="Aumento anual: IPC más" class="col-sm-6"><NumberInput :id="id" v-model="state.points" percent :max="50" /></Field>
                    <div v-if="state.horizontal" class="col-12"><p class="small fw-semibold mb-1">¿Quién paga la administración?</p><Segmented v-model="state.admin" label="Quién paga la administración" :options="[['landlord', 'Incluida en el canon'], ['tenant', 'El arrendatario, aparte']]" /></div>
                </div>
                <CheckList v-model="state.clauses" class="mt-3" label="Acuerdos adicionales" :options="leaseClauses" />
                <MoreOptions label="Multa, fecha de firma y hoja" hint="Ya tienen un valor sugerido">
                    <div class="row g-3">
                        <Field v-if="state.clauses.includes('penalty')" v-slot="{ id }" label="Valor de la multa" class="col-sm-6"><NumberInput :id="id" v-model="state.penaltyMonths" unit="cánones" :max="12" /></Field>
                        <Field v-slot="{ id }" label="Fecha de firma" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-sm-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <DocumentResult :step="5" title="Descarga tu contrato" :document="document" file-name="Contrato de arrendamiento" @downloaded="used = true">
                <CopyButton class="w-100 mt-2" :text="text" label="Copiar texto" />
                <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.join(', ') }}.</p>
                <p class="small text-muted mt-3 mb-0">Es un borrador basado en la ley colombiana, no asesoría legal. Pide a un abogado que lo revise antes de firmar.</p>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>

<style scoped>
.person + .person { padding-top: 1.25rem; margin-top: 1.25rem; border-top: 1px solid var(--tb-line); }
.person legend { font-size: 1rem; font-weight: 700; }
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
