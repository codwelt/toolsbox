<script setup>
import { computed, reactive } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatNumber } from '@/lib/money';
import { newId } from '@/lib/saved';
import { carriers, shippingWeight } from '@/lib/shipping';

defineOptions({ layout: AppLayout });

const box = (values = {}) => ({ id: newId(), quantity: 1, length: null, width: null, height: null, weight: null, ...values });
const state = reactive({ carrier: 'express', factor: null, unit: 'cm', packages: [{ id: 'a', quantity: 1, length: 40, width: 30, height: 25, weight: 4 }], round: 0.5, together: false, price: null, minimum: null, currency: 'COP' });
const divisor = computed(() => carriers[state.carrier].divisor ?? state.factor);
const ready = computed(() => Boolean(divisor.value) && state.packages.some((item) => item.quantity && ((item.length && item.width && item.height) || item.weight)));
const result = computed(() => (ready.value ? shippingWeight({ ...state, divisor: divisor.value }) : null));
const kg = (value) => `${formatNumber(value, { decimals: 2 })} kg`;
const byVolume = computed(() => result.value && result.value.volumetric > result.value.real);
const widest = computed(() => Math.max(result.value?.volumetric || 0, result.value?.real || 0, 0.001));
const bars = computed(() => (result.value ? [['Peso volumétrico', result.value.volumetric], ['Peso en báscula', result.value.real]] : []));
const text = computed(() => (result.value ? [`Peso que se cobra: ${kg(result.value.billed)}`, `Peso volumétrico: ${kg(result.value.volumetric)}`, `Peso en báscula: ${kg(result.value.real)}`, `Volumen: ${formatNumber(result.value.volume / 1e6, { decimals: 4 })} m³`, ...(result.value.cost ? [`Costo aproximado: ${formatMoney(result.value.cost, state.currency)}`] : [])].join('\n') : ''));
const sizes = [['length', 'Largo'], ['width', 'Ancho'], ['height', 'Alto']];
const unitLabel = computed(() => (state.unit === 'cm' ? ['cm', 'kg'] : ['in', 'lb']));
</script>

<template>
    <ToolGrid sample :steps="[['Quién lo lleva', !!divisor], ['Tus paquetes', ready], ['Mira el peso', ready]]" :ready="ready">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Quién lleva el envío?" hint="Cada empresa usa un factor distinto.">
                <ChoiceCards v-model="state.carrier" label="Empresa o tipo de envío" :options="Object.entries(carriers).map(([key, { label, text }]) => [key, label, text])" />
                <Field v-if="state.carrier === 'custom'" v-slot="{ id }" label="Factor de la empresa" help="Es el número por el que divide los centímetros cúbicos. Pídelo a tu transportadora o búscalo en su tarifario." class="mt-3"><NumberInput :id="id" v-model="state.factor" unit="cm³/kg" /></Field>
            </Panel>
            <Panel :step="2" title="Mide tus paquetes" hint="Usa las medidas de la caja cerrada, por fuera.">
                <Segmented v-model="state.unit" label="Unidades" :options="[['cm', 'Centímetros y kilos'], ['in', 'Pulgadas y libras']]" />
                <fieldset v-for="(item, index) in state.packages" :key="item.id" class="package">
                    <legend>Paquete {{ index + 1 }}<button v-if="state.packages.length > 1" type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar paquete ${index + 1}`" @click="state.packages.splice(index, 1)">Quitar</button></legend>
                    <div class="row g-2">
                        <Field v-for="[key, label] in sizes" :key="key" v-slot="{ id }" :label="label" class="col-4"><NumberInput :id="id" v-model="item[key]" :unit="unitLabel[0]" :max="100000" /></Field>
                        <Field v-slot="{ id }" label="Peso de cada uno" class="col-6"><NumberInput :id="id" v-model="item.weight" :unit="unitLabel[1]" :max="1000000" /></Field>
                        <Field v-slot="{ id }" label="Cuántos iguales" class="col-6"><NumberInput :id="id" v-model="item.quantity" :max="100000" /></Field>
                    </div>
                </fieldset>
                <button type="button" class="btn btn-sm btn-outline-primary mt-3" @click="state.packages.push(box())">Agregar otro paquete</button>
                <MoreOptions label="Tarifa y redondeo" hint="Para calcular el costo del envío">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Precio por kilo" class="col-sm-6"><NumberInput :id="id" v-model="state.price" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Cobro mínimo" class="col-sm-6"><NumberInput :id="id" v-model="state.minimum" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Redondeo hacia arriba" class="col-sm-6"><select :id="id" v-model.number="state.round" class="form-select"><option :value="0">Sin redondear</option><option :value="0.5">Al medio kilo</option><option :value="1">Al kilo</option></select></Field>
                        <div class="col-12"><div class="form-check"><input id="together" v-model="state.together" type="checkbox" class="form-check-input" /><label for="together" class="form-check-label">Comparar el peso total del envío, no el de cada paquete</label></div></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="El peso que te cobran">
                <template v-if="ready" #actions><CopyButton :text="text" /></template>
                <p v-if="!ready" class="text-muted mb-0">{{ divisor ? 'Escribe las medidas de un paquete.' : 'Escribe el factor de tu transportadora.' }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Peso facturable" :value="kg(result.billed)" :note="byVolume ? 'Se cobra por volumen: la caja ocupa más de lo que pesa' : 'Se cobra por báscula: la caja está bien aprovechada'" />
                    <div v-for="[label, value] in bars" :key="label" class="bar"><p><span>{{ label }}</span><strong>{{ kg(value) }}</strong></p><div aria-hidden="true"><span :class="{ top: value === widest }" :style="{ width: `${(value / widest) * 100}%` }"></span></div></div>
                    <dl class="result-list mt-3">
                        <div><dt>Volumen total</dt><dd>{{ formatNumber(result.volume / 1e6, { decimals: 4 }) }} m³</dd></div>
                        <div><dt>Fórmula</dt><dd>largo × ancho × alto ÷ {{ formatNumber(divisor) }}</dd></div>
                        <div v-if="result.cost" class="fw-bold"><dt>Costo aproximado</dt><dd>{{ formatMoney(result.cost, state.currency) }}</dd></div>
                    </dl>
                    <p v-if="byVolume" class="small">Con una caja más ajustada pagarías menos. Lo ideal es que el peso volumétrico no pase de {{ kg(result.real) }}.</p>
                    <p class="small text-muted mb-0">Los factores pueden cambiar según el servicio y el contrato. Confírmalos con tu transportadora antes de cotizar.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.package { padding-top: 1rem; margin-top: 1rem; border-top: 1px solid var(--tb-line); }
.package legend { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; font-size: 1rem; font-weight: 700; }
.bar { margin-bottom: 0.6rem; }
.bar p { display: flex; justify-content: space-between; margin: 0 0 0.25rem; }
.bar div { height: 0.8rem; background: #e6eeef; border-radius: 0.4rem; overflow: hidden; }
.bar div span { display: block; height: 100%; background: #7fa8ae; border-radius: 0.4rem; transition: width 0.3s; }
.bar div .top { background: var(--tb-teal-bright); }
@media (prefers-reduced-motion: reduce) { .bar div span { transition: none; } }
</style>
