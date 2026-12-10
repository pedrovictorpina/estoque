<template>
  <UApp :locale="pt_br">
    <NuxtRouteAnnouncer />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<script setup lang="ts">
import { pt_br } from '@nuxt/ui/locale'

const aparencia = useAparencia()
useHead(() => ({
  htmlAttrs: {
    class: [`estilo-${aparencia.value.estilo}`, aparencia.value.transparencia && 'transp-off', aparencia.value.movimento && 'mov-off'].filter(Boolean).join(' '),
    'data-acento': aparencia.value.acento,
  },
}))
</script>
