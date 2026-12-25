<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { formatMoney, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { amortize, effectiveAnnual, periodRate } from '@/lib/pricing';

defineOptions({ layout: AppLayout });

const state = reactive({ currency: 'COP', amount: 10000000, rate: 24, rateKind: 'ea', term: 24, termUnit: 'months', frequency: 12, system: 'french', insurance: null, extra: null });
const all = ref(false);
const money = (value) => formatMoney(value, state.currency);
const round = (value) => roundTo(value, getCurrency(state.currency).decimals);

const periods = computed(() => {
    const months = Math.min(600, Math.max(0, state.term ?? 0)) * (state.termUnit === 'years' ? 12 : 1);
    return Math.min(1200, Math.round((Math.min(months, 600) * state.frequency) / 12));
});
const rate = computed(() => periodRate(state.rate, state.rateKind, state.frequency));
const loan = computed(() => {
    if (!state.amount || !periods.value) return null;
    const options = { amount: state.amount, rate: rate.value, periods: periods.value, system: state.system, insurance: state.insurance, round };
    const plain = amortize(options);
    return state.extra ? { ...amortize({ ...options, extra: state.extra }), saved: plain.interest, before: plain.rows.length } : plain;
});
const names = { 12: 'mes', 24: 'quincena', 4: 'trimestre' };
const rows = computed(() => {
    if (!loan.value) return [];
    const { rows: list, interest, insurance, total, saved, before } = loan.value;
    return [
        [state.system === 'french' ? `Cuota por ${names[state.frequency]}` : 'Primera cuota (va bajando)', money(list[0].payment), true],
        ...(state.system === 'german' ? [['Última cuota', money(list.at(-1).payment)]] : []),
        ['Número de cuotas', String(list.length)], ['Total de intereses', money(interest)], ...(insurance ? [['Total de seguros y cargos', money(insurance)]] : []), ['Total a pagar', money(total), true],
        ['Tasa efectiva anual', formatPercent(effectiveAnnual(rate.value, state.frequency))], [`Tasa por ${names[state.frequency]}`, formatPercent(rate.value * 100, 3)],
        ...(state.extra ? [['Ahorro en intereses por abonos', money(saved - interest)], ['Cuotas que te ahorras', String(before - list.length)]] : []),
    ];
});
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
const csvNumber = (value) => String(value).replace('.', ',');
const csv = () => downloadText(`\ufeffCuota;Pago;Interés;Capital;Seguro;Saldo\n${loan.value.rows.map((row) => [row.number, row.payment, row.interest, row.capital, row.insurance, row.balance].map(csvNumber).join(';')).join('\n')}`, 'tabla-de-amortizacion.csv', 'text/csv');
</script>

<template>
    <ToolGrid sample :steps="[['Escribe el préstamo', !!loan], ['Mira la cuota', !!loan]]" :ready="!!loan">
        <SharedState :state="state" />
        <Panel :step="1" title="¿Cuánto vas a pedir?" hint="Monto, tasa y plazo, como te los dio la entidad." data-share-skip>
            <div class="row g-3">
                <Field v-slot="{ id }" label="Monto" class="col-12"><NumberInput :id="id" v-model="state.amount" :currency="state.currency" /></Field>
                <Field v-slot="{ id }" label="Tasa de interés" class="col-sm-6"><NumberInput :id="id" v-model="state.rate" percent :max="1000" /></Field>
                <Field v-slot="{ id }" label="Cómo te dieron la tasa" class="col-sm-6"><select :id="id" v-model="state.rateKind" class="form-select"><option value="ea">Efectiva anual (E. A.)</option><option value="monthly">Mensual (M. V.)</option><option value="nominal">Nominal anual (N. A. o TNA)</option></select></Field>
                <Field v-slot="{ id }" label="Plazo" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.term" :max="600" /></Field>
                <Field v-slot="{ id }" label="En" class="col-6 col-sm-3"><select :id="id" v-model="state.termUnit" class="form-select"><option value="months">Meses</option><option value="years">Años</option></select></Field>
            </div>
            <MoreOptions label="Tipo de cuota, seguros y abonos" hint="Lo normal es cuota fija cada mes">
                <div class="row g-3">
                    <div class="col-12"><span class="form-label small fw-semibold d-block mb-1">Tipo de cuota</span><Segmented v-model="state.system" label="Tipo de cuota" :options="[['french', 'Cuota fija'], ['german', 'Abono fijo a capital']]" /></div>
                    <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Pagos" class="col-sm-6"><select :id="id" v-model="state.frequency" class="form-select"><option :value="12">Cada mes</option><option :value="24">Cada quincena</option><option :value="4">Cada trimestre</option></select></Field>
                    <Field v-slot="{ id }" label="Seguro u otro cargo por cuota" class="col-sm-6"><NumberInput :id="id" v-model="state.insurance" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Abono extra en cada cuota" class="col-sm-6"><NumberInput :id="id" v-model="state.extra" :currency="state.currency" /></Field>
                </div>
            </MoreOptions>
        </Panel>
        <template #result>
            <Panel :step="2" result title="Lo que pagarás">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero v-if="loan" class="mb-3" :label="rows[0][0]" :value="rows[0][1]" :note="`${loan.rows.length} cuotas. Pagarás ${money(loan.interest)} en intereses`" />
                <dl v-if="loan" class="result-list"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                <p v-else class="text-muted mb-0">Escribe el monto y el plazo.</p>
                <p class="small text-muted mt-2 mb-0">Cálculo informativo. La entidad puede sumar otros cobros.</p>
            </Panel>
        </template>
        <template v-if="loan" #below>
            <Panel title="Tabla de amortización" hint="Cuánto de cada cuota es interés y cuánto baja la deuda.">
                <template #actions><button type="button" class="btn btn-sm btn-outline-primary" @click="csv">Descargar CSV para Excel</button></template>
                <div class="table-responsive" style="max-height: 32rem" tabindex="0" role="region" aria-label="Tabla de amortización"><table class="table table-sm mb-0 numbers"><thead><tr><th scope="col">Cuota</th><th scope="col">Pago</th><th scope="col">Interés</th><th scope="col">Capital</th><th scope="col">Saldo</th></tr></thead><tbody><tr v-for="row in all ? loan.rows : loan.rows.slice(0, 12)" :key="row.number"><td>{{ row.number }}</td><td>{{ money(row.payment) }}</td><td>{{ money(row.interest) }}</td><td>{{ money(row.capital) }}</td><td>{{ money(row.balance) }}</td></tr></tbody></table></div>
                <button v-if="loan.rows.length > 12" type="button" class="btn btn-sm btn-outline-secondary mt-3" @click="all = !all">{{ all ? 'Ver menos' : `Ver las ${loan.rows.length} cuotas` }}</button>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.numbers :is(th, td):not(:first-child) { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
