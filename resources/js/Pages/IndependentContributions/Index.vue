<script setup>
import { computed, reactive } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { contributions, getPeriod, periods, presumedCosts } from '@/lib/independents';
import { formatMoney, formatNumber, formatPercent } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ kind: 'contract', period: '2026', income: 5000000, days: 30, costMode: 'presumed', costs: null, activity: 'professional', pensioner: false, risk: 1, family: 0 });
const money = (value) => formatMoney(value, 'COP');
const result = computed(() => (state.income ? contributions(state) : null));
const period = computed(() => getPeriod(state.period));
const percent = (value) => formatPercent(value * 100, 3);
const riskLabels = ['No pago riesgos laborales', 'I: oficina, consultoría', 'II: comercio, algunos talleres', 'III: manufactura, enfermería', 'IV: transporte, procesos industriales', 'V: construcción, alturas, minería'];

const payments = computed(() => (result.value ? [
    [`Salud (${percent(result.value.healthRate)})`, result.value.health],
    ['Pensión (16 %)', result.value.pension],
    [`Fondo de Solidaridad (${percent(result.value.solidarityRate)})`, result.value.solidarity],
    ['Riesgos laborales', result.value.risk],
    [`Caja de compensación (${formatPercent(state.family)})`, result.value.family],
].filter(([, value]) => value) : []));
const base = computed(() => (result.value ? [
    [state.kind === 'contract' ? 'Valor mensual del contrato' : 'Ingresos del mes', money(state.income)],
    ...(result.value.cost ? [[state.costMode === 'real' ? 'Costos con soporte' : `Costos presuntos (${formatPercent(result.value.presumed)})`, `-${money(result.value.cost)}`]] : []),
    ['Base de los aportes (IBC)', money(result.value.base)],
] : []));
const text = computed(() => [...base.value, ...payments.value.map(([label, value]) => [label, money(value)]), ['Total a pagar', money(result.value?.total)]].map(([label, value]) => `${label}: ${value}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Cómo trabajas', true], ['Cuánto ganas', !!state.income], ['Mira cuánto pagar', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cómo trabajas?" hint="La base se calcula distinto en cada caso.">
                <ChoiceCards v-model="state.kind" class="mb-3" label="Cómo trabajas" :options="[['contract', 'Con contrato', 'Prestación de servicios', 'file-earmark-person'], ['own', 'Por mi cuenta', 'Tengo un negocio o vendo', 'shop']]" />
                <Field v-slot="{ id }" label="Mes que vas a pagar" help="En 2027 cambian el salario mínimo y las tarifas."><select :id="id" v-model="state.period" class="form-select"><option v-for="item in periods" :key="item.key" :value="item.key">{{ item.label }}</option></select></Field>
            </Panel>
            <Panel :step="2" :title="state.kind === 'contract' ? '¿Cuánto te pagan al mes?' : '¿Cuánto vendiste en el mes?'" hint="Sin IVA.">
                <div class="row g-3">
                    <Field v-slot="{ id }" :label="state.kind === 'contract' ? 'Valor mensual del contrato' : 'Ingresos del mes'" :help="state.kind === 'contract' ? 'Si es un solo pago, divídelo por los meses que dura.' : ''" class="col-sm-6"><NumberInput :id="id" v-model="state.income" currency="COP" /></Field>
                    <Field v-if="state.kind === 'contract'" v-slot="{ id }" label="Días del mes" help="Menos de 30 solo si el contrato empezó o terminó este mes." class="col-sm-6"><NumberInput :id="id" v-model="state.days" :max="30" /></Field>
                    <template v-else>
                        <Field v-slot="{ id }" label="Costos de tu actividad" class="col-sm-6"><select :id="id" v-model="state.costMode" class="form-select"><option value="presumed">Usar el porcentaje de la UGPP</option><option value="real">Tengo facturas y soportes</option></select></Field>
                        <Field v-if="state.costMode === 'real'" v-slot="{ id }" label="Costos con soporte" class="col-sm-6"><NumberInput :id="id" v-model="state.costs" currency="COP" /></Field>
                        <Field v-else v-slot="{ id }" label="Actividad" class="col-sm-6"><select :id="id" v-model="state.activity" class="form-select"><option v-for="[key, label, value] in presumedCosts" :key="key" :value="key">{{ label }} ({{ formatPercent(value) }})</option></select></Field>
                    </template>
                    <Field v-slot="{ id }" label="Riesgo de tu actividad" class="col-sm-6"><select :id="id" v-model="state.risk" class="form-select"><option v-for="(label, value) in riskLabels" :key="value" :value="value">{{ label }}</option></select></Field>
                </div>
                <MoreOptions label="Pensionados y caja de compensación" hint="Solo si aplica en tu caso">
                    <div class="row g-3">
                        <div class="col-sm-6 align-self-center"><div class="form-check"><input id="pensioner" v-model="state.pensioner" type="checkbox" class="form-check-input" /><label for="pensioner" class="form-check-label">Ya estoy pensionado o no debo cotizar pensión</label></div></div>
                        <Field v-slot="{ id }" label="Caja de compensación (voluntaria)" class="col-sm-6"><select :id="id" v-model="state.family" class="form-select"><option :value="0">No</option><option :value="0.6">Básica (0,6 %)</option><option :value="2">Completa (2 %)</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que pagas de seguridad social">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe cuánto ganas para hacer la cuenta.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Total a pagar" :value="money(result.total)" :note="`Te quedan ${money(result.left)} antes de impuestos y costos`" />
                    <p v-if="result.low" class="notice" role="status">Tu ingreso {{ state.kind === 'own' ? 'después de costos' : 'mensual' }} es menor que el salario mínimo. La obligación de pagar salud y pensión como independiente empieza desde un salario mínimo; si quieres aportar, la base es el mínimo que ves aquí.</p>
                    <p v-else-if="result.floored" class="notice" role="status">El 40 % de tu ingreso es menor que el salario mínimo, así que la base sube a {{ money(result.base) }}.</p>
                    <p v-if="result.capped" class="notice" role="status">Llegaste al tope: la base no pasa de 25 salarios mínimos.</p>
                    <p v-if="result.riskByClient" class="notice" role="status">En riesgo {{ state.risk === 4 ? 'IV' : 'V' }} tu contratante paga los riesgos laborales: {{ money(result.clientRisk) }}. No se suman a tu total.</p>
                    <dl class="result-list" aria-live="polite">
                        <div v-for="[label, value] in payments" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                    </dl>
                    <h3 class="h6 fw-bold mt-3 mb-0">De dónde sale</h3>
                    <dl class="result-list"><div v-for="[label, value] in base" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small text-muted mb-0">Son {{ formatNumber(result.wages) }} salarios mínimos de {{ money(result.wage) }}. Cada aporte se sube a la centena siguiente, como en la planilla. Es una estimación: confírmala con tu operador PILA.</p>
                    <p v-if="period.tiered" class="small mt-2 mb-0"><strong>Reglas nuevas de 2027.</strong> Usamos las tarifas de salud de la Ley de Rescate Económico, sancionada el 24 de diciembre de 2026, según el texto que publicó la prensa.{{ period.reform ? ' Desde abril aplicamos los porcentajes de solidaridad de la reforma pensional, y las empresas empiezan a descontar y pagar los aportes de sus contratistas.' : '' }} Pueden cambiar cuando salga la reglamentación.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
