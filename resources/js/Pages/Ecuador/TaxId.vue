<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import EmptyState from '@/Components/EmptyState.vue';
import Field from '@/Components/Field.vue';
import Panel from '@/Components/Panel.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { checkId, idStates } from '@/lib/ecuadorId';
import { downloadText } from '@/lib/files';

defineOptions({ layout: AppLayout });

// Son datos de personas y empresas: no se incluyen al compartir.
const state = reactive({ mode: 'one', id: '', list: '' });
const one = computed(() => (state.mode === 'one' ? checkId(state.id) : null));
const rows = computed(() => (state.mode === 'list' ? state.list.split(/[\n;,\t]+/).slice(0, 2000).map(checkId).filter(Boolean) : []));
const count = (kind) => rows.value.filter((row) => row.state === kind).length;
const ready = computed(() => Boolean(one.value) || rows.value.length > 0);
const colors = { ok: 'is-ok', check: 'is-check', error: 'is-error' };
function save() {
    const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;
    downloadText(`\ufeff${['Número;Resultado;Detalle;Provincia', ...rows.value.map((row) => [`'${row.number}`, idStates[row.state], `${row.title}. ${row.detail}`, row.province].map(cell).join(';'))].join('\r\n')}`, 'ruc-y-cedulas.csv', 'text/csv');
}
/** Números inventados que cumplen, o no, la regla. */
function example() {
    if (state.mode === 'one') state.id = '1710034065';
    else state.list = '1710034065\n1710034065001\n1710034060\n171003406';
}
</script>

<template>
    <ToolGrid :steps="[['Escribe el número', ready], ['Mira si está bien', ready]]" :ready="ready" @example="example">
        <div data-share-skip>
            <Panel :step="1" title="Escribe la cédula o el RUC" hint="No enviamos ni guardamos el número.">
                <Segmented v-model="state.mode" class="mb-3" label="Cuántos" :options="[['one', 'Uno'], ['list', 'Una lista']]" />
                <Field v-if="state.mode === 'one'" v-slot="{ id }" label="Cédula o RUC"><input :id="id" v-model="state.id" type="text" inputmode="numeric" autocomplete="off" class="form-control form-control-lg" placeholder="10 o 13 números" /></Field>
                <Field v-else v-slot="{ id }" label="Un número por línea" help="Puedes pegar una columna de Excel, hasta 2.000 números."><textarea :id="id" v-model="state.list" rows="8" class="form-control"></textarea></Field>
            </Panel>
        </div>
        <template #result>
            <Panel :step="2" result title="Resultado">
                <template v-if="state.mode === 'one'">
                    <EmptyState v-if="!one" icon="patch-check" title="Aquí verás si está bien escrito" text="Aparece mientras escribes el número." />
                    <div v-else class="verdict" :class="colors[one.state]" role="status"><strong>{{ one.title }}</strong><p class="mb-0">{{ one.detail }}<template v-if="one.province"> Registro: {{ one.province }}.</template></p></div>
                    <CopyButton v-if="one && one.state !== 'error'" class="w-100 mt-3" :text="one.number" label="Copiar número" />
                </template>
                <template v-else>
                    <EmptyState v-if="!rows.length" icon="patch-check" title="Aquí verás la lista" text="Pega los números, uno por línea." />
                    <template v-else>
                        <p role="status"><strong>{{ count('ok') }}</strong> bien escritos, <strong>{{ count('check') }}</strong> por confirmar y <strong>{{ count('error') }}</strong> con error.</p>
                        <div class="table-responsive list" tabindex="0" role="region" aria-label="Lista revisada"><table class="table table-sm mb-0"><thead><tr><th scope="col">Número</th><th scope="col">Resultado</th></tr></thead><tbody><tr v-for="(row, index) in rows.slice(0, 200)" :key="index"><td>{{ row.number }}</td><td>{{ row.title }}</td></tr></tbody></table></div>
                        <p v-if="rows.length > 200" class="small text-muted mt-2 mb-0">Mostramos los primeros 200. El archivo los incluye todos.</p>
                        <button type="button" class="btn btn-primary btn-main mt-3" @click="save">Descargar para Excel (CSV)</button>
                    </template>
                </template>
                <p class="small text-muted mt-3 mb-0">Revisa cómo está escrito, no si existe o está activo. Para eso usa la <a href="https://srienlinea.sri.gob.ec/sri-en-linea/SriRucWeb/ConsultaRuc/Consultas/consultaRuc" target="_blank" rel="noopener">consulta de RUC del SRI</a>.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.verdict { padding: 1.1rem 1.2rem; border-radius: 0.9rem; }
.verdict strong { display: block; margin-bottom: 0.25rem; font-size: 1.25rem; }
.is-ok { background: #d9f2e3; }
.is-check { background: #fff3cf; }
.is-error { background: #fde3e1; }
.list { max-height: 24rem; overflow: auto; }
</style>
