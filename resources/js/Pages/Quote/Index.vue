<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import LineItems from '@/Components/LineItems.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import { fillSampleBusiness } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { computeTotals } from '@/lib/document';
import { formatMoney, formatNumber, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { addDays, isoDate, longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    title: 'Cotización', number: '1', date: '', until: '', currency: 'COP', paper: 'letter',
    client: '', clientDocument: '', clientContact: '',
    items: [{ id: 'a', description: '', quantity: 1, price: null }],
    discount: null, taxName: 'IVA', tax: null,
    terms: 'Forma de pago: 50 % al aprobar y 50 % contra entrega.',
});
const { profile, business, rememberNumber } = useBusinessDocument('cotizacion', state);
onMounted(() => (state.until ||= addDays(state.date || isoDate(), 15)));

const totals = computed(() => computeTotals({ ...state, round: (value) => roundTo(value, getCurrency(state.currency).decimals) }));
const money = (value) => formatMoney(value, state.currency);
const comma = computed(() => getCurrency(state.currency).comma);

const document = computed(() => {
    const { subtotal, discountValue, base, taxValue, total, lines } = totals.value;
    const rows = [['Subtotal', money(subtotal)]];
    if (state.discount) rows.push([`Descuento (${formatPercent(state.discount)})`, money(-discountValue)]);
    if (state.tax) {
        if (state.discount) rows.push(['Base', money(base)]);
        rows.push([`${state.taxName || 'Impuesto'} (${formatPercent(state.tax)})`, money(taxValue)]);
    }
    rows.push(['Total', `${money(total)}`, true]);
    return {
        title: state.title, number: state.number, accent: profile.accent, paper: state.paper, logo: profile.logo, business: business.value,
        meta: [['Fecha', longDate(state.date)], ['Válida hasta', longDate(state.until)], ['Moneda', state.currency]].filter(([, value]) => value),
        blocks: [
            { type: 'columns', items: [{ title: 'PARA', lines: [state.client || 'Nombre del cliente', state.clientDocument, state.clientContact].filter(Boolean) }] },
            {
                type: 'table',
                columns: [{ label: 'Descripción', width: 5 }, { label: 'Cant.', width: 1.2, align: 'right' }, { label: 'Valor unitario', width: 2.2, align: 'right' }, { label: 'Total', width: 2.2, align: 'right' }],
                rows: state.items.map((item, index) => [item.description || 'Producto o servicio', formatNumber(item.quantity ?? 0, { comma: comma.value }), money(item.price ?? 0), money(lines[index])]),
            },
            { type: 'totals', rows },
            ...(state.terms.trim() ? [{ type: 'text', title: 'CONDICIONES', text: state.terms.trim(), size: 9 }] : []),
        ],
    };
});

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, {
        client: 'Café La Montaña', clientDocument: '', clientContact: 'Bogotá', tax: 19,
        items: [{ id: 'a', description: 'Diseño de logo', quantity: 1, price: 450000 }, { id: 'b', description: 'Tarjetas impresas', quantity: 200, price: 350 }],
    });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Tus datos', !!profile.name], ['Tu cliente', !!state.client], ['Qué vendes', totals.total > 0], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['clientDocument', 'clientContact']" />
        <div data-share-skip>
            <BusinessProfile v-model="profile" :step="1" />
            <Panel :step="2" title="¿Para quién es?" hint="Con el nombre basta para empezar." :summary="state.client">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Cliente" class="col-sm-6"><input :id="id" v-model="state.client" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Documento del cliente" class="col-sm-6"><input :id="id" v-model="state.clientDocument" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Contacto o dirección" class="col-12"><input :id="id" v-model="state.clientContact" type="text" class="form-control" /></Field>
                </div>
                <MoreOptions label="Fecha, número y moneda" hint="Ya vienen listos: cámbialos si hace falta">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Título" class="col-6 col-sm-4"><select :id="id" v-model="state.title" class="form-select"><option>Cotización</option><option>Presupuesto</option><option>Proforma</option></select></Field>
                        <Field v-slot="{ id }" label="Número" class="col-6 col-sm-4"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Tamaño de hoja" class="col-6 col-sm-4"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                        <Field v-slot="{ id }" label="Fecha" class="col-6 col-sm-4"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Válida hasta" class="col-6 col-sm-4"><input :id="id" v-model="state.until" type="date" class="form-control" :min="state.date" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6 col-sm-4"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="3" title="¿Qué vas a cotizar?" hint="Una línea por producto o servicio. Sumamos por ti." :summary="money(totals.total)">
                <LineItems v-model="state.items" :currency="state.currency" :lines="totals.lines" />
                <MoreOptions label="Descuento, impuesto y condiciones" hint="IVA, forma de pago y notas">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Descuento" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.discount" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Nombre del impuesto" class="col-6 col-sm-4"><input :id="id" v-model="state.taxName" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Impuesto" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Condiciones y notas" class="col-12"><textarea :id="id" v-model="state.terms" rows="3" class="form-control"></textarea></Field>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result><DocumentResult :step="4" title="Descarga tu cotización" :document="document" :file-name="`${state.title} ${state.number} ${state.client}`" @downloaded="rememberNumber(), (used = true)" /></template>
    </ToolGrid>
</template>
