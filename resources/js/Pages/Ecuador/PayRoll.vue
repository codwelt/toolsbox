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
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { ecuadorYears, payRoll } from '@/lib/ecuadorLabor';
import { formatMoney, formatNumber } from '@/lib/money';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    year: 2027, salary: 800, days: 30, hours: 40, extras: null, commissions: null, monthlyThirteenth: true, monthlyFourteenth: true, overYear: true, monthlyReserve: true, spouse: false, withTax: true, expenses: null, dependents: 0,
    contribution: false, otherDeductions: null, number: '1', date: '', period: '', worker: '', workerDocument: '', position: '',
});
const { profile, business } = useBusinessDocument('rol', state);
const money = (value) => formatMoney(value, 'USD');
const result = computed(() => (state.salary ? payRoll(state) : null));
const some = (list) => list.filter(([, value]) => value);
const earned = computed(() => (result.value ? some([[`Sueldo (${formatNumber(state.days ?? 30)} días)`, result.value.pay], ['Horas extras', state.extras], ['Comisiones', state.commissions], ['Décimo tercer sueldo', state.monthlyThirteenth && result.value.thirteenth], ['Décimo cuarto sueldo', state.monthlyFourteenth && result.value.fourteenth], ['Fondos de reserva (8,33 %)', state.monthlyReserve && result.value.reserve]]) : []));
const deducted = computed(() => (result.value ? some([['Aporte al IESS (9,45 %)', result.value.iess], ['Aporte sobre los décimos', result.value.bonusIess], ['Extensión de salud al cónyuge (3,41 %)', result.value.spouse], ['Impuesto a la renta', result.value.tax], ['Otros descuentos', state.otherDeductions]]) : []));
const labels = { iess: 'Aporte patronal al IESS (11,15 %)', training: 'SECAP e IECE (1 %)', thirteenth: 'Décimo tercer sueldo', fourteenth: 'Décimo cuarto sueldo', reserve: 'Fondos de reserva', vacation: 'Vacaciones' };
const employer = computed(() => (result.value ? some(Object.entries(result.value.employer).map(([key, value]) => [labels[key], value])) : []));
const text = computed(() => (result.value ? [...earned.value, ...deducted.value.map(([label, value]) => [label, -value]), ['Líquido a recibir', result.value.net], ['Costo para la empresa', result.value.cost]].map(([label, value]) => `${label}: ${money(value)}`).join('\n') : ''));
const document = computed(() => result.value && {
    title: 'Rol de pagos', number: '', accent: profile.accent, paper: 'a4', logo: profile.logo, business: business.value,
    meta: [['Periodo', state.period]].filter(([, value]) => value),
    blocks: [
        { type: 'columns', items: [{ title: 'TRABAJADOR', lines: [state.worker || 'Nombre del trabajador', state.workerDocument, state.position].filter(Boolean) }, { title: 'BASE', lines: [`Sueldo mensual: ${money(state.salary)}`, `Base de aportes: ${money(result.value.base)}`] }] },
        { type: 'table', columns: [{ label: 'Concepto', width: 5 }, { label: 'Ingresos', width: 2.3, align: 'right' }, { label: 'Descuentos', width: 2.3, align: 'right' }], rows: [...earned.value.map(([label, value]) => [label, money(value), '']), ...deducted.value.map(([label, value]) => [label, '', money(value)])] },
        { type: 'totals', rows: [['Total de ingresos', money(result.value.income)], ['Total de descuentos', money(result.value.deductions)], ['Líquido a recibir', money(result.value.net), true]] },
        { type: 'signatures', items: [{ name: 'Empleador', lines: business.value.lines.slice(0, 1) }, { name: 'Recibí conforme', lines: [state.worker, state.workerDocument].filter(Boolean) }] },
    ],
});
</script>

<template>
    <ToolGrid sample :steps="[['Escribe el sueldo', !!state.salary], ['Décimos y descuentos', true], ['Mira el pago', !!result]]" :ready="!!result">
        <SharedState :state="state" :omit="['worker', 'workerDocument', 'position']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto gana al mes?" hint="El sueldo antes de descuentos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Sueldo mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Año" class="col-6 col-sm-3"><select :id="id" v-model="state.year" class="form-select"><option v-for="year in ecuadorYears" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="Días" class="col-6 col-sm-3"><NumberInput :id="id" v-model="state.days" :max="30" /></Field>
                    <Field v-slot="{ id }" label="Horas extras" class="col-sm-6"><NumberInput :id="id" v-model="state.extras" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Comisiones" class="col-sm-6"><NumberInput :id="id" v-model="state.commissions" currency="USD" /></Field>
                </div>
                <p v-if="result?.low" class="small text-danger mt-3 mb-0" role="alert">El sueldo es menor que el salario básico para esa jornada. Los aportes se calculan sobre el básico.</p>
            </Panel>
            <Panel :step="2" title="¿Qué recibe cada mes?" hint="Los décimos y el fondo se pueden recibir cada mes o acumular.">
                <div class="form-check "><input id="m13" v-model="state.monthlyThirteenth" type="checkbox" class="form-check-input" /><label for="m13" class="form-check-label">Décimo tercero cada mes</label></div><div class="form-check mt-2"><input id="m14" v-model="state.monthlyFourteenth" type="checkbox" class="form-check-input" /><label for="m14" class="form-check-label">Décimo cuarto cada mes</label></div><div class="form-check mt-2"><input id="over" v-model="state.overYear" type="checkbox" class="form-check-input" /><label for="over" class="form-check-label">Ya cumplió un año en la empresa</label></div>
                <div v-if="state.overYear" class="form-check mt-2"><input id="reserve" v-model="state.monthlyReserve" type="checkbox" class="form-check-input" /><label for="reserve" class="form-check-label">Fondos de reserva cada mes</label></div>
                <div v-if="state.year >= 2027" class="form-check mt-2"><input id="contribution" v-model="state.contribution" type="checkbox" class="form-check-input" /><label for="contribution" class="form-check-label">Cobrar aporte al IESS sobre los décimos (ley aprobada el 23 de diciembre de 2026, sin sanción todavía)</label></div>
                <MoreOptions label="Impuesto a la renta y otros descuentos" hint="Gastos personales, cónyuge, jornada parcial">
                    <div class="row g-3">
                        <div class="col-12"><div class="form-check "><input id="tax" v-model="state.withTax" type="checkbox" class="form-check-input" /><label for="tax" class="form-check-label">Retener el impuesto a la renta</label></div><div class="form-check mt-2"><input id="spouse" v-model="state.spouse" type="checkbox" class="form-check-input" /><label for="spouse" class="form-check-label">Extender la salud del IESS al cónyuge (3,41 %)</label></div></div>
                        <Field v-if="state.withTax" v-slot="{ id }" label="Gastos personales del año" help="Los que el trabajador informó a la empresa." class="col-sm-6"><NumberInput :id="id" v-model="state.expenses" currency="USD" /></Field>
                        <Field v-if="state.withTax" v-slot="{ id }" label="Cargas familiares" class="col-sm-6"><select :id="id" v-model="state.dependents" class="form-select"><option :value="0">Ninguna</option><option v-for="count in 4" :key="count" :value="count">{{ count }}</option><option :value="5">5 o más</option></select></Field>
                        <Field v-slot="{ id }" label="Horas a la semana" class="col-sm-6"><NumberInput :id="id" v-model="state.hours" unit="h" :max="40" /></Field>
                        <Field v-slot="{ id }" label="Otros descuentos" help="Préstamos del IESS, anticipos." class="col-sm-6"><NumberInput :id="id" v-model="state.otherDeductions" currency="USD" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que recibe el trabajador">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe el sueldo.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Líquido a recibir" :value="money(result.net)" :note="`A la empresa le cuesta ${money(result.cost)} al mes`" />
                    <dl class="result-list" aria-live="polite">
                        <div v-for="[label, value] in earned" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                        <div v-for="[label, value] in deducted" :key="label"><dt>{{ label }}</dt><dd>{{ money(-value) }}</dd></div>
                        <div class="strong"><dt>Líquido a recibir</dt><dd>{{ money(result.net) }}</dd></div>
                    </dl>
                    <p v-if="result.tax" class="small text-muted mb-0">El impuesto supone este mismo pago todo el año y se reparte de febrero a diciembre. En enero no se retiene.</p>
                </template>
            </Panel>
            <Panel v-if="result" title="Lo que le cuesta a la empresa">
                <dl class="result-list">
                    <div><dt>Sueldo, extras y comisiones</dt><dd>{{ money(result.earned) }}</dd></div>
                    <div v-for="[label, value] in employer" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                    <div class="strong"><dt>Costo mensual</dt><dd>{{ money(result.cost) }}</dd></div>
                </dl>
                <EcuadorNotice :year="state.year" bonuses />
            </Panel>
        </template>
        <template v-if="document" #below>
            <h2 class="h4 fw-bold mb-1">¿Necesitas el rol para firmar?</h2>
            <p class="text-muted">Completa los nombres y descárgalo en PDF o Word.</p>
            <div class="row g-4">
                <div class="col-lg-6">
                    <BusinessProfile v-model="profile" title="Empleador" id-label="RUC" />
                    <Panel title="Trabajador" data-share-skip>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre del trabajador" class="col-sm-6"><input :id="id" v-model="state.worker" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Cédula" class="col-sm-6"><input :id="id" v-model="state.workerDocument" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Cargo" class="col-sm-6"><input :id="id" v-model="state.position" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Periodo" class="col-sm-6"><input :id="id" v-model="state.period" type="text" class="form-control" placeholder="Enero de 2027" /></Field>
                        </div>
                    </Panel>
                </div>
                <div class="col-lg-6"><DocumentResult :document="document" :file-name="`Rol de pagos ${state.worker} ${state.period}`" /></div>
            </div>
        </template>
    </ToolGrid>
</template>
