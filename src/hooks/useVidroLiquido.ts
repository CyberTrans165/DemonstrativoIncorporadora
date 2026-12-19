// Liquid glass em todos os botões e caixas de vidro do site.
//
// Procura na página tudo que tem as classes .vidro, .vidro-leve ou .botao e põe uma lente de
// vidro líquido (refração na borda, brilho e franja de cor) por trás de cada um. Elementos que
// aparecem e somem depois (painéis, dica, ficha) são pegos por um MutationObserver.
//
// Usa o modo 'backdrop' do motor: no Chrome, Edge e Opera o fundo atrás da peça é dobrado de
// verdade; no Firefox e no Safari esse modo não existe e fica o vidro fosco (blur), como antes.
import { useEffect } from 'react';
import { createGlass, type OpcoesVidro, type Vidro } from '../lib/liquid-glass.js';
import { ehCelular } from '../systems/celular';

const SELETOR = '.vidro, .vidro-leve, .botao';

/** caixas e botões grandes */
const OTICA_VIDRO: OpcoesVidro = {
  refraction: 22,
  bezel: 0.35,
  curvature: 4,
  chroma: 0.12,
  specular: 0.55,
  blur: 3,
  fallback: 'blur(22px)',
};

/** peças pequenas: dobra mais suave para não embaralhar o texto */
const OTICA_LEVE: OpcoesVidro = {
  refraction: 10,
  bezel: 0.5,
  curvature: 3,
  chroma: 0.15,
  specular: 0.6,
  blur: 2,
  fallback: 'blur(14px)',
};

function oticaDe(el: HTMLElement): OpcoesVidro {
  return el.classList.contains('vidro') ? OTICA_VIDRO : OTICA_LEVE;
}

export function useVidroLiquido() {
  useEffect(() => {
    // quem pede menos transparência no sistema fica com o vidro fosco de sempre
    if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
    // no celular a refração pesa no processador: fica o vidro fosco (blur), quase igual
    if (ehCelular()) return;

    const vivos = new Map<HTMLElement, Vidro>();
    let quadro = 0;

    const ligar = (el: HTMLElement) => {
      if (vivos.has(el)) return;
      const raio = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      // o motor limita o raio à metade da altura, então 999px vira cápsula
      vivos.set(el, createGlass(el, { mode: 'backdrop', fit: true, radius: raio, ...oticaDe(el) }));
    };

    const varrer = () => {
      quadro = 0;
      document.querySelectorAll<HTMLElement>(SELETOR).forEach(ligar);
      for (const [el, vidro] of vivos) {
        if (!el.isConnected || !el.matches(SELETOR)) {
          vidro.destroy();
          vivos.delete(el);
        }
      }
    };

    varrer();
    const observador = new MutationObserver(() => {
      if (!quadro) quadro = requestAnimationFrame(varrer);
    });
    observador.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    return () => {
      observador.disconnect();
      if (quadro) cancelAnimationFrame(quadro);
      vivos.forEach((v) => v.destroy());
      vivos.clear();
    };
  }, []);
}
