// Liga o endereço base (ver base.ts) nos carregadores do three.js e no fetch da visão 3D.
import { DefaultLoadingManager } from 'three';
import { comBase } from './base';

export function instalarBase() {
  if (import.meta.env.BASE_URL === '/') return;
  DefaultLoadingManager.setURLModifier((u) => comBase(u));
  const original = window.fetch.bind(window);
  window.fetch = (entrada: RequestInfo | URL, init?: RequestInit) =>
    original(typeof entrada === 'string' ? comBase(entrada) : entrada, init);
}
