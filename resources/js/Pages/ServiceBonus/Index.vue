<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import LaborNotice from '@/Components/LaborNotice.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { benefitBase, days360, isDate, latest, serviceBonus, yearList } from '@/lib/labor';
import { formatMoney } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ salary: 1750905, variable: null, transport: true, year: 2026, half: 'second', start: '', end: '', absent: null });
const money = (value) => formatMoney(value, 'COP');
const period = computed(() => (state.half === 'first' ? [`${state.year}-01-01`, `${state.year}-06-30`] : [`${state.year}-07-01`, `${state.year}-12-31`]));
const problem = computed(() => {
    if (!state.salary) return 'Escribe el salario.';
    if (isDate(state.start) && state.start > period.value[1]) return 'La fecha de ingreso es posterior a ese semestre.';
    if (isDate(state.end) && (state.end < period.value[0] || state.end < state.start)) return 'La fecha de retiro es anterior al periodo que se calcula.';
    return '';
});
const result = computed(() => {
    if (problem.value) return null;
    const from = latest(state.start, period.value[0]);
    const to = isDate(state.end) && state.end < period.value[1] ? state.end : period.value[1];
    const days = Math.max(0, days360(from, to) - (state.absent || 0));
    const base = benefitBase(state);
    return { ...base, from, to, days, bonus: serviceBonus(base.base, days) };
});
const lines = computed(() => (result.value ? [
    ['Salario promedio', money(result.value.average)], ['Auxilio de transporte', money(result.value.allowance)], ['Base de la prima', money(result.value.base)], ['Días del semestre', `${result.value.days} de 180`],
] : []));
const text = computed(() => [...lines.value.map(([label, value]) => `${label}: ${value}`), `Prima de servicios: ${money(result.value?.bonus)}`].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu salario', !!state.salary], ['El semestre', true], ['Mira tu prima', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas al mes?" hint="El salario antes de descuentos.">
                <Field v-slot="{ id }" label="Salario mensual" help="Si cambió durante el semestre, escribe el promedio."><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                <div class="form-check mt-3"><input id="transport" v-model="state.transport" type="checkbox" class="form-check-input" /><label for="transport" class="form-check-label">Recibo auxilio de transporte (hasta 2 salarios mínimos)</label></div>
                <MoreOptions label="Comisiones y horas extras" hint="Si tu salario cambia cada mes">
                    <Field v-slot="{ id }" label="Promedio mensual de comisiones y extras"><NumberInput :id="id" v-model="state.variable" currency="COP" /></Field>
                </MoreOptions>
            </Panel>
            <Panel :step="2" title="¿Qué prima quieres calcular?" hint="Hay dos al año, una por cada semestre.">
                <Segmented v-model="state.half" label="Semestre" :options="[['first', 'Junio'], ['second', 'Diciembre']]" />
                <div class="row g-3 mt-0">
                    <Field v-slot="{ id }" label="Año" class="col-sm-4"><select :id="id" v-model.number="state.year" class="form-select"><option v-for="year in yearList" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="Fecha de ingreso" help="Solo si entraste durante el semestre." class="col-sm-8"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                </div>
                <MoreOptions label="Retiro o licencias" hint="Si no trabajaste todo el semestre">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Fecha de retiro" class="col-sm-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Días de licencia no remunerada" class="col-sm-6"><NumberInput :id="id" v-model="state.absent" :max="180" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tu prima de servicios">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" :label="`Prima de ${state.half === 'first' ? 'junio' : 'diciembre'} de ${state.year}`" :value="money(result.bonus)" :note="`Se paga a más tardar el ${state.half === 'first' ? '30 de junio' : '20 de diciembre'}`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in lines" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small text-muted mb-2">Del {{ longDate(result.from) }} al {{ longDate(result.to) }}: base × días ÷ 360. No se le descuentan salud ni pensión. El salario integral no genera prima.</p>
                    <LaborNotice :year="state.year" />
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
