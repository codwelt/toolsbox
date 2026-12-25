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
import { formatMoney, formatNumber } from '@/lib/money';
import { renewal } from '@/lib/registry';
import { uvb } from '@/lib/taxValues';

defineOptions({ layout: AppLayout });

const state = reactive({ assets: 20000000, near: 1, away: 0, certificates: 0, free: false, unit: uvb.value });
const money = (value) => formatMoney(value, 'COP');
const result = computed(() => (state.assets !== null && state.unit ? renewal(state) : null));
const rows = computed(() => (result.value ? [
    ['Persona o empresa', result.value.owner],
    ...(state.near ? [[`Establecimientos en la misma cámara (${state.near} × ${money(result.value.nearUnit)})`, result.value.near]] : []),
    ...(state.away ? [[`Establecimientos en otra cámara (${state.away} × ${money(result.value.awayUnit)})`, result.value.away]] : []),
    ['Formulario', result.value.form], ...(state.certificates ? [['Certificados de matrícula', result.value.certificates]] : []),
] : []));
const text = computed(() => [...rows.value, ['Total aproximado', result.value?.total]].map(([label, value]) => `${label}: ${money(value)}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tus activos', state.assets !== null], ['Tus establecimientos', state.near !== null], ['Mira el costo', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto suman los activos del negocio?" hint="Dinero, inventario, muebles, equipos, vehículos y cuentas por cobrar, a 31 de diciembre.">
                <Field v-slot="{ id }" label="Total de activos" help="Usa el mismo valor de tu contabilidad: es un dato que declaras."><NumberInput :id="id" v-model="state.assets" currency="COP" /></Field>
            </Panel>
            <Panel :step="2" title="¿Cuántos locales tienes?" hint="Cada establecimiento registrado paga aparte.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="En la misma cámara de comercio" class="col-sm-6"><NumberInput :id="id" v-model="state.near" :max="999" /></Field>
                    <Field v-slot="{ id }" label="En otras cámaras" class="col-sm-6"><NumberInput :id="id" v-model="state.away" :max="999" /></Field>
                    <div class="col-12"><div class="form-check"><input id="free" v-model="state.free" type="checkbox" class="form-check-input" /><label for="free" class="form-check-label">Es mi primera renovación con el beneficio para jóvenes (Ley 1780)</label></div></div>
                </div>
                <MoreOptions label="Certificados y valor de la UVB" hint="Cambia la UVB cuando salga la de 2027">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Certificados de matrícula" class="col-sm-6"><NumberInput :id="id" v-model="state.certificates" :max="99" /></Field>
                        <Field v-slot="{ id }" label="UVB" :help="`${uvb.year}: ${formatNumber(uvb.value)}`" class="col-sm-6"><NumberInput :id="id" v-model="state.unit" currency="COP" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que cuesta renovar">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe el valor de tus activos.</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Total aproximado" :value="money(result.total)" note="Hazlo a más tardar el 31 de marzo" />
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in rows" :key="label"><dt>{{ label }}</dt><dd>{{ money(value) }}</dd></div></dl>
                    <p v-if="state.unit === uvb.value" class="notice" role="status"><strong>Para 2027 es una estimación.</strong> Usa las tarifas vigentes y la UVB de 2026. Al 25 de diciembre de 2026 no se había publicado la nueva, y el Gobierno prepara un cambio de tarifas. Confirma el valor en tu cámara de comercio.</p>
                    <p v-if="state.free" class="small mb-2">El beneficio pide, entre otras cosas, tener hasta 35 años, renovar antes del 31 de marzo y estar al día en impuestos y seguridad social. No quita el cobro de los establecimientos en este cálculo.</p>
                    <p class="small text-muted mb-0">Si debes años anteriores, cada uno se paga con sus propios activos y tarifas. La cámara puede redondear distinto.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
