<script setup lang="ts">
const versao = useRuntimeConfig().public.versao
</script>

<template>
  <div class="vitrine flex min-h-dvh flex-col font-[var(--fonte-corpo)] text-(--ui-text)">
    <slot />
    <footer class="mt-auto px-4 pt-10 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-xs text-(--ui-text-muted)">
      Loja · versão {{ versao }}
    </footer>
  </div>
</template>

<style>
.vitrine {
  --marca: #3f6555;
  --marca-secundaria: var(--marca);
  --fonte-titulo: var(--font-display);
  --fonte-corpo: var(--font-sans);
}
.vitrine h1, .vitrine h2, .vitrine h3 { font-family: var(--fonte-titulo); }
</style>
