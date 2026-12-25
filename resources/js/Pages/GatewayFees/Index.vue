<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { CONVERSION, checkedAt, gatewayFee, markets, plans } from '@/lib/gateways';
import { formatMoney, formatNumber, formatPercent, getCurrency, roundTo } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ mode: 'receive', market: 'co', plan: 'wompi', amount: 100000, percent: 2.65, fixed: 700, vat: 19, other: null, exchange: null });
const market = computed(() => markets[state.market]);
const options = computed(() => plans.filter((plan) => plan.market === state.market));
const chosen = computed(() => plans.find((plan) => plan.key === state.plan));
const name = computed(() => (chosen.value ? chosen.value.name : 'Otra pasarela'));

function choose(key) {
    state.plan = key;
    const plan = plans.find((item) => item.key === key);
    if (plan) Object.assign(state, { percent: plan.percent, fixed: plan.fixed, vat: market.value.vat });
}
function changeMarket(key) {
    if (key === state.market) return;
    const before = { co: 100000, mx: 1000, usd: 100 };
    if (state.amount === before[state.market]) state.amount = before[key];
    Object.assign(state, { market: key, exchange: null });
    choose(options.value[0].key);
}
const round = (value) => roundTo(value, getCurrency(market.value.currency).decimals);
const money = (value) => formatMoney(value, market.value.currency);
const calculate = (percent, fixed, vat = state.vat) => gatewayFee({ mode: state.mode, amount: state.amount, percent, fixed, vat, other: state.other }, round);
const ready = computed(() => Boolean(state.amount) && state.percent !== null);
const result = computed(() => (ready.value ? calculate(state.percent, state.fixed) : null));
const lines = computed(() => (result.value ? [
    ['Le cobras a tu cliente', money(result.value.price)], [`Comisión (${formatPercent(state.percent)}${state.fixed ? ` + ${money(state.fixed)}` : ''})`, money(-result.value.commission)],
    ...(result.value.vat ? [[`IVA de la comisión (${formatPercent(state.vat)})`, money(-result.value.vat)]] : []), ...(result.value.withheld ? [['Retenciones', money(-result.value.withheld)]] : []),
    ['Recibes', money(result.value.net)],
] : []));
const text = computed(() => lines.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
const local = computed(() => (state.market === 'usd' && state.exchange && result.value ? result.value.net * state.exchange * (1 - CONVERSION / 100) : null));
/** Todas las tarifas publicadas del mismo mercado, de menor a mayor costo. */
const table = computed(() => (state.amount ? options.value.map((plan) => ({ ...plan, ...calculate(plan.percent, plan.fixed, market.value.vat) })).sort((a, b) => a.price - a.net - (b.price - b.net)) : []));
</script>

<template>
    <ToolGrid sample :steps="[['Tu cobro', !!state.amount], ['La pasarela', state.percent !== null], ['Mira cuánto recibes', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto vas a cobrar?">
                <Segmented :model-value="state.market" class="mb-3" label="Dónde cobras" :options="Object.entries(markets).map(([key, { label }]) => [key, label])" @update:model-value="changeMarket" />
                <ChoiceCards v-model="state.mode" class="mb-3" label="Qué quieres saber" :options="[['receive', 'Cuánto recibo', 'Ya sé el precio de venta'], ['charge', 'Cuánto debo cobrar', 'Quiero recibir un valor exacto']]" />
                <Field v-slot="{ id }" :label="state.mode === 'receive' ? 'Valor de la venta' : 'Valor que quieres recibir'"><NumberInput :id="id" v-model="state.amount" :currency="market.currency" /></Field>
            </Panel>
            <Panel :step="2" title="¿Con qué pasarela?" :hint="`Tarifas publicadas, revisadas en ${checkedAt}. Compáralas con las de tu cuenta.`">
                <ChoiceCards :model-value="state.plan" label="Pasarela" :options="[...options.map((plan) => [plan.key, plan.name, plan.detail]), ['custom', 'Otra', 'Escribe su tarifa']]" @update:model-value="choose" />
                <div class="row g-3 mt-0">
                    <Field v-slot="{ id }" label="Comisión" class="col-6"><NumberInput :id="id" v-model="state.percent" percent :max="100" /></Field>
                    <Field v-slot="{ id }" label="Cargo fijo" class="col-6"><NumberInput :id="id" v-model="state.fixed" :currency="market.currency" /></Field>
                </div>
                <MoreOptions label="Impuestos y retenciones" hint="IVA de la comisión y otros descuentos">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="IVA sobre la comisión" class="col-sm-6"><NumberInput :id="id" v-model="state.vat" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Retenciones sobre la venta" help="Pregunta a tu contador cuáles te aplican." class="col-sm-6"><NumberInput :id="id" v-model="state.other" percent :max="100" /></Field>
                    </div>
                </MoreOptions>
                <Field v-if="state.market === 'usd'" v-slot="{ id }" label="Valor de un dólar en tu moneda" :help="`Opcional. PayPal descuenta ${CONVERSION} % al convertir el pago.`" class="mt-3"><NumberInput :id="id" v-model="state.exchange" /></Field>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result :title="state.mode === 'receive' ? 'Lo que te queda' : 'Lo que debes cobrar'">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!ready" class="text-muted mb-0">Escribe el valor y la comisión.</p>
                <p v-else-if="!result" class="text-danger mb-0" role="alert">Las comisiones suman 100 % o más. Revísalas.</p>
                <template v-else>
                    <ResultHero class="mb-3" :label="`${state.mode === 'receive' ? 'Recibes con' : 'Cobra con'} ${name}`" :value="money(state.mode === 'receive' ? result.net : result.price)" :note="`La comisión se lleva el ${formatPercent(result.cost)} de la venta`" />
                    <p v-if="result.net < 0" class="text-danger" role="alert">La comisión es mayor que la venta.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in lines" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div><div v-if="local"><dt>En tu moneda, ya convertido</dt><dd>{{ formatNumber(local) }}</dd></div></dl>
                    <template v-if="table.length > 1">
                        <h3 class="h6 fw-bold mt-3">{{ state.mode === 'receive' ? 'Con el mismo cobro recibirías' : 'Para recibir lo mismo cobrarías' }}</h3>
                        <dl class="result-list"><div v-for="plan in table" :key="plan.key" :class="{ 'fw-bold': plan.key === state.plan }"><dt>{{ plan.name }}<span class="d-block small text-muted">{{ plan.detail }}</span></dt><dd>{{ money(state.mode === 'receive' ? plan.net : plan.price) }}</dd></div></dl>
                    </template>
                    <p class="small text-muted mb-0">No incluye cuotas sin interés, retiros ni contracargos. La tarifa de tu cuenta puede ser distinta: revísala en el panel de la pasarela.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
