<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import EcuadorNotice from '@/Components/EcuadorNotice.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { extraHours, hourTypes } from '@/lib/ecuadorLabor';
import { formatMoney, formatNumber } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ salary: 600, hours: { day: 8, dawn: null, rest: 4, night: null } });
const money = (value) => formatMoney(value, 'USD');
const result = computed(() => extraHours(state.salary, state.hours));
const lines = computed(() => result.value.lines.filter((line) => line.hours));
const many = computed(() => (state.hours.day || 0) + (state.hours.dawn || 0) > 52);
const text = computed(() => [`Valor de la hora: ${money(result.value.hour)}`, ...lines.value.map((line) => `${line.short}: ${formatNumber(line.hours)} h = ${money(line.value)}`), `Total adicional: ${money(result.value.total)}`].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu sueldo', !!state.salary], ['Tus horas', lines.length > 0], ['Mira cuánto te pagan', result.total > 0]]" :ready="result.total > 0">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas al mes?"><Field v-slot="{ id }" label="Sueldo mensual" help="La hora normal es el sueldo dividido para 240."><NumberInput :id="id" v-model="state.salary" currency="USD" /></Field></Panel>
            <Panel :step="2" title="¿Cuántas horas hiciste en el mes?" hint="Llena solo las que apliquen.">
                <div class="row g-3"><Field v-for="type in hourTypes" :key="type.key" v-slot="{ id }" :label="type.label" :help="type.hint" class="col-sm-6"><NumberInput :id="id" v-model="state.hours[type.key]" unit="h" :max="400" /></Field></div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Lo que te deben pagar">
                <template v-if="lines.length" #actions><CopyButton :text="text" /></template>
                <ResultHero class="mb-3" label="Adicional a tu sueldo" :value="money(result.total)" :note="`Tu hora normal vale ${money(result.hour)}`" />
                <dl class="result-list" aria-live="polite"><div v-for="line in lines" :key="line.key"><dt>{{ line.short }}<span class="d-block small text-muted">{{ formatNumber(line.hours) }} h × {{ money(result.hour * line.factor) }}</span></dt><dd>{{ money(line.value) }}</dd></div><div class="strong"><dt>Sueldo más extras</dt><dd>{{ money((state.salary || 0) + result.total) }}</dd></div></dl>
                <p v-if="many" class="notice" role="status">Son muchas horas: la ley permite hasta 4 suplementarias al día y 12 a la semana.</p>
                <p class="small mb-2">Quienes tienen cargos de dirección o confianza no cobran horas extras. Si pactaste jornadas de hasta 10 horas, el recargo empieza al pasar de 40 en la semana.</p>
                <EcuadorNotice :year="2026" />
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
