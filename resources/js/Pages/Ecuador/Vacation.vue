<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import EcuadorNotice from '@/Components/EcuadorNotice.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { isDate, vacationDaysOfYear, vacations } from '@/lib/ecuadorLabor';
import { formatMoney, formatNumber } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ salary: 750, extras: null, start: '2024-09-01', end: '2026-12-31', taken: 15, age: 'adult' });
const money = (value) => formatMoney(value, 'USD');
const days = (value) => `${formatNumber(value, { decimals: 2 })} días`;
const problem = computed(() => (!state.salary ? 'Escribe tu sueldo.' : !isDate(state.start) || !isDate(state.end) ? 'Escribe las dos fechas.' : state.start > state.end ? 'La fecha de corte debe ser posterior a la de ingreso.' : ''));
const result = computed(() => (problem.value ? null : vacations({ ...state, monthly: state.salary })));
const rows = computed(() => (result.value ? [
    ['Tiempo trabajado', `${result.value.years} ${result.value.years === 1 ? 'año' : 'años'} y ${result.value.service % 360} días`], ['Ganados por años completos', days(result.value.earned)], ['Ganados en el año en curso', days(result.value.partial)],
    ...(state.taken ? [['Ya tomados', days(state.taken)]] : []), ['Pendientes', days(result.value.pending), true], ['Valor de cada día', money(result.value.daily)], ['Valor si se pagan', money(result.value.value), true],
] : []));
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tus fechas', !problem], ['Tu sueldo', !!state.salary], ['Mira tus días', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Desde cuándo trabajas ahí?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Calcular hasta" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Días que ya tomaste" help="Días calendario, en todo ese tiempo." class="col-sm-6"><NumberInput :id="id" v-model="state.taken" :max="2000" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿Cuánto ganas al mes?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Sueldo mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Extras y comisiones al mes" class="col-sm-6"><NumberInput :id="id" v-model="state.extras" currency="USD" /></Field>
                </div>
                <MoreOptions label="Trabajador menor de edad" hint="Tiene más días"><Field v-slot="{ id }" label="Edad"><select :id="id" v-model="state.age" class="form-select"><option value="adult">18 años o más: 15 días</option><option value="teen">De 16 a 18 años: 18 días</option><option value="child">Menos de 16 años: 20 días</option></select></Field></MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tus vacaciones">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Días pendientes" :value="days(result.pending)" :note="`Valen ${money(result.value)}`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small mb-2">Son días seguidos: cuentan también los sábados, domingos y feriados. Puedes guardarlos hasta por tres años para tomarlos juntos en el cuarto.</p>
                    <EcuadorNotice :year="Number(state.end.slice(0, 4))" />
                </template>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold">Días de vacaciones según los años de trabajo</h2>
            <div class="table-responsive" tabindex="0" role="region" aria-label="Días de vacaciones por año"><table class="table table-sm mb-0"><thead><tr><th scope="col">Año de servicio</th><th v-for="year in [1, 5, 6, 7, 10, 15, 20]" :key="year" scope="col" class="text-end">{{ year }}</th></tr></thead><tbody><tr><th scope="row" class="fw-normal">Días</th><td v-for="year in [1, 5, 6, 7, 10, 15, 20]" :key="year" class="text-end">{{ vacationDaysOfYear(year) }}</td></tr></tbody></table></div>
        </template>
    </ToolGrid>
</template>
