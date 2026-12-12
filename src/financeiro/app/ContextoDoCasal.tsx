'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { Casal } from '../casal-comum'

const Contexto = createContext<Casal | null>(null)

/** Leva as pessoas do casal aos formulários e botões do app; fora do modo casal fica null. */
export function ProvedorDoCasal({ casal, children }: { casal: Casal | null; children: ReactNode }) {
  return <Contexto.Provider value={casal}>{children}</Contexto.Provider>
}

export const useCasal = () => useContext(Contexto)
