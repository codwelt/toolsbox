<script setup>
import { computed, onMounted, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { classifyShift, hourFactor, hourKinds, isDate, isRestDay, monthlyHours, nightStart, restRate, shiftDate, weeklyHours } from '@/lib/labor';
import { formatMoney, formatNumber, formatPercent } from '@/lib/money';
import { isoDate, longDate, newId } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({
    mode: 'hours', salary: 1750905, date: '2026-12-25', compensated: true, days: 6,
    hours: Object.fromEntries(hourKinds.map(({ key }) => [key, null])),
    shifts: [{ id: 'a', date: '2026-12-25', start: '08:00', end: '17:00', pause: 60 }],
});
onMounted(() => {
    if (state.date !== '2026-12-25') return;
    state.date = state.shifts[0].date = isoDate();
});
const money = (value) => formatMoney(value, 'COP');
const reference = computed(() => (isDate(state.date) ? state.date : '2026-12-25'));
const hourValue = (date) => (state.salary || 0) / monthlyHours(date);
const daily = (date) => weeklyHours(date) / Math.max(1, Math.min(6, state.days || 6));

const shifts = computed(() => state.shifts.map((shift) => ({ shift, hours: classifyShift(shift, daily(isDate(shift.date) ? shift.date : reference.value)) })));
const lines = computed(() => {
    if (state.mode === 'hours') return hourKinds.map((kind) => line(kind, state.hours[kind.key] || 0, reference.value));
    // Cada turno usa las reglas de su propia fecha.
    return hourKinds.map((kind) => shifts.value.filter((item) => item.hours).map((item) => line(kind, item.hours[kind.key], item.shift.date)).reduce((sum, item) => ({ ...item, hours: sum.hours + item.hours, value: sum.value + item.value }), line(kind, 0, reference.value)));
});
const line = (kind, hours, date) => ({ ...kind, hours, factor: hourFactor(kind, date, state.compensated), value: Math.round(hourValue(date) * hourFactor(kind, date, state.compensated) * hours) });
const total = computed(() => lines.value.reduce((sum, item) => sum + item.value, 0));
const hoursText = (value) => formatNumber(value, { decimals: 2 });
const tooMany = computed(() => state.mode === 'shifts' && shifts.value.some(({ hours }) => hours && hours.extraDay + hours.extraNight + hours.restExtraDay + hours.restExtraNight > 2));
const text = computed(() => [`Valor de la hora: ${money(hourValue(reference.value))}`, ...lines.value.filter((item) => item.hours).map((item) => `${item.label}: ${hoursText(item.hours)} h = ${money(item.value)}`), `Total adicional: ${money(total.value)}`].join('\n'));
const addShift = () => {
    const last = state.shifts.at(-1);
    state.shifts.push({ ...(last || { start: '08:00', end: '17:00', pause: 60 }), id: newId(), date: last && isDate(last.date) ? shiftDate(last.date, 1) : reference.value });
};
const dayName = (date) => (isDate(date) && isRestDay(date) ? 'Domingo o festivo' : '');
</script>

<template>
    <ToolGrid :steps="[['Tu salario', !!state.salary], ['Tus horas', total > 0], ['Mira cuánto te pagan', total > 0]]" :ready="total > 0" @example="() => ((state.mode = 'hours'), Object.assign(state.hours, { extraDay: 6, extraNight: 2 }))">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="Tu salario y la fecha" hint="La fecha define los recargos que aplican.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Salario mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Fecha del trabajo" help="Define la jornada y los recargos vigentes." class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                    <div class="col-12"><ChoiceCards v-model="state.mode" label="Cómo ingresar las horas" :options="[['hours', 'Ya sé mis horas', 'Escribo cuántas de cada tipo'], ['shifts', 'Calcular por turnos', 'Escribo a qué hora entré y salí']]" /></div>
                </div>
            </Panel>
            <Panel v-if="state.mode === 'hours'" title="¿Cuántas horas hiciste?" :step="2" hint="Llena solo las que apliquen.">
                <div class="row g-3"><Field v-for="kind in hourKinds" :key="kind.key" v-slot="{ id }" :label="kind.label" class="col-sm-6"><NumberInput :id="id" v-model="state.hours[kind.key]" unit="h" :max="400" /></Field></div>
            </Panel>
            <Panel v-else :step="2" title="¿A qué hora entraste y saliste?" hint="Separamos las extras y las nocturnas por ti.">
                <ul class="list-unstyled mb-0">
                    <li v-for="({ shift, hours }, index) in shifts" :key="shift.id" class="shift">
                        <div class="row g-2">
                            <Field v-slot="{ id }" :label="`Día ${index + 1}`" class="col-6 col-sm-4"><input :id="id" v-model="shift.date" type="date" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Entrada" class="col-6 col-sm-3"><input :id="id" v-model="shift.start" type="time" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Salida" class="col-6 col-sm-3"><input :id="id" v-model="shift.end" type="time" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Pausa (min)" class="col-6 col-sm-2"><NumberInput :id="id" v-model="shift.pause" :max="600" /></Field>
                        </div>
                        <div class="d-flex justify-content-between align-items-center gap-2 mt-2"><p class="small text-muted mb-0">{{ [dayName(shift.date), hours ? [`Ordinarias ${hoursText(hours.ordinary)} h`, ...hourKinds.filter((kind) => hours[kind.key]).map((kind) => `${kind.label.toLowerCase()} ${hoursText(hours[kind.key])} h`)].join(', ') : 'Completa la fecha y las horas'].filter(Boolean).join(' · ') }}</p><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="shifts.length === 1" :aria-label="`Quitar día ${index + 1}`" @click="state.shifts.splice(index, 1)">Quitar</button></div>
                    </li>
                </ul>
                <button type="button" class="btn btn-sm btn-outline-primary mt-3" @click="addShift">Agregar otro día</button>
                <Field v-slot="{ id }" label="Días que trabajas por semana" :help="`Reparte las ${weeklyHours(reference)} horas semanales: ${hoursText(daily(reference))} h por día. Lo que pase de ahí cuenta como extra.`" class="mt-3"><NumberInput :id="id" v-model="state.days" :max="6" /></Field>
            </Panel>
            <Panel title="Domingos y festivos" optional>
                <div class="form-check"><input id="compensated" v-model="state.compensated" type="checkbox" class="form-check-input" /><label for="compensated" class="form-check-label">Me dieron un día de descanso a cambio</label></div>
                <p class="small text-muted mb-0">Si no hubo descanso compensatorio, se paga también la hora, además del recargo.</p>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que te deben pagar">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero class="mb-3" label="Además de tu salario" :value="money(total)" :note="total ? 'Antes de descuentos' : 'Escribe tus horas en el paso 2'" />
                <dl class="result-list">
                    <div><dt>Valor de tu hora</dt><dd>{{ money(hourValue(reference)) }}</dd></div>
                    <div v-for="item in lines.filter((row) => row.hours)" :key="item.key"><dt>{{ item.label }}<span class="d-block small text-muted">{{ hoursText(item.hours) }} h × {{ formatPercent(item.factor * 100) }}</span></dt><dd>{{ money(item.value) }}</dd></div>
                    <div class="strong"><dt>Total adicional</dt><dd>{{ money(total) }}</dd></div>
                </dl>
                <p v-if="tooMany" class="small text-danger mt-2 mb-0" role="alert">Hay un día con más de 2 horas extras. La ley permite máximo 2 diarias y 12 semanales, con excepciones como salud y vigilancia.</p>
            </Panel>
            <Panel :title="`Reglas al ${longDate(reference)}`">
                <dl class="result-list small mb-0">
                    <div><dt>Jornada máxima</dt><dd>{{ weeklyHours(reference) }} horas a la semana</dd></div>
                    <div><dt>Horas del mes para dividir el salario</dt><dd>{{ monthlyHours(reference) }}</dd></div>
                    <div><dt>Horario nocturno</dt><dd>{{ nightStart(reference) - 12 }} p. m. a 6 a. m.</dd></div>
                    <div><dt>Recargo dominical y festivo</dt><dd>{{ formatPercent(restRate(reference) * 100) }}</dd></div>
                </dl>
            </Panel>
        </template>
        <template #below>
            <Panel title="Valor de cada hora con tu salario">
                <div class="table-responsive" tabindex="0" role="region" aria-label="Valor de cada clase de hora"><table class="table table-sm mb-0"><thead><tr><th scope="col">Clase de hora</th><th scope="col" class="text-end">Sobre la hora ordinaria</th><th scope="col" class="text-end">Valor</th></tr></thead><tbody><tr v-for="kind in hourKinds" :key="kind.key"><td>{{ kind.label }}</td><td class="text-end">{{ formatPercent(hourFactor(kind, reference, state.compensated) * 100) }}</td><td class="text-end">{{ money(hourValue(reference) * hourFactor(kind, reference, state.compensated)) }}</td></tr></tbody></table></div>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.shift { padding: 0.9rem 0; border-bottom: 1px solid var(--tb-line); }
.shift:first-child { padding-top: 0; }
</style>
