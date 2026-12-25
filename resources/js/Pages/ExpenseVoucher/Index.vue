<script setup>
import { computed, reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { moneyInWords } from '@/lib/numberWords';
import { fillSampleBusiness } from '@/lib/samples';
import { longDate, newId } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    blank: false, number: '1', date: '', city: '', currency: 'COP', paper: 'letter', copies: 1, person: '', personDocument: '', concept: '', amount: null, tax: null, withholding: null, localTax: null,
    method: 'Transferencia', bank: '', reference: '', entries: [], prepared: '', approved: '',
});
const { profile, business, rememberNumber } = useBusinessDocument('egreso', state);
const money = (value) => formatMoney(value, state.currency);
const round = (value) => roundTo(value, getCurrency(state.currency).decimals);
/** Las retenciones se calculan sobre el valor antes de IVA. ICA va por mil. */
const totals = computed(() => {
    const base = state.amount ?? 0;
    const [tax, withheld, local] = [round((base * (state.tax ?? 0)) / 100), round((base * (state.withholding ?? 0)) / 100), round((base * (state.localTax ?? 0)) / 1000)];
    return { base, tax, withheld, local, net: round(base + tax - withheld - local) };
});
const accounting = computed(() => state.entries.reduce((sum, item) => ({ debit: sum.debit + (item.debit ?? 0), credit: sum.credit + (item.credit ?? 0) }), { debit: 0, credit: 0 }));
const unbalanced = computed(() => state.entries.length > 0 && round(accounting.value.debit) !== round(accounting.value.credit));
/** Asiento sugerido: el gasto y los descuentos contra el banco. La persona completa el código. */
function suggest() {
    const { base, tax, withheld, local, net } = totals.value;
    state.entries = [['Gasto o proveedor', base, null], ...(tax ? [['IVA descontable', tax, null]] : []), ...(withheld ? [['Retención en la fuente', null, withheld]] : []), ...(local ? [['Retención de ICA', null, local]] : []), [state.method === 'Efectivo' ? 'Caja' : 'Bancos', null, net]].map(([name, debit, credit]) => ({ id: newId(), code: '', name, debit, credit }));
}

const LINE = '______________________________';
const document = computed(() => {
    const { base, tax, withheld, local, net } = totals.value;
    const empty = state.blank;
    const value = (text) => (empty ? LINE : text || LINE);
    const method = [state.method, state.bank, state.reference && `N.º ${state.reference}`].filter(Boolean).join(' · ');
    const amounts = empty
        ? [['Valor', '$ ______________'], ['Descuentos', '$ ______________'], ['Total pagado', '$ ______________', true]]
        : [...(tax || withheld || local ? [['Valor', money(base)]] : []), ...(tax ? [[`IVA (${formatPercent(state.tax)})`, money(tax)]] : []), ...(withheld ? [[`Retención en la fuente (${formatPercent(state.withholding)})`, money(-withheld)]] : []), ...(local ? [[`Retención de ICA (${String(state.localTax).replace('.', ',')} por mil)`, money(-local)]] : []), ['Total pagado', money(net), true]];
    const entries = empty ? Array.from({ length: 4 }, () => [' ', ' ', ' ', ' ']) : state.entries.map((item) => [item.code, item.name, item.debit ? money(item.debit) : '', item.credit ? money(item.credit) : '']);
    return {
        title: 'Comprobante de egreso', number: empty ? '________' : state.number, accent: profile.accent, paper: state.paper, copies: state.copies, logo: profile.logo, business: business.value,
        meta: [['Ciudad', empty ? '____________' : state.city], ['Fecha', empty ? '____ / ____ / ______' : longDate(state.date)]].filter(([, text]) => text),
        blocks: [
            { type: 'table', columns: [{ label: 'Dato', width: 1 }, { label: 'Detalle', width: 3 }], rows: [
                ['Pagado a', [value(state.person), empty ? '' : state.personDocument].filter(Boolean).join(' · ')], ['Por concepto de', empty ? `${LINE}${LINE}` : state.concept || LINE], ['Forma de pago', empty ? 'Efectivo ___   Transferencia ___   Cheque ___   N.º ______________' : method],
                ['La suma de', empty ? `${LINE}${LINE}` : moneyInWords(Math.max(0, net), state.currency, { full: true })],
            ] },
            { type: 'totals', rows: amounts },
            ...(entries.length ? [{ type: 'table', columns: [{ label: 'Cuenta', width: 1.3 }, { label: 'Nombre', width: 3.5 }, { label: 'Débito', width: 2, align: 'right' }, { label: 'Crédito', width: 2, align: 'right' }], rows: entries }] : []),
            { type: 'signatures', items: [{ name: 'Elaborado por', lines: [empty ? '' : state.prepared].filter(Boolean) }, { name: 'Aprobado por', lines: [empty ? '' : state.approved].filter(Boolean) }, { name: 'Recibido por', lines: ['Documento:'] }] },
        ],
    };
});

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, { blank: false, person: 'Papelería El Punto', personDocument: 'NIT 900.000.000-1', concept: 'Compra de papelería y empaques', amount: 420000, tax: 19, withholding: 2.5, city: 'Medellín', reference: '004512' });
    suggest();
}
</script>

<template>
    <ToolGrid wide :steps="[['El pago', state.blank || !!state.amount], ['Contabilidad', state.entries.length > 0], ['Tu negocio', !!profile.name], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['personDocument', 'reference']" />
        <div data-share-skip>
            <Panel :step="1" title="¿A quién le pagaste?" hint="Deja constancia de cada salida de dinero.">
                <div class="form-check mb-3"><input id="voucher-blank" v-model="state.blank" type="checkbox" class="form-check-input" /><label for="voucher-blank" class="form-check-label">Formato en blanco para llenar a mano</label></div>
                <div v-if="!state.blank" class="row g-3">
                    <Field v-slot="{ id }" label="Pagado a" class="col-sm-6"><input :id="id" v-model="state.person" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="NIT o documento" class="col-sm-6"><input :id="id" v-model="state.personDocument" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Concepto" class="col-12"><textarea :id="id" v-model="state.concept" rows="2" class="form-control" placeholder="Ej.: arriendo de enero"></textarea></Field>
                    <Field v-slot="{ id }" label="Valor antes de IVA" class="col-sm-6"><NumberInput :id="id" v-model="state.amount" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Forma de pago" class="col-sm-6"><select :id="id" v-model="state.method" class="form-select"><option v-for="item in ['Transferencia', 'Efectivo', 'Cheque', 'Tarjeta', 'Otro']" :key="item">{{ item }}</option></select></Field>
                    <template v-if="state.method !== 'Efectivo'">
                        <Field v-slot="{ id }" label="Banco" class="col-6"><input :id="id" v-model="state.bank" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Número de operación o cheque" class="col-6"><input :id="id" v-model="state.reference" type="text" class="form-control" /></Field>
                    </template>
                </div>
                <MoreOptions v-if="!state.blank" label="IVA y retenciones" hint="Escribe los porcentajes que te indicó tu contador">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="IVA" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Retención en la fuente" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.withholding" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Retención de ICA" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.localTax" unit="‰" :max="100" /></Field>
                    </div>
                </MoreOptions>
                <MoreOptions label="Número, fecha, copias y responsables" hint="Se llenan solos o son opcionales">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Hoja" class="col-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <Field v-slot="{ id }" label="Copias por hoja" class="col-6"><select :id="id" v-model="state.copies" class="form-select"><option :value="1">Una</option><option :value="2">Original y copia</option></select></Field>
                        <template v-if="!state.blank">
                            <Field v-slot="{ id }" label="Número" class="col-6"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Fecha" class="col-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Ciudad" class="col-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Moneda" class="col-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                            <Field v-slot="{ id }" label="Elaborado por" class="col-6"><input :id="id" v-model="state.prepared" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Aprobado por" class="col-6"><input :id="id" v-model="state.approved" type="text" class="form-control" /></Field>
                        </template>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel v-if="!state.blank" :step="2" optional title="Cuentas contables" hint="Agrégalas si tu contador las necesita.">
                <ul class="list-unstyled mb-2">
                    <li v-for="(item, index) in state.entries" :key="item.id" class="entry">
                        <input v-model="item.code" type="text" class="form-control" :aria-label="`Código de la cuenta ${index + 1}`" placeholder="Código" />
                        <input v-model="item.name" type="text" class="form-control" :aria-label="`Nombre de la cuenta ${index + 1}`" placeholder="Nombre" />
                        <label class="side">Débito <NumberInput v-model="item.debit" :aria-label="`Débito de la cuenta ${index + 1}`" /></label>
                        <label class="side">Crédito <NumberInput v-model="item.credit" :aria-label="`Crédito de la cuenta ${index + 1}`" /></label>
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar cuenta ${index + 1}`" @click="state.entries.splice(index, 1)">Quitar</button>
                    </li>
                </ul>
                <p v-if="unbalanced" class="small text-danger" role="alert">Débitos y créditos no coinciden: hay {{ money(Math.abs(accounting.debit - accounting.credit)) }} de diferencia.</p>
                <div class="d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-outline-primary" :disabled="!state.amount" @click="suggest">{{ state.entries.length ? 'Volver a llenar con el pago' : 'Llenar con los datos del pago' }}</button><button type="button" class="btn btn-sm btn-outline-primary" @click="state.entries.push({ id: newId(), code: '', name: '', debit: null, credit: null })">Agregar cuenta</button></div>
            </Panel>
            <BusinessProfile v-model="profile" title="Datos de tu negocio" id-label="NIT o documento" :step="3" optional hint="Aparecen arriba del comprobante." />
        </div>
        <template #result><DocumentResult :step="4" title="Descarga tu comprobante" :document="document" :file-name="`Comprobante de egreso ${state.blank ? 'en blanco' : state.number}`" missing="Guárdalo junto con la factura o el documento soporte del pago." @downloaded="state.blank || rememberNumber(), (used = true)" /></template>
    </ToolGrid>
</template>

<style scoped>
.entry { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; padding-bottom: 0.75rem; margin-bottom: 0.75rem; border-bottom: 1px solid var(--tb-line); }
.side { font-size: 0.8rem; font-weight: 600; }
.entry > button { grid-column: 1 / -1; justify-self: end; }
</style>
