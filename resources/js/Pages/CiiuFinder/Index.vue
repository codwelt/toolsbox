<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import SharedState from '@/Components/SharedState.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { ciiuCount, findCode, searchCiiu } from '@/lib/ciiu';
import { ciiu } from '@/lib/ciiuList';

defineOptions({ layout: AppLayout });

const MAX = 4;
const state = reactive({ query: 'tienda de ropa', codes: [] });
const results = computed(() => searchCiiu(state.query));
const chosen = computed(() => state.codes.map(findCode).filter(Boolean));
const roles = ['Principal', 'Secundaria', 'Otra 1', 'Otra 2'];
const text = computed(() => chosen.value.map((item, index) => `${roles[index]}: ${item.code} ${item.title}`).join('\n'));
const suggestions = ['Restaurante', 'Tienda virtual', 'Peluquería', 'Programador', 'Inmobiliaria', 'Domicilios', 'Consultor'];
function toggle(code) {
    const index = state.codes.indexOf(code);
    if (index >= 0) state.codes.splice(index, 1);
    else if (state.codes.length < MAX) state.codes.push(code);
}
</script>

<template>
    <ToolGrid sample :steps="[['Escribe a qué te dedicas', !!state.query.trim()], ['Elige tus códigos', chosen.length > 0]]" :ready="chosen.length > 0">
        <SharedState :state="state" />
        <Panel :step="1" title="¿A qué se dedica tu negocio?" hint="Escríbelo como lo dices todos los días, o escribe un código." data-share-skip>
            <Field v-slot="{ id }" label="Actividad o código"><input :id="id" v-model="state.query" type="text" class="form-control form-control-lg" maxlength="90" placeholder="Ej.: vendo ropa por internet" /></Field>
            <div class="d-flex flex-wrap gap-2 mt-2"><button v-for="item in suggestions" :key="item" type="button" class="btn btn-sm btn-outline-primary" @click="state.query = item">{{ item }}</button></div>
            <p class="small text-muted mt-3 mb-2" role="status">{{ results.length ? `${results.length} ${results.length === 1 ? 'actividad encontrada' : 'actividades encontradas'}, de la más parecida a la menos` : state.query.trim() ? 'No encontramos esa actividad. Prueba con otra palabra o búscala en la lista completa de abajo.' : 'Escribe una actividad para empezar.' }}</p>
            <ul class="codes">
                <li v-for="item in results" :key="item.code">
                    <strong class="code">{{ item.code }}</strong>
                    <span>{{ item.title }}<small>{{ item.name }}</small></span>
                    <button type="button" class="btn btn-sm" :class="state.codes.includes(item.code) ? 'btn-primary' : 'btn-outline-primary'" :aria-pressed="state.codes.includes(item.code)" :disabled="!state.codes.includes(item.code) && state.codes.length >= MAX" :aria-label="`${state.codes.includes(item.code) ? 'Quitar' : 'Elegir'} ${item.code}`" @click="toggle(item.code)">{{ state.codes.includes(item.code) ? 'Elegido' : 'Elegir' }}</button>
                </li>
            </ul>
        </Panel>
        <template #result>
            <Panel :step="2" result title="Tus códigos para el RUT">
                <template v-if="chosen.length" #actions><CopyButton :text="text" /></template>
                <p v-if="!chosen.length" class="text-muted mb-0">Elige hasta {{ MAX }}: el primero es tu actividad principal, la que más ingresos te da.</p>
                <template v-else>
                    <ol class="chosen"><li v-for="(item, index) in chosen" :key="item.code"><small>{{ roles[index] }}</small><strong>{{ item.code }}</strong> {{ item.title }}<div class="mt-1"><button v-if="index" type="button" class="btn btn-sm btn-outline-primary me-2" :aria-label="`Poner ${item.code} como principal`" @click="state.codes.unshift(...state.codes.splice(index, 1))">Hacer principal</button><button type="button" class="btn btn-sm btn-outline-secondary" :aria-label="`Quitar ${item.code}`" @click="toggle(item.code)">Quitar</button></div></li></ol>
                </template>
                <p class="small text-muted mt-3 mb-0">Usa los mismos códigos en la DIAN y en la Cámara de Comercio. La tarifa de ICA depende de tu municipio. Si tu actividad necesita permisos o tienes dudas, consulta antes de registrarte.</p>
                <p class="small text-muted mt-2 mb-0">Lista CIIU Rev. 4 A.C. de 2022. El DANE aprobó la versión 5 en agosto de 2026, con hasta dos años de transición; al 25 de diciembre de 2026 no encontramos que la DIAN la exija en el RUT.</p>
            </Panel>
        </template>
        <template #below>
            <h2 class="h4 fw-bold mb-1">Lista completa de códigos CIIU</h2>
            <p class="text-muted">{{ ciiuCount }} actividades en {{ ciiu.length - 1 }} secciones, más los códigos especiales de la DIAN. Fuente: DANE y DIAN.</p>
            <details v-for="[section, name, list] in ciiu" :key="section" class="section" data-share-skip>
                <summary><h3>{{ section === 'DIAN' ? '' : `Sección ${section}. ` }}{{ name }}</h3><small>{{ list.length }}</small></summary>
                <ul><li v-for="[code, title] in list" :key="code"><strong>{{ code }}</strong> {{ title }}</li></ul>
            </details>
        </template>
    </ToolGrid>
</template>

<style scoped>
.codes, .chosen { padding: 0; margin: 0; list-style: none; }
.codes li { display: grid; grid-template-columns: 3.4rem 1fr auto; gap: 0.6rem; align-items: center; padding: 0.65rem 0; border-top: 1px solid var(--tb-line); }
.codes small, .chosen small { display: block; color: #4d6268; }
.code { font-size: 1.1rem; }
.chosen li { padding: 0.6rem 0; border-bottom: 1px solid var(--tb-line); }
.section { background: #fff; border: 1px solid var(--tb-line); border-radius: 0.6rem; }
.section + .section { margin-top: 0.5rem; }
.section summary { display: flex; gap: 0.75rem; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; cursor: pointer; }
.section h3 { margin: 0; font-size: 1rem; font-weight: 700; }
.section ul { padding: 0 1rem 0.75rem; margin: 0; list-style: none; }
.section li { padding: 0.3rem 0; border-top: 1px solid var(--tb-line); }
</style>
