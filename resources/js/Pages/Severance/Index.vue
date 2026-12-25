<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import LaborNotice from '@/Components/LaborNotice.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { benefitBase, days360, isDate, latest, severancePay, yearList, yearValues } from '@/lib/labor';
import { formatMoney } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ salary: 1750905, variable: null, transport: true, start: '2026-01-01', end: '2026-12-31', paid: null, lateDays: null });
const money = (value) => formatMoney(value, 'COP');
const year = computed(() => Number(String(state.end).slice(0, 4)));
const problem = computed(() => {
    if (!isDate(state.start) || !isDate(state.end)) return 'Escribe las dos fechas.';
    if (state.start > state.end) return 'La fecha de corte debe ser posterior a la de ingreso.';
    if (!yearValues(year.value)) return `Tenemos los valores de ${yearList[0]} a ${yearList.at(-1)}. Usa una fecha de corte en esos años.`;
    return state.salary ? '' : 'Escribe el salario.';
});
const result = computed(() => {
    if (problem.value) return null;
    const from = latest(state.start, `${year.value}-01-01`);
    const days = days360(from, state.end);
    const base = benefitBase({ year: year.value, ...state });
    const { severance, interest } = severancePay(base.base, days);
    const pending = Math.max(0, severance - (state.paid || 0));
    return { ...base, from, days, severance, interest, pending, late: Math.round((base.average / 30) * (state.lateDays || 0)) };
});
const lines = computed(() => (result.value ? [
    ['Salario promedio', money(result.value.average)], ['Auxilio de transporte', money(result.value.allowance)], ['Días trabajados en el año', String(result.value.days)],
    ['Cesantías', money(result.value.severance), true], ...(state.paid ? [['Anticipos ya pagados', money(-state.paid)], ['Cesantías por consignar', money(result.value.pending), true]] : []),
    ['Intereses de cesantías (12 % anual)', money(result.value.interest), true], ...(result.value.late ? [[`Sanción por ${state.lateDays} días de mora`, money(result.value.late)]] : []),
] : []));
const total = computed(() => (result.value ? result.value.pending + result.value.interest + result.value.late : 0));
const text = computed(() => [...lines.value.map(([label, value]) => `${label}: ${value}`), `Total: ${money(total.value)}`].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu salario', !!state.salary], ['Las fechas', isDate(state.start) && isDate(state.end)], ['Mira tus cesantías', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas al mes?" hint="El salario antes de descuentos.">
                <Field v-slot="{ id }" label="Salario mensual" help="Si cambió en los últimos tres meses, escribe el promedio del año."><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                <div class="form-check mt-3"><input id="transport" v-model="state.transport" type="checkbox" class="form-check-input" /><label for="transport" class="form-check-label">Recibo auxilio de transporte (hasta 2 salarios mínimos)</label></div>
                <MoreOptions label="Comisiones y horas extras" hint="Si tu salario cambia cada mes">
                    <Field v-slot="{ id }" label="Promedio mensual de comisiones y extras"><NumberInput :id="id" v-model="state.variable" currency="COP" /></Field>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="¿Desde cuándo trabajas?" hint="Las cesantías se liquidan cada 31 de diciembre o al terminar el contrato.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha de corte" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                </div>
                <MoreOptions label="Anticipos y pagos atrasados" hint="Retiros del año o mora del empleador">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Cesantías ya pagadas este año" class="col-sm-6"><NumberInput :id="id" v-model="state.paid" currency="COP" /></Field>
                        <Field v-slot="{ id }" label="Días de mora en consignar" help="Se cuentan después del 14 de febrero." class="col-sm-6"><NumberInput :id="id" v-model="state.lateDays" :max="3000" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Cesantías e intereses">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="En total recibes" :value="money(total)" :note="`${money(result.pending)} van al fondo y ${money(result.interest)} a tu bolsillo`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in lines" :key="label" :class="{ 'fw-bold': strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small text-muted mb-2">Cuentan desde el {{ longDate(result.from) }}. Fechas para el empleador: intereses hasta el 31 de enero y consignación en el fondo hasta el 14 de febrero de {{ year + 1 }}. El salario integral no genera cesantías.</p>
                    <LaborNotice :year="year" />
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
