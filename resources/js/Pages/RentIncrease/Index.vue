<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { isDate } from '@/lib/holidays';
import { formatMoney, formatPercent } from '@/lib/money';
import { provisionalIpc, rentIncrease } from '@/lib/realestate';
import { isoDate, longDate } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const personal = ['landlord', 'landlordDocument', 'contact', 'tenant', 'address', 'city', 'letterDate'];
const state = reactive({ kind: 'home', rent: 1200000, last: '2026-02-01', effective: '2027-02-01', rate: null, points: null, value: null, landlord: '', landlordDocument: '', contact: '', tenant: '', address: '', city: '', letterDate: '' });
onMounted(() => (state.letterDate ||= isoDate()));

const money = (value) => formatMoney(value, 'COP');
const result = computed(() => (state.rent && isDate(state.effective) ? rentIncrease(state) : null));
const ready = computed(() => Boolean(result.value && result.value.total !== null));
const wrote = ref(false);
const lines = computed(() => (ready.value ? [
    ['Canon actual', money(state.rent)], [`IPC de ${result.value.year}${result.value.provisional ? ' (provisional)' : ''}`, formatPercent(result.value.ipc)],
    ...(state.kind === 'shop' && state.points ? [['Puntos adicionales', formatPercent(state.points)]] : []),
    ['Aumento mensual', money(result.value.increase)], ['Aumento en un año', money(result.value.increase * 12)],
] : []));
const text = computed(() => [...lines.value.map(([label, value]) => `${label}: ${value}`), `Nuevo canon: ${money(result.value?.total)}`].join('\n'));

const blank = (value, label) => value.trim() || `[${label}]`;
const letter = computed(() => {
    if (!ready.value) return null;
    const { year, percent, ipc, total } = result.value;
    const home = state.kind === 'home';
    const basis = home
        ? `De acuerdo con el artículo 20 de la Ley 820 de 2003, y teniendo en cuenta la variación del Índice de Precios al Consumidor (IPC) de ${year}, que fue del ${formatPercent(ipc)}, le informo que el canon mensual aumentará.`
        : `De acuerdo con lo pactado en el contrato, y teniendo en cuenta la variación del Índice de Precios al Consumidor (IPC) de ${year}, que fue del ${formatPercent(ipc)}${state.points ? `, más ${formatPercent(state.points)} adicional` : ''}, le informo que el canon mensual aumentará.`;
    return {
        title: 'Aumento del canon', number: '', accent: '#0a6b75', paper: 'letter', logo: null,
        business: { name: state.landlord || 'Nombre del arrendador', lines: [state.landlordDocument, state.contact].filter(Boolean) },
        meta: [['Fecha', longDate(state.letterDate)]].filter(([, value]) => value),
        blocks: [
            ...(result.value.provisional ? [{ type: 'text', text: `BORRADOR: el IPC de ${year} todavía es provisional. Actualiza el porcentaje antes de enviar esta carta.`, bold: true }] : []),
            { type: 'text', text: `${state.city ? `${state.city}\n\n` : ''}Señor(a)\n${blank(state.tenant, 'nombre del arrendatario')}\n${blank(state.address, 'dirección del inmueble')}` },
            { type: 'text', text: 'Asunto: aumento del canon de arrendamiento', bold: true },
            { type: 'text', text: `Cordial saludo.\n\n${basis}` },
            { type: 'table', columns: [{ label: 'Concepto', width: 3 }, { label: 'Valor', width: 2, align: 'right' }], rows: [['Canon actual', money(state.rent)], ['Porcentaje de aumento', formatPercent(result.value.capped ? (result.value.increase / state.rent) * 100 : percent)], ['Valor del aumento', money(result.value.increase)], ['Nuevo canon mensual', money(total)], ['Se paga desde', longDate(state.effective)]] },
            { type: 'text', text: 'Las demás condiciones del contrato siguen iguales. Agradezco su atención y quedo pendiente de cualquier inquietud.\n\nAtentamente,' },
            { type: 'signatures', items: [{ name: state.landlord || 'Arrendador', lines: [state.landlordDocument, state.contact].filter(Boolean) }, { name: 'Recibido por el arrendatario', lines: ['Nombre:', 'Fecha:'] }] },
        ],
    };
});
</script>

<template>
    <ToolGrid sample :steps="[['Tu arriendo', !!state.rent], ['Las fechas', isDate(state.effective)], ['Mira el nuevo canon', ready], ['Descarga la carta', wrote]]" :ready="ready">
        <SharedState :state="state" :omit="personal" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué arriendas y cuánto se paga?" hint="El canon de hoy, sin la administración si se paga aparte.">
                <ChoiceCards v-model="state.kind" class="mb-3" label="Tipo de inmueble" :options="[['home', 'Vivienda', 'La ley pone un tope: el IPC', 'house-door'], ['shop', 'Local u oficina', 'Manda lo que diga el contrato', 'shop']]" />
                <Field v-slot="{ id }" label="Canon mensual actual"><NumberInput :id="id" v-model="state.rent" currency="COP" /></Field>
            </Panel>
            <Panel :step="2" title="¿Desde cuándo?" hint="En vivienda deben pasar 12 meses con el mismo precio.">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Inicio del contrato o último aumento" class="col-sm-6"><input :id="id" v-model="state.last" type="date" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Fecha del nuevo canon" class="col-sm-6"><input :id="id" v-model="state.effective" type="date" class="form-control" /></Field>
                    <Field v-if="state.kind === 'shop'" v-slot="{ id }" label="Puntos adicionales al IPC" help="Si el contrato dice «IPC más 2 puntos», escribe 2." class="col-sm-6"><NumberInput :id="id" v-model="state.points" percent :max="100" /></Field>
                </div>
                <MoreOptions label="Otro porcentaje o valor del inmueble" hint="Para usar otro IPC o revisar el tope del 1 %">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="IPC que quieres aplicar" :help="`Vacío: usamos el de ${result?.year ?? 'el año anterior'}.`" class="col-sm-6"><NumberInput :id="id" v-model="state.rate" percent :max="100" /></Field>
                        <Field v-if="state.kind === 'home'" v-slot="{ id }" label="Valor comercial del inmueble" help="El canon no puede pasar del 1 % de este valor." class="col-sm-6"><NumberInput :id="id" v-model="state.value" currency="COP" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="El nuevo canon">
                <template v-if="ready" #actions><CopyButton :text="text" /></template>
                <p v-if="!state.rent || !isDate(state.effective)" class="text-muted mb-0">Escribe el canon actual y la fecha del nuevo canon.</p>
                <p v-else-if="!ready" class="text-danger mb-0" role="alert">No tenemos el IPC de {{ result.year }}. Escríbelo en «Otro porcentaje o valor del inmueble».</p>
                <template v-else>
                    <ResultHero class="mb-3" :label="`Desde el ${longDate(state.effective)}`" :value="money(result.total)" :note="`${money(result.increase)} más cada mes`" />
                    <p v-if="result.provisional" class="notice" role="status"><strong>Es un estimado.</strong> El IPC de {{ result.year }} se publica en los primeros días de enero de {{ result.year + 1 }}. Mientras tanto usamos el dato anual de {{ provisionalIpc.label }}. No cobres ni envíes la carta hasta confirmar el definitivo.</p>
                    <p v-if="result.early && state.kind === 'home'" class="text-danger" role="alert">Todavía no se cumplen 12 meses. El canon puede aumentar desde el {{ longDate(result.allowedFrom) }}.</p>
                    <p v-if="result.overLimit" class="text-danger" role="alert">Ese porcentaje supera el IPC de {{ result.year }}, que es el tope legal en vivienda.</p>
                    <p v-if="result.capped" class="text-danger" role="alert">Ajustamos el canon al 1 % del valor comercial, que es el máximo en vivienda.</p>
                    <dl class="result-list" aria-live="polite"><div v-for="[label, value] in lines" :key="label"><dt>{{ label }}</dt><dd>{{ value }}</dd></div></dl>
                </template>
            </Panel>
        </template>
        <template v-if="letter" #below>
            <h2 class="h4 fw-bold mb-1">Avísale al arrendatario con una carta</h2>
            <p class="text-muted">En vivienda, el aumento solo vale si informas el monto y la fecha.</p>
            <div class="row g-4">
                <div class="col-lg-6">
                    <Panel title="Datos de la carta" hint="No se guardan ni se incluyen al compartir." data-share-skip>
                        <div class="row g-3">
                            <Field v-slot="{ id }" label="Nombre del arrendador" class="col-sm-6"><input :id="id" v-model="state.landlord" type="text" class="form-control" autocomplete="name" /></Field>
                            <Field v-slot="{ id }" label="Documento o NIT" class="col-sm-6"><input :id="id" v-model="state.landlordDocument" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Teléfono o correo" class="col-sm-6"><input :id="id" v-model="state.contact" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Nombre del arrendatario" class="col-sm-6"><input :id="id" v-model="state.tenant" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Dirección del inmueble" class="col-12"><input :id="id" v-model="state.address" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Ciudad" class="col-sm-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Fecha de la carta" class="col-sm-6"><input :id="id" v-model="state.letterDate" type="date" class="form-control" /></Field>
                        </div>
                        <p class="small text-muted mt-3 mb-0">Envíala por correo certificado, o entrégala en persona si el contrato permite la notificación personal. Guarda la constancia.</p>
                    </Panel>
                </div>
                <div class="col-lg-6"><DocumentResult :step="4" title="Descarga la carta" :document="letter" :file-name="`Aumento de arriendo ${state.effective.slice(0, 4)}`" :missing="result.provisional ? 'La carta usa un IPC provisional. Confirma el definitivo antes de enviarla.' : ''" @downloaded="wrote = true" /></div>
            </div>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
