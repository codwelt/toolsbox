<script setup>
import { computed, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import TaskStatus from '@/Components/TaskStatus.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ToolIcon from '@/Components/ToolIcon.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { recipeCost, recipeSheet, units } from '@/lib/costing';
import { documentPdf } from '@/lib/document';
import { downloadBlob } from '@/lib/files';
import { formatMoney, formatNumber, formatPercent, getCurrency } from '@/lib/money';
import { paced } from '@/lib/pace';
import { newId } from '@/lib/saved';
import { workbook } from '@/lib/xlsx';

defineOptions({ layout: AppLayout });

const item = (id, name, bought, boughtUnit, price, used, usedUnit, waste = null) => ({ id, name, bought, boughtUnit, price, used, usedUnit, waste });
const state = reactive({
    currency: 'COP', name: 'Hamburguesa clásica', portions: 10,
    items: [item('a', 'Carne molida', 1, 'kg', 28000, 1500, 'g'), item('b', 'Pan', 10, 'u', 9000, 10, 'u'), item('c', 'Tomate', 1, 'kg', 4500, 500, 'g', 10), item('d', 'Queso tajado', 1, 'lb', 14000, 200, 'g')],
    labor: 25000, packaging: 600, indirect: 10, goal: 'margin', margin: 55, food: 30, tax: 8, price: null,
});
const result = computed(() => recipeCost(state));
const money = (value) => formatMoney(value, state.currency);
const ready = computed(() => result.value.materials > 0 && result.value.final !== null && !result.value.invalid);
const lines = computed(() => [
    ['Ingredientes o materiales', money(result.value.materials / (state.portions || 1))],
    ...(state.labor ? [['Mano de obra', money(state.labor / (state.portions || 1))]] : []),
    ...(result.value.extra ? [['Otros gastos', money(result.value.extra / (state.portions || 1))]] : []),
    ...(state.packaging ? [['Empaque', money(state.packaging)]] : []),
    ['Costo de cada porción', money(result.value.unit), true],
]);
const sale = computed(() => [['Precio sin impuesto', money(result.value.net)], ['Ganancia por porción', money(result.value.profit)], ['Ganancia sobre el precio', formatPercent(result.value.marginRate, 1)], ['Los ingredientes son', `${formatPercent(result.value.foodRate, 1)} del precio`]]);
const text = computed(() => [state.name, ...lines.value.map(([label, value]) => `${label}: ${value}`), `Precio de venta: ${money(result.value.final)}`, ...sale.value.map(([label, value]) => `${label}: ${value}`)].join('\n'));

const document = computed(() => ({
    title: 'Ficha de costos', number: '', accent: '#0a6b75', paper: 'letter', logo: null, business: { name: state.name || 'Receta', lines: [`${formatNumber(state.portions || 1)} porciones`] }, meta: [],
    blocks: [
        { type: 'table', columns: [{ label: 'Ingrediente', width: 3.4 }, { label: 'Usas', width: 1.9 }, { label: 'Merma', width: 1, align: 'right' }, { label: 'Costo', width: 1.6, align: 'right' }], rows: state.items.map((line, index) => [line.name || 'Ingrediente', `${formatNumber(line.used ?? 0)} ${units[line.usedUnit].label}`, formatPercent(line.waste ?? 0), money(result.value.lines[index] ?? 0)]) },
        { type: 'totals', rows: [...lines.value, ...sale.value, ['Precio de venta', money(result.value.final ?? 0), true]] },
    ],
}));
const [busy, done, error] = [ref(false), ref(''), ref('')];
async function save(kind) {
    busy.value = true;
    [done.value, error.value] = ['', ''];
    try {
        await paced(async () => downloadBlob(kind === 'pdf' ? await documentPdf(document.value) : await workbook([recipeSheet(state, result.value)], { decimals: getCurrency(state.currency).decimals }), `costeo.${kind}`));
        done.value = 'Listo: el archivo está en tus descargas.';
    } catch {
        error.value = 'No se pudo crear el archivo. Inténtalo de nuevo.';
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <ToolGrid sample :steps="[['La receta', !!state.name], ['Ingredientes', result.materials > 0 && !result.invalid], ['Otros costos', !!(state.labor || state.packaging || state.indirect)], ['Mira el precio', ready]]" :ready="ready">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué preparas o fabricas?" hint="Sirve para comida, velas, jabones, ropa o cualquier producto hecho por ti.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre" class="col-sm-8"><input :id="id" v-model="state.name" type="text" class="form-control" maxlength="90" /></Field>
                    <Field v-slot="{ id }" label="Porciones o unidades que salen" class="col-sm-4"><NumberInput :id="id" v-model="state.portions" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿Qué lleva?" hint="Escribe cómo compras cada cosa y cuánto usas para toda la receta.">
                <ol class="list-unstyled mb-0">
                    <li v-for="(line, index) in state.items" :key="line.id" class="ingredient">
                        <div class="d-flex gap-2"><input v-model="line.name" type="text" class="form-control fw-bold" :aria-label="`Ingrediente ${index + 1}`" placeholder="Ingrediente o material" /><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="state.items.length === 1" :aria-label="`Quitar ingrediente ${index + 1}`" @click="state.items.splice(index, 1)">Quitar</button></div>
                        <div class="cells">
                            <div><span class="cell-title">Compras</span><div class="pair"><NumberInput v-model="line.bought" :aria-label="`Cantidad que compras del ingrediente ${index + 1}`" /><select v-model="line.boughtUnit" class="form-select" :aria-label="`Unidad de compra del ingrediente ${index + 1}`"><option v-for="(unit, key) in units" :key="key" :value="key">{{ unit.label }}</option></select></div></div>
                            <div><span class="cell-title">Te cuesta</span><NumberInput v-model="line.price" :currency="state.currency" :aria-label="`Precio de compra del ingrediente ${index + 1}`" /></div>
                            <div><span class="cell-title">Usas</span><div class="pair"><NumberInput v-model="line.used" :aria-label="`Cantidad que usas del ingrediente ${index + 1}`" /><select v-model="line.usedUnit" class="form-select" :aria-label="`Unidad de uso del ingrediente ${index + 1}`"><option v-for="(unit, key) in units" :key="key" :value="key">{{ unit.label }}</option></select></div></div>
                            <div><span class="cell-title">Se pierde</span><NumberInput v-model="line.waste" percent :max="99" :aria-label="`Merma del ingrediente ${index + 1}`" placeholder="0" /></div>
                        </div>
                        <p v-if="result.lines[index] === null" class="small text-danger mb-0" role="alert">No se puede pasar de {{ units[line.boughtUnit].label }} a {{ units[line.usedUnit].label }}. Usa el mismo tipo de medida.</p>
                        <p v-else class="small mb-0 text-end">Costo en la receta: <strong>{{ money(result.lines[index]) }}</strong></p>
                    </li>
                </ol>
                <button type="button" class="btn btn-sm btn-outline-primary mt-2" @click="state.items.push(item(newId(), '', 1, 'kg', null, null, 'g'))">Agregar ingrediente</button>
            </Panel>
            <Panel :step="3" title="Otros costos y tu ganancia" hint="Tu tiempo también cuesta: inclúyelo.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Mano de obra de toda la receta" class="col-sm-6"><NumberInput :id="id" v-model="state.labor" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Empaque de cada porción" class="col-sm-6"><NumberInput :id="id" v-model="state.packaging" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Gas, luz y otros gastos" help="Porcentaje sobre ingredientes y mano de obra." class="col-sm-6"><NumberInput :id="id" v-model="state.indirect" percent :max="500" /></Field>
                    <Field v-slot="{ id }" label="Impuesto" help="En Colombia, muchos restaurantes cobran 8 % de impoconsumo." class="col-sm-6"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                    <div class="col-12"><Segmented v-model="state.goal" label="Cómo fijar el precio" :options="[['margin', 'Por ganancia'], ['food', 'Por costo de ingredientes']]" /></div>
                    <Field v-if="state.goal === 'margin'" v-slot="{ id }" label="Ganancia que buscas sobre el precio" class="col-sm-6"><NumberInput :id="id" v-model="state.margin" percent :max="99" /></Field>
                    <Field v-else v-slot="{ id }" label="Los ingredientes deben ser" help="En restaurantes se suele buscar entre 25 % y 35 %." class="col-sm-6"><NumberInput :id="id" v-model="state.food" percent :max="100" /></Field>
                </div>
                <MoreOptions label="Precio actual y moneda" hint="Para saber si hoy ganas o pierdes">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Precio al que vendes hoy, con impuesto" class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result title="Cuánto te cuesta y a cuánto venderlo">
                <template v-if="ready" #actions><CopyButton :text="text" /></template>
                <p v-if="!ready" class="text-muted mb-0">{{ result.invalid ? 'Corrige las medidas marcadas en rojo para calcular el precio.' : 'Completa los ingredientes y la ganancia que buscas.' }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Véndelo a" :value="money(result.final)" :note="`Cada porción te cuesta ${money(result.unit)}`" />
                    <p v-if="result.profit < 0" class="text-danger" role="alert">Con ese porcentaje pierdes {{ money(-result.profit) }} por porción: los demás costos no alcanzan a cubrirse.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in [...lines, ...sale]" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p v-if="result.current" class="current" role="status">Hoy, a {{ money(state.price) }}, {{ result.current.profit >= 0 ? 'ganas' : 'pierdes' }} <strong>{{ money(Math.abs(result.current.profit)) }}</strong> por porción ({{ formatPercent(result.current.margin, 1) }} del precio).</p>
                    <button type="button" class="btn btn-primary btn-main mt-3" :disabled="busy" @click="save('xlsx')"><ToolIcon name="download" />Descargar Excel con fórmulas</button>
                    <button type="button" class="btn btn-outline-primary w-100 mt-2" :disabled="busy" @click="save('pdf')">Descargar ficha en PDF</button>
                    <TaskStatus :busy="busy" text="Creando tu archivo…" :message="done" :error="error" />
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.ingredient { padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--tb-line); }
.cells { display: grid; grid-template-columns: 1.4fr 1fr; gap: 0.5rem; margin: 0.5rem 0; }
.cell-title { display: block; font-size: 0.8rem; font-weight: 600; }
.pair { display: grid; grid-template-columns: minmax(4rem, 1fr) minmax(0, 1.3fr); gap: 0.3rem; }
.current { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #e8f4f3; border-radius: 0.6rem; }
@media (max-width: 420px) { .cells { grid-template-columns: 1fr; } }
</style>
