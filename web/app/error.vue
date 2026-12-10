<script setup lang="ts">
import type { NuxtError } from '#app'

const { error } = defineProps<{ error: NuxtError }>()
const naoEncontrado = computed(() => error.statusCode === 404)
useHead({ title: naoEncontrado.value ? 'Página não encontrada' : 'Algo deu errado' })
</script>

<template>
  <UApp>
    <main class="grid min-h-dvh place-items-center px-4">
      <UEmpty :icon="naoEncontrado ? 'i-lucide-store' : 'i-lucide-circle-alert'"
        :title="naoEncontrado ? 'Esta página não está disponível' : 'Algo deu errado'"
        :description="naoEncontrado ? 'A loja ou o produto pode ter saído do ar.' : 'Tente de novo em instantes.'"
        :actions="[{ label: 'Ver todas as lojas', to: '/', icon: 'i-lucide-arrow-left' }]" />
    </main>
  </UApp>
</template>
