<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineProps<{ produto: ProdutoPublico; to: RouteLocationRaw; prioridade?: boolean }>()
</script>

<template>
  <NuxtLink :to class="group flex h-full flex-col overflow-hidden rounded-(--raio) superficie transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-primary)">
    <div class="aspect-square overflow-hidden bg-(--ui-bg-accented)">
      <img v-if="produto.fotos[0]" :src="produto.fotos[0].src" :srcset="produto.fotos[0].srcSet" sizes="(max-width: 1280px) 50vw, 320px"
        :alt="produto.fotos[0].alt" :width="produto.fotos[0].width" :height="produto.fotos[0].height"
        :loading="prioridade ? 'eager' : 'lazy'" :fetchpriority="prioridade ? 'high' : 'auto'"
        class="size-full object-cover transition duration-300 group-hover:scale-[1.03]">
      <div v-else class="grid size-full place-items-center text-(--ui-text-muted)">
        <span class="flex flex-col items-center gap-2 text-sm"><UIcon name="i-lucide-image-off" class="size-7" />Sem foto</span>
      </div>
    </div>
    <div class="flex flex-1 flex-col gap-2 p-4">
      <h3 class="font-semibold leading-snug">{{ produto.nome }}</h3>
      <p v-if="produto.descricao" class="line-clamp-2 text-sm text-(--ui-text-muted)">{{ produto.descricao }}</p>
      <div class="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
        <span class="text-lg font-semibold tabular-nums">{{ formatarPreco(produto.precoCentavos) }}</span>
        <UBadge :color="produto.disponivel ? 'success' : 'neutral'" variant="subtle" :label="produto.disponivel ? 'Disponível' : 'Esgotado'" />
      </div>
    </div>
  </NuxtLink>
</template>
