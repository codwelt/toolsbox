<script setup>
import { ref } from 'vue';
import { formatXmlText, minifyXml, xmlToObject } from '@/lib/formatters';
import CodeWorkbench from '@/Components/CodeWorkbench.vue';
import AppLayout from './../../Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
defineProps({ seo: { type: Object, required: true } });

const input = ref(`<?xml version="1.0" encoding="UTF-8"?>
<nota><para>Alicia</para><de>Roberto</de><mensaje prioridad="alta">Recuerda revisar el proyecto</mensaje></nota>`);
const mode = ref('format');

function translate(message) {
    if (/mismatch/i.test(message)) return 'Las etiquetas no coinciden o falta un cierre';
    if (/entity .* not defined|undefined entity|EntityRef/i.test(message)) return 'Hay un & sin escapar o una entidad que XML no define. Escríbelo como &amp;';
    if (/extra content|junk after/i.test(message)) return 'Hay contenido fuera del elemento principal';
    if (/attribute|AttValue/i.test(message)) return 'Hay un atributo repetido, sin comillas o mal escrito';
    if (/XML or text declaration|declaration allowed only/i.test(message)) return 'La declaración <?xml … ?> debe ir al comienzo, sin nada antes';
    if (/namespace prefix/i.test(message)) return 'Se usa un prefijo que no está declarado con xmlns';
    if (/premature end|no element|empty/i.test(message)) return 'El XML está incompleto: falta cerrar una etiqueta';
    return 'El XML tiene un error de sintaxis';
}

function findError(xml) {
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    const failure = parsed.getElementsByTagName('parsererror')[0];
    if (!failure) return { root: parsed.documentElement };
    const message = failure.textContent.replace(/\s+/g, ' ');
    const place = message.match(/line(?: number)?\s+(\d+)[^\d]+column\s+(\d+)/i);
    return { error: { message: translate(message), line: place ? Number(place[1]) : null, column: place ? Number(place[2]) : null } };
}

function process(text, { mode: current, indent }) {
    const xml = text.trim();
    const { root, error } = findError(xml);
    if (error) return { output: '', error };
    if (current === 'minify') return { output: minifyXml(xml), extension: 'xml' };
    if (current === 'json') return { output: JSON.stringify({ [root.nodeName]: xmlToObject(root) }, null, indent), language: 'json', extension: 'json', mime: 'application/json', note: 'los atributos llevan @' };
    const total = root.getElementsByTagName('*').length + 1;
    return { output: formatXmlText(xml, indent), extension: 'xml', note: `${total} ${total === 1 ? 'elemento' : 'elementos'}` };
}
</script>

<template>
    <div class="tool-page">
        <CodeWorkbench v-model="input" v-model:mode="mode" input-title="XML de entrada" output-title="Resultado" placeholder="Pega tu XML aquí..." accept=".xml,.svg,.rss,.xsd,.xsl,.txt,text/xml" file-name="xml-formateado" language="xml" mime="application/xml" :modes="[['format', 'Formatear'], ['minify', 'Minificar'], ['json', 'Convertir a JSON']]" :process="process" history-key="xmlFormatterHistory" />
    </div>
</template>
