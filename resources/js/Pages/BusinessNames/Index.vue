<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { businessNames, domainLabel, domainStatus, nameSectors } from '@/lib/marketing';
import { seeded } from '@/lib/random';
import { readSaved, writeSaved } from '@/lib/saved';

defineOptions({ layout: AppLayout });

const state = reactive({ sector: 'comida', keyword: '', style: 'all', seed: 7 });
const names = computed(() => businessNames({ ...state, random: seeded(state.seed) }));
const more = () => (state.seed = Math.floor(Math.random() * 1e9));

const favorites = ref([]);
onMounted(() => (favorites.value = (readSaved('nombres') || []).filter((name) => typeof name === 'string')));
function toggle(name) {
    favorites.value = favorites.value.includes(name) ? favorites.value.filter((item) => item !== name) : [...favorites.value, name];
    writeSaved('nombres', favorites.value.length ? favorites.value : null);
}

const own = ref('');
const checks = reactive({});
const labels = { free: 'parece libre', taken: 'ocupado', unknown: 'sin respuesta', loading: 'consultando…' };
async function check(name) {
    const label = domainLabel(name);
    if (!label || checks[label]) return;
    checks[label] = { com: 'loading', co: 'loading' };
    await Promise.all(['com', 'co'].map(async (extension) => (checks[label][extension] = await domainStatus(label, extension))));
}
const checked = (name) => checks[domainLabel(name)];
</script>

<template>
    <ToolGrid :steps="[['Cuéntanos de tu negocio', !!state.keyword.trim()], ['Guarda los que te gusten', favorites.length > 0], ['Mira si el dominio está libre', Object.keys(checks).length > 0]]" :ready="favorites.length > 0">
        <SharedState :state="state" />
        <Panel :step="1" title="¿De qué es tu negocio?" hint="Con una palabra tuya, las ideas salen mejores." data-share-skip>
            <div class="row g-3">
                <Field v-slot="{ id }" label="Sector" class="col-sm-6"><select :id="id" v-model="state.sector" class="form-select"><option v-for="(sector, key) in nameSectors" :key="key" :value="key">{{ sector.label }}</option></select></Field>
                <Field v-slot="{ id }" label="Palabras que quieres usar (opcional)" help="Tu apellido, tu producto o tu ciudad, separados por comas." class="col-sm-6"><input :id="id" v-model="state.keyword" type="text" class="form-control" maxlength="80" /></Field>
                <div class="col-12"><span class="form-label small fw-semibold d-block mb-1">Estilo</span><Segmented v-model="state.style" label="Estilo" wrap :options="[['all', 'Todos'], ['descriptive', 'Descriptivo'], ['compound', 'Compuesto'], ['invented', 'Inventado']]" /></div>
            </div>
        </Panel>
        <template #result>
            <Panel :step="3" title="¿Está libre el dominio?" hint="Comprueba cualquier nombre que tengas en mente.">
                <form class="d-flex gap-2" data-share-skip @submit.prevent="check(own)"><input v-model="own" type="text" class="form-control" aria-label="Nombre para comprobar" placeholder="Escribe un nombre" maxlength="60" /><button type="submit" class="btn btn-primary" :disabled="!domainLabel(own)">Ver dominio</button></form>
                <p v-if="checked(own)" class="mt-3 mb-0" role="status"><template v-for="extension in ['com', 'co']" :key="extension"><strong>{{ domainLabel(own) }}.{{ extension }}</strong>: {{ labels[checked(own)[extension]] }}<br /></template></p>
                <p class="small text-muted mt-3 mb-0">Al consultar, el nombre se envía al registro oficial de cada dominio. Que el dominio esté libre no significa que la marca también: revísala en la oficina de marcas de tu país.</p>
            </Panel>
            <Panel v-if="favorites.length" title="Tus favoritos">
                <template #actions><CopyButton :text="favorites.join('\n')" /></template>
                <ul class="list-unstyled mb-0"><li v-for="name in favorites" :key="name" class="d-flex justify-content-between align-items-center py-1"><strong>{{ name }}</strong><button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${name} de favoritos`" @click="toggle(name)">Quitar</button></li></ul>
            </Panel>
        </template>
        <template #below>
            <Panel :step="2" result title="Ideas de nombres" hint="Guarda los que te gusten para compararlos.">
                <template #actions><button type="button" class="btn btn-primary" @click="more">Generar más</button></template>
                <ul class="names"><li v-for="name in names" :key="name">
                    <strong>{{ name }}</strong>
                    <span v-if="checked(name)" class="small" role="status">.com {{ labels[checked(name).com] }} · .co {{ labels[checked(name).co] }}</span>
                    <span class="d-flex flex-shrink-0 text-nowrap gap-2"><button type="button" class="btn btn-sm btn-outline-primary" :aria-pressed="favorites.includes(name)" :aria-label="`${favorites.includes(name) ? 'Quitar' : 'Guardar'} ${name}`" @click="toggle(name)">{{ favorites.includes(name) ? 'Guardado' : 'Guardar' }}</button><button v-if="!checked(name)" type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Ver dominio de ${name}`" @click="check(name)">Ver dominio</button></span>
                </li></ul>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.names { display: grid; grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr)); gap: 0.75rem; padding: 0; margin: 0; list-style: none; }
.names li { display: flex; flex-direction: column; justify-content: space-between; gap: 0.6rem; padding: 0.9rem; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
.names strong { font-size: 1.15rem; overflow-wrap: anywhere; }
</style>
