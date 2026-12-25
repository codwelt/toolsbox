<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import LineItems from '@/Components/LineItems.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import { fillSampleBusiness } from '@/lib/samples';
import AppLayout from '@/Layouts/AppLayout.vue';
import { computeTotals } from '@/lib/document';
import { formatMoney, formatNumber, formatPercent, getCurrency, roundTo } from '@/lib/money';
import { addDays, isDateText, isoDate, longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const state = reactive({
    language: 'es', number: '1', date: '', due: '', currency: 'COP', paper: 'letter',
    client: '', clientDocument: '', clientContact: '',
    items: [{ id: 'a', description: '', quantity: 1, price: null }],
    discount: null, taxName: 'IVA', tax: null, withholding: null, paid: null, payment: '', notes: '', notice: true,
});
const { profile, business, rememberNumber } = useBusinessDocument('factura', state);
onMounted(() => (state.due ||= addDays(state.date || isoDate(), 30)));

const words = {
    es: { title: 'Factura', number: 'N.º', tax: 'IVA', date: 'Fecha', due: 'Vence', currency: 'Moneda', to: 'CLIENTE', client: 'Nombre del cliente', description: 'Descripción', quantity: 'Cant.', price: 'Valor unitario', total: 'Total', item: 'Producto o servicio', subtotal: 'Subtotal', discount: 'Descuento', base: 'Base', withholding: 'Retenciones', paid: 'Abono recibido', balance: 'Total a pagar', payment: 'DATOS PARA EL PAGO', notes: 'NOTAS', notice: 'Este documento no es una factura electrónica validada por la autoridad tributaria.' },
    en: { title: 'Invoice', number: 'No.', tax: 'Tax', date: 'Date', due: 'Due date', currency: 'Currency', to: 'BILL TO', client: 'Client name', description: 'Description', quantity: 'Qty', price: 'Unit price', total: 'Total', item: 'Product or service', subtotal: 'Subtotal', discount: 'Discount', base: 'Taxable amount', withholding: 'Withholding', paid: 'Amount paid', balance: 'Balance due', payment: 'PAYMENT DETAILS', notes: 'NOTES', notice: 'This document is not an electronic invoice validated by a tax authority.' },
};
const t = computed(() => words[state.language]);
// Cambia el nombre del impuesto con el idioma, salvo que la persona haya escrito otro.
watch(() => state.language, (language, previous) => {
    if (state.taxName === words[previous].tax) state.taxName = words[language].tax;
});
const dateText = (value) => (state.language === 'es' || !isDateText(value) ? longDate(value) : new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)));
const round = (value) => roundTo(value, getCurrency(state.currency).decimals);
const totals = computed(() => computeTotals({ ...state, round }));
const money = (value) => formatMoney(value, state.currency);

const document = computed(() => {
    const { subtotal, discountValue, base, taxValue, total, lines } = totals.value;
    const withheld = round((base * (state.withholding || 0)) / 100);
    const rows = [[t.value.subtotal, money(subtotal)]];
    if (state.discount) rows.push([`${t.value.discount} (${formatPercent(state.discount)})`, money(-discountValue)]);
    if (state.discount && state.tax) rows.push([t.value.base, money(base)]);
    if (state.tax) rows.push([`${state.taxName || t.value.tax} (${formatPercent(state.tax)})`, money(taxValue)]);
    if (withheld) rows.push([`${t.value.withholding} (${formatPercent(state.withholding)})`, money(-withheld)]);
    if (state.paid) rows.push([t.value.total, money(total - withheld)], [t.value.paid, money(-state.paid)]);
    rows.push([t.value.balance, money(total - withheld - (state.paid || 0)), true]);
    return {
        title: t.value.title, number: state.number, numberLabel: t.value.number, accent: profile.accent, paper: state.paper, logo: profile.logo, business: business.value,
        meta: [[t.value.date, dateText(state.date)], [t.value.due, dateText(state.due)], [t.value.currency, state.currency]].filter(([, value]) => value),
        blocks: [
            { type: 'columns', items: [{ title: t.value.to, lines: [state.client || t.value.client, state.clientDocument, state.clientContact].filter(Boolean) }] },
            {
                type: 'table',
                columns: [{ label: t.value.description, width: 5 }, { label: t.value.quantity, width: 1.2, align: 'right' }, { label: t.value.price, width: 2.2, align: 'right' }, { label: t.value.total, width: 2.2, align: 'right' }],
                rows: state.items.map((item, index) => [item.description || t.value.item, formatNumber(item.quantity ?? 0, { comma: getCurrency(state.currency).comma }), money(item.price ?? 0), money(lines[index])]),
            },
            { type: 'totals', rows },
            ...(state.payment.trim() ? [{ type: 'text', title: t.value.payment, text: state.payment.trim(), size: 9 }] : []),
            ...(state.notes.trim() ? [{ type: 'text', title: t.value.notes, text: state.notes.trim(), size: 9 }] : []),
            ...(state.notice ? [{ type: 'text', text: t.value.notice, size: 8 }] : []),
        ],
    };
});

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, {
        client: 'Café La Montaña', clientContact: 'Bogotá', tax: 19, payment: 'Banco de ejemplo, cuenta de ahorros 000-000000-00',
        items: [{ id: 'a', description: 'Diseño de logo', quantity: 1, price: 450000 }, { id: 'b', description: 'Tarjetas impresas', quantity: 200, price: 350 }],
    });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Tus datos', !!profile.name], ['Tu cliente', !!state.client], ['Qué cobras', totals.total > 0], ['Descarga', used]]" :ready="used" @example="example">
        <template #top>
            <div class="alert alert-warning small" role="note"><strong>No es una factura electrónica.</strong> En Colombia, México, Perú, Chile, Ecuador y otros países, quien está obligado debe facturar con un sistema autorizado. Usa este documento para clientes del exterior, control interno o países donde se permita.</div>
        </template>
        <SharedState :state="state" :omit="['clientDocument', 'clientContact', 'payment']" />
        <div data-share-skip>
            <BusinessProfile v-model="profile" :step="1" />
            <Panel :step="2" title="¿A quién le cobras?" hint="Con el nombre basta para empezar." :summary="state.client">
                <div class="row g-3">
                    <div class="col-12"><Segmented v-model="state.language" label="Idioma" :options="[['es', 'Español'], ['en', 'Inglés (invoice)']]" /></div>
                    <Field v-slot="{ id }" label="Cliente" class="col-sm-6"><input :id="id" v-model="state.client" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Documento del cliente" class="col-sm-6"><input :id="id" v-model="state.clientDocument" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Contacto o dirección" class="col-12"><input :id="id" v-model="state.clientContact" type="text" class="form-control" /></Field>
                </div>
                <MoreOptions label="Fecha, número y moneda" hint="Ya vienen listos: cámbialos si hace falta">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Número" class="col-6 col-sm-4"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha" class="col-6 col-sm-4"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Vencimiento" class="col-6 col-sm-4"><input :id="id" v-model="state.due" type="date" class="form-control" :min="state.date" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6 col-sm-4"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Tamaño de hoja" class="col-6 col-sm-4"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="3" title="¿Qué estás cobrando?" hint="Una línea por producto o servicio. Sumamos por ti." :summary="money(totals.total)">
                <LineItems v-model="state.items" :currency="state.currency" :lines="totals.lines" />
                <div class="row g-3 mt-2">
                    <Field v-slot="{ id }" label="Datos para el pago" class="col-12"><textarea :id="id" v-model="state.payment" rows="2" class="form-control" placeholder="Banco, tipo y número de cuenta"></textarea></Field>
                </div>
                <MoreOptions label="Impuesto, descuento y notas" hint="IVA, retenciones, abonos y avisos">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Descuento" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.discount" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Nombre del impuesto" class="col-6 col-sm-4"><input :id="id" v-model="state.taxName" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Impuesto" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.tax" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Retenciones" class="col-6 col-sm-4"><NumberInput :id="id" v-model="state.withholding" percent :max="100" /></Field>
                        <Field v-slot="{ id }" label="Abono recibido" class="col-12 col-sm-8"><NumberInput :id="id" v-model="state.paid" :currency="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Notas" class="col-12"><textarea :id="id" v-model="state.notes" rows="2" class="form-control"></textarea></Field>
                        <div class="col-12"><div class="form-check"><input id="notice" v-model="state.notice" type="checkbox" class="form-check-input" /><label for="notice" class="form-check-label">Aclarar en el documento que no es una factura electrónica</label></div></div>
                    </div>
                </MoreOptions>
            </Panel>
        </div>
        <template #result><DocumentResult :step="4" title="Descarga tu factura" :document="document" :file-name="`${t.title} ${state.number} ${state.client}`" @downloaded="rememberNumber(), (used = true)" /></template>
    </ToolGrid>
</template>
