<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { buyers, getSriConcept, sellers, sriConcepts, sriWithholding, vatRates } from '@/lib/ecuadorWithholding';
import { formatMoney, formatPercent } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ concept: 'professional', value: 500, vat: 15, buyer: 'agent', seller: 'person', specialSeller: false, books: false, cash: false, settlement: false });
const money = (value) => formatMoney(value, 'USD');
const concept = computed(() => getSriConcept(state.concept));
const result = computed(() => (state.value ? sriWithholding(state) : null));
const rows = computed(() => (result.value ? [
    ['Valor antes de IVA', money(state.value)], ...(result.value.tax ? [[`IVA (${formatPercent(state.vat)})`, money(result.value.tax)]] : []), ['Total de la factura', money(result.value.invoice)],
    [`Retención de renta (${formatPercent(result.value.rate)})`, money(-result.value.income)], ...(result.value.tax ? [[`Retención de IVA (${result.value.share} % del IVA)`, money(-result.value.held)]] : []), ['Pagas al proveedor', money(result.value.net), true],
] : []));
const text = computed(() => [concept.value.label, ...rows.value.map(([label, value]) => `${label}: ${value}`), `Código de renta: ${result.value?.code}`].join('\n'));
const pair = ([rate, code]) => `${formatPercent(rate)} · ${code}`;
</script>

<template>
    <ToolGrid sample :steps="[['Qué compras', !!state.value], ['A quién', true], ['Mira cuánto retener', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué vas a pagar?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Concepto" class="col-12"><select :id="id" v-model="state.concept" class="form-select"><option v-for="item in sriConcepts" :key="item.key" :value="item.key">{{ item.label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Valor antes de IVA" class="col-sm-7"><NumberInput :id="id" v-model="state.value" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="IVA" class="col-sm-5"><select :id="id" v-model="state.vat" class="form-select"><option v-for="rate in vatRates" :key="rate" :value="rate">{{ rate }} %{{ rate === 5 ? ' (construcción)' : '' }}</option></select></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿Quién vende y quién compra?" hint="El régimen aparece en el RUC y en la factura.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Quién vende" class="col-sm-6"><select :id="id" v-model="state.seller" class="form-select"><option v-for="(label, key) in sellers" :key="key" :value="key">{{ label }}</option></select></Field>
                    <Field v-slot="{ id }" label="Tú eres" class="col-sm-6"><select :id="id" v-model="state.buyer" class="form-select"><option v-for="(label, key) in buyers" :key="key" :value="key">{{ label }}</option></select></Field>
                </div>
                <div v-if="state.seller === 'emprendedor'" class="form-check mt-3"><input id="cash" v-model="state.cash" type="checkbox" class="form-check-input" /><label for="cash" class="form-check-label">Le pago en efectivo</label></div>
                <div v-if="concept.rent && state.seller !== 'company'" class="form-check mt-3"><input id="books" v-model="state.books" type="checkbox" class="form-check-input" /><label for="books" class="form-check-label">El arrendador está obligado a llevar contabilidad</label></div>
                <MoreOptions label="Casos especiales" hint="Contribuyente especial o liquidación de compra">
                    <div class="form-check "><input id="special-seller" v-model="state.specialSeller" type="checkbox" class="form-check-input" /><label for="special-seller" class="form-check-label">El proveedor es contribuyente especial</label></div><div class="form-check mt-2"><input id="settlement" v-model="state.settlement" type="checkbox" class="form-check-input" /><label for="settlement" class="form-check-label">Emito una liquidación de compra, porque no puede dar factura</label></div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que debes retener">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe el valor.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Total de retenciones" :value="money(result.total)" :note="`Le pagas ${money(result.net)}`" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small mb-2"><strong>Código de renta: {{ result.code }}.</strong> {{ result.reason }}</p>
                    <p v-if="state.value < 50" class="notice" role="status">La tabla del SRI todavía menciona un mínimo de $ 50 para proveedores ocasionales, pero la resolución de 2026 no lo incluye. Confirma con tu contador si retienes.</p>
                    <p v-if="state.concept === 'freight'" class="small mb-2">Las operadoras de transporte terrestre y sus socios tienen reglas propias, que cambian el 1 de enero de 2027.</p>
                    <p class="small text-muted mb-0">Solo retienen los contribuyentes que el SRI calificó como agentes de retención y los especiales: míralo en tu certificado de RUC. Entrega el comprobante dentro de los cinco días.</p>
                </template>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">Tabla de retenciones en la fuente del SRI</h2>
            <p class="text-muted">Porcentaje de renta y código para el comprobante electrónico. Vigente desde el 1 de marzo de 2026.</p>
            <div class="table-responsive" tabindex="0" role="region" aria-label="Tabla de retenciones de renta"><table class="table table-sm"><thead><tr><th scope="col">Concepto</th><th scope="col" class="text-end">Persona natural</th><th scope="col" class="text-end">Sociedad</th></tr></thead><tbody><tr v-for="item in sriConcepts" :key="item.key"><th scope="row" class="fw-normal">{{ item.label }}</th><td class="text-end text-nowrap">{{ pair(item.person) }}</td><td class="text-end text-nowrap">{{ pair(item.company) }}</td></tr><tr><th scope="row" class="fw-normal">RIMPE emprendedor</th><td class="text-end">1 % · 343</td><td class="text-end">1 % · 343</td></tr><tr><th scope="row" class="fw-normal">RIMPE negocio popular</th><td class="text-end">0 % · 332</td><td class="text-end">No aplica</td></tr></tbody></table></div>
            <p class="small text-muted mb-0">Fuente: SRI, resoluciones NAC-DGERCGC26-00000009 (renta) y NAC-DGERCGC20-00000061 con su reforma (IVA).</p>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
