<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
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
import { formatMoney, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { effectiveAnnual } from '@/lib/pricing';
import { addMonths, installmentPlan, instructionLetter, promissoryNote } from '@/lib/promissory';
import { isoDate, longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const person = () => ({ name: '', document: '', contact: '' });
const state = reactive({
    kind: 'note', debtor: person(), guarantor: person(), withGuarantor: false, creditor: person(), value: null, currency: 'COP', mode: 'once', due: '', count: 6, first: '', rate: null, late: 'max', lateRate: null,
    number: '1', date: '', city: '', place: '', acceleration: true, reason: '', paper: 'letter',
});
onMounted(() => {
    state.date ||= isoDate();
    state.due ||= addMonths(state.date, 3);
    state.first ||= addMonths(state.date, 1);
});
const blank = computed(() => state.kind === 'blank');
const bill = computed(() => state.kind === 'bill');
const plan = computed(() => (state.kind === 'note' && state.mode === 'parts' ? installmentPlan({ ...state, round: (value) => roundTo(value, getCurrency(state.currency).decimals) }) : null));
const parts = computed(() => promissoryNote({ ...state, blank: blank.value }, plan.value));
const letter = computed(() => (blank.value ? instructionLetter(state) : []));
const missing = computed(() => missingFields([...parts.value, ...letter.value].map((item) => ['', item])));
const yearly = computed(() => (state.rate ? effectiveAnnual(state.rate / 100, 12) : 0));
const badDate = computed(() => !blank.value && state.mode === 'once' && state.due && state.date && state.due < state.date);
const money = (value) => formatMoney(value, state.currency);

const signer = (key, role) => ({ name: state[key].name || role, lines: [state[key].name && role, state[key].document, state[key].contact].filter(Boolean) });
const title = computed(() => (bill.value ? 'Letra de cambio' : 'Pagaré'));
const document = computed(() => ({
    title: title.value, number: state.number, accent: '#0a6b75', paper: state.paper, logo: null,
    business: { name: blank.value ? 'Por $ __________________' : state.value ? `Por ${money(state.value)}` : 'Valor', lines: [] },
    meta: [['Ciudad', state.city], ['Fecha', longDate(state.date)]].filter(([, value]) => value),
    blocks: [
        ...parts.value.map((text) => ({ type: 'text', text, size: 11 })),
        { type: 'signatures', items: [signer('debtor', bill.value ? 'Acepta (deudor)' : 'Deudor'), ...(state.withGuarantor ? [signer('guarantor', bill.value ? 'Avalista' : 'Codeudor')] : []), ...(bill.value ? [signer('creditor', 'Girador')] : [])] },
        ...(plan.value ? [{ type: 'text', text: 'Plan de pagos', bold: true, size: 12, keep: true }, { type: 'table', columns: [{ label: 'Cuota', width: 1 }, { label: 'Fecha', width: 3 }, { label: 'Interés', width: 2, align: 'right' }, { label: 'Capital', width: 2, align: 'right' }, { label: 'Pago', width: 2, align: 'right' }, { label: 'Saldo', width: 2, align: 'right' }], rows: plan.value.rows.map((row) => [String(row.number), longDate(row.date), money(row.interest), money(row.capital), money(row.payment), money(row.balance)]) }] : []),
        ...(letter.value.length ? [{ type: 'text', text: 'Carta de instrucciones', bold: true, size: 14, keep: true }, ...letter.value.map((text) => ({ type: 'text', text, size: 10 })), { type: 'signatures', items: [signer('debtor', 'Deudor')] }] : []),
    ],
}));

const used = ref(false);
function example() {
    Object.assign(state.debtor, { name: 'Luis Ejemplo', document: 'C.C. 10.000.001', contact: '300 000 0001' });
    Object.assign(state.creditor, { name: 'Ana Ejemplo', document: 'C.C. 10.000.002' });
    Object.assign(state, { kind: 'note', value: 6000000, mode: 'parts', count: 6, rate: 1.5, city: 'Medellín', reason: 'préstamo de dinero' });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Qué documento', true], ['Quién debe y a quién', !!(state.debtor.name && state.creditor.name)], ['Cuánto y cuándo', blank ? !!state.reason : !!state.value], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['debtor', 'guarantor', 'creditor', 'city', 'place', 'reason', 'number']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué necesitas?" hint="Los tres sirven para respaldar una deuda." :summary="title">
                <ChoiceCards v-model="state.kind" label="Documento" :options="[['note', 'Pagaré', 'El deudor promete pagar', 'file-earmark-check'], ['bill', 'Letra de cambio', 'Orden de pago que el deudor acepta', 'file-earmark-text'], ['blank', 'Pagaré en blanco', 'Con carta de instrucciones', 'pen']]" />
            </Panel>
            <Panel :step="2" title="¿Quién debe y a quién?" hint="No guardamos estos datos ni se incluyen al compartir." :summary="[state.debtor.name, state.creditor.name].filter(Boolean).join(' a ')">
                <template v-for="[key, label] in [['debtor', 'Quien debe'], ['guarantor', bill ? 'Avalista' : 'Codeudor'], ['creditor', 'A quien se le paga']]" :key="key">
                    <fieldset v-if="key !== 'guarantor' || state.withGuarantor" class="person">
                        <legend>{{ label }}</legend>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre completo" class="col-sm-6"><input :id="id" v-model="state[key].name" type="text" class="form-control" autocomplete="off" /></Field>
                            <Field v-slot="{ id }" label="Tipo y número de documento" class="col-sm-6"><input :id="id" v-model="state[key].document" type="text" class="form-control" autocomplete="off" /></Field>
                            <Field v-slot="{ id }" label="Teléfono o dirección (opcional)" class="col-12"><input :id="id" v-model="state[key].contact" type="text" class="form-control" autocomplete="off" /></Field>
                        </div>
                    </fieldset>
                    <div v-if="key === 'debtor'" class="form-check mt-3"><input id="with-guarantor" v-model="state.withGuarantor" type="checkbox" class="form-check-input" /><label for="with-guarantor" class="form-check-label">Alguien más responde por la deuda</label></div>
                </template>
            </Panel>
            <Panel :step="3" :title="blank ? '¿Qué deuda respalda?' : '¿Cuánto y cuándo se paga?'" :summary="state.value && !blank ? money(state.value) : ''">
                <Field v-if="blank" v-slot="{ id }" label="Negocio o crédito que respalda" class="mb-3"><input :id="id" v-model="state.reason" type="text" class="form-control" placeholder="compra de mercancía a crédito" /></Field>
                <div v-else class="row g-3">
                    <Field v-slot="{ id }" label="Valor de la deuda" class="col-sm-6"><NumberInput :id="id" v-model="state.value" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    <div v-if="!bill" class="col-12"><Segmented v-model="state.mode" label="Forma de pago" :options="[['once', 'Un solo pago'], ['parts', 'Cuotas mensuales']]" /></div>
                    <Field v-if="bill || state.mode === 'once'" v-slot="{ id }" label="Fecha de pago" class="col-sm-6"><input :id="id" v-model="state.due" type="date" class="form-control" :min="state.date" /></Field>
                    <template v-else>
                        <Field v-slot="{ id }" label="Número de cuotas" class="col-sm-6"><NumberInput :id="id" v-model="state.count" :max="120" /></Field>
                        <Field v-slot="{ id }" label="Primera cuota" class="col-sm-6"><input :id="id" v-model="state.first" type="date" class="form-control" :min="state.date" /></Field>
                    </template>
                    <Field v-slot="{ id }" label="Interés mensual (opcional)" :help="yearly ? `Equivale a ${formatPercent(yearly)} efectivo anual.` : ''" class="col-sm-6"><NumberInput :id="id" v-model="state.rate" percent :max="20" /></Field>
                </div>
                <p v-if="badDate" class="small text-danger mt-3 mb-0" role="alert">La fecha de pago es anterior a la fecha del documento.</p>
                <p v-if="state.rate" class="small text-muted mt-3 mb-0">Cobrar más de la tasa de usura es delito en Colombia. Compara la efectiva anual con la que publica cada mes la Superintendencia Financiera.</p>
                <MoreOptions label="Mora, ciudad, número y hoja" hint="Ya tienen un valor sugerido">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Intereses de mora" class="col-sm-6"><select :id="id" v-model="state.late" class="form-select"><option value="max">La tasa máxima legal</option><option value="fixed">Un porcentaje fijo</option></select></Field>
                        <Field v-if="state.late === 'fixed'" v-slot="{ id }" label="Mora mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.lateRate" percent :max="20" /></Field>
                        <Field v-slot="{ id }" label="Ciudad donde se firma" class="col-sm-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Lugar de pago" help="Si lo dejas vacío, es la misma ciudad." class="col-sm-6"><input :id="id" v-model="state.place" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha del documento" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Número" class="col-6 col-sm-3"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-6 col-sm-3"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <div v-if="state.kind === 'note' && state.mode === 'parts'" class="col-12"><div class="form-check"><input id="acceleration" v-model="state.acceleration" type="checkbox" class="form-check-input" /><label for="acceleration" class="form-check-label">Si no se paga una cuota, se puede cobrar todo el saldo</label></div></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <DocumentResult :step="4" :title="bill ? 'Descarga tu letra' : 'Descarga tu pagaré'" :document="document" :file-name="title" @downloaded="used = true">
                <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.join(', ') }}.</p>
                <p v-if="plan" class="small mt-3 mb-0">Se pagan <strong>{{ money(plan.total) }}</strong> en total; {{ money(plan.interest) }} son intereses.</p>
                <p class="small text-muted mt-3 mb-0">Está pensado para Colombia. Imprime un solo original y guárdalo: sin él es difícil cobrar. Cuando te paguen, devuélvelo. Para montos altos, pide a un abogado que lo revise.</p>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>

<style scoped>
.person { margin-top: 1.25rem; }
.person:first-child { margin-top: 0; }
.person legend { font-size: 1rem; font-weight: 700; }
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
