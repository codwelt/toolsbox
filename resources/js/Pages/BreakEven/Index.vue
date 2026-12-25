<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatNumber, formatPercent, getCurrency } from '@/lib/money';
import { newId } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({
    currency: 'COP', price: 25000, variable: 10000, goal: null, sales: null, days: 26,
    costs: [{ id: 'a', name: 'Arriendo', value: 1500000 }, { id: 'b', name: 'Sueldos', value: 3000000 }, { id: 'c', name: 'Servicios e internet', value: 300000 }],
});
const money = (value) => formatMoney(value, state.currency);
const units = (value) => formatNumber(value, { decimals: 0, comma: getCurrency(state.currency).comma });

const result = computed(() => {
    const fixed = state.costs.reduce((sum, item) => sum + (item.value ?? 0), 0);
    const price = state.price ?? 0;
    const margin = price - (state.variable ?? 0);
    if (margin <= 0 || !fixed) return { fixed, margin, possible: false };
    const count = Math.ceil(fixed / margin - 1e-9);
    const goalCount = Math.ceil((fixed + (state.goal ?? 0)) / margin - 1e-9);
    return { fixed, margin, possible: true, count, revenue: count * price, ratio: (margin / price) * 100, goalCount, current: state.sales === null ? null : state.sales * margin - fixed };
});
const rows = computed(() => {
    const data = result.value;
    if (!data.possible) return [];
    return [
        ['Unidades para no perder', units(data.count), true], ['Ventas necesarias al mes', money(data.revenue), true],
        ...(state.days ? [['Unidades por día de trabajo', formatNumber(data.count / state.days, { decimals: 1, comma: getCurrency(state.currency).comma })]] : []),
        ['Costos fijos al mes', money(data.fixed)], ['Aporta cada unidad', `${money(data.margin)} (${formatPercent(data.ratio, 1)})`],
        ...(state.goal ? [[`Unidades para ganar ${money(state.goal)}`, units(data.goalCount), true]] : []),
        ...(data.current === null ? [] : [[data.current >= 0 ? 'Ganancia con tus ventas actuales' : 'Pérdida con tus ventas actuales', money(data.current)]]),
    ];
});
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));

// -------------------- GRÁFICA --------------------
const [W, H, L, R, T, B] = [720, 300, 12, 100, 14, 34];
const chart = computed(() => {
    const { possible, count, goalCount, fixed } = result.value;
    if (!possible) return null;
    const max = Math.max(count * 2, goalCount * 1.2, (state.sales ?? 0) * 1.1, 2);
    const top = Math.max(max * state.price, fixed + max * (state.variable ?? 0));
    const x = (value) => L + (value / max) * (W - L - R);
    const y = (value) => H - B - (value / top) * (H - T - B);
    const income = (value) => value * state.price;
    const cost = (value) => fixed + value * (state.variable ?? 0);
    return { max, x, y, income, cost, count, endIncome: y(income(max)), endCost: y(cost(max)) };
});
const hover = ref(null);
function onMove(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = ((event.clientX - box.left) / box.width) * W;
    const share = Math.min(1, Math.max(0, (position - L) / (W - L - R)));
    hover.value = Math.round(share * chart.value.max);
}
const table = computed(() => (chart.value ? [0, 0.5, 1, 1.5, 2].map((factor) => Math.round(chart.value.count * factor)).map((count) => ({ count, income: chart.value.income(count), cost: chart.value.cost(count) })) : []));
</script>

<template>
    <ToolGrid sample :steps="[['Precio y costo', !!state.price], ['Gastos del mes', result.fixed > 0], ['Mira cuánto vender', result.possible]]" :ready="result.possible">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿A cuánto vendes y cuánto te cuesta?" hint="Piensa en una sola unidad de tu producto.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Precio de venta por unidad" help="Sin IVA." class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Costo variable por unidad" help="Producto, empaque, comisión, envío." class="col-sm-6"><NumberInput :id="id" v-model="state.variable" :currency="state.currency" /></Field>
                </div>
                <MoreOptions label="Meta, ventas actuales y moneda" hint="Para saber cuánto te falta">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Días de trabajo al mes" class="col-sm-6"><NumberInput :id="id" v-model="state.days" :max="31" /></Field>
                        <Field v-slot="{ id }" label="Ganancia que buscas al mes (opcional)" class="col-sm-6"><NumberInput :id="id" v-model="state.goal" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Unidades que vendes hoy (opcional)" class="col-sm-6"><NumberInput :id="id" v-model="state.sales" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="¿Qué pagas cada mes, vendas o no?" hint="Arriendo, sueldos, servicios, internet…">
                <ul class="list-unstyled mb-0">
                    <li v-for="(item, index) in state.costs" :key="item.id" class="cost">
                        <input v-model="item.name" type="text" class="form-control" :aria-label="`Nombre del costo ${index + 1}`" placeholder="Nombre" />
                        <NumberInput v-model="item.value" :currency="state.currency" :aria-label="`Valor del costo ${index + 1}`" />
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar costo ${index + 1}`" @click="state.costs.splice(index, 1)">Quitar</button>
                    </li>
                </ul>
                <button type="button" class="btn btn-sm btn-outline-primary mt-2" @click="state.costs.push({ id: newId(), name: '', value: null })">Agregar costo</button>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tu punto de equilibrio">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero v-if="result.possible" class="mb-3" label="Para no perder, vende al mes" :value="`${units(result.count)} unidades`" :note="`Son ${money(result.revenue)} en ventas`" />
                <dl v-if="result.possible" class="result-list"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                <p v-else-if="result.margin <= 0" class="text-danger mb-0" role="alert">El precio no alcanza a cubrir el costo de cada unidad: vender más aumenta la pérdida. Sube el precio o reduce el costo.</p>
                <p v-else class="text-muted mb-0">Agrega al menos un costo fijo para calcularlo.</p>
            </Panel>
        </template>
        <template v-if="chart" #below>
            <Panel title="Ingresos y costos según lo que vendas" hint="Donde se cruzan las líneas empiezas a ganar.">
                <div class="legend small"><span><i class="income"></i>Ingresos</span><span><i class="costs"></i>Costos totales</span></div>
                <div class="chart" @pointermove="onMove" @pointerleave="hover = null">
                    <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="`Los ingresos igualan a los costos al vender ${units(chart.count)} unidades. La tabla siguiente muestra los valores.`">
                        <line :x1="L" :x2="W - R" :y1="H - B" :y2="H - B" class="axis" />
                        <line :x1="chart.x(chart.count)" :x2="chart.x(chart.count)" :y1="T" :y2="H - B" class="guide" />
                        <line :x1="chart.x(0)" :y1="chart.y(chart.cost(0))" :x2="chart.x(chart.max)" :y2="chart.endCost" class="line costs" />
                        <line :x1="chart.x(0)" :y1="chart.y(0)" :x2="chart.x(chart.max)" :y2="chart.endIncome" class="line income" />
                        <circle :cx="chart.x(chart.count)" :cy="chart.y(chart.income(chart.count))" r="6" class="point" />
                        <text :x="chart.x(chart.count)" :y="H - 10" text-anchor="middle">{{ units(chart.count) }} unidades</text>
                        <text :x="L" :y="H - 10">0</text>
                        <text :x="W - R + 8" :y="chart.endIncome + 5">Ingresos</text>
                        <text :x="W - R + 8" :y="Math.max(chart.endCost, chart.endIncome + 18) + 5">Costos</text>
                        <line v-if="hover !== null" :x1="chart.x(hover)" :x2="chart.x(hover)" :y1="T" :y2="H - B" class="cross" />
                    </svg>
                    <div v-if="hover !== null" class="tip small" :style="{ left: `${Math.min(70, (chart.x(hover) / W) * 100)}%` }"><strong>{{ units(hover) }} unidades</strong><br />Ingresos: {{ money(chart.income(hover)) }}<br />Costos: {{ money(chart.cost(hover)) }}<br />{{ chart.income(hover) >= chart.cost(hover) ? 'Ganas' : 'Pierdes' }}: {{ money(Math.abs(chart.income(hover) - chart.cost(hover))) }}</div>
                </div>
                <div class="table-responsive mt-3" tabindex="0" role="region" aria-label="Ingresos y costos por cantidad vendida"><table class="table table-sm mb-0"><thead><tr><th scope="col">Unidades</th><th scope="col" class="text-end">Ingresos</th><th scope="col" class="text-end">Costos</th><th scope="col" class="text-end">Resultado</th></tr></thead><tbody><tr v-for="row in table" :key="row.count"><td>{{ units(row.count) }}</td><td class="text-end">{{ money(row.income) }}</td><td class="text-end">{{ money(row.cost) }}</td><td class="text-end fw-bold">{{ money(row.income - row.cost) }}</td></tr></tbody></table></div>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.cost { display: grid; grid-template-columns: 1fr 1fr auto; gap: 0.5rem; margin-bottom: 0.5rem; }
.legend { display: flex; gap: 1.25rem; margin-bottom: 0.5rem; }
.legend i { display: inline-block; width: 1rem; height: 3px; margin-right: 0.4rem; vertical-align: middle; border-radius: 2px; }
.legend .income { background: #0b7fab; }
.legend .costs { background: #d9480f; }
.chart { position: relative; touch-action: pan-y; }
.chart svg { display: block; width: 100%; height: auto; }
.chart text { font-size: 14px; fill: #4d6268; }
.axis { stroke: #b4c6ca; }
.guide { stroke: #b4c6ca; stroke-dasharray: 4 4; }
.cross { stroke: #14282d; stroke-width: 1; }
.line { stroke-width: 2; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.line.income { stroke: #0b7fab; }
.line.costs { stroke: #d9480f; }
.point { fill: #14282d; stroke: #fff; stroke-width: 2; }
.tip { position: absolute; top: 0.5rem; padding: 0.5rem 0.7rem; margin-left: 0.6rem; pointer-events: none; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.5rem; box-shadow: 0 6px 16px rgba(6, 42, 51, 0.14); }
@media (max-width: 575.98px) {
    .cost { grid-template-columns: 1fr auto; }
    .cost > :first-child { grid-column: 1 / -1; }
    .chart text { font-size: 24px; }
}
</style>
