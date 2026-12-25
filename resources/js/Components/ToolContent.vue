<script setup>
import { Link } from '@inertiajs/vue3';

defineProps({
    content: { type: Object, required: true },
});
</script>

<template>
    <section class="bg-white border-top py-5">
        <div class="container">
            <div class="row justify-content-center">
                <div class="col-lg-10">
                    <nav aria-label="Ruta de navegación">
                        <ol class="breadcrumb small">
                            <li class="breadcrumb-item"><Link href="/">ToolsBox</Link></li>
                            <li class="breadcrumb-item active" aria-current="page">{{ content.name }}</li>
                        </ol>
                    </nav>

                    <h2 class="h4 fw-bold mb-3">{{ content.howTitle }}</h2>
                    <ol class="mb-5">
                        <li v-for="step in content.steps" :key="step" class="mb-2">{{ step }}</li>
                    </ol>

                    <h2 class="h4 fw-bold mb-3">Preguntas frecuentes</h2>
                    <div v-for="item in content.faq" :key="item.question" class="mb-4">
                        <h3 class="h6 fw-bold mb-2">{{ item.question }}</h3>
                        <p class="mb-0">{{ item.answer }}</p>
                    </div>

                    <h2 class="h4 fw-bold mt-5 mb-3">Herramientas relacionadas</h2>
                    <ul class="mb-0">
                        <li v-for="tool in content.related" :key="tool.path" class="mb-2">
                            <Link :href="tool.path">{{ tool.name }}</Link>
                        </li>
                    </ul>

                    <p v-if="content.cta" class="mt-4 mb-0">
                        {{ content.cta.text }} <a :href="content.cta.url">{{ content.cta.label }}</a>.
                    </p>
                </div>
            </div>
        </div>
    </section>
</template>
