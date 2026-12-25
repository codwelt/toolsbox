<script setup>
import { computed, onMounted, reactive } from 'vue';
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
import { payroll, yearList } from '@/lib/labor';
import { formatMoney, formatNumber, formatPercent } from '@/lib/money';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({ year: 2026, salary: 1750905, kind: 'ordinary', days: 30, extras: null, commissions: null, nonSalary: null, transport: true, risk: 1, exempt: true, retention: null, otherDeductions: null, number: '1', date: '', period: '', worker: '', workerDocument: '', position: '' });
const { profile, business } = useBusinessDocument('nomina', state);
onMounted(() => {
    const today = new Date();
    if (yearList.includes(today.getFullYear())) state.year = today.getFullYear();
    state.period ||= new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(today);
});
const money = (value) => formatMoney(value, 'COP');
const result = computed(() => payroll({ ...state, integral: state.kind === 'integral' }));
const share = (list) => list.filter(([, value]) => value);

const earned = computed(() => share([[`Salario (${formatNumber(state.days ?? 30)} días)`, result.value.basic], ['Horas extras y recargos', state.extras], ['Comisiones', state.commissions], ['Auxilio de transporte', result.value.allowance], ['Pagos no salariales', state.nonSalary]]));
const deducted = computed(() => share([['Salud (4 %)', result.value.health], ['Pensión (4 %)', result.value.pension], [`Fondo de Solidaridad Pensional (${formatPercent(result.value.solidarityRate * 100)})`, result.value.solidarity], ['Retención en la fuente', state.retention], ['Otros descuentos', state.otherDeductions]]));
const labels = { health: 'Salud (8,5 %)', pension: 'Pensión (12 %)', risk: 'Riesgos laborales', family: 'Caja de compensación (4 %)', sena: 'SENA (2 %)', icbf: 'ICBF (3 %)', severance: 'Cesantías', interest: 'Intereses de cesantías', bonus: 'Prima de servicios', vacation: 'Vacaciones' };
const employer = computed(() => share(Object.entries(result.value.employer).map(([key, value]) => [labels[key], value])));
const text = computed(() => [...earned.value, ...deducted.value.map(([label, value]) => [label, -value]), ['Neto a pagar', result.value.net], ['Costo total para la empresa', result.value.cost]].map(([label, value]) => `${label}: ${money(value)}`).join('\n'));

const document = computed(() => ({
    title: 'Comprobante de nómina', number: '', accent: profile.accent, paper: 'letter', logo: profile.logo, business: business.value,
    meta: [['Periodo', state.period]].filter(([, value]) => value),
    blocks: [
        { type: 'columns', items: [{ title: 'TRABAJADOR', lines: [state.worker || 'Nombre del trabajador', state.workerDocument, state.position].filter(Boolean) }, { title: 'BASE', lines: [`Salario mensual: ${money(state.salary || 0)}`, `Base de aportes: ${money(result.value.base)}`] }] },
        { type: 'table', columns: [{ label: 'Concepto', width: 5 }, { label: 'Devengado', width: 2.3, align: 'right' }, { label: 'Deducido', width: 2.3, align: 'right' }], rows: [...earned.value.map(([label, value]) => [label, money(value), '']), ...deducted.value.map(([label, value]) => [label, '', money(value)])] },
        { type: 'totals', rows: [['Total devengado', money(result.value.total)], ['Total deducido', money(result.value.deductions)], ['Neto a pagar', money(result.value.net), true]] },
        { type: 'signatures', items: [{ name: 'Recibí conforme', lines: [state.worker, state.workerDocument].filter(Boolean) }] },
    ],
}));
</script>

<template>
    <ToolGrid sample :steps="[['Escribe el salario', !!state.salary], ['Extras y descuentos', !!(state.extras || state.commissions || state.nonSalary || state.retention || state.otherDeductions)], ['Mira el pago', !!state.salary]]" :ready="!!state.salary">
        <SharedState :state="state" :omit="['worker', 'workerDocument', 'position']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto gana al mes?" hint="El salario antes de descuentos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Salario mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Año" class="col-6 col-sm-3"><select :id="id" v-model="state.year" class="form-select"><option v-for="year in yearList" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="Días" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.days" :max="30" /></Field>
                    <div class="col-12"><Segmented v-model="state.kind" label="Tipo de salario" :options="[['ordinary', 'Ordinario'], ['integral', 'Integral']]" /></div>
                    <div class="col-sm-6 align-self-center"><div class="form-check"><input id="transport" v-model="state.transport" type="checkbox" class="form-check-input" /><label for="transport" class="form-check-label">Recibe auxilio de transporte si gana hasta 2 mínimos</label></div></div>
                </div>
                <p v-if="state.kind === 'integral' && result.wages / 0.7 < 13" class="small text-danger mt-3 mb-0" role="alert">El salario integral debe ser de al menos 13 salarios mínimos: 10 más el 30 % del factor prestacional.</p>
                <p v-if="result.excess" class="small text-muted mt-3 mb-0" role="status">{{ money(result.excess) }} de los pagos no salariales superan el 40 % y se suman a la base de aportes.</p>
            </Panel>
            <Panel :step="2" optional title="¿Hubo extras o descuentos?" hint="Llena solo lo que aplique este mes.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Horas extras y recargos" class="col-sm-6"><NumberInput :id="id" v-model="state.extras" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Comisiones y otros salariales" class="col-sm-6"><NumberInput :id="id" v-model="state.commissions" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Pagos no salariales" help="Lo que pase del 40 % del total paga aportes." class="col-sm-6"><NumberInput :id="id" v-model="state.nonSalary" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Retención en la fuente" help="Escríbela si aplica: aquí no se calcula." class="col-sm-6"><NumberInput :id="id" v-model="state.retention" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Otros descuentos" help="Préstamos, libranzas o embargos." class="col-sm-6"><NumberInput :id="id" v-model="state.otherDeductions" currency="COP" /></Field>
                </div>
                <MoreOptions label="Datos de la empresa" hint="Riesgo laboral y exoneración de aportes">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Clase de riesgo laboral" class="col-sm-6"><select :id="id" v-model="state.risk" class="form-select"><option :value="1">I: oficinas (0,522 %)</option><option :value="2">II (1,044 %)</option><option :value="3">III (2,436 %)</option><option :value="4">IV (4,35 %)</option><option :value="5">V: alto riesgo (6,96 %)</option></select></Field>
                        <div class="col-sm-6 align-self-center"><div class="form-check"><input id="exempt" v-model="state.exempt" type="checkbox" class="form-check-input" /><label for="exempt" class="form-check-label">Empresa exonerada de salud, SENA e ICBF</label></div><p class="small text-muted mb-0">Aplica a salarios menores de 10 mínimos (art. 114-1 del Estatuto Tributario).</p></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que recibe el trabajador">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero class="mb-3" label="Neto a pagar" :value="money(result.net)" :note="`A la empresa le cuesta ${money(result.cost)} al mes`" />
                <dl class="result-list">
                    <div v-for="[label, value] in earned" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                    <div v-for="[label, value] in deducted" :key="label"><dt>{{ label }}</dt><dd>{{ money(-value) }}</dd></div>
                    <div class="strong"><dt>Neto a pagar</dt><dd>{{ money(result.net) }}</dd></div>
                </dl>
            </Panel>
            <Panel title="Lo que le cuesta a la empresa">
                <dl class="result-list">
                    <div><dt>Pagos del mes</dt><dd>{{ money(result.total) }}</dd></div>
                    <div v-for="[label, value] in employer" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                    <div class="strong"><dt>Costo mensual</dt><dd>{{ money(result.cost) }}</dd></div>
                </dl>
                <LaborNotice :year="state.year" />
                <p v-if="state.year === 2027" class="small mt-2 mb-0"><strong>Atención en 2027:</strong> el Congreso aprobó una reforma que cambia la exoneración y el aporte a salud de salarios mayores de 3 mínimos. Al 25 de diciembre de 2026 faltaba la firma presidencial, así que este cálculo usa las reglas anteriores. La reforma pensional también puede cambiar los aportes desde abril.</p>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">¿Necesitas el comprobante?</h2>
            <p class="text-muted">Completa los nombres y descárgalo en PDF o Word.</p>
            <div class="row g-4">
                <div class="col-lg-6">
                    <BusinessProfile v-model="profile" title="Empresa" id-label="NIT o documento" />
                    <Panel title="Trabajador" data-share-skip>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre del trabajador" class="col-sm-6"><input :id="id" v-model="state.worker" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Documento" class="col-sm-6"><input :id="id" v-model="state.workerDocument" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Cargo" class="col-sm-6"><input :id="id" v-model="state.position" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Periodo" class="col-sm-6"><input :id="id" v-model="state.period" type="text" class="form-control" /></Field>
                        </div>
                    </Panel>
                </div>
                <div class="col-lg-6"><DocumentResult :document="document" :file-name="`Comprobante de nomina ${state.worker} ${state.period}`" missing="No reemplaza la nómina electrónica ante la DIAN." /></div>
            </div>
        </template>
    </ToolGrid>
</template>
