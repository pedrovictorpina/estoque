<script setup lang="ts">
type Item = { label: string; value: string }
defineProps<{ categorias: Item[]; ordens: Item[]; quantidades: string[]; comFiltro: boolean; slug: string }>()
const filtros = defineModel<{ busca: string; categoria: string; ordem: string; itens: string }>({ required: true })
defineEmits<{ aplicar: [] }>()
</script>

<template>
  <form class="flex flex-col gap-4 rounded-(--raio) superficie p-5" @submit.prevent="$emit('aplicar')">
    <h3 class="font-semibold">Encontre seu produto</h3>
    <UFormField label="Pesquisar">
      <UInput v-model="filtros.busca" type="search" placeholder="Nome ou descrição" :maxlength="120" icon="i-lucide-search" class="w-full" size="lg" />
    </UFormField>
    <UFormField label="Categoria">
      <USelect v-model="filtros.categoria" :items="categorias" class="w-full" size="lg" />
    </UFormField>
    <UFormField label="Ordenar por">
      <USelect v-model="filtros.ordem" :items="ordens" class="w-full" size="lg" />
    </UFormField>
    <UFormField label="Produtos por página">
      <USelect v-model="filtros.itens" :items="quantidades" class="w-full" size="lg" />
    </UFormField>
    <UButton type="submit" block size="lg" label="Aplicar filtros" />
    <UButton v-if="comFiltro" :to="{ path: `/loja/${encodeURIComponent(slug)}`, hash: '#catalogo' }" block variant="ghost" color="neutral" label="Limpar filtros" />
  </form>
</template>
