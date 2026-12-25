<script setup>
import { computed, reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import { fillSampleBusiness } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney } from '@/lib/money';
import { moneyInWords } from '@/lib/numberWords';
import { longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    kind: 'payment', number: '1', date: '', currency: 'COP', paper: 'letter', copies: 2, blank: false,
    person: '', personDocument: '', amount: null, concept: '', method: 'Efectivo', balance: null, approved: '',
});
const { profile, business, rememberNumber } = useBusinessDocument('recibo', state);
const isCash = computed(() => state.kind === 'cash');

const LINE = '______________________________';
const document = computed(() => {
    const value = (text) => (state.blank ? LINE : text || LINE);
    const amount = state.blank ? '$ ____________________' : formatMoney(state.amount ?? 0, state.currency);
    const rows = [
        [isCash.value ? 'Pagado a' : 'Recibí de', [value(state.person), state.blank ? '' : state.personDocument].filter(Boolean).join(' · ')],
        ['La suma de', state.blank ? `${LINE}${LINE}` : moneyInWords(state.amount ?? 0, state.currency, { full: true })],
        ['Por concepto de', state.blank ? `${LINE}${LINE}` : state.concept || LINE],
        ['Forma de pago', state.blank ? LINE : state.method],
    ];
    if (!isCash.value && state.balance !== null && !state.blank) rows.push(['Saldo pendiente', formatMoney(state.balance, state.currency)]);
    return {
        title: isCash.value ? 'Recibo de caja menor' : 'Recibo de pago', number: state.blank ? '________' : state.number,
        accent: profile.accent, paper: state.paper, copies: state.copies, logo: profile.logo, business: business.value,
        meta: [['Fecha', state.blank ? '____ / ____ / ______' : longDate(state.date)]].filter(([, text]) => text),
        blocks: [
            { type: 'totals', rows: [['Valor', amount, true]] },
            { type: 'table', columns: [{ label: 'Detalle', width: 1 }, { label: ' ', width: 3 }], rows },
            { type: 'signatures', items: isCash.value ? [{ name: 'Recibido por', lines: ['Documento:'] }, { name: 'Aprobado por', lines: [state.blank ? '' : state.approved].filter(Boolean) }] : [{ name: 'Firma de quien recibe', lines: [state.blank ? '' : profile.name].filter(Boolean) }] },
        ],
    };
});

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, { kind: 'payment', blank: false, person: 'Ana Gómez', amount: 180000, concept: 'Abono al pedido 25', balance: 70000 });
}
</script>

<template>
    <ToolGrid wide :steps="[['Llena el recibo', state.blank || !!state.amount], ['Datos de tu negocio', !!profile.name], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['personDocument']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué recibo necesitas?">
                <Segmented v-model="state.kind" label="Tipo de recibo" :options="[['payment', 'Recibo de pago'], ['cash', 'Caja menor']]" />
                <p class="small text-muted mt-2">{{ isCash ? 'Para gastos pequeños que tu negocio paga en efectivo.' : 'Para dejar constancia del dinero que recibes.' }}</p>
                <div class="form-check mb-3"><input id="receipt-blank" v-model="state.blank" type="checkbox" class="form-check-input" /><label for="receipt-blank" class="form-check-label">Formato en blanco para llenar a mano</label></div>
                <div class="row g-3">
                    <template v-if="!state.blank">
                        <Field v-slot="{ id }" :label="isCash ? 'Pagado a' : 'Recibido de'" class="col-sm-6"><input :id="id" v-model="state.person" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Documento" class="col-sm-6"><input :id="id" v-model="state.personDocument" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Valor" class="col-sm-6"><NumberInput :id="id" v-model="state.amount" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Concepto" class="col-12"><textarea :id="id" v-model="state.concept" rows="2" class="form-control" :placeholder="isCash ? 'Ej.: compra de papelería' : 'Ej.: abono al pedido 25'"></textarea></Field>
                        <Field v-slot="{ id }" label="Forma de pago" class="col-6"><select :id="id" v-model="state.method" class="form-select"><option v-for="item in ['Efectivo', 'Transferencia', 'Tarjeta', 'Cheque', 'Otro']" :key="item">{{ item }}</option></select></Field>
                        <Field v-if="isCash" v-slot="{ id }" label="Aprobado por" class="col-6"><input :id="id" v-model="state.approved" type="text" class="form-control" /></Field>
                        <Field v-else v-slot="{ id }" label="Saldo pendiente (opcional)" class="col-6"><NumberInput :id="id" v-model="state.balance" :currency="state.currency" /></Field>
                    </template>
                </div>
                <MoreOptions label="Fecha, número y copias" hint="Original y copia en la misma hoja">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Tamaño de hoja" class="col-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <Field v-slot="{ id }" label="Copias por hoja" class="col-6"><select :id="id" v-model="state.copies" class="form-select"><option :value="2">Original y copia</option><option :value="1">Una</option></select></Field>
                        <Field v-if="!state.blank" v-slot="{ id }" label="Número" class="col-6"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-if="!state.blank" v-slot="{ id }" label="Fecha" class="col-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-if="!state.blank" v-slot="{ id }" label="Moneda" class="col-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <BusinessProfile v-model="profile" title="Datos de tu negocio" :step="2" optional hint="Aparecen arriba del recibo." />
        </div>
        <template #result><DocumentResult :step="3" title="Descarga tu recibo" :document="document" :file-name="`${document.title} ${state.blank ? 'en blanco' : state.number}`" missing="El PDF incluye original y copia en la misma hoja si eliges esa opción; el Word lleva un solo recibo." @downloaded="state.blank || rememberNumber(), (used = true)" /></template>
    </ToolGrid>
</template>
