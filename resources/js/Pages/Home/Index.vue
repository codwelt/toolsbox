<script setup>
import { usePage } from '@inertiajs/vue3';
import AppLayout from './../../Layouts/AppLayout.vue';
import mascotUrl from '../../../images/mascot.webp';

defineOptions({
    layout: AppLayout,
});

defineProps({
    heading: { type: String, required: true },
});

const page = usePage();
</script>

<template>
    <div class="bg-light min-vh-100">

        <div class="container py-5">
            <!-- HERO -->
            <div class="row mb-4">
                <div class="col-lg-10 mx-auto text-center">
                    <h1 class="display-5 fw-bold mb-3">
                        {{ heading }}
                        <img :src="mascotUrl" alt="" width="150" height="150" style="margin-top: -30px;">
                    </h1>
                    <p class="lead text-muted mb-2">
                        Genera códigos QR y de barras, comprime y convierte imágenes, ordena código y revisa textos
                        desde el navegador, sin crear una cuenta.
                    </p>
                    <p class="text-secondary">
                        ToolsBox es un proyecto de <a href="https://codwelt.com/">Codwelt</a>. Elige una herramienta
                        por categoría o búscala en el menú superior.
                    </p>
                </div>
            </div>

            <!-- LISTA DE CATEGORÍAS + HERRAMIENTAS -->
            <div class="row gy-4">
                <div class="col-lg-10 mx-auto">

                    <div
                        v-for="category in page.props.toolCategories"
                        :key="category.key"
                        class="mb-4"
                    >
                        <h2 class="h5 fw-bold mb-3">
                            {{ category.label }}
                        </h2>

                        <div class="row g-3">
                            <div
                                v-for="tool in category.items"
                                :key="tool.key"
                                class="col-md-6 col-xl-4"
                            >
                                <a class="text-decoration-none text-reset" :href="tool.path">
                                    <div class="card shadow-sm border-0 h-100 tool-card">
                                        <div class="card-body">
                                            <h3 class="h6 fw-bold mb-2">
                                                {{ tool.name }}
                                            </h3>
                                            <p class="small text-muted mb-0">
                                                {{ tool.description }}
                                            </p>
                                        </div>
                                        <div class="card-footer bg-white border-0 pt-0 pb-3 px-3">
                                            <span class="small text-primary">
                                                Usar herramienta →
                                            </span>
                                        </div>
                                    </div>
                                </a>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.tool-card {
    transition: transform 0.15s ease-in-out, box-shadow 0.15s ease-in-out;
}

.tool-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 0.35rem 1rem rgba(0, 0, 0, 0.08);
}
</style>
