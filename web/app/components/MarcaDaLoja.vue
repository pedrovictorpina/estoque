<script setup lang="ts">
const { loja, tamanho = 'md' } = defineProps<{ loja: LojaPublica; tamanho?: 'md' | 'lg' }>()
const src = computed(() => logoDaLoja(loja))
const inicial = computed(() => Array.from(loja.nome.trim())[0]?.toLocaleUpperCase('pt-BR'))
</script>

<template>
  <span aria-hidden="true" class="grid shrink-0 place-items-center overflow-hidden rounded-xl bg-[var(--marca)] font-semibold text-white ring-2 ring-white/70 dark:ring-white/20"
    :class="tamanho === 'lg' ? 'size-16 text-2xl' : 'size-12 text-xl'">
    <img v-if="src" :src="src" alt="" class="size-full bg-white object-contain" referrerpolicy="no-referrer" loading="lazy">
    <template v-else>{{ inicial }}</template>
  </span>
</template>
