<script setup>
import { computed, onMounted, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatNumber, formatPercent } from '@/lib/money';
import { draftUvt, uvt } from '@/lib/taxValues';
import { salaryWithholding, tableRows, withholdingYears } from '@/lib/withholding';

defineOptions({ layout: AppLayout });

const state = reactive({ period: '2026', kind: 'ordinary', salary: 8000000, extra: null, dependents: false, interest: null, medical: null, voluntary: null });
const periods = [['2026', '2026'], ['2027', 'Enero a marzo de 2027'], ['2027b', 'Desde abril de 2027']];
onMounted(() => {
    const today = new Date();
    if (state.period === '2026' && today.getFullYear() >= 2027) state.period = today >= new Date(2027, 3, 1) ? '2027b' : '2027';
});
const year = computed(() => Number(state.period.slice(0, 4)));
const money = (value) => formatMoney(Math.round(value), 'COP');
const result = computed(() => (state.salary ? salaryWithholding({ ...state, year: year.value, april: state.period === '2027b', integral: state.kind === 'integral' }) : null));
const rows = computed(() => (result.value ? [
    ['Pagos del mes', result.value.income], ['Salud, pensión y solidaridad', -result.value.contributions], ['Dependientes', -result.value.items.dependents], ['Intereses de vivienda', -result.value.items.interest], ['Salud prepagada', -result.value.items.medical],
    ['Ahorro voluntario', -result.value.items.voluntary], ['Renta exenta del 25 %', -result.value.exempt],
].filter(([, value]) => value) : []));
const text = computed(() => [...rows.value.map(([label, value]) => `${label}: ${money(value)}`), `Base gravable: ${money(result.value?.base)} (${formatNumber(result.value?.units ?? 0)} UVT)`, `Retención: ${money(result.value?.value)}`].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu salario', !!state.salary], ['Lo que resta', !!(state.dependents || state.interest || state.medical || state.voluntary)], ['Mira la retención', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas al mes?" hint="Antes de descuentos y sin el auxilio de transporte.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Salario mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Mes del pago" class="col-sm-6"><select :id="id" v-model="state.period" class="form-select"><option v-for="[key, label] in periods" :key="key" :value="key">{{ label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Extras, comisiones y bonos del mes" class="col-sm-6"><NumberInput :id="id" v-model="state.extra" currency="COP" /></Field>
                    <div class="col-sm-6 align-self-end"><Segmented v-model="state.kind" label="Tipo de salario" :options="[['ordinary', 'Ordinario'], ['integral', 'Integral']]" /></div>
                </div>
            </Panel>
            <Panel :step="2" optional title="¿Qué puedes restar?" hint="Solo cuenta si entregaste los soportes a tu empresa.">
                <div class="form-check mb-3"><input id="dependents" v-model="state.dependents" type="checkbox" class="form-check-input" /><label for="dependents" class="form-check-label">Tengo dependientes: hijos, pareja o padres a mi cargo</label></div>
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Intereses del crédito de vivienda" help="Lo que pagas al mes en intereses, no la cuota." class="col-sm-6"><NumberInput :id="id" v-model="state.interest" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Medicina prepagada o seguro de salud" class="col-sm-6"><NumberInput :id="id" v-model="state.medical" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Pensión voluntaria y AFC" class="col-sm-6"><NumberInput :id="id" v-model="state.voluntary" currency="COP" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que te retienen">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe tu salario.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Retención del mes" :value="money(result.value)" :note="result.value ? `Recibes ${money(result.income - result.contributions - result.value)} después de aportes y retención` : 'Tu base no llega al mínimo de la tabla'" />
                    <dl class="result-list" aria-live="polite">
                        <div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div>
                        <div class="strong"><dt>Base gravable</dt><dd>{{ money(result.base) }}</dd></div>
                        <div><dt>En UVT</dt><dd>{{ formatNumber(result.units) }}</dd></div>
                        <div v-if="result.rate"><dt>Tarifa del tramo</dt><dd>{{ formatPercent(result.rate * 100) }}</dd></div>
                    </dl>
                    <p v-if="result.limited" class="notice" role="status">Llegaste al límite: entre deducciones y rentas exentas solo se restan {{ money(result.benefits) }}.</p>
                    <p v-if="draftUvt.includes(year)" class="notice" role="status"><strong>Reglas nuevas de 2027.</strong> Aplicamos la tabla de la Ley 2646 de 2026, que empieza en 65 UVT, y la UVT propuesta de {{ money(uvt[year]) }}. Al 25 de diciembre de 2026 la DIAN no había publicado la definitiva.</p>
                    <p class="small text-muted mb-0">Es el procedimiento 1, sin prima ni cesantías. Los topes anuales se reparten en 12 meses, como hace la mayoría de empresas. Tu valor puede variar: confírmalo con nómina.</p>
                </template>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">Tabla de retención en la fuente para salarios</h2>
            <p class="text-muted">Base gravable mensual, después de restar aportes, deducciones y rentas exentas.</p>
            <div class="row g-4">
                <div v-for="item in withholdingYears" :key="item" class="col-lg-6">
                    <h3 class="h6 fw-bold">{{ item }}: UVT de {{ money(uvt[item]) }}{{ draftUvt.includes(item) ? ' (propuesta)' : '' }}</h3>
                    <div class="table-responsive" tabindex="0" role="region" :aria-label="`Tabla de retención de ${item}`"><table class="table table-sm"><thead><tr><th scope="col">Más de</th><th scope="col">Hasta</th><th scope="col" class="text-end">Tarifa</th><th scope="col" class="text-end">Más</th></tr></thead><tbody><tr v-for="[from, to, rate, plus] in tableRows(item)" :key="from"><td>{{ formatNumber(from) }} UVT<small class="d-block text-muted">{{ money(from * uvt[item]) }}</small></td><td>{{ to ? `${formatNumber(to)} UVT` : 'Sin tope' }}<small v-if="to" class="d-block text-muted">{{ money(to * uvt[item]) }}</small></td><td class="text-end">{{ formatPercent(rate * 100) }}</td><td class="text-end">{{ plus }} UVT</td></tr></tbody></table></div>
                </div>
            </div>
            <p class="small text-muted mb-0">La tarifa se aplica a lo que pasa del inicio del tramo; después se suma la última columna. En 2027, las Fuerzas Militares y la Policía conservan la tabla anterior.</p>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
