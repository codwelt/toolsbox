<script setup>
import { computed, reactive } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import LaborNotice from '@/Components/LaborNotice.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { isDate, latest, semesterStart, settlement, yearList, yearValues } from '@/lib/labor';
import { formatMoney, formatNumber } from '@/lib/money';
import { longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    salary: 1750905, kind: 'ordinary', commissions: null, overtime: null, transport: true, start: '2026-01-15', end: '2026-12-24', salaryDays: 24, severanceFrom: '', bonusFrom: '', vacationTaken: null,
    contract: 'indefinite', reason: 'resign', termEnd: '', otherIncome: null, otherDeductions: null, number: '1', date: '', worker: '', workerDocument: '', position: '',
});
const { profile, business } = useBusinessDocument('liquidacion', state);


const contracts = { indefinite: 'Término indefinido', fixed: 'Término fijo', work: 'Obra o labor' };
const reasons = { resign: 'Renuncia', agreement: 'Mutuo acuerdo', expired: 'Terminó el plazo o la obra', fair: 'Despido con justa causa', unfair: 'Despido sin justa causa' };
const year = computed(() => Number(String(state.end).slice(0, 4)));
const problem = computed(() => {
    if (!isDate(state.start) || !isDate(state.end)) return 'Escribe la fecha de ingreso y la de retiro.';
    if (state.start > state.end) return 'La fecha de retiro debe ser posterior a la de ingreso.';
    if (!yearValues(year.value)) return `Tenemos los valores de ${yearList[0]} a ${yearList.at(-1)}. Usa una fecha de retiro en esos años.`;
    return state.salary ? '' : 'Escribe el salario.';
});
const result = computed(() => (problem.value ? null : settlement({ ...state, integral: state.kind === 'integral' })));
const from = computed(() => ({ severance: latest(state.start, `${year.value}-01-01`), bonus: latest(state.start, isDate(state.end) ? semesterStart(state.end) : '') }));
const needsTerm = computed(() => state.reason === 'unfair' && state.contract !== 'indefinite');
const money = (value) => formatMoney(value, 'COP');
const days = (value) => `${formatNumber(value, { decimals: 2 })} días`;

const rows = computed(() => {
    if (!result.value) return [];
    const { rows: value, pendingDays, severanceDays, bonusDays, vacationDays, compensationDays } = result.value;
    return [
        ['Salario pendiente', days(pendingDays), value.pay], ['Auxilio de transporte pendiente', days(pendingDays), value.allowance],
        ['Cesantías', days(severanceDays), value.severance], ['Intereses de cesantías', '12 % anual', value.interest],
        ['Prima de servicios', days(bonusDays), value.bonus], ['Vacaciones', days(vacationDays), value.vacation],
        ['Indemnización', days(compensationDays), value.compensation], ['Otros valores a favor', '', value.other],
    ].filter(([, , amount]) => amount);
});
const deducted = computed(() => (result.value ? [['Salud (4 %)', result.value.contributions], ['Pensión (4 %)', result.value.contributions], ['Otros descuentos', state.otherDeductions]].filter(([, amount]) => amount) : []));
const text = computed(() => (result.value ? [...rows.value.map(([label, detail, amount]) => `${label}${detail ? ` (${detail})` : ''}: ${money(amount)}`), ...deducted.value.map(([label, amount]) => `${label}: ${money(-amount)}`), `Total: ${money(result.value.total)}`].join('\n') : ''));

const document = computed(() => result.value && {
    title: 'Liquidación de contrato', number: '', accent: profile.accent, paper: 'letter', logo: profile.logo, business: business.value,
    meta: [['Fecha', longDate(state.date)]].filter(([, value]) => value),
    blocks: [
        { type: 'columns', items: [
            { title: 'TRABAJADOR', lines: [state.worker || 'Nombre del trabajador', state.workerDocument, state.position].filter(Boolean) },
            { title: 'CONTRATO', lines: [contracts[state.contract], `Ingreso: ${longDate(state.start)}`, `Retiro: ${longDate(state.end)}`, `Motivo: ${reasons[state.reason].toLowerCase()}`, `Tiempo: ${days(result.value.service)}`] },
        ] },
        { type: 'text', text: `Salario base: ${money(result.value.average)}. Base con auxilio de transporte: ${money(result.value.base)}.`, size: 9 },
        { type: 'table', columns: [{ label: 'Concepto', width: 4 }, { label: 'Días', width: 2, align: 'right' }, { label: 'Valor', width: 2.4, align: 'right' }], rows: rows.value.map(([label, detail, amount]) => [label, detail, money(amount)]) },
        { type: 'totals', rows: [['Total a favor', money(result.value.income)], ...deducted.value.map(([label, amount]) => [label, money(-amount)]), ['Total a pagar', money(result.value.total), true]] },
        { type: 'signatures', items: [{ name: 'Empleador', lines: business.value.lines.slice(0, 1) }, { name: 'Trabajador', lines: [state.worker, state.workerDocument].filter(Boolean) }] },
    ],
});
</script>

<template>
    <ToolGrid sample wizard :steps="[['Fechas del contrato', isDate(state.start) && isDate(state.end)], ['Salario', !!state.salary], ['Lo que ya se pagó', !!(state.vacationTaken || state.bonusFrom || state.otherIncome || state.otherDeductions)], ['Mira el total', !!result]]" :ready="!!result">
        <SharedState :state="state" :omit="['worker', 'workerDocument', 'position']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuándo empezó y cuándo terminó?" hint="Las fechas del contrato y el motivo del retiro." :summary="`${longDate(state.start)} al ${longDate(state.end)}`">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha de retiro" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Tipo de contrato" class="col-sm-6"><select :id="id" v-model="state.contract" class="form-select"><option v-for="(label, key) in contracts" :key="key" :value="key">{{ label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Motivo de retiro" class="col-sm-6"><select :id="id" v-model="state.reason" class="form-select"><option v-for="(label, key) in reasons" :key="key" :value="key">{{ label }}</option></select></Field>
                    <Field v-if="needsTerm" v-slot="{ id }" :label="state.contract === 'fixed' ? 'Fecha en que vencía el contrato' : 'Fecha estimada de fin de la obra'" class="col-12"><input :id="id" v-model="state.termEnd" type="date" class="form-control" :min="state.end" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿Cuánto ganaba?" hint="El último salario mensual, sin descuentos." :summary="money(state.salary || 0)">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Último salario mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Días de salario sin pagar" class="col-sm-6"><NumberInput :id="id" v-model="state.salaryDays" :max="30" /></Field>
                    <div class="col-12"><div class="form-check"><input id="transport" v-model="state.transport" type="checkbox" class="form-check-input" /><label for="transport" class="form-check-label">Recibía auxilio de transporte (hasta 2 salarios mínimos)</label></div></div>
                </div>
                <MoreOptions label="Comisiones, extras o salario integral" hint="Solo si el trabajador las recibía">
                    <div class="row g-3">
                        <div class="col-12"><Segmented v-model="state.kind" label="Tipo de salario" :options="[['ordinary', 'Ordinario'], ['integral', 'Integral']]" /></div>
                        <Field v-slot="{ id }" label="Promedio mensual de comisiones" class="col-sm-6"><NumberInput :id="id" v-model="state.commissions" currency="COP" /></Field>
                        <Field v-slot="{ id }" label="Promedio mensual de extras y dominicales" help="No entran en las vacaciones." class="col-sm-6"><NumberInput :id="id" v-model="state.overtime" currency="COP" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="3" optional title="¿Qué se pagó antes?" hint="Vacaciones tomadas, primas o descuentos. Si no hubo, déjalo vacío.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Días de vacaciones tomados" help="En días hábiles, durante todo el contrato." class="col-sm-6"><NumberInput :id="id" v-model="state.vacationTaken" :max="2000" /></Field>
                    <Field v-slot="{ id }" label="Prima pendiente desde" :help="state.bonusFrom ? '' : `Si queda vacío: ${longDate(from.bonus)}.`" class="col-sm-6"><input :id="id" v-model="state.bonusFrom" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Otros valores a favor" help="Por ejemplo, cesantías del año anterior sin consignar." class="col-sm-6"><NumberInput :id="id" v-model="state.otherIncome" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Otros descuentos autorizados" class="col-sm-6"><NumberInput :id="id" v-model="state.otherDeductions" currency="COP" /></Field>
                </div>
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
                    <p v-if="needsTerm && !state.termEnd" class="small text-danger mb-2" role="alert">Escribe la fecha de fin para calcular la indemnización completa.</p>
                    <p class="small text-muted mb-2">Trabajaste {{ days(result.service) }}. Las cesantías cuentan desde el {{ longDate(from.severance) }}. No incluye retención en la fuente ni sanciones por mora.</p>
                    <LaborNotice :year="year" />
                </template>
            </Panel>
        </template>
        <template v-if="document" #below>
            <h2 class="h4 fw-bold mb-1">¿Necesitas el documento para firmar?</h2>
            <p class="text-muted">Completa los nombres y descárgalo en PDF o Word.</p>
            <div class="row g-4">
                <div class="col-lg-6">
                    <BusinessProfile v-model="profile" title="Empleador" id-label="NIT o documento" />
                    <Panel title="Trabajador" data-share-skip>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre del trabajador" class="col-sm-6"><input :id="id" v-model="state.worker" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Documento" class="col-sm-6"><input :id="id" v-model="state.workerDocument" type="text" class="form-control" /></Field>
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
