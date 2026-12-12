<script setup lang="ts">
type Vitrine = {
  loja: LojaPublica
  categorias: { id: number; nome: string }[]
  filtros: { busca: string; categoria: string; ordem: string }
  paginacao: { pagina: number; totalPaginas: number; totalProdutos: number; itensPorPagina: number }
  produtos: ProdutoPublico[]
}

const route = useRoute()
const slug = computed(() => String(route.params.slug))
const { data, error } = await useFetch<Vitrine>(() => `/api/vitrine/lojas/${encodeURIComponent(slug.value)}`, {
  query: computed(() => route.query),
})
if (error.value?.statusCode === 404) throw createError({ statusCode: 404, statusMessage: 'Loja indisponível', fatal: true })

const loja = computed(() => data.value?.loja)
useHead(() => ({ title: loja.value?.nome ?? 'Loja', meta: [{ name: 'description', content: loja.value?.descricao ?? '' }] }))
useAppDaLoja(slug, () => loja.value?.nome)

// O formulário edita uma cópia; a URL só muda ao aplicar.
const filtros = reactive({ busca: '', categoria: 'todas', ordem: 'nome', itens: '10' })
watchEffect(() => {
  if (!data.value) return
  Object.assign(filtros, {
    busca: data.value.filtros.busca,
    categoria: data.value.filtros.categoria || 'todas',
    ordem: data.value.filtros.ordem,
    itens: String(data.value.paginacao.itensPorPagina),
  })
})

function consulta(pagina = 1) {
  return {
    pagina: String(pagina),
    itens: filtros.itens,
    ...(filtros.busca.trim() ? { busca: filtros.busca.trim() } : {}),
    ...(filtros.categoria !== 'todas' ? { categoria: filtros.categoria } : {}),
    ...(filtros.ordem !== 'nome' ? { ordem: filtros.ordem } : {}),
  }
}
const filtrosAbertos = ref(false)
function aplicar() {
  filtrosAbertos.value = false
  return navigateTo({ query: consulta(), hash: '#catalogo' })
}
const comFiltro = computed(() => Boolean(data.value && (data.value.filtros.busca || data.value.filtros.categoria || data.value.filtros.ordem !== 'nome')))
const pagina = computed({
  get: () => data.value?.paginacao.pagina ?? 1,
  set: (nova) => navigateTo({ query: { ...route.query, pagina: String(nova) }, hash: '#catalogo' }),
})

const categorias = computed(() => [{ label: 'Todas as categorias', value: 'todas' }, ...(data.value?.categorias ?? []).map((c) => ({ label: c.nome, value: String(c.id) }))])
const ordens = [{ label: 'Nome', value: 'nome' }, { label: 'Menor preço', value: 'menor-preco' }, { label: 'Maior preço', value: 'maior-preco' }]
const quantidades = ['10', '25', '50', '100']
const linkDoProduto = (id: number) => ({ path: `/loja/${encodeURIComponent(slug.value)}/produto/${id}`, query: route.query })
</script>

<template>
  <div v-if="loja && data" :style="estiloDaMarca(loja)" class="contents">
    <TopoDaVitrine :tema-da-loja="loja.tema">
      <UButton to="/" variant="ghost" color="neutral" icon="i-lucide-arrow-left" label="Todas as lojas" class="-ml-2" />
    </TopoDaVitrine>

    <main class="mx-auto w-full max-w-6xl px-4 py-6">
      <Fachada :loja="loja" altura="min-h-56 sm:min-h-64" class="flex items-end overflow-hidden rounded-(--raio)">
        <div class="relative m-4 flex max-w-2xl items-center gap-4 rounded-(--raio) superficie p-4 sm:m-6">
          <MarcaDaLoja :loja="loja" tamanho="lg" />
          <div>
            <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">{{ loja.nome }}</h1>
            <p v-if="loja.descricao" class="mt-1 text-(--ui-text-muted)">{{ loja.descricao }}</p>
          </div>
        </div>
      </Fachada>

      <section aria-labelledby="catalogo" class="mt-10">
        <div class="mb-5 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="catalogo" class="scroll-mt-20 text-2xl font-semibold">Catálogo</h2>
          <p class="text-sm text-(--ui-text-muted)" aria-live="polite">
            {{ data.paginacao.totalProdutos === 1 ? '1 produto encontrado' : `${data.paginacao.totalProdutos} produtos encontrados` }}
          </p>
        </div>

        <div class="grid gap-8 lg:grid-cols-[17rem_1fr]">
          <UCollapsible v-model:open="filtrosAbertos" class="lg:hidden">
            <UButton block variant="outline" color="neutral" icon="i-lucide-sliders-horizontal" label="Filtros e ordem" size="lg" />
            <template #content>
              <FiltrosDaVitrine v-model="filtros" class="mt-3" :categorias :ordens :quantidades :com-filtro :slug @aplicar="aplicar" />
            </template>
          </UCollapsible>
          <FiltrosDaVitrine v-model="filtros" class="hidden self-start lg:sticky lg:top-20 lg:flex" :categorias :ordens :quantidades :com-filtro :slug @aplicar="aplicar" />

          <div>
            <UEmpty v-if="!data.produtos.length" icon="i-lucide-package-search"
              :title="comFiltro ? 'Nenhum produto encontrado' : 'Esta loja ainda não publicou produtos'"
              :description="comFiltro ? 'Experimente ajustar os filtros.' : undefined" />
            <ul v-else class="grid grid-cols-2 gap-4 sm:gap-5 xl:grid-cols-3" role="list">
              <li v-for="(produto, posicao) in data.produtos" :key="produto.id">
                <CartaoDoProduto :produto :to="linkDoProduto(produto.id)" :prioridade="posicao === 0" />
              </li>
            </ul>
            <div v-if="data.paginacao.totalPaginas > 1" class="mt-8 flex justify-center">
              <UPagination v-model:page="pagina" :total="data.paginacao.totalProdutos" :items-per-page="data.paginacao.itensPorPagina" />
            </div>
          </div>
        </div>
      </section>
    </main>
  </div>
  <div v-else class="mx-auto w-full max-w-6xl px-4 py-16">
    <UAlert color="error" variant="subtle" icon="i-lucide-circle-alert" title="Não foi possível carregar a loja." description="Tente de novo em instantes." />
  </div>
</template>
