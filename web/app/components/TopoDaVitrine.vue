<script setup lang="ts">
// Tema escolhido na vitrine: do aparelho, o padrão da loja, claro ou escuro. Fica num cookie para o SSR já sair certo.
const { temaDaLoja } = defineProps<{ temaDaLoja?: LojaPublica['tema'] }>()
const preferencia = useCookie<'automatico' | 'padrao' | 'claro' | 'escuro'>('tema-da-vitrine', { default: () => 'automatico', maxAge: 31536000, sameSite: 'lax' })
const colorMode = useColorMode()
const modo = { automatico: 'system', claro: 'light', escuro: 'dark' } as const
watchEffect(() => {
  colorMode.preference = modo[preferencia.value === 'padrao' ? (temaDaLoja ?? 'automatico') : preferencia.value] ?? 'system'
})
type Preferencia = typeof preferencia.value
const opcoes = computed<{ label: string; value: Preferencia }[]>(() => [
  { label: 'Do aparelho', value: 'automatico' },
  ...(temaDaLoja ? [{ label: 'Da loja', value: 'padrao' as const }] : []),
  { label: 'Claro', value: 'claro' },
  { label: 'Escuro', value: 'escuro' },
])

const aparencia = useAparencia()
const estilos = [{ label: 'Vidro', value: 'vidro' }, { label: 'Padrão', value: 'padrao' }] as const
const mudar = (parcial: Partial<Aparencia>) => { aparencia.value = { ...aparencia.value, ...parcial } }
const vidro = computed(() => aparencia.value.estilo === 'vidro')
</script>

<template>
  <header class="sticky top-0 z-10 pt-[env(safe-area-inset-top)]" :class="vidro && 'px-3 pt-[max(.75rem,env(safe-area-inset-top))]'">
    <nav aria-label="Lojas" class="superficie mx-auto flex h-14 items-center justify-between gap-3 px-4"
      :class="vidro ? 'max-w-6xl rounded-full' : 'rounded-none border-x-0 border-t-0'">
      <slot>
        <span class="font-semibold">Estoque</span>
      </slot>
      <div class="flex items-center gap-2">
        <UButton v-if="!temaDaLoja" to="/admin" external variant="ghost" color="neutral" label="Entrar no painel" class="hidden sm:inline-flex" />
        <UPopover :content="{ align: 'end' }">
          <UButton icon="i-lucide-sun-moon" variant="ghost" color="neutral" size="lg" aria-label="Aparência" class="min-h-11 min-w-11 justify-center" />
          <template #content>
            <div class="flex w-72 flex-col gap-4 p-4">
              <fieldset class="flex flex-col gap-2">
                <legend class="mb-2 text-sm font-semibold">Tema</legend>
                <div class="grid grid-cols-2 gap-2">
                  <UButton v-for="o in opcoes" :key="o.value" :label="o.label" block :aria-pressed="preferencia === o.value"
                    :variant="preferencia === o.value ? 'solid' : 'soft'" :color="preferencia === o.value ? 'primary' : 'neutral'" @click="preferencia = o.value" />
                </div>
              </fieldset>
              <fieldset class="flex flex-col gap-2">
                <legend class="mb-2 text-sm font-semibold">Estilo</legend>
                <div class="grid grid-cols-2 gap-2">
                  <UButton v-for="e in estilos" :key="e.value" :label="e.label" block :aria-pressed="aparencia.estilo === e.value"
                    :variant="aparencia.estilo === e.value ? 'solid' : 'soft'" :color="aparencia.estilo === e.value ? 'primary' : 'neutral'" @click="mudar({ estilo: e.value })" />
                </div>
              </fieldset>
              <USwitch :model-value="aparencia.transparencia" label="Reduzir transparência" @update:model-value="mudar({ transparencia: $event })" />
              <USwitch :model-value="aparencia.movimento" label="Reduzir movimento" @update:model-value="mudar({ movimento: $event })" />
            </div>
          </template>
        </UPopover>
      </div>
    </nav>
  </header>
</template>
