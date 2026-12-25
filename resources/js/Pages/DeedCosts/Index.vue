<script setup>
import { computed, reactive } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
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
import { deedCosts, deedYear } from '@/lib/realestate';

defineOptions({ layout: AppLayout });

const state = reactive({ act: 'sale', price: 300000000, cadastral: null, mortgage: null, social: 'no', natural: true, taxRate: 1, sheets: 12, copies: 2, split: 'half' });
const money = (value) => formatMoney(value, 'COP');
const hasSale = computed(() => state.act === 'sale' || state.act === 'saleMortgage');
const hasLoan = computed(() => state.act === 'saleMortgage' || state.act === 'mortgage');
const problem = computed(() => {
    if (state.act !== 'mortgage' && !state.price) return state.act === 'inheritance' ? 'Escribe el valor de los bienes.' : 'Escribe el precio de venta.';
    return hasLoan.value && !state.mortgage ? 'Escribe el valor del crédito.' : '';
});
const cost = computed(() => (problem.value ? null : deedCosts(state)));
const share = computed(() => ({ half: 0.5, buyer: 1, seller: 0 })[state.split]);
const payer = computed(() => ({ mortgage: 'Quien pide el crédito', inheritance: 'Los herederos' })[state.act] || 'Comprador');

/** Cada renglón: concepto, total, parte del comprador. */
const rows = computed(() => {
    if (!cost.value) return [];
    const { saleFee, loanFee, paper, vat, collection, registry, loanRegistry, tax, certificate, withholding } = cost.value;
    const part = hasSale.value ? share.value : 1;
    const notary = saleFee + loanFee + paper;
    // La hipoteca la paga quien recibe el crédito.
    const loanVat = notary ? (vat * loanFee) / notary : 0;
    return [
        [state.act === 'inheritance' ? 'Notaría: liquidación y acta' : 'Notaría: escritura', saleFee, saleFee * part],
        ['Notaría: hipoteca', loanFee, loanFee], ['Hojas y copias', paper, paper * part], ['IVA de la notaría', vat, loanVat + (vat - loanVat) * part],
        ['Recaudo para la Supernotariado', collection, collection * part], ['Registro de la escritura', registry, registry], ['Registro de la hipoteca', loanRegistry, loanRegistry],
        ['Impuesto de registro (beneficencia)', tax, tax], ['Certificado de tradición', certificate, certificate], ['Retención en la fuente (1 %)', withholding, 0],
    ].filter(([, total]) => total);
});
const total = computed(() => rows.value.reduce((sum, [, value]) => sum + value, 0));
const buyer = computed(() => rows.value.reduce((sum, [, , value]) => sum + value, 0));
const base = computed(() => (cost.value?.base || cost.value?.loan || 0));
const text = computed(() => [...rows.value.map(([label, value]) => `${label}: ${money(value)}`), `Total: ${money(total.value)}`, ...(hasSale.value ? [`Comprador: ${money(buyer.value)}`, `Vendedor: ${money(total.value - buyer.value)}`] : [])].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Qué trámite es', true], ['Los valores', !problem], ['Mira los gastos', !!cost]]" :ready="!!cost">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué trámite vas a hacer?">
                <ChoiceCards v-model="state.act" label="Trámite" :options="[['sale', 'Compraventa', 'Pago de contado o sin hipoteca', 'house-door'], ['saleMortgage', 'Compra con crédito', 'Compraventa e hipoteca juntas', 'bank'], ['mortgage', 'Solo hipoteca', 'El inmueble ya es tuyo', 'file-earmark-text'], ['inheritance', 'Sucesión', 'Herencia ante notario', 'people']]" />
            </Panel>
            <Panel :step="2" title="Los valores" hint="Se usa el mayor entre el precio y el avalúo catastral.">
                <div class="row g-3">
                    <Field v-if="state.act !== 'mortgage'" v-slot="{ id }" :label="state.act === 'inheritance' ? 'Valor de los bienes, menos las deudas' : 'Precio de venta'" class="col-sm-6"><NumberInput :id="id" v-model="state.price" currency="COP" /></Field>
                    <Field v-if="hasSale" v-slot="{ id }" label="Avalúo catastral" help="Está en el recibo del predial." class="col-sm-6"><NumberInput :id="id" v-model="state.cadastral" currency="COP" /></Field>
                    <Field v-if="hasLoan" v-slot="{ id }" label="Valor del crédito" class="col-sm-6"><NumberInput :id="id" v-model="state.mortgage" currency="COP" /></Field>
                    <Field v-if="state.act !== 'inheritance'" v-slot="{ id }" label="¿Es vivienda de interés social?" class="col-sm-6"><select :id="id" v-model="state.social" class="form-select"><option value="no">No</option><option value="vis">Sí, VIS</option><option value="new">Sí, VIS nueva con subsidio</option></select></Field>
                </div>
                <div v-if="hasSale" class="form-check mt-3"><input id="natural" v-model="state.natural" type="checkbox" class="form-check-input" /><label for="natural" class="form-check-label">Quien vende es una persona natural</label></div>
                <div v-if="hasSale" class="mt-3"><p class="small fw-semibold mb-1">¿Quién paga la notaría?</p><Segmented v-model="state.split" label="Quién paga la notaría" :options="[['half', 'Por mitades'], ['buyer', 'Comprador'], ['seller', 'Vendedor']]" /></div>
                <MoreOptions label="Hojas, copias e impuesto" hint="Ajústalos si ya los conoces">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Hojas de la escritura" class="col-6"><NumberInput :id="id" v-model="state.sheets" :max="500" /></Field>
                        <Field v-slot="{ id }" label="Copias auténticas" class="col-6"><NumberInput :id="id" v-model="state.copies" :max="50" /></Field>
                        <Field v-slot="{ id }" label="Impuesto de registro de tu departamento" help="La ley permite entre 0,5 % y 1 %. Muchos cobran 1 %." class="col-12"><NumberInput :id="id" v-model="state.taxRate" percent :max="5" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Gastos de escrituración">
                <template v-if="cost" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Total aproximado" :value="money(total)" :note="`${formatPercent((total / base) * 100)} del valor`" />
                    <div v-if="hasSale" class="split"><p><span>Comprador</span><strong>{{ money(buyer) }}</strong></p><p><span>Vendedor</span><strong>{{ money(total - buyer) }}</strong></p></div>
                    <p v-else class="small text-muted">Lo paga: {{ payer.toLowerCase() }}.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div></dl>
                    <p v-if="cost.usesCadastral" class="small">Usamos el avalúo catastral porque es mayor que el precio.</p>
                    <p class="small text-muted mb-0">Tarifas nacionales de {{ deedYear }} de la Superintendencia de Notariado y Registro; cambian a comienzos de cada año. No incluye estampillas locales, estudio de títulos, avalúo del banco ni ganancia ocasional. La notaría te da el valor definitivo.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.split { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-bottom: 0.75rem; }
.split p { padding: 0.7rem 0.9rem; margin: 0; background: #fff; border: 1px solid var(--tb-line); border-radius: 0.7rem; }
.split span { display: block; font-size: 0.875rem; }
.split strong { font-variant-numeric: tabular-nums; }
</style>
