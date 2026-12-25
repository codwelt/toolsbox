<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { formatMoney, formatPercent, getCurrency, parseNumber, roundTo } from '@/lib/money';
import { commercialRound, priceBreakdown, sellingPrice } from '@/lib/pricing';

defineOptions({ layout: AppLayout });

const state = reactive({
    mode: 'price', currency: 'COP', cost: 20000, fixedFee: null, price: 40000, basis: 'margin', profit: 40, tax: null, commission: null, discount: null, rounding: '',
    list: '',
});
const money = (value) => formatMoney(roundTo(value, getCurrency(state.currency).decimals), state.currency);
const common = computed(() => ({ fixedFee: state.fixedFee, tax: state.tax, commission: state.commission }));

function calculate(cost, profit = state.profit) {
    const found = sellingPrice({ ...common.value, cost, profit, basis: state.basis, discount: state.discount });
    if (!found) return null;
    const list = roundTo(commercialRound(found.list, state.rounding), getCurrency(state.currency).decimals);
    const final = list * (1 - (state.discount || 0) / 100);
    return { list, final, ...priceBreakdown({ ...common.value, cost, price: final }) };
}
const result = computed(() => {
    if (state.mode === 'price') return calculate(state.cost ?? 0);
    const price = (state.price ?? 0) * (1 - (state.discount || 0) / 100);
    return { list: state.price ?? 0, final: price, ...priceBreakdown({ ...common.value, cost: state.cost ?? 0, price }) };
});
const rows = computed(() => {
    const data = result.value;
    if (!data) return [];
    return [
        ...(state.discount ? [['Precio de lista', money(data.list), true], [`Precio con ${formatPercent(state.discount)} de descuento`, money(data.final)]] : [['Precio de venta', money(data.final), true]]),
        ...(state.tax ? [['Impuesto incluido', money(data.taxValue)], ['Ingreso sin impuesto', money(data.net)]] : []),
        ...(state.commission ? [['Comisión', money(-data.fee)]] : []),
        ['Costo del producto', money(-(state.cost ?? 0))],
        ...(state.fixedFee ? [['Otros gastos por venta', money(-state.fixedFee)]] : []),
        ['Ganancia por unidad', money(data.profit), true],
        ['Margen sobre la venta', formatPercent(data.margin)],
        ...(data.markup === null ? [] : [['Ganancia sobre el costo', formatPercent(data.markup)]]),
    ];
});
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
const comparison = computed(() => [20, 30, 40, 50, 60].map((margin) => ({ margin, data: calculate(state.cost ?? 0, margin) })));

const products = computed(() => state.list.split('\n').filter((line) => line.trim()).slice(0, 1000).map((line) => {
    // El costo es lo último de la línea: «Camiseta azul; 18.000» o pegado desde Excel.
    const match = line.match(/^(.*?)[\t;|]?\s*([$\d][\d.,$ ]*)$/);
    const cost = match ? parseNumber(match[2]) : null;
    return { name: (match ? match[1] : line).trim().replace(/[;,|\t]+$/, ''), cost, data: cost === null ? null : calculate(cost) };
}));
const csv = () => downloadText(`\ufeffProducto;Costo;Precio;Ganancia;Margen %\n${products.value.filter((row) => row.data).map((row) => [`"${row.name.replace(/"/g, '""')}"`, row.cost, row.data.list, roundTo(row.data.profit, 2), roundTo(row.data.margin, 2)].map((value) => String(value).replace(/^(-?\d+)\.(\d+)$/, '$1,$2')).join(';')).join('\n')}`, 'precios.csv', 'text/csv');
</script>

<template>
    <ToolGrid sample :steps="[['Escribe el costo', !!state.cost], ['Agrega otros gastos', !!(state.tax || state.commission || state.fixedFee || state.discount)], ['Mira el precio', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <Panel :step="1" title="¿Qué quieres saber?" data-share-skip>
            <ChoiceCards v-model="state.mode" label="Qué quieres saber" :options="[['price', 'A cuánto vender', 'Sé cuánto me cuesta'], ['margin', 'Cuánto gano', 'Ya tengo un precio']]" />
            <div class="row g-3 mt-0">
                <Field v-slot="{ id }" label="Costo por unidad" help="Materiales, empaque y mano de obra, sin impuesto recuperable." class="col-sm-6"><NumberInput :id="id" v-model="state.cost" :currency="state.currency" /></Field>
                <template v-if="state.mode === 'price'">
                    <Field v-slot="{ id }" label="Ganancia deseada" class="col-sm-6"><NumberInput :id="id" v-model="state.profit" percent /></Field>
                    <div class="col-sm-6"><span class="form-label small fw-semibold d-block mb-1">Calculada sobre</span><Segmented v-model="state.basis" label="Base de la ganancia" :options="[['margin', 'La venta'], ['markup', 'El costo']]" /></div>
                </template>
                <Field v-else v-slot="{ id }" label="Precio de venta" help="El que paga el cliente, con impuesto." class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
            </div>
        </Panel>
        <Panel :step="2" optional title="¿Qué más sale de cada venta?" hint="Impuesto, comisiones, envíos o descuentos." data-share-skip>
            <div class="row g-3">
                <Field v-slot="{ id }" label="IVA u otro impuesto" class="col-6"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                <Field v-slot="{ id }" label="Comisión por venta" class="col-6"><NumberInput :id="id" v-model="state.commission" percent :max="100" /></Field>
                <Field v-slot="{ id }" label="Otros gastos por venta" class="col-6"><NumberInput :id="id" v-model="state.fixedFee" :currency="state.currency" /></Field>
                <Field v-slot="{ id }" label="Descuento que ofrecerás" class="col-6"><NumberInput :id="id" v-model="state.discount" percent :max="95" /></Field>
                <Field v-if="state.mode === 'price'" v-slot="{ id }" label="Redondear hacia arriba" class="col-sm-6"><select :id="id" v-model="state.rounding" class="form-select"><option value="">No redondear</option><option value="1">A la unidad</option><option value="10">A la decena</option><option value="100">A la centena</option><option value="1000">Al millar</option><option value="1000-900">Terminado en 900</option><option value="1-0.99">Terminado en 0,99</option></select></Field>
                <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
            </div>
        </Panel>
        <template #result>
            <Panel :step="3" result :title="state.mode === 'price' ? 'Véndelo así' : 'Esto ganas'">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero v-if="result" class="mb-3" :label="state.mode === 'price' ? 'Precio de venta' : 'Ganancia por unidad'" :value="money(state.mode === 'price' ? result.list : result.profit)" :note="state.mode === 'price' ? `Ganas ${money(result.profit)} en cada unidad` : `${formatPercent(result.margin)} de cada venta es ganancia`" />
                <dl v-if="result" class="result-list"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                <p v-else class="text-danger mb-0" role="alert">Con esa ganancia y esa comisión no queda dinero para cubrir el costo. Baja alguno de los porcentajes{{ state.basis === 'margin' ? ' o calcula la ganancia sobre el costo' : '' }}.</p>
                <p v-if="result && result.profit < 0" class="small text-danger mb-0" role="alert">Con este precio pierdes dinero en cada venta.</p>
            </Panel>
        </template>
        <template #below>
            <Panel v-if="state.mode === 'price'" title="Compara otras ganancias" hint="El mismo producto, con distinto margen.">
                <div class="table-responsive" tabindex="0" role="region" aria-label="Comparación de precios">
                    <table class="table mb-0"><thead><tr><th scope="col">Ganancia {{ state.basis === 'margin' ? 'sobre la venta' : 'sobre el costo' }}</th><th scope="col" class="text-end">Precio</th><th scope="col" class="text-end">Ganas por unidad</th></tr></thead>
                        <tbody><tr v-for="row in comparison" :key="row.margin"><td>{{ row.margin }} %</td><td class="text-end">{{ row.data ? money(row.data.list) : 'No es posible' }}</td><td class="text-end">{{ row.data ? money(row.data.profit) : '—' }}</td></tr></tbody></table>
                </div>
            </Panel>
            <Panel v-if="state.mode === 'price'" title="Calcula varios productos" optional hint="Pega tu lista y calcula todos los precios de una vez." data-share-skip>
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Un producto por línea: nombre y costo" help="También puedes pegar dos columnas desde Excel. Usa los porcentajes de arriba." class="col-lg-5"><textarea :id="id" v-model="state.list" rows="6" class="form-control" placeholder="Camiseta; 18.000&#10;Gorra; 9.500"></textarea></Field>
                    <div v-if="products.length" class="col-lg-7">
                        <div class="table-responsive" style="max-height: 22rem" tabindex="0" role="region" aria-label="Precios de tus productos"><table class="table table-sm"><thead><tr><th scope="col">Producto</th><th scope="col" class="text-end">Costo</th><th scope="col" class="text-end">Precio</th><th scope="col" class="text-end">Ganancia</th></tr></thead><tbody><tr v-for="(row, index) in products" :key="index"><td>{{ row.name }}</td><template v-if="row.data"><td class="text-end">{{ money(row.cost) }}</td><td class="text-end fw-bold">{{ money(row.data.list) }}</td><td class="text-end">{{ money(row.data.profit) }}</td></template><td v-else colspan="3" class="text-danger">{{ row.cost === null ? 'Falta el costo' : 'Revisa los porcentajes' }}</td></tr></tbody></table></div>
                        <button type="button" class="btn btn-sm btn-outline-primary mt-2" @click="csv">Descargar CSV para Excel</button>
                    </div>
                </div>
            </Panel>
        </template>
    </ToolGrid>
</template>
