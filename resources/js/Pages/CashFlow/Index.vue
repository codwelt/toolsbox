<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { cashFlow, cashFlowSheet } from '@/lib/cashflow';
import { downloadBlob } from '@/lib/files';
import { formatMoney, getCurrency } from '@/lib/money';
import { paced } from '@/lib/pace';
import { isoDate, newId } from '@/lib/saved';
import { workbook } from '@/lib/xlsx';

defineOptions({ layout: AppLayout });

const row = (id, name, value, more = {}) => ({ id, name, value, kind: 'month', from: 1, growth: null, ...more });
const state = reactive({
    currency: 'COP', start: '2027-01', count: 12, opening: 4000000, delay: 0,
    income: [row('i1', 'Ventas', 9000000, { growth: 3 })],
    expenses: [row('e1', 'Compra de productos', 4200000, { growth: 3 }), row('e2', 'Arriendo', 1500000), row('e3', 'Sueldos y aportes', 2800000), row('e4', 'Compra de equipos', 5000000, { kind: 'once', from: 3 })],
});
// El primer mes sugerido es el siguiente al de hoy; un enlace compartido conserva el suyo.
onMounted(() => {
    const [year, month] = isoDate().split('-').map(Number);
    if (state.start === '2027-01') state.start = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, '0')}`;
});
const money = (value) => formatMoney(value, state.currency);
const valid = computed(() => /^\d{4}-\d{2}$/.test(state.start) && state.start >= '2000');
const flow = computed(() => (valid.value ? cashFlow({ ...state, opening: state.opening ?? 0 }) : null));
const ready = computed(() => Boolean(flow.value && (flow.value.income.length || flow.value.expenses.length)));
const groups = [{ key: 'income', add: 'Agregar entrada', word: 'entrada' }, { key: 'expenses', add: 'Agregar salida', word: 'salida' }];
const text = computed(() => (flow.value ? ['Mes\tEntradas\tSalidas\tSaldo', ...flow.value.totals.map((item) => [item.label, item.received, item.paid, item.balance].join('\t'))].join('\n') : ''));

// -------------------- GRÁFICA --------------------
const [W, H, T, B] = [720, 260, 24, 30];
const bars = computed(() => {
    const { totals } = flow.value;
    const values = totals.map((item) => item.balance);
    const [high, low] = [Math.max(0, ...values), Math.min(0, ...values)];
    const y = (value) => T + ((high - value) / (high - low || 1)) * (H - T - B);
    const step = W / totals.length;
    const width = Math.min(44, step - 6);
    return { zero: y(0), step, items: totals.map((item, index) => ({ ...item, x: index * step + (step - width) / 2, width, center: (index + 0.5) * step, top: Math.min(y(item.balance), y(0)), height: Math.max(2, Math.abs(y(item.balance) - y(0))), edge: item === flow.value.lowest })) };
});
const hover = ref(null);

const [busy, done, error] = [ref(false), ref(''), ref('')];
async function save() {
    busy.value = true;
    error.value = '';
    try {
        await paced(async () => downloadBlob(await workbook([cashFlowSheet(flow.value)], { decimals: getCurrency(state.currency).decimals }), 'flujo-de-caja.xlsx'));
        done.value = 'Listo: el Excel está en tus descargas.';
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <ToolGrid sample :steps="[['Con cuánto empiezas', state.opening !== null], ['Lo que entra', !!flow?.income.length], ['Lo que sale', !!flow?.expenses.length], ['Mira tu caja', ready]]" :ready="ready">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Con cuánto dinero empiezas?" hint="Lo que tienes hoy en caja y bancos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Dinero disponible" class="col-sm-6"><NumberInput :id="id" v-model="state.opening" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Primer mes" class="col-6 col-sm-3"><input :id="id" v-model="state.start" type="month" class="form-control" placeholder="2027-01" /></Field>
                    <Field v-slot="{ id }" label="Meses" class="col-6 col-sm-3"><select :id="id" v-model="state.count" class="form-select"><option v-for="count in [3, 6, 12, 18, 24]" :key="count" :value="count">{{ count }}</option></select></Field>
                </div>
                <p v-if="!valid" class="small text-danger mt-2 mb-0" role="alert">Escribe el primer mes como 2027-01.</p>
                <MoreOptions label="Moneda y ventas a crédito" hint="Si tus clientes te pagan después">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Las ventas se cobran" class="col-sm-6"><select :id="id" v-model="state.delay" class="form-select"><option :value="0">El mismo mes</option><option :value="1">Un mes después</option><option :value="2">Dos meses después</option><option :value="3">Tres meses después</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel v-for="(group, position) in groups" :key="group.key" :step="position + 2" :title="position ? '¿Qué dinero sale?' : '¿Qué dinero entra?'" :hint="position ? 'Proveedores, sueldos, arriendo, impuestos, cuotas de créditos…' : 'Ventas, anticipos, préstamos o aportes de socios. «% más» es cuánto crece cada mes.'">
                <ul class="list-unstyled mb-0">
                    <li v-for="(item, index) in state[group.key]" :key="item.id" class="flow-row">
                        <input v-model="item.name" type="text" class="form-control" :aria-label="`Nombre de la ${group.word} ${index + 1}`" placeholder="Nombre" />
                        <NumberInput v-model="item.value" :currency="state.currency" :aria-label="`Valor de la ${group.word} ${index + 1}`" />
                        <select v-model="item.kind" class="form-select" :aria-label="`Frecuencia de la ${group.word} ${index + 1}`"><option value="month">Cada mes</option><option value="once">Una vez</option></select>
                        <select v-model="item.from" class="form-select" :aria-label="`Mes de la ${group.word} ${index + 1}`"><option v-for="(month, turn) in flow?.months || []" :key="month.key" :value="turn + 1">{{ item.kind === 'once' ? 'En' : 'Desde' }} {{ month.label }}</option></select>
                        <NumberInput v-if="item.kind === 'month'" v-model="item.growth" unit="% más" :max="100" :aria-label="`Aumento mensual de la ${group.word} ${index + 1}`" placeholder="0" />
                        <button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${group.word} ${index + 1}`" @click="state[group.key].splice(index, 1)">Quitar</button>
                    </li>
                </ul>
                <button type="button" class="btn btn-sm btn-outline-primary mt-2" @click="state[group.key].push(row(newId(), '', null))">{{ group.add }}</button>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result title="Tu caja en los próximos meses">
                <template v-if="ready" #actions><CopyButton :text="text" label="Copiar tabla" /></template>
                <p v-if="!ready" class="text-muted mb-0">Agrega al menos una entrada o una salida.</p>
                <template v-else>
                    <ResultHero v-if="flow.firstNegative" class="mb-3" :label="`Te quedas sin dinero en ${flow.firstNegative.label}`" :value="money(flow.missing)" note="Es lo que necesitas conseguir para no quedar en rojo" />
                    <ResultHero v-else class="mb-3" :label="`Al final de ${flow.totals.at(-1).label} tendrás`" :value="money(flow.final)" :note="`El mes más ajustado es ${flow.lowest.label}: ${money(flow.lowest.balance)}`" />
                    <p v-if="flow.firstNegative" class="small">Puedes cobrar antes, negociar plazos con tus proveedores, mover una compra grande o buscar un crédito a tiempo.</p>
                    <button type="button" class="btn btn-primary btn-main" :disabled="busy" @click="save"><ToolIcon name="download" />Descargar Excel con fórmulas</button>
                    <TaskStatus :busy="busy" text="Creando tu Excel…" :message="done" :error="error" />
                    <p class="small text-muted mt-3 mb-0">Es una proyección: compárala cada mes con lo que pasó de verdad y ajústala.</p>
                </template>
            </Panel>
        </template>
        <template v-if="ready" #below>
            <Panel title="Dinero que queda al final de cada mes" hint="Las barras hacia abajo son meses en los que no alcanza.">
                <div class="chart" @pointerleave="hover = null">
                    <svg :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="Saldo al final de cada mes. La tabla siguiente tiene los valores.">
                        <g v-for="(item, index) in bars.items" :key="item.key" @pointerenter="hover = item" @pointerdown="hover = item">
                            <rect :x="index * bars.step" y="0" :width="bars.step" :height="H" fill="transparent" />
                            <rect :x="item.x" :y="item.top" :width="item.width" :height="item.height" rx="4" :class="item.balance < 0 ? 'negative' : 'positive'" />
                            <text v-if="bars.items.length <= 12 || index % 2 === 0" :x="item.center" :y="H - 8" text-anchor="middle">{{ item.label.split(' ')[0] }}</text>
                        </g>
                        <line x1="0" :x2="W" :y1="bars.zero" :y2="bars.zero" class="axis" />
                    </svg>
                    <div v-if="hover" class="tip small" :style="{ left: `${Math.min(68, (hover.center / W) * 100)}%` }"><strong>{{ hover.label }}</strong><br />Entra: {{ money(hover.received) }}<br />Sale: {{ money(hover.paid) }}<br />Queda: {{ money(hover.balance) }}</div>
                </div>
                <div class="table-responsive mt-3" tabindex="0" role="region" aria-label="Flujo de caja por mes"><table class="table table-sm mb-0"><thead><tr><th scope="col">Mes</th><th scope="col" class="text-end">Entra</th><th scope="col" class="text-end">Sale</th><th scope="col" class="text-end">Diferencia</th><th scope="col" class="text-end">Queda en caja</th></tr></thead><tbody><tr v-for="item in flow.totals" :key="item.key"><th scope="row" class="fw-normal text-nowrap">{{ item.label }}</th><td class="text-end text-nowrap">{{ money(item.received) }}</td><td class="text-end text-nowrap">{{ money(item.paid) }}</td><td class="text-end text-nowrap">{{ money(item.net) }}</td><td class="text-end text-nowrap fw-bold" :class="{ 'text-danger': item.balance < 0 }">{{ money(item.balance) }}</td></tr></tbody></table></div>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.flow-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.4rem; padding-bottom: 0.85rem; margin-bottom: 0.85rem; border-bottom: 1px solid var(--tb-line); }
.flow-row > button { justify-self: end; grid-column: 2; }
.chart { position: relative; touch-action: pan-y; }
.chart svg { display: block; width: 100%; height: auto; }
.chart text { font-size: 14px; fill: #4d6268; }
.axis { stroke: #8a9a9e; }
.positive { fill: #0b7fab; }
.negative { fill: #c0392b; }
.tip { position: absolute; top: 0; padding: 0.5rem 0.7rem; pointer-events: none; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.5rem; box-shadow: 0 6px 16px rgba(6, 42, 51, 0.14); }
@media (max-width: 575.98px) { .chart text { font-size: 22px; } }
</style>
