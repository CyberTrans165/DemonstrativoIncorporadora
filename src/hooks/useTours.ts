// Lista dos tours 360° prontos (public/tour/tour.json). Fica fora do Tour360 para que a
// visão 3D não precise baixar o visualizador do tour antes de alguém abrir um.
import { useEffect, useState } from 'react';

export interface LigacaoTour {
  id: string;
  u: number;
  v: number;
}
export interface PontoTour {
  id: string;
  nome: string;
  img: string;
  u0: number;
  links: LigacaoTour[];
}
export type Tours = Record<string, { pontos: PontoTour[] }>;

// o manifesto é gerado por scripts/publicar_tour.py, que roda a cada apartamento pronto;
// relido a cada 30 s, os tours novos aparecem sem recarregar a página
export function useTours() {
  const [tours, setTours] = useState<Tours | null>(null);
  useEffect(() => {
    let vivo = true;
    let ultimo = '';
    const ler = () =>
      fetch(`/tour/tour.json?t=${Date.now()}`)
        .then((r) => (r.ok ? r.text() : '{}'))
        .catch(() => '{}')
        .then((texto) => {
          if (!vivo || texto === ultimo) return;
          ultimo = texto;
          try {
            setTours(JSON.parse(texto) as Tours);
          } catch {
            setTours({});
          }
        });
    ler();
    const t = setInterval(ler, 30000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);
  return tours;
}
