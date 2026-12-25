<script setup>
import { computed, reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import LineItems from '@/Components/LineItems.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { computeTotals } from '@/lib/document';
import { downloadBlob } from '@/lib/files';
import { formatMoney, formatNumber, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { fillSampleBusiness } from '@/lib/samples';
import { longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';
import { workbook } from '@/lib/xlsx';

defineOptions({ layout: AppLayout });

const state = reactive({
    kind: 'order', number: '1', date: '', delivery: '', place: '', currency: 'COP', paper: 'letter', prices: false, copies: 1, reference: '',
    party: '', partyDocument: '', partyContact: '', items: [{ id: 'a', description: '', quantity: 1, price: null }],
    discount: null, taxName: 'IVA', tax: null, terms: '', carrier: '',
});
const { profile, business, rememberNumber } = useBusinessDocument('compra', state);
const isOrder = computed(() => state.kind === 'order');
const showPrices = computed(() => isOrder.value || state.prices);
const totals = computed(() => computeTotals({ ...state, round: (value) => roundTo(value, getCurrency(state.currency).decimals) }));
const money = (value) => formatMoney(value, state.currency);
const amount = (value) => formatNumber(value ?? 0, { comma: getCurrency(state.currency).comma });
const units = computed(() => state.items.reduce((sum, item) => sum + (item.quantity ?? 0), 0));
const title = computed(() => (isOrder.value ? 'Orden de compra' : 'Remisión'));

const document = computed(() => {
    const { subtotal, discountValue, base, taxValue, total, lines } = totals.value;
    const rows = [['Subtotal', money(subtotal)], ...(state.discount ? [[`Descuento (${formatPercent(state.discount)})`, money(-discountValue)]] : []), ...(state.tax ? [...(state.discount ? [['Base', money(base)]] : []), [`${state.taxName || 'Impuesto'} (${formatPercent(state.tax)})`, money(taxValue)]] : []), ['Total', money(total), true]];
    const priced = showPrices.value;
    return {
        title: title.value, number: state.number, accent: profile.accent, paper: state.paper, copies: isOrder.value ? 1 : state.copies, logo: profile.logo, business: business.value,
        meta: [['Fecha', longDate(state.date)], [isOrder.value ? 'Entregar antes del' : 'Fecha de entrega', longDate(state.delivery)], [isOrder.value ? 'Cotización' : 'Orden o factura', state.reference]].filter(([, value]) => value),
        blocks: [
            { type: 'columns', items: [
                { title: isOrder.value ? 'PROVEEDOR' : 'CLIENTE', lines: [state.party || (isOrder.value ? 'Nombre del proveedor' : 'Nombre del cliente'), state.partyDocument, state.partyContact].filter(Boolean) },
                { title: 'ENTREGAR EN', lines: [state.place || (isOrder.value ? profile.address : '') || 'Dirección de entrega', !isOrder.value && state.carrier && `Transporta: ${state.carrier}`].filter(Boolean) },
            ] },
            { type: 'table', columns: [{ label: 'Descripción', width: 5 }, { label: 'Cant.', width: 1.2, align: 'right' }, ...(priced ? [{ label: 'Valor unitario', width: 2.2, align: 'right' }, { label: 'Total', width: 2.2, align: 'right' }] : [])], rows: state.items.map((item, index) => [item.description || 'Producto', amount(item.quantity), ...(priced ? [money(item.price ?? 0), money(lines[index])] : [])]) },
            { type: 'totals', rows: priced ? rows : [['Total de unidades', amount(units.value), true]] },
            ...(state.terms.trim() ? [{ type: 'text', title: isOrder.value ? 'CONDICIONES' : 'OBSERVACIONES', text: state.terms.trim(), size: 9 }] : []),
            { type: 'signatures', items: isOrder.value ? [{ name: 'Autorizado por', lines: [profile.name].filter(Boolean) }, { name: 'Aceptado por el proveedor', lines: ['Fecha:'] }] : [{ name: 'Entregado por', lines: [profile.name].filter(Boolean) }, { name: 'Recibido por', lines: ['Nombre y documento:', 'Fecha y hora:'] }] },
        ],
    };
});

async function saveExcel() {
    const priced = showPrices.value;
    const cash = (v, f = '', s = 'money') => ({ v, f, s });
    const rows = [
        [{ v: `${title.value} ${state.number}`, s: 'bold' }], ['Fecha', longDate(state.date)], [isOrder.value ? 'Comprador' : 'Vendedor', business.value.name], [isOrder.value ? 'Proveedor' : 'Cliente', state.party], ['Entregar en', state.place], [],
        ['Descripción', 'Cantidad', ...(priced ? ['Valor unitario', 'Total'] : [])].map((v) => ({ v, s: 'head' })),
    ];
    const first = rows.length + 1;
    state.items.forEach((item, index) => rows.push([item.description, item.quantity ?? 0, ...(priced ? [cash(item.price ?? 0), cash(totals.value.lines[index], `B${rows.length + 1}*C${rows.length + 1}`)] : [])]));
    const last = rows.length;
    if (priced) {
        const { subtotal, discountValue, taxValue, total } = totals.value;
        rows.push(['Subtotal', null, null, cash(subtotal, `SUM(D${first}:D${last})`)], ['Descuento', null, { v: (state.discount || 0) / 100, s: 'percent' }, cash(-discountValue, `-D${last + 1}*C${last + 2}`)], [state.taxName || 'Impuesto', null, { v: (state.tax || 0) / 100, s: 'percent' }, cash(taxValue, `(D${last + 1}+D${last + 2})*C${last + 3}`)], [{ v: 'Total', s: 'bold' }, null, null, cash(total, `SUM(D${last + 1}:D${last + 3})`, 'total')]);
    } else rows.push([{ v: 'Total de unidades', s: 'bold' }, { v: units.value, f: `SUM(B${first}:B${last})`, s: 'bold' }]);
    downloadBlob(await workbook([{ name: title.value, widths: [44, 14, 18, 18], rows }], { decimals: getCurrency(state.currency).decimals }), `${isOrder.value ? 'orden-de-compra' : 'remision'}-${state.number.replace(/[^\w-]+/g, '-')}.xlsx`);
    used.value = true;
}

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, {
        party: isOrder.value ? 'Distribuidora El Sol' : 'Café La Montaña', partyContact: 'Bogotá', place: 'Calle 10 # 20-30, Medellín', tax: 19,
        items: [{ id: 'a', description: 'Caja de vasos de cartón de 8 onzas', quantity: 12, price: 38000 }, { id: 'b', description: 'Tapas para vaso, paquete de 100', quantity: 10, price: 14500 }],
        terms: isOrder.value ? 'Forma de pago: 30 días después de recibir la factura. Citar el número de esta orden en la factura.' : 'La mercancía se recibe en buen estado y completa.',
    });
}
</script>

<template>
    <ToolGrid wide :steps="[['Tipo de documento', true], [isOrder ? 'El proveedor' : 'El cliente', !!state.party], ['Los productos', !!state.items.some((item) => item.description)], ['Tu negocio', !!profile.name], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['partyDocument', 'partyContact']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué documento necesitas?">
                <ChoiceCards v-model="state.kind" label="Tipo de documento" :options="[['order', 'Orden de compra', 'Le pides productos a un proveedor', 'cart'], ['delivery', 'Remisión', 'Entregas mercancía a un cliente', 'box-seam']]" />
                <div v-if="!isOrder" class="form-check mt-3"><input id="with-prices" v-model="state.prices" type="checkbox" class="form-check-input" /><label for="with-prices" class="form-check-label">Mostrar los precios en la remisión</label></div>
            </Panel>
            <Panel :step="2" :title="isOrder ? '¿A quién le compras?' : '¿A quién le entregas?'">
                <div class="row g-3">
                    <Field v-slot="{ id }" :label="isOrder ? 'Proveedor' : 'Cliente'" class="col-sm-6"><input :id="id" v-model="state.party" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="NIT o documento" class="col-sm-6"><input :id="id" v-model="state.partyDocument" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Contacto" class="col-sm-6"><input :id="id" v-model="state.partyContact" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Dirección de entrega" class="col-sm-6"><input :id="id" v-model="state.place" type="text" class="form-control" /></Field>
                </div>
                <MoreOptions label="Número, fechas y moneda" hint="Ya vienen listos: cámbialos si hace falta">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Número" class="col-6"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha" class="col-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" :label="isOrder ? 'Entregar antes del' : 'Fecha de entrega'" class="col-6"><input :id="id" v-model="state.delivery" type="date" class="form-control" :min="state.date" /></Field>
                        <Field v-slot="{ id }" :label="isOrder ? 'Número de cotización' : 'Orden o factura'" class="col-6"><input :id="id" v-model="state.reference" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <template v-if="!isOrder">
                            <Field v-slot="{ id }" label="Copias por hoja" class="col-6"><select :id="id" v-model="state.copies" class="form-select"><option :value="1">Una</option><option :value="2">Original y copia</option></select></Field>
                            <Field v-slot="{ id }" label="Transportador o placa" class="col-6"><input :id="id" v-model="state.carrier" type="text" class="form-control" /></Field>
                        </template>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="3" :title="isOrder ? '¿Qué vas a comprar?' : '¿Qué entregas?'">
                <LineItems v-model="state.items" :currency="state.currency" :lines="totals.lines" :prices="showPrices" />
                <MoreOptions :label="showPrices ? 'Descuento, impuesto y condiciones' : 'Observaciones'" hint="Forma de pago, empaque o notas">
                    <div class="row g-3">
                        <template v-if="showPrices">
                            <Field v-slot="{ id }" label="Descuento" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.discount" percent :max="100" /></Field>
                            <Field v-slot="{ id }" label="Nombre del impuesto" class="col-6 col-sm-4"><input :id="id" v-model="state.taxName" type="text" class="form-control" /></Field>
                            <Field v-slot="{ id }" label="Impuesto" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                        </template>
                        <Field v-slot="{ id }" :label="isOrder ? 'Condiciones' : 'Observaciones'" class="col-12"><textarea :id="id" v-model="state.terms" rows="3" class="form-control"></textarea></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <BusinessProfile v-model="profile" title="Datos de tu negocio" id-label="NIT o documento" :step="4" />
        </div>
        <template #result>
            <DocumentResult :step="5" :title="isOrder ? 'Descarga tu orden' : 'Descarga tu remisión'" :document="document" :file-name="`${title} ${state.number} ${state.party}`" :missing="isOrder ? '' : 'La remisión prueba la entrega, pero no reemplaza la factura.'" @downloaded="rememberNumber(), (used = true)">
                <button type="button" class="btn btn-outline-primary w-100 mt-2" @click="saveExcel">Descargar Excel</button>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>
