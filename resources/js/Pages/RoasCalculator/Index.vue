<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import ResultHero from '@/Components/ResultHero.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney, formatNumber, formatPercent, getCurrency, roundTo } from '@/lib/money';

defineOptions({ layout: AppLayout });

const state = reactive({ currency: 'COP', spend: 500000, revenue: 2500000, orders: 25, clicks: null, impressions: null, margin: 35, goal: null });
const money = (value) => formatMoney(roundTo(value, getCurrency(state.currency).decimals), state.currency);
const times = (value) => `${formatNumber(value)} x`;

const data = computed(() => {
    const [spend, revenue, margin, goal] = [state.spend ?? 0, state.revenue ?? 0, (state.margin ?? 0) / 100, (state.goal ?? 0) / 100];
    if (!spend) return null;
    const ticket = state.orders ? revenue / state.orders : null;
    return {
        roas: revenue / spend, acos: revenue ? (spend / revenue) * 100 : null, profit: revenue * margin - spend,
        breakEven: margin ? 1 / margin : null, target: margin > goal && goal ? 1 / (margin - goal) : null,
        cpa: state.orders ? spend / state.orders : null, ticket, maxCpa: ticket && margin ? ticket * margin : null,
        cpc: state.clicks ? spend / state.clicks : null, conversion: state.clicks && state.orders ? (state.orders / state.clicks) * 100 : null,
        ctr: state.clicks && state.impressions ? (state.clicks / state.impressions) * 100 : null, cpm: state.impressions ? (spend / state.impressions) * 1000 : null,
    };
});
const rows = computed(() => {
    const d = data.value;
    if (!d) return [];
    return [
        ['ROAS', times(d.roas), true], ...(d.breakEven ? [['ROAS mínimo para no perder', times(d.breakEven)], [d.profit >= 0 ? 'Ganancia después de anuncios' : 'Pérdida después de anuncios', money(d.profit), true]] : []),
        ...(d.target ? [[`ROAS para ganar ${formatPercent(state.goal)}`, times(d.target)]] : []),
        ...(d.acos === null ? [] : [['ACOS (gasto sobre ventas)', formatPercent(d.acos)]]),
        ...(d.cpa === null ? [] : [['Costo por venta (CPA)', money(d.cpa)], ['Venta promedio', money(d.ticket)]]), ...(d.maxCpa ? [['CPA máximo sin perder', money(d.maxCpa)]] : []),
        ...(d.cpc === null ? [] : [['Costo por clic (CPC)', money(d.cpc)]]), ...(d.conversion === null ? [] : [['Conversión de clic a venta', formatPercent(d.conversion)]]),
        ...(d.ctr === null ? [] : [['CTR', formatPercent(d.ctr)]]), ...(d.cpm === null ? [] : [['Costo por mil impresiones (CPM)', money(d.cpm)]]),
    ];
});
const verdict = computed(() => {
    const d = data.value;
    if (!d?.breakEven) return '';
    const gap = d.roas - d.breakEven;
    if (Math.abs(gap) < 0.005) return 'La campaña apenas cubre sus costos.';
    return gap > 0 ? `La campaña es rentable: por cada ${money(1000)} invertidos te quedan ${money((d.profit / state.spend) * 1000)}.` : `La campaña pierde dinero. Con este gasto necesitas vender al menos ${money(state.spend * d.breakEven)}.`;
});
const text = computed(() => rows.value.map(([label, value]) => `${label}: ${value}`).join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Gasto y ventas', !!data], ['Más datos', !!state.orders], ['Mira si es rentable', !!data]]" :ready="!!data">
        <SharedState :state="state" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cuánto gastaste y cuánto vendiste?" hint="Usa el mismo periodo para los dos datos.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Gasto en anuncios" class="col-sm-6"><NumberInput :id="id" v-model="state.spend" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Ventas que trajo" help="Sin IVA y sin devoluciones." class="col-sm-6"><NumberInput :id="id" v-model="state.revenue" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Margen antes de anuncios" help="Lo que queda de cada venta tras pagar producto, envío y comisiones." class="col-sm-6"><NumberInput :id="id" v-model="state.margin" percent :max="100" /></Field>
                </div>
            </Panel>
            <Panel :step="2" optional title="Más datos de la campaña" hint="Para conocer el costo por venta y por clic.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Número de ventas" class="col-sm-4"><NumberInput :id="id" v-model="state.orders" /></Field>
                    <Field v-slot="{ id }" label="Clics" class="col-sm-4"><NumberInput :id="id" v-model="state.clicks" /></Field>
                    <Field v-slot="{ id }" label="Impresiones" class="col-sm-4"><NumberInput :id="id" v-model="state.impressions" /></Field>
                    <Field v-slot="{ id }" label="Ganancia que buscas (opcional)" help="Porcentaje de la venta, ya pagados los anuncios." class="col-sm-6"><NumberInput :id="id" v-model="state.goal" percent :max="100" /></Field>
                    <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                </div>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="¿Es rentable tu campaña?">
                <template #actions><CopyButton :text="text" /></template>
                <p v-if="!data" class="text-muted mb-0">Escribe cuánto gastaste en anuncios.</p>
                <template v-else>
                    <ResultHero class="mb-3" :label="data.breakEven ? (data.profit >= 0 ? 'Ganancia después de anuncios' : 'Pérdida después de anuncios') : 'ROAS'" :value="data.breakEven ? money(data.profit) : times(data.roas)" :note="`ROAS ${times(data.roas)}: vendes ${formatNumber(data.roas)} por cada 1 que inviertes`" />
                    <p v-if="verdict" class="fw-semibold" role="status">{{ verdict }}</p>
                    <dl class="result-list"><div v-for="[label, value, strong] in rows" :key="label" :class="{ strong }"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                    <p v-if="state.goal && !data.target" class="small text-danger mb-0">Esa ganancia es igual o mayor que tu margen: ningún ROAS la alcanza.</p>
                </template>
            </Panel>
        </template>
    </ToolGrid>
</template>
