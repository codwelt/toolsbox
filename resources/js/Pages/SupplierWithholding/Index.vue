<script setup>
import { computed, onMounted, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatPercent } from '@/lib/money';
import { draftUvt, uvt } from '@/lib/taxValues';
import { concepts, getConcept, supplierWithholding, withholdingYears } from '@/lib/withholding';

defineOptions({ layout: AppLayout });

const state = reactive({ year: 2026, concept: 'services', who: 'filer', high: false, self: false, value: 1500000, aiu: null, vat: 19, withVat: false, ica: null });
onMounted(() => {
    if (state.year === 2026 && new Date().getFullYear() >= 2027) state.year = 2027;
});
const money = (value) => formatMoney(Math.round(value), 'COP');
const concept = computed(() => getConcept(state.concept));
const asksHigh = computed(() => state.who !== 'company' && (concept.value.fees || (state.who === 'other' && ['services', 'software'].includes(state.concept))));
const result = computed(() => (state.value ? supplierWithholding({ ...state, high: state.high && asksHigh.value }) : null));
const rows = computed(() => (result.value ? [
    ['Valor antes de IVA', state.value], ...(result.value.tax ? [[`IVA (${formatPercent(state.vat)})`, result.value.tax]] : []),
    [`Retención en la fuente${result.value.income ? ` (${formatPercent(result.value.rate)})` : ''}`, -result.value.income],
    ...(result.value.vatHeld ? [['ReteIVA (15 % del IVA)', -result.value.vatHeld]] : []), ...(result.value.icaHeld ? [[`ReteICA (${String(state.ica).replace('.', ',')} por mil)`, -result.value.icaHeld]] : []),
] : []));
const text = computed(() => [concept.value.label, ...rows.value.map(([label, value]) => `${label}: ${money(value)}`), `Neto a pagar: ${money(result.value?.net)}`].join('\n'));
const minimum = (item, year) => (item.min ? money(item.min * uvt[year]) : 'Desde $ 1');
const percent = (item) => (item.fees ? '10 % u 11 %' : item.key === 'software' ? '3,5 % · 10 % u 11 %' : item.rates[0] === item.rates[1] ? formatPercent(item.rates[0]) : `${formatPercent(item.rates[0])} · ${formatPercent(item.rates[1])}`);
</script>

<template>
    <ToolGrid sample :steps="[['Qué pagas', !!state.value], ['A quién', true], ['Mira cuánto descontar', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué vas a pagar?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Concepto" class="col-sm-8"><select :id="id" v-model="state.concept" class="form-select"><option v-for="item in concepts" :key="item.key" :value="item.key">{{ item.label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Año" class="col-sm-4"><select :id="id" v-model="state.year" class="form-select"><option v-for="year in withholdingYears" :key="year" :value="year">{{ year }}</option></select></Field>
                    <Field v-slot="{ id }" label="Valor antes de IVA" class="col-sm-8"><NumberInput :id="id" v-model="state.value" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="IVA" class="col-sm-4"><NumberInput :id="id" v-model="state.vat" percent :max="100" /></Field>
                    <Field v-if="concept.aiu" v-slot="{ id }" label="Valor del AIU" help="Administración, imprevistos y utilidad: aparece en la factura. La retención se calcula sobre esta parte." class="col-12"><NumberInput :id="id" v-model="state.aiu" currency="COP" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿A quién le pagas?" hint="Está en su RUT; si dudas, pregúntale.">
                <Segmented v-model="state.who" label="Proveedor" :options="[['company', 'Empresa'], ['filer', 'Persona que declara renta'], ['other', 'Persona que no declara']]" />
                <div v-if="asksHigh" class="form-check mt-3"><input id="high" v-model="state.high" type="checkbox" class="form-check-input" /><label for="high" class="form-check-label">En el año le pago más de {{ money(3300 * uvt[state.year]) }} (3.300 UVT)</label></div>
                <div class="form-check mt-3"><input id="self" v-model="state.self" type="checkbox" class="form-check-input" /><label for="self" class="form-check-label">Es autorretenedor o del régimen SIMPLE</label></div>
                <MoreOptions label="ReteIVA y ReteICA" hint="Si te corresponde descontarlos">
                    <div class="row g-3">
                        <div class="col-sm-6 align-self-center"><div class="form-check"><input id="with-vat" v-model="state.withVat" type="checkbox" class="form-check-input" /><label for="with-vat" class="form-check-label">Descontar ReteIVA (15 % del IVA)</label></div></div>
                        <Field v-slot="{ id }" label="ReteICA" help="La tarifa y la base mínima las fija cada municipio." class="col-sm-6"><NumberInput :id="id" v-model="state.ica" unit="por mil" :max="100" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que debes descontar">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe el valor del pago.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Retenciones" :value="money(result.held)" :note="`Le pagas ${money(result.net)}`" />
                    <p v-if="state.self" class="notice" role="status">No le descuentas retención en la fuente. Pide el RUT o la resolución donde conste.</p>
                    <p v-else-if="concept.aiu && !state.aiu" class="notice" role="status">Escribe el valor del AIU para calcular la retención.</p>
                    <p v-else-if="!result.reaches" class="notice" role="status">Este pago no llega a la base mínima de {{ money(result.minimum) }}, así que no lleva retención en la fuente.</p>
                    <p v-if="state.withVat && result.tax && !result.vatHeld" class="notice" role="status">El ReteIVA aplica desde {{ money(result.vatMinimum) }}.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div><div class="strong"><dt>Neto a pagar</dt><dd>{{ money(result.net) }}</dd></div></dl>
                    <p v-if="state.who !== 'company' && ['fees', 'services', 'software'].includes(state.concept)" class="small mb-2"><strong>Ojo:</strong> si esa persona te informa que no va a restar costos ni gastos en su declaración, se usa la tabla de salarios y no esta tarifa.</p>
                    <p v-if="draftUvt.includes(state.year)" class="small mb-2">Para 2027 usamos la UVT propuesta de {{ money(uvt[state.year]) }}. Al 25 de diciembre de 2026 no estaba en firme.</p>
                    <p class="small text-muted mb-0">Solo descuentan retención los obligados, como empresas y algunas personas con negocio. Confirma tu caso con tu contador.</p>
                </template>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">Tabla de retención en la fuente 2026 y 2027</h2>
            <p class="text-muted">Desde qué valor se descuenta y cuánto. Cuando hay dos tarifas, la segunda es para quien no declara renta.</p>
            <div class="table-responsive" tabindex="0" role="region" aria-label="Tabla de retención por concepto"><table class="table table-sm"><thead><tr><th scope="col">Concepto</th><th scope="col">Base mínima</th><th v-for="year in withholdingYears" :key="year" scope="col" class="text-end">{{ year }}{{ draftUvt.includes(year) ? ' *' : '' }}</th><th scope="col" class="text-end">Tarifa</th></tr></thead><tbody><tr v-for="item in concepts" :key="item.key"><th scope="row" class="fw-normal">{{ item.label }}{{ item.aiu ? ' (sobre el AIU)' : '' }}</th><td class="text-nowrap">{{ item.min ? `${item.min} UVT` : 'Sin base' }}</td><td v-for="year in withholdingYears" :key="year" class="text-end text-nowrap">{{ minimum(item, year) }}</td><td class="text-end text-nowrap">{{ percent(item) }}</td></tr></tbody></table></div>
            <p class="small text-muted mb-0">* Con la UVT propuesta para 2027. Honorarios: 11 % a empresas y a personas con más de 3.300 UVT al año; 10 % a las demás. Fuente: Decreto 1625 de 2016 con los cambios del Decreto 572 de 2025, que tiene una demanda en curso.</p>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
