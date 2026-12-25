<script setup>
import { onMounted, ref, watch } from 'vue';
import Field from '@/Components/Field.vue';
import LogoField from '@/Components/LogoField.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import Panel from '@/Components/Panel.vue';
import { mergeKnown, readSaved, safeHex, writeSaved } from '@/lib/saved';

/** Datos de quien emite: los comparten la cotización, la cuenta de cobro y el recibo. */
const profile = defineModel({ type: Object, required: true });
defineProps({ title: { type: String, default: 'Tus datos' }, idLabel: { type: String, default: 'NIT, RFC o documento' }, step: { type: Number, default: 0 }, hint: { type: String, default: 'Aparecen en el encabezado del documento.' }, optional: { type: Boolean, default: false } });

const KEY = 'negocio';
const remember = ref(false);
const message = ref('');

onMounted(() => {
    const saved = readSaved(KEY);
    if (!saved) return;
    remember.value = true;
    mergeKnown(profile.value, saved);
    profile.value.accent = safeHex(profile.value.accent);
    if (!String(profile.value.logo?.data).startsWith('data:image/png')) profile.value.logo = null;
});

watch([profile, remember], ([, keep], [, before]) => {
    if (keep) message.value = writeSaved(KEY, profile.value) ? '' : 'Este navegador no permite guardar los datos.';
    else if (before) ['negocio', 'consecutivos'].forEach((key) => writeSaved(key, null));
}, { deep: true });
</script>

<template>
    <Panel :title="title" :step="step" :hint="hint" :optional="optional" :summary="profile.name">
        <div class="row g-3" data-share-skip>
            <Field v-slot="{ id }" label="Nombre o razón social" class="col-sm-6"><input :id="id" v-model="profile.name" type="text" class="form-control" autocomplete="organization" /></Field>
            <Field v-slot="{ id }" :label="idLabel" class="col-sm-6"><input :id="id" v-model="profile.document" type="text" class="form-control" autocomplete="off" /></Field>
            <Field v-slot="{ id }" label="Teléfono" class="col-sm-6"><input :id="id" v-model="profile.phone" type="tel" class="form-control" autocomplete="tel" /></Field>
            <Field v-slot="{ id }" label="Correo" class="col-sm-6"><input :id="id" v-model="profile.email" type="email" class="form-control" autocomplete="email" /></Field>
            <LogoField v-model="profile.logo" class="col-12" />
            <div class="col-12"><MoreOptions label="Dirección y color" hint="Para que el documento se vea como tu marca" class="mt-0">
                <div class="row g-3">
                    <Field v-slot="{ id }" label="Dirección y ciudad" class="col-sm-8"><input :id="id" v-model="profile.address" type="text" class="form-control" autocomplete="street-address" /></Field>
                    <Field v-slot="{ id }" label="Color" class="col-sm-4"><input :id="id" v-model="profile.accent" type="color" class="form-control form-control-color w-100" /></Field>
                </div>
            </MoreOptions></div>
            <div class="col-12">
                <div class="form-check"><input id="remember-business" v-model="remember" type="checkbox" class="form-check-input" /><label for="remember-business" class="form-check-label">Recordar mis datos en este navegador</label></div>
                <p class="small text-muted mb-0">Se guardan solo en este equipo. Desmarca la casilla para borrarlos.</p>
                <p v-if="message" class="small text-danger mb-0" role="alert">{{ message }}</p>
            </div>
        </div>
    </Panel>
</template>
