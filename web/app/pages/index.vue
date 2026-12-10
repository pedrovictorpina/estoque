<script setup lang="ts">
useHead({ title: 'Lojas' })
const { data, error } = await useFetch<{ lojas: LojaPublica[] }>('/api/vitrine/lojas')
const lojas = computed(() => data.value?.lojas ?? [])
</script>

<template>
  <TopoDaVitrine />
  <main class="mx-auto w-full max-w-6xl px-4 py-10">
    <header class="mb-10 max-w-2xl">
      <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Escolha uma loja para visitar</h1>
      <p class="mt-3 text-lg text-(--ui-text-muted)">Cada vitrine mostra as peças, os preços e o que está disponível agora.</p>
    </header>

    <UAlert v-if="error" color="error" variant="subtle" icon="i-lucide-circle-alert" title="Não foi possível carregar as lojas." description="Tente de novo em instantes." />
    <UEmpty v-else-if="!lojas.length" icon="i-lucide-store" title="Nenhuma vitrine publicada ainda" description="Quando uma loja publicar, ela aparece aqui." />
    <section v-else aria-labelledby="lojas-disponiveis">
      <div class="mb-4 flex items-baseline justify-between">
        <h2 id="lojas-disponiveis" class="text-xl font-semibold">Lojas</h2>
        <span class="text-sm text-(--ui-text-muted)">{{ lojas.length === 1 ? '1 loja aberta' : `${lojas.length} lojas abertas` }}</span>
      </div>
      <ul class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="list">
        <li v-for="loja in lojas" :key="loja.id" :style="estiloDaMarca(loja)">
          <NuxtLink :to="`/loja/${encodeURIComponent(loja.slug)}`"
            class="group block h-full overflow-hidden rounded-(--raio) superficie transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ui-primary)">
            <Fachada :loja="loja">
              <MarcaDaLoja :loja="loja" class="absolute bottom-4 left-4" />
            </Fachada>
            <div class="p-5">
              <h3 class="text-lg font-semibold">{{ loja.nome }}</h3>
              <p v-if="loja.descricao" class="mt-1 line-clamp-2 text-sm text-(--ui-text-muted)">{{ loja.descricao }}</p>
              <span aria-hidden="true" class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-(--ui-primary)">
                Ver vitrine <UIcon name="i-lucide-arrow-right" class="transition group-hover:translate-x-0.5" />
              </span>
            </div>
          </NuxtLink>
        </li>
      </ul>
    </section>
  </main>
</template>
