<script setup>
import { computed, reactive } from 'vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import ResultHero from '@/Components/ResultHero.vue';
import EmptyState from '@/Components/EmptyState.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatPercent, getCurrency, roundTo } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({
    currency: 'COP', price: 100000, cost: 50000, shipping: null, other: null, tax: null, withholding: null, goal: 20,
    plans: [{ name: 'Clásica', commission: null, fixed: null }, { name: 'Premium', commission: null, fixed: null }],
});
const money = (value) => formatMoney(roundTo(value, getCurrency(state.currency).decimals), state.currency);

const results = computed(() => state.plans.map((plan) => {
    const price = state.price ?? 0;
    const [commission, withholding, tax, goal] = [plan.commission, state.withholding, state.tax, state.goal].map((value) => (value ?? 0) / 100);
    const fee = price * commission;
    const spent = (plan.fixed ?? 0) + (state.shipping ?? 0) + (state.other ?? 0);
    const withheld = price * withholding;
    const received = price - fee - (plan.fixed ?? 0) - (state.shipping ?? 0) - withheld;
    const net = price / (1 + tax);
    const profit = received - (price - net) - (state.other ?? 0) - (state.cost ?? 0);
    // precio·(1/(1+iva)·(1 − meta) − comisión − retención) = costos
    const keep = (1 - goal) / (1 + tax) - commission - withholding;
    return { name: plan.name, ready: plan.commission !== null, fee, fixed: plan.fixed ?? 0, withheld, received, taxValue: price - net, profit, margin: net ? (profit / net) * 100 : 0, suggested: keep > 0 ? ((state.cost ?? 0) + spent) / keep : null };
}));
const ready = computed(() => results.value.filter((item) => item.ready));
const best = computed(() => (ready.value.length === 2 && ready.value[0].profit !== ready.value[1].profit ? ready.value.reduce((a, b) => (b.profit > a.profit ? b : a)) : null));
const lines = computed(() => [
    ['Precio de venta', () => money(state.price ?? 0)], ['Comisión', (item) => money(-item.fee)], ['Cargo fijo', (item) => money(-item.fixed)],
    ['Envío a tu cargo', () => money(-(state.shipping ?? 0))], ...(state.withholding ? [['Retenciones', (item) => money(-item.withheld)]] : []),
    ['Recibes en tu cuenta', (item) => money(item.received), true], ...(state.tax ? [['IVA que debes entregar', (item) => money(-item.taxValue)]] : []),
    ['Costo del producto', () => money(-(state.cost ?? 0))], ...(state.other ? [['Empaque y publicidad', () => money(-state.other)]] : []),
    ['Ganancia', (item) => money(item.profit), true], ['Margen', (item) => formatPercent(item.margin, 1)],
    [`Precio para ganar ${formatPercent(state.goal ?? 0)}`, (item) => (item.suggested ? money(item.suggested) : 'No es posible'), true],
]);

const top = computed(() => best.value || ready.value[0]);
/** Porcentajes inventados, solo para ver cómo funciona. */
function example() {
    Object.assign(state.plans[0], { commission: 12, fixed: 2500 });
    Object.assign(state.plans[1], { commission: 17, fixed: 2500 });
}
</script>

<template>
    <ToolGrid :steps="[['Tu producto', !!state.price && !!state.cost], ['Las comisiones', ready.length > 0], ['Mira cuánto ganas', ready.length > 0]]" :ready="ready.length > 0" example-label="Ver un ejemplo" @example="example">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tu producto" hint="A cuánto lo publicas y cuánto te cuesta.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Precio de venta" class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Costo del producto" class="col-sm-6"><NumberInput :id="id" v-model="state.cost" :currency="state.currency" /></Field>
                </div>
                <MoreOptions label="Envío, impuestos y margen" hint="Para un cálculo más exacto">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Envío que pagas tú" class="col-sm-6"><NumberInput :id="id" v-model="state.shipping" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Empaque y publicidad por venta" class="col-sm-6"><NumberInput :id="id" v-model="state.other" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="IVA incluido en el precio" class="col-6"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Retenciones" class="col-6"><NumberInput :id="id" v-model="state.withholding" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Margen que quieres" class="col-6"><NumberInput :id="id" v-model="state.goal" percent :max="99" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="Las comisiones de tu publicación" hint="Mercado Libre las muestra al publicar.">
                <p class="text-muted">Copia el porcentaje y el cargo fijo que Mercado Libre muestra al publicar. Cambian según el país, la categoría y el precio, por eso no los rellenamos.</p>
                <div v-for="(plan, index) in state.plans" :key="index" class="row g-3 mb-3">
                    <Field v-slot="{ id }" label="Tipo de publicación" class="col-12 col-sm-4"><input :id="id" v-model="plan.name" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Comisión" class="col-6 col-sm-4"><NumberInput :id="id" v-model="plan.commission" percent :max="100" /></Field>
                    <Field v-slot="{ id }" label="Cargo fijo" class="col-6 col-sm-4"><NumberInput :id="id" v-model="plan.fixed" :currency="state.currency" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Cuánto ganas">
                <EmptyState v-if="!ready.length" icon="calculator" title="Aquí verás tu ganancia" text="Escribe la comisión de al menos un tipo de publicación." />
                <ResultHero v-if="ready.length" class="mb-3" :label="`Ganancia por venta · ${top.name}`" :value="money(top.profit)" :note="`Recibes ${money(top.received)} en tu cuenta`" />
                <div v-if="ready.length" class="table-responsive" tabindex="0" role="region" aria-label="Resultado por tipo de publicación">
                    <table class="table mb-0 results"><thead><tr><td></td><th v-for="item in ready" :key="item.name" scope="col">{{ item.name }}</th></tr></thead>
                        <tbody><tr v-for="[label, value, strong] in lines" :key="label" :class="{ 'fw-bold': strong }"><th scope="row">{{ label }}</th><td v-for="item in ready" :key="item.name">{{ value(item) }}</td></tr></tbody></table>
                </div>
                <p v-if="best" class="mt-3 mb-0" role="status">Con {{ best.name }} ganas más en cada venta: {{ money(best.profit) }}.</p>
                <p v-if="ready.some((item) => item.profit < 0)" class="text-danger mt-2 mb-0" role="alert">Con este precio pierdes dinero en al menos un tipo de publicación.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.results th { font-weight: inherit; }
.results thead th { font-weight: 700; }
.results :is(th[scope='col'], td) { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
</style>
