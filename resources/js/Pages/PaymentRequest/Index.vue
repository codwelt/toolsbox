<script setup>
import { computed, reactive, ref } from 'vue';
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
import { moneyInWords } from '@/lib/numberWords';
import { longDate } from '@/lib/saved';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const STATEMENT = 'Declaro que no soy responsable del IVA y que no estoy obligado(a) a expedir factura de venta.';
const state = reactive({
    number: '1', date: '', city: '', currency: 'COP', paper: 'letter',
    client: '', clientDocument: '',
    items: [{ id: 'a', description: '', quantity: 1, price: null }],
    withholding: null, bank: '', accountType: 'Cuenta de ahorros', account: '', due: '',
    declares: false, statement: STATEMENT, notes: '',
});
const { profile, business, rememberNumber } = useBusinessDocument('cuenta', state);

const totals = computed(() => computeTotals({ items: state.items, withholdings: state.withholding ? [{ rate: state.withholding }] : [], round: (value) => roundTo(value, getCurrency(state.currency).decimals) }));
const money = (value) => formatMoney(value, state.currency);

const document = computed(() => {
    const { subtotal, withheld, total, lines } = totals.value;
    const payment = [[state.bank, state.accountType, state.account && `N.º ${state.account}`].filter(Boolean).join(' · '), state.due && `Fecha límite de pago: ${longDate(state.due)}`].filter(Boolean);
    return {
        title: 'Cuenta de cobro', number: state.number, accent: profile.accent, paper: state.paper, logo: profile.logo, business: business.value,
        meta: [['Ciudad', state.city], ['Fecha', longDate(state.date)]].filter(([, value]) => value),
        blocks: [
            { type: 'text', align: 'center', size: 12, bold: true, text: [state.client || 'Nombre del cliente', state.clientDocument].filter(Boolean).join('\n') },
            { type: 'text', align: 'center', text: 'DEBE A' },
            { type: 'text', align: 'center', size: 12, bold: true, text: [business.value.name, profile.document].filter(Boolean).join('\n') },
            { type: 'text', align: 'center', text: 'LA SUMA DE' },
            { type: 'text', align: 'center', size: 15, bold: true, text: money(subtotal) },
            { type: 'text', align: 'center', size: 9, text: moneyInWords(subtotal, state.currency, { full: true }) },
            {
                type: 'table',
                columns: [{ label: 'Por concepto de', width: 5 }, { label: 'Cant.', width: 1.2, align: 'right' }, { label: 'Valor unitario', width: 2.2, align: 'right' }, { label: 'Total', width: 2.2, align: 'right' }],
                rows: state.items.map((item, index) => [item.description || 'Servicio prestado', formatNumber(item.quantity ?? 0, { comma: getCurrency(state.currency).comma }), money(item.price ?? 0), money(lines[index])]),
            },
            ...(withheld.length ? [{ type: 'totals', rows: [['Valor cobrado', money(subtotal)], [`Retención (${formatPercent(state.withholding)})`, money(-withheld[0].value)], ['Neto a recibir', money(total), true]] }] : []),
            ...(state.account || state.due ? [{ type: 'text', title: 'DATOS PARA EL PAGO', text: payment.join('\n') }] : []),
            ...(state.notes.trim() ? [{ type: 'text', title: 'NOTAS', text: state.notes.trim(), size: 9 }] : []),
            ...(state.declares && state.statement.trim() ? [{ type: 'text', text: state.statement.trim(), size: 9 }] : []),
            { type: 'signatures', items: [{ name: business.value.name, lines: [profile.document, profile.phone].filter(Boolean) }] },
        ],
    };
});

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, {
        client: 'Café La Montaña S.A.S.', city: 'Medellín', bank: 'Banco de ejemplo', account: '000-000000-00',
        items: [{ id: 'a', description: 'Diseño de menú y carta de precios', quantity: 1, price: 850000 }],
    });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Quién cobra', !!profile.name], ['Quién paga', !!state.client], ['Qué cobras', totals.subtotal > 0], ['Dónde te pagan', !!state.account], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="['clientDocument', 'bank', 'account', 'accountType']" />
        <div data-share-skip>
            <BusinessProfile v-model="profile" title="¿Quién cobra?" :step="1" hint="Tus datos, como quieres que aparezcan." id-label="Cédula o NIT" />
            <Panel :step="2" title="¿Quién te paga?" hint="La empresa o persona que recibe la cuenta." :summary="state.client">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Cliente o empresa" class="col-sm-6"><input :id="id" v-model="state.client" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="NIT o documento" class="col-sm-6"><input :id="id" v-model="state.clientDocument" type="text" class="form-control" /></Field>
                </div>
                <MoreOptions label="Fecha, ciudad y número" hint="Ya vienen listos: cámbialos si hace falta">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Número" class="col-6 col-sm-4"><input :id="id" v-model="state.number" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha" class="col-6 col-sm-4"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Ciudad" class="col-6 col-sm-4"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Moneda" class="col-6 col-sm-4"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                        <Field v-slot="{ id }" label="Tamaño de hoja" class="col-6 col-sm-4"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <Panel :step="3" title="¿Qué estás cobrando?" hint="Describe el trabajo y escribe el valor. Lo pasamos a letras por ti." :summary="money(totals.subtotal)">
                <LineItems v-model="state.items" :currency="state.currency" :lines="totals.lines" />
                <div class="row g-3 mt-2">
                    <Field v-slot="{ id }" label="Retención (opcional)" help="Pregunta el porcentaje a quien te paga: depende del servicio y del monto." class="col-sm-6"><NumberInput :id="id" v-model="state.withholding" percent :max="100" /></Field>
                </div>
            </Panel>
            <Panel :step="4" optional title="¿Dónde te pagan?" hint="Así no tendrán que preguntarte la cuenta." :summary="state.bank">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Banco o billetera" class="col-sm-6"><input :id="id" v-model="state.bank" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Tipo" class="col-sm-6"><select :id="id" v-model="state.accountType" class="form-select"><option>Cuenta de ahorros</option><option>Cuenta corriente</option><option>Celular</option><option>Llave</option></select></Field>
                    <Field v-slot="{ id }" label="Número de cuenta o llave" class="col-sm-6"><input :id="id" v-model="state.account" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Pagar antes del" class="col-sm-6"><input :id="id" v-model="state.due" type="date" class="form-control" :min="state.date" /></Field>
                    <Field v-slot="{ id }" label="Notas" class="col-12"><textarea :id="id" v-model="state.notes" rows="2" class="form-control"></textarea></Field>
                    <div class="col-12">
                        <div class="form-check"><input id="declares" v-model="state.declares" type="checkbox" class="form-check-input" /><label for="declares" class="form-check-label">Incluir una declaración tributaria</label></div>
                        <template v-if="state.declares"><textarea v-model="state.statement" aria-label="Texto de la declaración" rows="2" class="form-control mt-2"></textarea><p class="small text-muted mt-1 mb-0">Úsala solo si es cierta en tu caso. Si tienes dudas, consulta con un contador.</p></template>
                    </div>
                </div>
            </Panel>
        </div>
        <template #result><DocumentResult :step="5" title="Descarga tu cuenta de cobro" :document="document" :file-name="`Cuenta de cobro ${state.number} ${state.client}`" @downloaded="rememberNumber(), (used = true)" /></template>
    </ToolGrid>
</template>
