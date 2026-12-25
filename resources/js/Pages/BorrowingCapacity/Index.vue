<script setup>
import { computed, reactive } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { capacity, suggestedRates, visLimits } from '@/lib/borrowing';
import { formatMoney, formatPercent } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ kind: 'novis', income: 6000000, extra: null, debts: 400000, savings: 90000000, rate: suggestedRates.novis, years: 20, share: 40, insurance: null, vis: 135 });
const housing = computed(() => state.kind !== 'other');
/** Al cambiar de crédito se propone su tasa y su plazo, salvo que la persona ya haya escrito otra. */
function choose(kind) {
    if (Object.values(suggestedRates).includes(state.rate)) state.rate = suggestedRates[kind];
    if ([5, 20].includes(state.years)) state.years = kind === 'other' ? 5 : 20;
    state.kind = kind;
}
const kind = computed({ get: () => state.kind, set: choose });
const down = (value, step = 1000) => Math.floor(value / step) * step;
const money = (value) => formatMoney(down(value), 'COP');
const result = computed(() => (state.income && state.years ? capacity(state) : null));
const terms = computed(() => (result.value ? (housing.value ? [10, 15, 20, 30] : [1, 3, 5, 7]).map((years) => ({ years, ...capacity({ ...state, years }) })) : []));
const rows = computed(() => (result.value ? [
    ['Ingresos del hogar', money(result.value.total)], ['Ya pagas en otras deudas', `${money(state.debts || 0)} (${formatPercent(result.value.used, 1)})`], ['Cuota mensual posible', money(result.value.payment), true], ['Préstamo máximo', money(result.value.loan), true],
    ...(housing.value ? [['Precio del inmueble', money(result.value.price), true], ['Pones de tu ahorro', money(state.savings || 0)], ['Pides prestado', money(result.value.borrowed)]] : [['Intereses al final del plazo', money(result.value.interest)]]),
] : []));
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Para qué es', true], ['Tus cuentas', !!state.income], ['El crédito', !!(state.rate && state.years)], ['Mira cuánto', !!result]]" :ready="!!result">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Para qué es el crédito?">
                <ChoiceCards v-model="kind" label="Tipo de crédito" :options="[['novis', 'Vivienda', 'Nueva o usada', 'house-door'], ['vis', 'Vivienda VIS', 'De interés social', 'building'], ['other', 'Otro crédito', 'Negocio o libre inversión', 'cash-coin']]" />
            </Panel>
            <Panel :step="2" title="¿Cuánto entra y cuánto debes?" hint="Valores de un mes normal.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Tus ingresos" class="col-sm-6"><NumberInput :id="id" v-model="state.income" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Ingresos de tu pareja o familia" help="Si van a pedirlo juntos." class="col-sm-6"><NumberInput :id="id" v-model="state.extra" currency="COP" /></Field>
                    <Field v-slot="{ id }" label="Cuotas que ya pagas" help="Créditos, tarjetas y libranzas." class="col-sm-6"><NumberInput :id="id" v-model="state.debts" currency="COP" /></Field>
                    <Field v-if="housing" v-slot="{ id }" label="Ahorro para la cuota inicial" help="Suma cesantías y subsidios." class="col-sm-6"><NumberInput :id="id" v-model="state.savings" currency="COP" /></Field>
                </div>
            </Panel>
            <Panel :step="3" title="¿Cómo sería el crédito?" hint="Cambia la tasa por la que te ofrezca tu banco.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Tasa efectiva anual" :help="housing ? 'Sugerida: promedio de mercado de diciembre de 2026.' : 'Es solo un ejemplo.'" class="col-sm-6"><NumberInput :id="id" v-model="state.rate" percent :max="200" /></Field>
                    <Field v-slot="{ id }" label="Plazo en años" class="col-sm-6"><NumberInput :id="id" v-model="state.years" :max="30" /></Field>
                    <Field v-if="state.kind === 'vis'" v-slot="{ id }" label="Precio máximo VIS en 2027" class="col-12"><select :id="id" v-model="state.vis" class="form-select"><option :value="135">{{ money(visLimits[135]) }}: la mayoría de municipios</option><option :value="150">{{ money(visLimits[150]) }}: grandes ciudades y su área metropolitana</option></select></Field>
                </div>
                <MoreOptions label="Seguros y límite de deuda" hint="Para un cálculo más parecido al del banco">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Seguros al mes" help="Vida, incendio y terremoto." class="col-sm-6"><NumberInput :id="id" v-model="state.insurance" currency="COP" /></Field>
                        <Field v-slot="{ id }" label="Máximo del ingreso para todas tus deudas" help="Cada banco usa el suyo." class="col-sm-6"><NumberInput :id="id" v-model="state.share" percent :max="100" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="4" result title="Lo que puedes pedir">
                <template v-if="result" #actions><CopyButton :text="text" /></template>
                <p v-if="!result" class="text-muted mb-0">Escribe tus ingresos y el plazo.</p>
                <template v-else>
                    <p v-if="result.full" class="notice" role="alert">Tus deudas actuales ya ocupan el {{ formatPercent(state.share) }} de tus ingresos. Antes de pedir otro crédito, conviene bajarlas o sumar los ingresos de otra persona.</p>
                    <template v-else>
                        <ResultHero v-if="housing" class="mb-3" label="Puedes comprar un inmueble de hasta" :value="money(result.price)" :note="`Con una cuota de hasta ${money(result.payment)} al mes`" />
                        <ResultHero v-else class="mb-3" label="Puedes pedir hasta" :value="money(result.loan)" :note="`Con una cuota de ${money(result.payment)} al mes`" />
                        <p v-if="housing && result.reason === 'savings'" class="notice" role="status">Te limita la cuota inicial: el banco presta hasta el {{ formatPercent(result.financed) }} del precio. Con {{ money(result.needed) }} ahorrados podrías llegar a {{ money(result.target) }}.</p>
                        <p v-if="housing && result.reason === 'limit'" class="notice" role="status">Llegaste al precio máximo de una vivienda VIS. Si buscas algo más caro, elige «Vivienda».</p>
                        <dl class="result-list" aria-live="polite"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                        <h3 class="h6 fw-bold mt-3">Si cambias el plazo</h3>
                        <table class="table table-sm"><thead><tr><th scope="col">Años</th><th scope="col" class="text-end">Préstamo máximo</th><th v-if="housing" scope="col" class="text-end">Inmueble</th></tr></thead><tbody><tr v-for="item in terms" :key="item.years"><th scope="row" class="fw-normal">{{ item.years }}</th><td class="text-end">{{ money(item.loan) }}</td><td v-if="housing" class="text-end">{{ money(item.price) }}</td></tr></tbody></table>
                    </template>
                    <p class="small text-muted mb-0">Es una estimación, no una aprobación. El banco también revisa tu historial, tu contrato y tu edad. {{ housing ? 'Guarda además dinero para escrituras y registro.' : '' }}</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
