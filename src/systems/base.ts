// Endereço base do site. Em casa (npm run dev) é "/"; no GitHub Pages o site fica em
// /DemonstrativoIncorporadora/. Os caminhos do código e dos JSON começam com "/" (raiz do
// public/), então aqui eles ganham o prefixo certo antes de qualquer carregamento.
import { DefaultLoadingManager } from 'three';

const BASE = import.meta.env.BASE_URL;

/** "/models/x.glb" -> "/DemonstrativoIncorporadora/models/x.glb" (no GitHub Pages) */
export function comBase<T>(url: T): T {
  if (typeof url !== 'string' || BASE === '/') return url;
  if (!url.startsWith('/') || url.startsWith('//') || url.startsWith(BASE)) return url;
  return (BASE + url.slice(1)) as T;
}

/** liga o prefixo nos carregadores do three.js (GLB, texturas, JSON) e no fetch */
export function instalarBase() {
  if (BASE === '/') return;
  DefaultLoadingManager.setURLModifier((u) => comBase(u));
  const original = window.fetch.bind(window);
  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) =>
    original(typeof entrada === 'string' ? comBase(entrada) : entrada, init);
}
