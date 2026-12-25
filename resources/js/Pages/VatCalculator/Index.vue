<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatPercent, getCurrency, roundTo } from '@/lib/money';

defineOptions({ layout: AppLayout });

// Tarifa general y reducidas más comunes. La persona puede escribir otra.
const countries = [
    ['CO', 'Colombia', 'COP', 'IVA', [19, 5]], ['MX', 'México', 'MXN', 'IVA', [16, 8]], ['AR', 'Argentina', 'ARS', 'IVA', [21, 10.5, 27]],
    ['BO', 'Bolivia', 'BOB', 'IVA', [13]], ['CL', 'Chile', 'CLP', 'IVA', [19]], ['CR', 'Costa Rica', 'CRC', 'IVA', [13, 4, 2, 1]],
    ['EC', 'Ecuador', 'USD', 'IVA', [15]], ['SV', 'El Salvador', 'USD', 'IVA', [13]], ['ES', 'España', 'EUR', 'IVA', [21, 10, 4]],
    ['GT', 'Guatemala', 'GTQ', 'IVA', [12]], ['HN', 'Honduras', 'HNL', 'ISV', [15, 18]], ['NI', 'Nicaragua', 'NIO', 'IVA', [15]],
    ['PA', 'Panamá', 'USD', 'ITBMS', [7, 10, 15]], ['PY', 'Paraguay', 'PYG', 'IVA', [10, 5]], ['PE', 'Perú', 'PEN', 'IGV', [18]],
    ['DO', 'República Dominicana', 'DOP', 'ITBIS', [18, 16]], ['UY', 'Uruguay', 'UYU', 'IVA', [22, 10]], ['VE', 'Venezuela', 'VES', 'IVA', [16, 8]],
].map(([code, name, currency, tax, rates]) => ({ code, name, currency, tax, rates }));

const state = reactive({ country: 'CO', mode: 'add', amount: 100000, rate: 19, income: null, vat: null, local: null });
const country = computed(() => countries.find((item) => item.code === state.country) || countries[0]);
function selectCountry(event) {
    state.country = event.target.value;
    state.rate = country.value.rates[0];
    state.local = null;
}

const result = computed(() => {
    const round = (value) => roundTo(value, getCurrency(country.value.currency).decimals);
    const amount = state.amount ?? 0;
    const rate = (state.rate ?? 0) / 100;
    const base = state.mode === 'add' ? round(amount) : round(amount / (1 + rate));
    const tax = state.mode === 'add' ? round(base * rate) : round(amount - base);
    const income = round((base * (state.income ?? 0)) / 100);
    const vat = round((tax * (state.vat ?? 0)) / 100);
    const local = round((base * (state.local ?? 0)) / 1000);
    return { base, tax, total: round(base + tax), income, vat, local, net: round(base + tax - income - vat - local) };
});
const money = (value) => formatMoney(value, country.value.currency);
const hasWithholding = computed(() => Boolean(state.income || state.vat || state.local));
const rows = computed(() => {
    const { base, tax, total, income, vat, local, net } = result.value;
    const name = country.value.tax;
    return [
        [`Valor sin ${name}`, base], [`${name} (${formatPercent(state.rate ?? 0)})`, tax], [`Total con ${name}`, total, true],
        ...(state.income ? [[`Retención en la fuente (${formatPercent(state.income)})`, -income]] : []),
        ...(state.vat ? [[`Retención de ${name} (${formatPercent(state.vat)})`, -vat]] : []),
        ...(state.local ? [[`Retención de ICA (${String(state.local).replace('.', ',')} ‰)`, -local]] : []),
        ...(hasWithholding.value ? [['Neto a recibir', net, true]] : []),
    ];
});
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${money(value)}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Escribe el valor', !!state.amount], ['Retenciones', hasWithholding], ['Mira el total', !!state.amount]]" :ready="!!state.amount">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" :title="state.mode === 'add' ? `¿A qué valor le sumas el ${country.tax}?` : `¿De qué valor quitas el ${country.tax}?`">
                <Segmented v-model="state.mode" label="Operación" :options="[['add', `Agregar ${country.tax}`], ['remove', `Quitar ${country.tax}`]]" />
                <div class="row g-3 mt-0">
                    <Field v-slot="{ id }" :label="state.mode === 'add' ? `Valor sin ${country.tax}` : `Valor con ${country.tax} incluido`" class="col-12"><NumberInput :id="id" v-model="state.amount" :currency="country.currency" class="form-control-lg" /></Field>
                    <Field v-slot="{ id }" label="País" class="col-sm-6"><select :id="id" :value="state.country" class="form-select" @change="selectCountry"><option v-for="item in countries" :key="item.code" :value="item.code">{{ item.name }}</option></select></Field>
                    <Field v-slot="{ id }" :label="`Tarifa de ${country.tax}`" class="col-sm-6"><NumberInput :id="id" v-model="state.rate" percent :max="100" /></Field>
                    <div class="col-12 d-flex flex-wrap gap-2"><button v-for="rate in country.rates" :key="rate" type="button" class="btn btn-sm btn-outline-secondary" :aria-pressed="state.rate === rate" @click="state.rate = rate">{{ formatPercent(rate) }}</button></div>
                </div>
                <p class="small text-muted mt-3 mb-0">Las tarifas son las habituales de cada país; algunos productos tienen otra o están exentos. Puedes escribir la que corresponda.</p>
            </Panel>
            <Panel :step="2" optional title="¿Te hacen retenciones?" hint="Si no sabes, déjalo vacío.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Retención en la fuente o renta" help="Sobre el valor sin impuesto." class="col-sm-6"><NumberInput :id="id" v-model="state.income" percent :max="100" /></Field>
                    <Field v-slot="{ id }" :label="`Retención de ${country.tax}`" help="Sobre el impuesto." class="col-sm-6"><NumberInput :id="id" v-model="state.vat" percent :max="100" /></Field>
                    <Field v-if="state.country === 'CO'" v-slot="{ id }" label="Retención de ICA" help="Por mil, según el municipio." class="col-sm-6"><NumberInput :id="id" v-model="state.local" unit="‰" :max="1000" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="El resultado">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero class="mb-3" :label="hasWithholding ? 'Neto a recibir' : state.mode === 'add' ? `Total con ${country.tax}` : `Valor sin ${country.tax}`" :value="money(hasWithholding ? result.net : state.mode === 'add' ? result.total : result.base)" :note="`${country.tax}: ${money(result.tax)}`" />
                <dl class="result-list"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div></dl>
            </Panel>
        </template>
    </ToolGrid>
</template>
