<script setup lang="ts">
const route = useRoute()
const slug = String(route.params.slug)
const { data, error } = await useFetch<{ loja: LojaPublica; produto: ProdutoPublico }>(
  `/api/vitrine/lojas/${encodeURIComponent(slug)}/produtos/${encodeURIComponent(String(route.params.id))}`)
if (error.value?.statusCode === 404) throw createError({ statusCode: 404, statusMessage: 'Produto indisponível', fatal: true })

useHead(() => ({
  title: data.value ? `${data.value.produto.nome} | ${data.value.loja.nome}` : 'Produto',
  meta: [{ name: 'description', content: data.value?.produto.descricao ?? '' }],
}))
useAppDaLoja(slug, () => data.value?.loja.nome)
// Volta para a mesma página e filtros do catálogo.
const retorno = computed(() => ({
  path: `/loja/${encodeURIComponent(slug)}`, hash: '#catalogo',
  query: Object.fromEntries(['pagina', 'itens', 'busca', 'categoria', 'ordem'].flatMap((chave) => {
    const valor = route.query[chave]
    return typeof valor === 'string' && valor.length <= 120 ? [[chave, valor]] : []
  })),
}))
</script>

<template>
  <div v-if="data" :style="estiloDaMarca(data.loja)" class="contents">
    <TopoDaVitrine :tema-da-loja="data.loja.tema">
      <UButton :to="retorno" variant="ghost" color="neutral" class="-ml-2 gap-3">
        <MarcaDaLoja :loja="data.loja" class="size-8! rounded-lg! text-sm!" />
        <span>Voltar para {{ data.loja.nome }}</span>
      </UButton>
    </TopoDaVitrine>

    <main class="mx-auto grid w-full max-w-6xl gap-8 px-4 py-8 md:grid-cols-[1.2fr_1fr] md:gap-12">
      <section :aria-label="`Fotos de ${data.produto.nome}`">
        <UCarousel v-if="data.produto.fotos.length > 1" v-slot="{ item }" :items="data.produto.fotos" arrows dots
          class="overflow-hidden rounded-(--raio)" :ui="{ dots: '-bottom-7' }">
          <img :src="item.src" :alt="item.alt" :width="item.width" :height="item.height" class="aspect-square w-full rounded-(--raio) bg-(--ui-bg-accented) object-cover">
        </UCarousel>
        <img v-else-if="data.produto.fotos[0]" :src="data.produto.fotos[0].src" :alt="data.produto.fotos[0].alt"
          :width="data.produto.fotos[0].width" :height="data.produto.fotos[0].height" fetchpriority="high"
          class="aspect-square w-full rounded-(--raio) bg-(--ui-bg-accented) object-cover">
        <Fachada v-else :loja="data.loja" altura="aspect-square" class="grid place-items-center overflow-hidden rounded-(--raio)">
          <span class="relative rounded-full bg-(--ui-bg)/85 px-4 py-2 text-sm backdrop-blur">Este produto ainda não tem fotos</span>
        </Fachada>
      </section>

      <div class="flex flex-col gap-5 md:pt-4">
        <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">{{ data.produto.nome }}</h1>
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-2xl font-semibold tabular-nums">{{ formatarPreco(data.produto.precoCentavos) }}</span>
          <UBadge size="lg" :color="data.produto.disponivel ? 'success' : 'neutral'" variant="subtle" :label="data.produto.disponivel ? 'Disponível' : 'Esgotado'" />
        </div>
        <section v-if="data.produto.descricao" aria-labelledby="sobre-o-produto" class="border-t border-(--ui-border) pt-5">
          <h2 id="sobre-o-produto" class="mb-2 text-lg font-semibold">Sobre o produto</h2>
          <p class="whitespace-pre-line text-(--ui-text-muted)">{{ data.produto.descricao }}</p>
        </section>
      </div>
    </main>
  </div>
  <div v-else class="mx-auto w-full max-w-6xl px-4 py-16">
    <UAlert color="error" variant="subtle" icon="i-lucide-circle-alert" title="Não foi possível carregar o produto." description="Tente de novo em instantes." />
  </div>
</template>
