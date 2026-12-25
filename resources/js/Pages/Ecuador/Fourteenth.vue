<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import EcuadorNotice from '@/Components/EcuadorNotice.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { ecuadorYears, fourteenth, fourteenthPeriod, isDate, regions } from '@/lib/ecuadorLabor';
import { formatMoney } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ region: 'coast', year: 2027, hours: 40, start: '', end: '', contribution: false });
const money = (value) => formatMoney(value, 'USD');
const problem = computed(() => {
    const { from, to } = fourteenthPeriod(state.region, state.year);
    if (!state.hours) return 'Escribe cuántas horas trabajas a la semana.';
    if (isDate(state.start) && state.start > to) return 'La fecha de ingreso es posterior al periodo que elegiste.';
    if (isDate(state.end) && state.end < from) return 'La fecha de salida es anterior al periodo que elegiste.';
    return isDate(state.start) && isDate(state.end) && state.start > state.end ? 'La fecha de salida debe ser posterior a la de ingreso.' : '';
});
const result = computed(() => (problem.value ? null : fourteenth(state)));
const rows = computed(() => (result.value ? [
    ['Periodo que cuenta', `${longDate(result.value.from)} al ${longDate(result.value.to)}`], ['Tiempo trabajado', `${result.value.days} de 360 días`], [`Salario básico de ${state.year}`, money(result.value.basic)],
    ['Décimo cuarto sueldo', money(result.value.value), true], ...(result.value.discount ? [['Aporte al IESS (9,45 %)', money(-result.value.discount)], ['Recibes', money(result.value.net), true]] : []), ['Si lo recibes cada mes', money(result.value.perMonth)],
] : []));
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu región', true], ['Tus fechas', !!(state.start || state.end)], ['Mira tu décimo', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Dónde trabajas?" hint="La región define las fechas del bono escolar.">
                <Segmented v-model="state.region" class="mb-3" label="Región" :options="Object.entries(regions)" />
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Décimo que se paga en" class="col-sm-6"><select :id="id" v-model="state.year" class="form-select"><option v-for="year in ecuadorYears" :key="year" :value="year">{{ state.region === 'coast' ? 'Marzo' : 'Agosto' }} de {{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="Horas a la semana" help="La jornada completa es de 40." class="col-sm-6"><NumberInput :id="id" v-model="state.hours" unit="h" :max="40" /></Field>
                </div>
            </Panel>
            <Panel :step="2" optional title="¿Entraste o saliste en ese tiempo?" hint="Si trabajaste todo el periodo, déjalo vacío.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha de salida" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                </div>
                <div class="form-check mt-3"><input id="contribution" v-model="state.contribution" type="checkbox" class="form-check-input" /><label for="contribution" class="form-check-label">Restar el aporte al IESS sobre el décimo (ley aprobada el 23 de diciembre de 2026, sin sanción todavía)</label></div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tu décimo cuarto sueldo">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Bono escolar" :value="money(result.net)" :note="`Se paga a más tardar el ${longDate(result.period.pay)}`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <EcuadorNotice :year="state.year" bonuses />
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
