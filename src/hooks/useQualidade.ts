import { useState } from 'react';
import type { Qualidade } from '../types';

const CHAVE = 'copan3d.qualidade';

function inicial(): Qualidade {
  try {
    const salva = localStorage.getItem(CHAVE);
    if (salva === 'alta' || salva === 'leve') return salva;
  } catch {
    /* armazenamento indisponível: segue com a detecção */
  }
  const memoria = (navigator as { deviceMemory?: number }).deviceMemory;
  const toque = window.matchMedia('(pointer: coarse)').matches;
  return toque || (memoria !== undefined && memoria <= 4) ? 'leve' : 'alta';
}

/** grava a escolha (a página inicial escolhe, a visão 3D lê) */
export function salvarQualidade(q: Qualidade) {
  try {
    localStorage.setItem(CHAVE, q);
  } catch {
    /* sem armazenamento: a visão 3D detecta sozinha */
  }
}

export function useQualidade() {
  const [qualidade, definir] = useState<Qualidade>(inicial);
  const alterar = (q: Qualidade) => {
    definir(q);
    try {
      localStorage.setItem(CHAVE, q);
    } catch {
      /* sem armazenamento, vale só nesta visita */
    }
  };
  return [qualidade, alterar] as const;
}
