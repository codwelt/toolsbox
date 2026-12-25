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
import { dayLabel } from '@/lib/calendar';
import { addWorkdays, countDays, shiftDate } from '@/lib/holidays';
import { days360, isDate, vacationEarned } from '@/lib/labor';
import { formatMoney, formatNumber } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ mode: 'earned', salary: 2400000, commissions: null, start: '2025-08-01', end: '2026-12-31', taken: null, absent: null, leave: '2027-01-04', days: 15, saturday: false });
const money = (value) => formatMoney(value, 'COP');
const amount = (value) => formatNumber(value, { decimals: 2 });
const daily = computed(() => ((state.salary || 0) + (state.commissions || 0)) / 30);
const problem = computed(() => {
    if (!state.salary) return 'Escribe el salario.';
    if (state.mode === 'leave') return !isDate(state.leave) ? 'Escribe el día en que empiezan.' : !state.days || state.days > 90 ? 'Escribe entre 1 y 90 días.' : '';
    if (!isDate(state.start) || !isDate(state.end)) return 'Escribe las dos fechas.';
    return state.start > state.end ? 'La fecha de corte debe ser posterior a la de ingreso.' : '';
});
const earned = computed(() => {
    if (problem.value || state.mode !== 'earned') return null;
    const service = Math.max(0, days360(state.start, state.end) - (state.absent || 0));
    const total = vacationEarned(service);
    const pending = Math.max(0, total - (state.taken || 0));
    return { service, total, pending, value: Math.round(daily.value * pending) };
});
const leave = computed(() => {
    if (problem.value || state.mode !== 'leave') return null;
    const options = { country: 'co', saturday: state.saturday };
    const { date: last, skipped } = addWorkdays(state.leave, state.days, options, { includeStart: true });
    const { calendar } = countDays(state.leave, last, options, true);
    return { last, skipped, calendar, back: addWorkdays(last, 1, options).date, value: Math.round(daily.value * calendar) };
});
const lines = computed(() => {
    if (earned.value) return [['Tiempo trabajado', `${earned.value.service} días`], ['Vacaciones ganadas', `${amount(earned.value.total)} días`], ...(state.taken ? [['Días ya tomados', `${amount(state.taken)} días`]] : []), ['Valor si se pagan en dinero', money(earned.value.value)]];
    if (leave.value) return [['Último día de vacaciones', longDate(leave.value.last)], ['Días calendario de descanso', String(leave.value.calendar)], ['Pago de las vacaciones', money(leave.value.value)], ...leave.value.skipped.map(([date, name]) => [`Festivo: ${name}`, longDate(date)])];
    return [];
});
const text = computed(() => [earned.value ? `Días pendientes: ${amount(earned.value.pending)}` : `Regreso al trabajo: ${longDate(leave.value?.back)}`, ...lines.value.map(([label, value]) => `${label}: ${value}`)].join('\n'));
const notice = computed(() => (leave.value ? shiftDate(state.leave, -15) : ''));
</script>

<template>
    <ToolGrid sample :steps="[['Qué necesitas', true], ['Tus datos', !problem], ['Mira el resultado', !problem]]" :ready="!problem">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué quieres saber?">
                <ChoiceCards v-model="state.mode" label="Qué quieres saber" :options="[['earned', 'Cuántas me deben', 'Días ganados y su valor', 'calculator'], ['leave', 'Cuándo regreso', 'Fechas y pago del descanso', 'sun']]" />
            </Panel>
            <Panel :step="2" title="Tus datos" :hint="state.mode === 'earned' ? 'Ganas 15 días hábiles por cada año trabajado.' : 'Descontamos los domingos y los festivos de Colombia.'">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Salario mensual" help="Sin auxilio de transporte ni horas extras." class="col-12"><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                    <template v-if="state.mode === 'earned'">
                        <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha de corte" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Días hábiles ya tomados" class="col-sm-6"><NumberInput :id="id" v-model="state.taken" :max="2000" /></Field>
                    </template>
                    <template v-else>
                        <Field v-slot="{ id }" label="Primer día de vacaciones" class="col-sm-6"><input :id="id" v-model="state.leave" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Días hábiles que tomas" class="col-sm-6"><NumberInput :id="id" v-model="state.days" :max="90" /></Field>
                        <div class="col-12"><div class="form-check"><input id="saturday" v-model="state.saturday" type="checkbox" class="form-check-input" /><label for="saturday" class="form-check-label">En mi empresa el sábado es día de trabajo</label></div></div>
                    </template>
                </div>
                <MoreOptions label="Comisiones y licencias" hint="Solo si las tuviste">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Promedio mensual de comisiones" class="col-sm-6"><NumberInput :id="id" v-model="state.commissions" currency="COP" /></Field>
                        <Field v-if="state.mode === 'earned'" v-slot="{ id }" label="Días de licencia no remunerada" class="col-sm-6"><NumberInput :id="id" v-model="state.absent" :max="2000" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result :title="state.mode === 'earned' ? 'Tus vacaciones pendientes' : 'Tu descanso'">
                <template v-if="!problem" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero v-if="earned" class="mb-3" label="Te deben" :value="`${amount(earned.pending)} días hábiles`" :note="`Valen ${money(earned.value)}`" />
                    <ResultHero v-else class="mb-3" label="Regresas el" :value="longDate(leave.back)" :note="dayLabel(leave.back)" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in lines" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small text-muted mb-0">{{ earned ? 'En dinero solo puede pagarse hasta la mitad, si el trabajador lo pide y hay acuerdo escrito; al terminar el contrato se paga todo lo pendiente.' : `El empleador debe avisarte la fecha con 15 días de anticipación: a más tardar el ${longDate(notice)}.` }} Es una estimación: confírmala con tu empleador o tu contador.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
