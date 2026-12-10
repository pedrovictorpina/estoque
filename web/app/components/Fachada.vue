<script setup lang="ts">
// Fachada pintada com as cores da loja; o toldo listrado usa a cor secundária.
defineProps<{ loja: LojaPublica; altura?: string }>()
</script>

<template>
  <div class="fachada relative" :class="altura ?? 'aspect-[16/10]'">
    <span aria-hidden="true" class="toldo" />
    <slot />
  </div>
</template>

<style scoped>
.fachada {
  background: var(--imagem-fachada, none) center / cover no-repeat var(--marca);
  background-blend-mode: luminosity;
}
.toldo {
  position: absolute;
  inset: 0 0 auto;
  block-size: 2.75rem;
  background: repeating-linear-gradient(90deg,
    color-mix(in srgb, var(--marca-secundaria) 55%, #fff) 0 1.75rem,
    color-mix(in srgb, var(--marca) 80%, #000) 1.75rem 3.5rem);
  mask:
    linear-gradient(#000 0 0) top / 100% calc(100% - .875rem) no-repeat,
    radial-gradient(.875rem at 50% 0, #000 98%, #0000) bottom / 1.75rem .875rem repeat-x;
}
</style>
