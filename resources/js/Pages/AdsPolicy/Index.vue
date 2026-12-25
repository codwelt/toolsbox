<script setup>
import AppLayout from '@/Layouts/AppLayout.vue';

defineOptions({ layout: AppLayout });
</script>

<template>
    <article class="container py-5 ads-policy">
        <h1>Publicidad y cookies</h1>
        <p>ToolsBox es gratis y se financia en parte con anuncios de Google AdSense.</p>

        <h2>Qué hace Google</h2>
        <p>
            Proveedores externos, incluido Google, usan cookies para mostrar anuncios según tus visitas anteriores a este sitio o a
            otros. Las cookies de publicidad de Google permiten que Google y sus socios te muestren anuncios basados en tus visitas a
            este y a otros sitios de internet.
        </p>
        <p>
            Consulta
            <a href="https://policies.google.com/technologies/partner-sites?hl=es">cómo usa Google la información de los sitios que usan sus servicios</a>.
        </p>

        <h2>Cómo desactivar los anuncios personalizados</h2>
        <p>
            Puedes hacerlo en la
            <a href="https://adssettings.google.com/">configuración de anuncios de Google</a>. Para otros proveedores, visita
            <a href="https://optout.aboutads.info/">aboutads.info</a>. También puedes borrar o bloquear las cookies en tu navegador:
            las herramientas seguirán funcionando.
        </p>

        <h2>Tus archivos y textos</h2>
        <p>
            No enviamos a Google los archivos que abres ni lo que escribes en las herramientas. Cuando abres un enlace compartido con
            datos, esa página no carga anuncios.
        </p>

        <p>Más información en la <a href="https://codwelt.com/politica-privacidad/">política de privacidad de Codwelt</a>.</p>
    </article>
</template>

<style scoped>
.ads-policy { max-width: 46rem; }
h1 { font-size: 2rem; font-weight: 800; margin-bottom: 1rem; }
h2 { font-size: 1.25rem; font-weight: 800; margin: 2rem 0 0.6rem; }
</style>
