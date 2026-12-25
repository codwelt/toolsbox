<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import CheckList from '@/Components/CheckList.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { missingFields } from '@/lib/lease';
import { formatMoney } from '@/lib/money';
import { isoDate } from '@/lib/saved';
import { contractClauses, serviceContract } from '@/lib/serviceContract';

defineOptions({ layout: AppLayout });

const person = () => ({ name: '', document: '', contact: '' });
const state = reactive({
    country: 'co', client: person(), provider: person(), service: '', deliverables: '', place: '', pay: 'total', value: null, currency: 'COP', vat: false, advance: 50, payDays: 15, payment: '',
    start: '', end: '', notice: 15, clauses: ['confidential', 'rights', 'title'], penaltyPercent: 10, city: '', date: '', paper: 'letter',
});
onMounted(() => (state.date ||= isoDate()));

const title = 'Contrato de prestación de servicios';
const sections = computed(() => serviceContract(state));
const missing = computed(() => missingFields(sections.value));
const text = computed(() => [title.toUpperCase(), ...sections.value.map(([heading, body], index) => `${index + 1}. ${heading}\n${body}`)].join('\n\n'));
const signer = (key, role) => ({ name: state[key].name || role, lines: [state[key].name && role, state[key].document].filter(Boolean) });
const document = computed(() => ({
    title, number: '', accent: '#0a6b75', paper: state.paper, logo: null, business: { name: state.service ? state.service.slice(0, 90) : 'Servicio contratado', lines: [state.city].filter(Boolean) }, meta: [],
    blocks: [...sections.value.map(([heading, body], index) => ({ type: 'text', title: `${index + 1}. ${heading.toUpperCase()}`, text: body, size: 10 })), { type: 'signatures', items: [signer('client', 'Cliente'), signer('provider', 'Contratista')] }],
}));

const used = ref(false);
function example() {
    Object.assign(state.client, { name: 'Café La Montaña S.A.S.', document: 'NIT 900.123.456-7', contact: 'cliente@example.com' });
    Object.assign(state.provider, { name: 'Ana Ejemplo', document: 'C.C. 10.000.001', contact: 'ana@example.com' });
    Object.assign(state, { service: 'diseño de la identidad visual del café', deliverables: 'Logo en tres versiones\nManual de uso de la marca\nDiseño del menú impreso', value: 3200000, payment: 'transferencia a la cuenta que indique el contratista', start: '2027-01-12', end: '2027-02-26', city: 'Medellín' });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Las partes', !!(state.client.name && state.provider.name)], ['El servicio', !!state.service], ['Precio y fechas', !!(state.value && state.start)], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['client', 'provider', 'payment', 'city', 'date']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Quiénes firman?" hint="No guardamos estos datos ni se incluyen al compartir." :summary="[state.client.name, state.provider.name].filter(Boolean).join(' y ')">
                <Segmented v-model="state.country" class="mb-3" label="País" :options="[['co', 'Colombia'], ['other', 'Otro país']]" />
                <fieldset v-for="[key, label] in [['client', 'Quien contrata (cliente)'], ['provider', 'Quien presta el servicio (contratista)']]" :key="key" class="person">
                    <legend>{{ label }}</legend>
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Nombre o razón social" class="col-sm-6"><input :id="id" v-model="state[key].name" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Tipo y número de documento" class="col-sm-6"><input :id="id" v-model="state[key].document" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Correo o dirección para avisos" class="col-12"><input :id="id" v-model="state[key].contact" type="text" class="form-control" autocomplete="off" /></Field>
                    </div>
                </fieldset>
            </Panel>
            <Panel :step="2" title="¿Qué se va a hacer?" hint="Entre más claro, menos discusiones después." :summary="state.service">
                <Field v-slot="{ id }" label="Servicio" class="mb-3"><textarea :id="id" v-model="state.service" rows="2" class="form-control grows" placeholder="diseño de la identidad visual del café"></textarea></Field>
                <Field v-slot="{ id }" label="Actividades o entregas, una por línea" class="mb-3"><textarea :id="id" v-model="state.deliverables" rows="4" class="form-control grows" placeholder="Logo en tres versiones&#10;Manual de uso de la marca"></textarea></Field>
                <Field v-slot="{ id }" label="Lugar (opcional)"><input :id="id" v-model="state.place" type="text" class="form-control" placeholder="de forma remota" /></Field>
            </Panel>
            <Panel :step="3" title="Precio, fechas y acuerdos" :summary="state.value ? formatMoney(state.value, state.currency) : ''">
                <ChoiceCards v-model="state.pay" class="mb-3" label="Forma de cobro" :options="[['total', 'Precio total', 'Por el trabajo completo', 'check2-circle'], ['month', 'Por mes', 'Servicio permanente', 'calendar3'], ['hour', 'Por hora', 'Según lo trabajado', 'clock-history']]" />
                <div class="row g-3">
                    <Field v-slot="{ id }" :label="{ total: 'Valor total', month: 'Valor de cada mes', hour: 'Valor de cada hora' }[state.pay]" class="col-sm-6"><NumberInput :id="id" v-model="state.value" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    <Field v-if="state.pay === 'total'" v-slot="{ id }" label="Anticipo al firmar" class="col-sm-6"><NumberInput :id="id" v-model="state.advance" percent :max="100" /></Field>
                    <Field v-slot="{ id }" label="Días para pagar cada cobro" class="col-sm-6"><NumberInput :id="id" v-model="state.payDays" :max="180" /></Field>
                    <Field v-slot="{ id }" label="Inicio" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Final (opcional)" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" :min="state.start" /></Field>
                    <Field v-slot="{ id }" label="Cómo se paga" class="col-12"><input :id="id" v-model="state.payment" type="text" class="form-control" placeholder="transferencia a la cuenta de ahorros…" /></Field>
                    <div class="col-12"><div class="form-check"><input id="contract-vat" v-model="state.vat" type="checkbox" class="form-check-input" /><label for="contract-vat" class="form-check-label">El precio es más IVA</label></div></div>
                </div>
                <CheckList v-model="state.clauses" class="mt-3" label="Acuerdos adicionales" :options="contractClauses" />
                <MoreOptions label="Aviso, multa, ciudad y hoja" hint="Ya tienen un valor sugerido">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Días de aviso para terminar antes" class="col-sm-6"><NumberInput :id="id" v-model="state.notice" :max="180" /></Field>
                        <Field v-if="state.clauses.includes('penalty')" v-slot="{ id }" label="Valor de la multa" class="col-sm-6"><NumberInput :id="id" v-model="state.penaltyPercent" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Ciudad" class="col-sm-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha de firma" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-sm-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <DocumentResult :step="4" title="Descarga tu contrato" :document="document" :file-name="title" @downloaded="used = true">
                <CopyButton class="w-100 mt-2" :text="text" label="Copiar texto" />
                <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.join(', ') }}.</p>
                <p class="small text-muted mt-3 mb-0">Es un borrador, no asesoría legal: pide a un abogado que lo revise. Si la persona cumple horario y recibe órdenes, un juez puede considerarlo un contrato laboral, aunque el papel diga otra cosa.</p>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>

<style scoped>
.person + .person { padding-top: 1.25rem; margin-top: 1.25rem; border-top: 1px solid var(--tb-line); }
.person legend { font-size: 1rem; font-weight: 700; }
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
