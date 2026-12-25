<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { formatMoney } from '@/lib/money';
import { longDate } from '@/lib/saved';
import { dueDate, limitsFor, mustFile, NEW_INCOME_LIMIT, taxYears } from '@/lib/taxReturn';
import { uvt } from '@/lib/taxValues';

defineOptions({ layout: AppLayout });

const state = reactive({ year: 2026, income: 60000000, assets: 90000000, cards: null, purchases: null, deposits: null, vat: false, digits: '' });
const money = (value) => formatMoney(value, 'COP');
const questions = [
    ['income', 'Ingresos de todo el año', 'Sueldos, honorarios, ventas, arriendos y otros, sin restar gastos.'],
    ['assets', 'Patrimonio a 31 de diciembre', 'Casa, carro, ahorros e inversiones, sin restar deudas.'],
    ['cards', 'Consumos con tarjeta de crédito', ''],
    ['purchases', 'Compras y consumos totales', 'Con cualquier medio de pago.'],
    ['deposits', 'Consignaciones e inversiones', 'Todo lo que entró a tus cuentas, depósitos e inversiones.'],
];
const names = { income: 'Ingresos', assets: 'Patrimonio', cards: 'Tarjeta de crédito', purchases: 'Compras', deposits: 'Consignaciones' };
const limits = computed(() => limitsFor(state.year));
const result = computed(() => mustFile(state));
const date = computed(() => (state.year === 2026 ? dueDate(state.digits.trim()) : ''));
const badDigits = computed(() => state.digits.trim() !== '' && !/^\d{1,2}$/.test(state.digits.trim()));
const text = computed(() => [`Año gravable ${state.year}: ${result.value.must ? 'debo declarar renta' : 'no estoy obligado a declarar renta'}`, ...result.value.over.map((key) => `${names[key]}: ${money(state[key])}, tope ${money(limits.value[key])}`), ...(state.vat ? ['Responsable de IVA'] : []), ...(date.value && result.value.must ? [`Fecha límite: ${longDate(date.value)}`] : [])].join('\n'));
</script>

<template>
    <ToolGrid sample :steps="[['Tus cifras del año', !!(state.income || state.assets)], ['Tu cédula o NIT', !!date], ['Mira si declaras', true]]" ready>
        <SharedState :state="state" :omit="['digits']" />
        <div data-share-skip>
            <Panel :step="1" title="¿Cómo te fue en el año?" hint="Suma lo de todo el año, de enero a diciembre. Un valor aproximado sirve.">
                <Segmented v-model="state.year" class="mb-3" label="Año" :options="taxYears.map((year) => [year, `${year} (se declara en ${year + 1})`])" />
                <div class="row g-3"><Field v-for="[key, label, help] in questions" :key="key" v-slot="{ id }" :label="label" :help="`${help} Tope: ${money(limits[key])}.`.trim()" class="col-sm-6"><NumberInput :id="id" v-model="state[key]" currency="COP" /></Field></div>
                <div class="form-check mt-3"><input id="vat-user" v-model="state.vat" type="checkbox" class="form-check-input" /><label for="vat-user" class="form-check-label">Era responsable de IVA al terminar el año</label></div>
            </Panel>
            <Panel v-if="state.year === 2026" :step="2" title="¿Cuándo te toca?" hint="Depende del final de tu cédula o NIT. No lo guardamos ni se comparte.">
                <Field v-slot="{ id }" label="Dos últimos dígitos, sin el dígito de verificación"><input :id="id" v-model="state.digits" type="text" inputmode="numeric" maxlength="2" class="form-control" placeholder="Ej.: 45" autocomplete="off" /></Field>
                <p v-if="badDigits" class="small text-danger mt-2 mb-0" role="alert">Escribe solo los dos últimos números.</p>
            </Panel>
        </div>
        <template #result>
            <Panel :step="3" result title="¿Tienes que declarar?">
                <template #actions><CopyButton :text="text" /></template>
                <ResultHero class="mb-3" :label="`Año ${state.year}`" :value="result.must ? 'Sí declaras' : 'No declaras'" :note="result.must ? (date ? `Hasta el ${longDate(date)}` : 'Basta con cumplir una condición') : 'No pasas ninguno de los topes'" />
                <div v-if="result.must" class="mb-3"><strong>Por qué:</strong><ul class="mb-0"><li v-for="key in result.over" :key="key">{{ names[key] }}: {{ money(state[key]) }} llega al tope de {{ money(limits[key]) }} o lo pasa.</li><li v-if="state.vat">Eras responsable de IVA.</li></ul></div>
                <p v-if="result.near" class="notice" role="status"><strong>Revisa tu caso.</strong> La reforma de diciembre de 2026 baja el tope de ingresos a {{ NEW_INCOME_LIMIT.toLocaleString('es-CO') }} UVT ({{ money(NEW_INCOME_LIMIT * uvt[2026]) }}). El texto no aclara si ya aplica para 2026: pregunta a la DIAN o a un contador antes de dejar de declarar.</p>
                <p v-if="state.year === 2025" class="small">El plazo venció entre agosto y octubre de 2026. Si debías declarar y no lo hiciste, preséntala cuanto antes: la sanción crece cada mes. La reforma trae rebajas para quienes se pongan al día antes del 30 de junio de 2027.</p>
                <p v-if="!result.must" class="small">Aunque no estés obligado, declarar te puede servir para pedir la devolución de lo que te retuvieron.</p>
                <p class="small mb-2">Declarar no siempre significa pagar. Si lo haces tarde, la sanción mínima es de 10 UVT, unos {{ money(10 * uvt[state.year + 1]) }}.</p>
                <p class="small text-muted mb-0">Para personas naturales que viven en Colombia. Las fechas de 2027 salen de contar los días hábiles que fija el Decreto 2229 de 2023: confírmalas en el calendario de la DIAN.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.notice { padding: 0.7rem 0.9rem; background: #fff3cf; border-radius: 0.6rem; }
</style>
