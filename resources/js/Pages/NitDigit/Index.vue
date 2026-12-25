<script setup>
import { computed, reactive } from 'vue';
import CopyButton from '@/Components/CopyButton.vue';
import EmptyState from '@/Components/EmptyState.vue';
import Field from '@/Components/Field.vue';
import MoreOptions from '@/Components/MoreOptions.vue';
import Panel from '@/Components/Panel.vue';
import ResultHero from '@/Components/ResultHero.vue';
import Segmented from '@/Components/Segmented.vue';
import ToolGrid from '@/Components/ToolGrid.vue';
import AppLayout from '@/Layouts/AppLayout.vue';
import { downloadText } from '@/lib/files';
import { groupDigits, nitSteps, parseNit } from '@/lib/nit';

defineOptions({ layout: AppLayout });

// Son datos de personas y empresas: no se incluyen al compartir.
const state = reactive({ mode: 'one', nit: '', list: '' });
const one = computed(() => (state.mode === 'one' ? parseNit(state.nit) : null));
const steps = computed(() => (one.value?.digits ? nitSteps(one.value.digits) : null));
const rows = computed(() => (state.mode === 'list' ? state.list.split(/[\n;]+/).slice(0, 2000).map(parseNit).filter(Boolean) : []));
const good = computed(() => rows.value.filter((row) => row.digits));
const wrong = computed(() => rows.value.filter((row) => row.error || row.ok === false).length);
const ready = computed(() => Boolean(one.value?.digits) || good.value.length > 0);
const column = computed(() => rows.value.map((row) => row.plain || '').join('\n'));
const status = (row) => (row.error ? row.error : row.ok === null ? 'Calculado' : row.ok ? 'Correcto' : `Tenía ${row.given}: no coincide`);
function save() {
    const cell = (value) => `"${String(value).replace(/"/g, '""')}"`;
    const lines = rows.value.map((row) => [row.text, row.digits || '', row.digit ?? '', row.plain || '', status(row)].map(cell).join(';'));
    downloadText(`\ufeff${['Original;NIT;DV;NIT con DV;Estado', ...lines].join('\r\n')}`, 'digitos-de-verificacion.csv', 'text/csv');
}
/** El NIT del ejemplo es inventado. */
function example() {
    if (state.mode === 'one') state.nit = '900.123.456';
    else state.list = '900.123.456\n800.555.123-1\n1.020.304.050';
}
</script>

<template>
    <ToolGrid :steps="[['Escribe el NIT', ready], ['Copia el dígito', ready]]" :ready="ready" @example="example">
        <div data-share-skip>
            <Panel :step="1" title="Escribe el NIT o la cédula" hint="Con puntos o sin ellos. Si ya tiene dígito, lo revisamos.">
                <Segmented v-model="state.mode" class="mb-3" label="Cuántos" :options="[['one', 'Un NIT'], ['list', 'Una lista']]" />
                <Field v-if="state.mode === 'one'" v-slot="{ id }" label="NIT o cédula"><input :id="id" v-model="state.nit" type="text" inputmode="text" autocomplete="off" class="form-control form-control-lg" placeholder="900.123.456" /></Field>
                <Field v-else v-slot="{ id }" label="Un NIT por línea" help="Puedes pegar una columna de Excel, hasta 2.000 números."><textarea :id="id" v-model="state.list" rows="8" class="form-control" placeholder="900.123.456&#10;800555123-1"></textarea></Field>
            </Panel>
        </div>
        <template #result>
            <Panel :step="2" result :title="state.mode === 'one' ? 'Tu dígito de verificación' : 'Resultado de la lista'">
                <template v-if="state.mode === 'list' && good.length" #actions><CopyButton :text="column" label="Copiar columna" /></template>
                <template v-if="state.mode === 'one'">
                    <EmptyState v-if="!one" icon="patch-check" title="Aquí verás el dígito" text="Aparece mientras escribes el número." />
                    <p v-else-if="one.error" class="text-danger mb-0" role="alert">{{ one.error }}. Escribe entre 3 y 15 números.</p>
                    <template v-else>
                        <ResultHero class="mb-3" label="Dígito de verificación" :value="String(one.digit)" :note="`NIT completo: ${one.full}`" />
                        <p v-if="one.ok === true" class="fw-bold" role="status">El dígito que escribiste es correcto.</p>
                        <p v-if="one.ok === false" class="text-danger" role="alert">Escribiste {{ one.given }}, pero corresponde {{ one.digit }}. Revisa si hay un número cambiado.</p>
                        <div class="d-flex flex-wrap gap-2"><CopyButton class="flex-fill" :text="one.full" label="Copiar con puntos" /><CopyButton class="flex-fill" :text="one.plain" label="Copiar sin puntos" /></div>
                        <MoreOptions label="Ver la operación" hint="Paso a paso, con módulo 11">
                            <div class="table-responsive" tabindex="0" role="region" aria-label="Operación paso a paso"><table class="table table-sm mb-2 text-end"><thead><tr><th scope="col">Cifra</th><th scope="col">Peso</th><th scope="col">Producto</th></tr></thead><tbody><tr v-for="([digit, weight, product], index) in steps.factors" :key="index"><td>{{ digit }}</td><td>{{ weight }}</td><td>{{ product }}</td></tr></tbody></table></div>
                            <p class="small mb-0">La suma es {{ groupDigits(String(steps.sum)) }}. Al dividirla entre 11 sobran {{ steps.rest }}. {{ steps.rest > 1 ? `El dígito es 11 − ${steps.rest} = ${steps.digit}.` : `Cuando sobra 0 o 1, ese es el dígito: ${steps.digit}.` }}</p>
                        </MoreOptions>
                    </template>
                </template>
                <template v-else>
                    <EmptyState v-if="!rows.length" icon="patch-check" title="Aquí verás la lista" text="Pega los números, uno por línea." />
                    <template v-else>
                        <p role="status"><strong>{{ good.length }}</strong> calculados<template v-if="wrong"> y <strong>{{ wrong }}</strong> para revisar</template>.</p>
                        <div class="table-responsive list" tabindex="0" role="region" aria-label="Lista de NIT con dígito"><table class="table table-sm mb-0"><thead><tr><th scope="col">NIT con dígito</th><th scope="col">Estado</th></tr></thead><tbody><tr v-for="(row, index) in rows.slice(0, 200)" :key="index"><td>{{ row.full || row.text }}</td><td :class="{ 'text-danger': row.error || row.ok === false }">{{ status(row) }}</td></tr></tbody></table></div>
                        <p v-if="rows.length > 200" class="small text-muted mt-2 mb-0">Mostramos los primeros 200. El archivo los incluye todos.</p>
                        <button type="button" class="btn btn-primary btn-main mt-3" @click="save">Descargar para Excel (CSV)</button>
                    </template>
                </template>
                <p class="small text-muted mt-3 mb-0">El cálculo no confirma que el NIT exista. Para eso, consulta el RUT en la página de la DIAN.</p>
            </Panel>
        </template>
    </ToolGrid>
</template>

<style scoped>
.list { max-height: 24rem; overflow: auto; }
</style>
