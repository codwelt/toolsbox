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
import { isDate, reserveFund } from '@/lib/ecuadorLabor';
import { formatMoney, formatNumber } from '@/lib/money';
import { longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ salary: 700, extras: null, start: '2025-03-01', end: '2027-01-31' });
const money = (value) => formatMoney(value, 'USD');
const problem = computed(() => (!state.salary ? 'Escribe tu sueldo.' : !isDate(state.start) || !isDate(state.end) ? 'Escribe las dos fechas.' : state.start > state.end ? 'La segunda fecha debe ser posterior a la de ingreso.' : ''));
const result = computed(() => (problem.value ? null : reserveFund({ ...state, monthly: state.salary })));
const rows = computed(() => (result.value ? [['Sueldo que cuenta', money(result.value.base)], ['Cada mes (8,33 %)', money(result.value.perMonth), true], ['En un año', money(result.value.yearly)], ['Meses con derecho hasta la fecha', formatNumber(result.value.months, { decimals: 1 })], ['Acumulado hasta la fecha', money(result.value.total), true]] : []));
const text = computed(() => [`Derecho desde: ${longDate(result.value?.from)}`, ...rows.value.map(([label, value]) => `${label}: ${value}`)].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tu sueldo', !!state.salary], ['Tus fechas', !!result], ['Mira tu fondo', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto ganas al mes?">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Sueldo mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.salary" currency="USD" /></Field>
                    <Field v-slot="{ id }" label="Extras y comisiones al mes" class="col-sm-6"><NumberInput :id="id" v-model="state.extras" currency="USD" /></Field>
                </div>
            </Panel>
            <Panel :step="2" title="¿Desde cuándo trabajas ahí?" hint="El derecho empieza después del primer año con el mismo empleador.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Fecha de ingreso" class="col-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Calcular hasta" class="col-6"><input :id="id" v-model="state.end" type="date" class="form-control" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="Tus fondos de reserva">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="problem" class="text-danger mb-0" role="alert">{{ problem }}</p>
                <template v-else>
                    <ResultHero class="mb-3" label="Te corresponden cada mes" :value="money(result.perMonth)" :note="`Desde el ${longDate(result.from)}`" />
                    <p v-if="!result.days" class="notice" role="status">En la fecha que elegiste aún no cumples el año, así que todavía no tienes derecho.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p class="small mb-2">Puedes recibirlos cada mes con tu sueldo o pedir que se acumulen en el IESS. El total supone el mismo sueldo todo el tiempo y no incluye intereses.</p>
                    <EcuadorNotice :year="Number(state.end.slice(0, 4))" />
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
