<script setup>
import { computed, reactive } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import EcuadorNotice from '@/Components/EcuadorNotice.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { exitReasons, isDate, regions, severancePay } from '@/lib/ecuadorLabor';
import { formatMoney, formatNumber } from '@/lib/money';
import { longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    start: '2023-02-01', end: '2026-12-31', reason: 'resign', region: 'highlands', salary: 600, extras: null, salaryDays: 30, vacationTaken: 45, monthlyThirteenth: false, monthlyFourteenth: false, monthlyReserve: true, hours: 40,
    otherIncome: null, otherDeductions: null, number: '1', date: '', worker: '', workerDocument: '', position: '',
});
const { profile, business } = useBusinessDocument('finiquito', state);
const money = (value) => formatMoney(value, 'USD');
const days = (value) => `${formatNumber(value, { decimals: 2 })} días`;
const problem = computed(() => {
    if (!isDate(state.start) || !isDate(state.end)) return 'Escribe la fecha de ingreso y la de salida.';
    if (state.start > state.end) return 'La fecha de salida debe ser posterior a la de ingreso.';
    if (state.end < '2025-01-01' || state.end > '2027-12-31') return 'Tenemos los valores de 2025 a 2027. Usa una fecha de salida en esos años.';
    return state.salary ? '' : 'Escribe el sueldo.';
});
const result = computed(() => (problem.value ? null : severancePay(state)));
const rows = computed(() => {
    if (!result.value) return [];
    const { rows: value, bonus13, bonus14, rest, full, compensationMonths } = result.value;
    return [
        ['Sueldo pendiente', days(state.salaryDays || 0), value.pay], ['Fondos de reserva', 'De esos días', value.reserve],
        ['Décimo tercero', state.monthlyThirteenth ? 'Parte de los días pendientes' : days(bonus13.days), value.thirteenth], ['Décimo cuarto', state.monthlyFourteenth ? 'Parte de los días pendientes' : days(bonus14.days), value.fourteenth],
        ['Vacaciones no tomadas', days(rest.pending), value.vacation], ['Bonificación por desahucio', `25 % por ${full} ${full === 1 ? 'año completo' : 'años completos'}`, value.bonus],
        ['Indemnización por despido', `${compensationMonths} ${compensationMonths === 1 ? 'mes' : 'meses'} de sueldo`, value.compensation], ['Indemnización por despido ineficaz', '12 meses de sueldo', value.special], ['Otros valores a favor', '', value.other],
    ].filter(([, , amount]) => amount);
});
const deducted = computed(() => (result.value ? [['Aporte al IESS del sueldo (9,45 %)', result.value.contribution], ['Otros descuentos', state.otherDeductions]].filter(([, amount]) => amount) : []));
const text = computed(() => (result.value ? [...rows.value.map(([label, detail, amount]) => `${label}${detail ? ` (${detail})` : ''}: ${money(amount)}`), ...deducted.value.map(([label, amount]) => `${label}: ${money(-amount)}`), `Total: ${money(result.value.total)}`].join('\n') : ''));
const document = computed(() => result.value && {
    title: 'Cálculo de liquidación', number: '', accent: profile.accent, paper: 'a4', logo: profile.logo, business: business.value,
    meta: [['Fecha', longDate(state.date)]].filter(([, value]) => value),
    blocks: [
        { type: 'columns', items: [
            { title: 'TRABAJADOR', lines: [state.worker || 'Nombre del trabajador', state.workerDocument, state.position].filter(Boolean) },
            { title: 'RELACIÓN LABORAL', lines: [`Ingreso: ${longDate(state.start)}`, `Salida: ${longDate(state.end)}`, `Motivo: ${exitReasons[state.reason]}`, `Tiempo: ${days(result.value.service)}`] },
        ] },
        { type: 'text', text: `Remuneración que sirve de base: ${money(result.value.average)}.`, size: 9 },
        { type: 'table', columns: [{ label: 'Concepto', width: 4 }, { label: 'Detalle', width: 3, align: 'right' }, { label: 'Valor', width: 2.2, align: 'right' }], rows: rows.value.map(([label, detail, amount]) => [label, detail, money(amount)]) },
        { type: 'totals', rows: [['Total a favor', money(result.value.income)], ...deducted.value.map(([label, amount]) => [label, money(-amount)]), ['Total a pagar', money(result.value.total), true]] },
        { type: 'signatures', items: [{ name: 'Empleador', lines: business.value.lines.slice(0, 1) }, { name: 'Trabajador', lines: [state.worker, state.workerDocument].filter(Boolean) }] },
    ],
});
</script>

<template>
    <ToolGrid sample wizard :steps="[['Fechas y motivo', isDate(state.start) && isDate(state.end)], ['Sueldo', !!state.salary], ['Lo que ya se pagó', true], ['Mira el total', !!result]]" :ready="!!result">
        <SharedState :state="state" :omit="['worker', 'workerDocument', 'position']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuándo empezó y cómo terminó?" hint="El motivo cambia mucho el resultado." :summary="`${longDate(state.start)} al ${longDate(state.end)}`">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha de salida" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Motivo de la salida" class="col-12"><select :id="id" v-model="state.reason" class="form-select"><option v-for="(label, key) in exitReasons" :key="key" :value="key">{{ label }}</option></select></Field>
                    <div class="col-12"><Segmented v-model="state.region" label="Región" :options="Object.entries(regions)" /></div>
                </div>
            </Panel>
            <Panel :step="2" title="¿Cuánto ganaba?" hint="La última remuneración mensual, sin descuentos." :summary="money(state.salary || 0)">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Último sueldo mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Extras y comisiones al mes" class="col-sm-6"><NumberInput :id="id" v-model="state.extras" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Días de sueldo sin pagar" class="col-sm-6"><NumberInput :id="id" v-model="state.salaryDays" :max="30" /></Field>
                </div>
            </Panel>
            <Panel :step="3" title="¿Qué se pagó antes?" hint="Lo que recibías cada mes ya no se debe completo.">
                <div class="form-check "><input id="m13" v-model="state.monthlyThirteenth" type="checkbox" class="form-check-input" /><label for="m13" class="form-check-label">Recibía el décimo tercero cada mes</label></div><div class="form-check mt-2"><input id="m14" v-model="state.monthlyFourteenth" type="checkbox" class="form-check-input" /><label for="m14" class="form-check-label">Recibía el décimo cuarto cada mes</label></div><div class="form-check mt-2 mb-3"><input id="reserve" v-model="state.monthlyReserve" type="checkbox" class="form-check-input" /><label for="reserve" class="form-check-label">Recibía los fondos de reserva cada mes</label></div>
                <Field v-slot="{ id }" label="Días de vacaciones tomados" help="Días calendario, en todo el tiempo de trabajo."><NumberInput :id="id" v-model="state.vacationTaken" :max="2000" /></Field>
                <MoreOptions label="Jornada parcial y otros valores" hint="Horas a la semana, anticipos y préstamos">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Horas a la semana" class="col-sm-6"><NumberInput :id="id" v-model="state.hours" unit="h" :max="40" /></Field>
                        <Field v-slot="{ id }" label="Otros valores a favor" class="col-sm-6"><NumberInput :id="id" v-model="state.otherIncome" currency="USD" /></Field>
                        <Field v-slot="{ id }" label="Otros descuentos" help="Anticipos y préstamos autorizados." class="col-sm-6"><NumberInput :id="id" v-model="state.otherDeductions" currency="USD" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result title="Tu liquidación">
                <template #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Total a pagar" :value="money(result.total)" note="Así se calcula:" />
                    <dl class="result-list" aria-live="polite">
                        <div v-for="[label, detail, amount] in rows" :key="label"><dt>{{ label }}<span class="d-block small text-muted">{{ detail }}</span></dt><dd>{{ money(amount) }}</dd></div>
                        <div v-for="[label, amount] in deducted" :key="label"><dt>{{ label }}</dt><dd>{{ money(-amount) }}</dd></div>
                        <div class="strong"><dt>Total a pagar</dt><dd>{{ money(result.total) }}</dd></div>
                    </dl>
                    <p v-if="state.reason === 'trial' && result.service > 90" class="notice" role="status">La prueba dura hasta 90 días y este contrato pasó de ese tiempo. Revisa el motivo.</p>
                    <p v-if="result.compensationMonths && result.years >= 20" class="notice" role="status">Con 20 años o más puede haber derecho a jubilación patronal, que aquí no se calcula. Busca asesoría.</p>
                    <p v-if="state.reason === 'resign'" class="small mb-2">La renuncia se avisa por escrito con al menos 15 días. La bonificación cuenta solo los años completos.</p>
                    <EcuadorNotice :year="Number(state.end.slice(0, 4))" />
                </template>
            </Panel>
        </template>
        <template v-if="document" #below>
            <h2 class="h4 fw-bold mb-1">¿Necesitas el detalle por escrito?</h2>
            <p class="text-muted">Descárgalo en PDF o Word para revisarlo. No reemplaza el acta de finiquito que se registra en el Ministerio del Trabajo.</p>
            <div class="row g-4">
                <div class="col-lg-6">
                    <BusinessProfile v-model="profile" title="Empleador" id-label="RUC" />
                    <Panel title="Trabajador" data-share-skip>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre del trabajador" class="col-sm-6"><input :id="id" v-model="state.worker" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Cédula" class="col-sm-6"><input :id="id" v-model="state.workerDocument" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Cargo" class="col-sm-6"><input :id="id" v-model="state.position" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Fecha del documento" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        </div>
                    </Panel>
                </div>
                <div class="col-lg-6"><DocumentResult :document="document" :file-name="`Liquidacion ${state.worker}`" /></div>
            </div>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
