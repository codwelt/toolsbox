<script setup>
import { computed, reactive, ref } from 'vue';
import BusinessProfile from '@/Components/BusinessProfile.vue';
import ChoiceCards from '@/Components/ChoiceCards.vue';
import CopyButton from '@/Components/CopyButton.vue';
import CurrencySelect from '@/Components/CurrencySelect.vue';
import DocumentResult from '@/Components/DocumentResult.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import NumberInput from '@/Components/NumberInput.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { missingFields } from '@/lib/lease';
import { workCertificate } from '@/lib/letters';
import { fillSampleBusiness } from '@/lib/samples';
import { useBusinessDocument } from '@/lib/useBusinessDocument';

defineOptions({ layout: AppLayout });

const personal = ['person', 'personDocument', 'pay', 'duties', 'signer', 'signerRole', 'number'];
const state = reactive({
    kind: 'active', number: '', date: '', person: '', personDocument: '', position: '', contract: 'indefinite', start: '', end: '', withPay: true, pay: null, currency: 'COP',
    withDuties: false, duties: '', addressee: 'A quien pueda interesar', purpose: '', city: '', signer: '', signerRole: '', paper: 'letter',
});
const { profile, business } = useBusinessDocument('carta-laboral', state);
const self = computed(() => state.kind === 'self');
const outside = computed(() => self.value || state.kind === 'contractor');

const parts = computed(() => workCertificate({ ...state, company: profile.name || '[nombre de la empresa]' }));
const missing = computed(() => missingFields(parts.value.map((item) => ['', item])));
const title = computed(() => (self.value ? 'Certificación de ingresos' : state.kind === 'contractor' ? 'Certificación de contrato' : 'Certificación laboral'));
const text = computed(() => [title.value.toUpperCase(), ...parts.value, self.value ? state.person : [state.signer, state.signerRole, business.value.name].filter(Boolean).join('\n')].join('\n\n'));
const document = computed(() => ({
    title: title.value, number: '', accent: profile.accent, paper: state.paper, logo: self.value ? null : profile.logo,
    business: self.value ? { name: state.person || 'Tu nombre', lines: [state.personDocument, profile.phone, profile.email].filter(Boolean) } : business.value,
    meta: [],
    blocks: [
        ...parts.value.map((item, index) => ({ type: 'text', text: item, size: 11, bold: !index })),
        { type: 'signatures', items: [self.value ? { name: state.person || 'Tu nombre', lines: [state.personDocument].filter(Boolean) } : { name: state.signer || 'Nombre de quien firma', lines: [state.signerRole || 'Cargo', business.value.name, profile.phone].filter(Boolean) }] },
    ],
}));

const used = ref(false);
function example() {
    fillSampleBusiness(profile);
    Object.assign(state, {
        kind: 'active', person: 'Ana Ejemplo', personDocument: 'C.C. 10.000.001', position: 'Asesora comercial', start: '2024-03-01', pay: 2400000, purpose: 'trámites bancarios', city: 'Medellín',
        signer: 'Luis Ejemplo', signerRole: 'Gestión humana', withDuties: true, duties: 'atender clientes, preparar cotizaciones y hacer seguimiento a las ventas',
    });
}
</script>

<template>
    <ToolGrid wide wizard :steps="[['Tipo de carta', true], ['La persona', !!(state.person && state.start)], [self ? 'Tu contacto' : 'La empresa', !!(self ? state.city : profile.name && state.signer)], ['Descarga', used]]" :ready="used" @example="example">
        <SharedState :state="state" :omit="personal" />
        <div data-share-skip>
            <Panel :step="1" title="¿Qué necesitas certificar?" :summary="title">
                <ChoiceCards v-model="state.kind" label="Tipo de carta" :options="[['active', 'Trabaja aquí', 'Empleo actual', 'people'], ['former', 'Ya no trabaja', 'Con fecha de retiro', 'clock-history'], ['contractor', 'Prestación de servicios', 'Contratista', 'file-earmark-person'], ['self', 'Soy independiente', 'Certifico mis ingresos', 'cash-coin']]" />
            </Panel>
            <Panel :step="2" :title="self ? 'Tus datos y tu actividad' : 'Datos de la persona'" hint="No guardamos estos datos ni se incluyen al compartir." :summary="state.person">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Nombre completo" class="col-sm-6"><input :id="id" v-model="state.person" type="text" class="form-control" autocomplete="off" /></Field>
                    <Field v-slot="{ id }" label="Tipo y número de documento" class="col-sm-6"><input :id="id" v-model="state.personDocument" type="text" class="form-control" autocomplete="off" placeholder="C.C. 10.000.001" /></Field>
                    <Field v-slot="{ id }" :label="self ? 'A qué te dedicas' : outside ? 'Servicio que presta' : 'Cargo'" class="col-sm-6"><input :id="id" v-model="state.position" type="text" class="form-control" /></Field>
                    <Field v-if="!outside" v-slot="{ id }" label="Tipo de contrato" class="col-sm-6"><select :id="id" v-model="state.contract" class="form-select"><option value="indefinite">Término indefinido</option><option value="fixed">Término fijo</option><option value="work">Obra o labor</option><option value="apprentice">Aprendizaje</option></select></Field>
                    <Field v-slot="{ id }" :label="self ? 'Trabajas por tu cuenta desde' : 'Fecha de inicio'" class="col-sm-6"><input :id="id" v-model="state.start" type="date" class="form-control" /></Field>
                    <Field v-if="state.kind === 'former' || state.kind === 'contractor'" v-slot="{ id }" :label="state.kind === 'former' ? 'Fecha de retiro' : 'Fecha final (opcional)'" class="col-sm-6"><input :id="id" v-model="state.end" type="date" class="form-control" :min="state.start" /></Field>
                </div>
                <div class="form-check mt-3"><input id="with-pay" v-model="state.withPay" type="checkbox" class="form-check-input" /><label for="with-pay" class="form-check-label">Incluir {{ self ? 'mis ingresos' : outside ? 'los honorarios' : 'el salario' }}</label></div>
                <div v-if="state.withPay" class="row g-3 mt-0">
                    <Field v-slot="{ id }" label="Valor mensual" class="col-sm-6"><NumberInput :id="id" v-model="state.pay" :currency="state.currency" /></Field>
                    <Field v-slot="{ id }" label="Moneda" class="col-sm-6"><CurrencySelect :id="id" v-model="state.currency" /></Field>
                </div>
                <div class="form-check mt-3"><input id="with-duties" v-model="state.withDuties" type="checkbox" class="form-check-input" /><label for="with-duties" class="form-check-label">Incluir {{ self ? 'mis actividades' : outside ? 'las actividades' : 'las funciones' }}</label></div>
                <Field v-if="state.withDuties" v-slot="{ id }" :label="outside ? 'Actividades principales' : 'Funciones principales'" class="mt-2"><textarea :id="id" v-model="state.duties" rows="2" class="form-control grows" placeholder="atender clientes, preparar cotizaciones…"></textarea></Field>
            </Panel>
            <Panel :step="3" :title="self ? 'Ciudad y contacto' : 'Quién firma y para qué'" :summary="self ? state.city : state.signer">
                <div class="row g-3">
                    <template v-if="!self">
                        <Field v-slot="{ id }" label="Nombre de quien firma" class="col-sm-6"><input :id="id" v-model="state.signer" type="text" class="form-control" autocomplete="off" /></Field>
                        <Field v-slot="{ id }" label="Cargo de quien firma" class="col-sm-6"><input :id="id" v-model="state.signerRole" type="text" class="form-control" /></Field>
                    </template>
                    <Field v-slot="{ id }" label="Ciudad" class="col-sm-6"><input :id="id" v-model="state.city" type="text" class="form-control" /></Field>
                    <Field v-slot="{ id }" label="Para qué es (opcional)" class="col-sm-6"><input :id="id" v-model="state.purpose" type="text" class="form-control" placeholder="trámites bancarios" /></Field>
                </div>
                <MoreOptions label="Destinatario, fecha y hoja" hint="Ya vienen listos">
                    <div class="row g-3">
                        <Field v-slot="{ id }" label="Dirigida a" class="col-12"><input :id="id" v-model="state.addressee" type="text" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Fecha" class="col-sm-6"><input :id="id" v-model="state.date" type="date" class="form-control" /></Field>
                        <Field v-slot="{ id }" label="Hoja" class="col-sm-6"><select :id="id" v-model="state.paper" class="form-select"><option value="letter">Carta</option><option value="a4">A4</option></select></Field>
                    </div>
                </MoreOptions>
            </Panel>
            <BusinessProfile v-if="!self" v-model="profile" title="Membrete de la empresa" id-label="NIT o documento" hint="Aparece arriba de la carta, con tu logo." />
        </div>
        <template #result>
            <DocumentResult :step="4" title="Descarga la carta" :document="document" :file-name="`${title} ${state.person}`" @downloaded="used = true">
                <CopyButton class="w-100 mt-2" :text="text" label="Copiar texto" />
                <p v-if="missing.length" class="missing" role="status"><strong>Falta completar:</strong> {{ missing.join(', ') }}.</p>
                <p class="small text-muted mt-3 mb-0">{{ self ? 'Algunos bancos piden que la firme también un contador. Pregunta antes de entregarla.' : 'Debe firmarla la empresa y sus datos deben ser reales: quien la recibe puede llamar a confirmarlos.' }}</p>
            </DocumentResult>
        </template>
    </ToolGrid>
</template>

<style scoped>
.missing { padding: 0.7rem 0.9rem; margin: 1rem 0 0; background: #fff3cf; border-radius: 0.6rem; }
</style>
