<script setup>
import { computed, reactive, watch } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { baskets, draftBasket, incomeTables, incomeYears, yearTax } from '@/lib/ecuadorTax';
import { formatMoney, formatNumber, formatPercent } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ year: 2027, kind: 'employee', income: 24000, costs: null, dependents: 0, special: false, expenses: 2800, basket: baskets[2027], senior: false, disability: 'none', withheld: null, startMonth: 1 });
watch(() => state.year, (year) => (state.basket = baskets[year]));
const money = (value) => formatMoney(value, 'USD');
const months = ['Enero o antes', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const employee = computed(() => state.kind === 'employee');
const result = computed(() => (state.income ? yearTax({ ...state, iessRate: 9.45 }) : null));
const rows = computed(() => (result.value ? [
    ['Ingresos del año', money(result.value.gross)], ...(result.value.iess ? [['Aporte al IESS (9,45 %)', money(-result.value.iess)]] : []), ...(result.value.spent ? [['Costos y gastos del negocio', money(-result.value.spent)]] : []), ...(result.value.exempt ? [['Exoneración', money(-result.value.exempt)]] : []),
    ['Base imponible', money(result.value.base), true], ['Impuesto según la tabla', money(result.value.tax)], ...(result.value.rebate ? [['Rebaja por gastos personales', money(-result.value.rebate)]] : []), ['Impuesto del año', money(result.value.due), true],
    ...(state.withheld ? [['Ya te retuvieron', money(-state.withheld)], [result.value.balance >= 0 ? 'Falta pagar' : 'Saldo a favor', money(Math.abs(result.value.balance)), true]] : []),
] : []));
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
const table = (year) => incomeTables[year].map(([from, fixed, rate], index, list) => ({ from, to: list[index + 1]?.[0], fixed, rate }));
</script>

<template>
    <ToolGrid sample :steps="[['Tus ingresos', !!state.income], ['Tus gastos personales', !!state.expenses], ['Mira tu impuesto', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas en el año?" hint="Suma de enero a diciembre, sin décimos ni fondos de reserva: no pagan este impuesto.">
                <Segmented v-model="state.kind" class="mb-3" label="Cómo trabajas" :options="[['employee', 'Soy empleado'], ['own', 'Por mi cuenta']]" />
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Ingresos del año" :help="state.income ? `Son ${money(state.income / 12)} al mes.` : ''" class="col-sm-6"><NumberInput :id="id" v-model="state.income" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Año" class="col-sm-6"><select :id="id" v-model="state.year" class="form-select"><option v-for="year in incomeYears" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-if="!employee" v-slot="{ id }" label="Costos y gastos del negocio" help="Con facturas, incluido tu aporte al IESS." class="col-sm-6"><NumberInput :id="id" v-model="state.costs" currency="USD" /></Field>
                </div>
            </Panel>
            <Panel :step="2" optional title="¿Cuánto gastas en ti y tu familia?" hint="Vivienda, comida, educación, ropa, salud, turismo y otros que la ley acepta, con factura.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Gastos personales del año" class="col-sm-6"><NumberInput :id="id" v-model="state.expenses" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Cargas familiares" class="col-sm-6"><select :id="id" v-model="state.dependents" class="form-select"><option :value="0">Ninguna</option><option v-for="count in 4" :key="count" :value="count">{{ count }}</option><option :value="5">5 o más</option></select></Field>
                </div>
                <p v-if="result" class="small text-muted mt-2 mb-0">Cuentan hasta {{ money(result.limit) }}: {{ result.count }} canastas familiares. La rebaja máxima es de {{ money(result.maxRebate) }}.</p>
                <MoreOptions label="Edad, discapacidad y otros datos" hint="Exoneraciones, retenciones y valor de la canasta">
                    <div class="row g-3">
                        <div class="col-12"><div class="form-check "><input id="senior" v-model="state.senior" type="checkbox" class="form-check-input" /><label for="senior" class="form-check-label">Tengo 65 años o más</label></div><div class="form-check mt-2"><input id="special" v-model="state.special" type="checkbox" class="form-check-input" /><label for="special" class="form-check-label">Yo o una carga familiar tenemos discapacidad o enfermedad catastrófica (100 canastas)</label></div></div>
                        <Field v-slot="{ id }" label="Mi grado de discapacidad" class="col-sm-6"><select :id="id" v-model="state.disability" class="form-select"><option value="none">No aplica</option><option value="30">30 % a 49 %</option><option value="50">50 % a 74 %</option><option value="75">75 % a 84 %</option><option value="85">85 % a 100 %</option></select></Field>
                        <Field v-slot="{ id }" label="Ya me retuvieron" class="col-sm-6"><NumberInput :id="id" v-model="state.withheld" currency="USD" /></Field>
                        <Field v-if="employee" v-slot="{ id }" label="Empecé a trabajar en" class="col-sm-6"><select :id="id" v-model="state.startMonth" class="form-select"><option v-for="(month, index) in months" :key="month" :value="index + 1">{{ month }}</option></select></Field>
                        <Field v-slot="{ id }" label="Canasta familiar de enero" class="col-sm-6"><NumberInput :id="id" v-model="state.basket" currency="USD" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tu impuesto a la renta">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe tus ingresos.</p>
                <template v-else>
                    <ResultHero class="mb-3" :label="`Impuesto de ${state.year}`" :value="money(result.due)" :note="!result.due ? 'No tienes impuesto por pagar' : employee ? `Te retienen unos ${money(result.monthly)} al mes, en ${result.months} ${result.months === 1 ? 'mes' : 'meses'}` : `Tarifa del último tramo: ${formatPercent(result.rate * 100)}`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p v-if="employee && result.due && result.months === 11" class="small mb-2">En enero no se retiene: el valor del año se reparte de febrero a diciembre.</p>
                    <p v-if="draftBasket.includes(state.year)" class="notice" role="status">La tabla de 2027 es la oficial. El tope de gastos usa la canasta de noviembre de 2026, porque la de enero de 2027 se publica en febrero.</p>
                    <p class="small text-muted mb-0">Para personas naturales del régimen general. No sirve para RIMPE ni para Galápagos, que tienen reglas propias. Es una estimación: confírmala con tu contador.</p>
                </template>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">Tabla del impuesto a la renta de personas naturales</h2>
            <p class="text-muted">Resta el inicio del tramo a tu base, aplica la tarifa y suma el impuesto fijo.</p>
            <div class="row g-4">
                <div v-for="year in [2027, 2026]" :key="year" class="col-lg-6">
                    <h3 class="h6 fw-bold">Ingresos de {{ year }}</h3>
                    <div class="table-responsive" tabindex="0" role="region" :aria-label="`Tabla de ${year}`"><table class="table table-sm"><thead><tr><th scope="col">Desde</th><th scope="col">Hasta</th><th scope="col" class="text-end">Impuesto fijo</th><th scope="col" class="text-end">Excedente</th></tr></thead><tbody><tr v-for="row in table(year)" :key="row.from"><td>{{ formatNumber(row.from, { comma: true }) }}</td><td>{{ row.to ? formatNumber(row.to, { comma: true }) : 'En adelante' }}</td><td class="text-end">{{ formatNumber(row.fixed, { comma: true }) }}</td><td class="text-end">{{ formatPercent(row.rate * 100) }}</td></tr></tbody></table></div>
                </div>
            </div>
            <p class="small text-muted mb-0">Fuente: SRI, resoluciones NAC-DGERCGC25-00000043 y NAC-DGERCGC26-00000045.</p>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
