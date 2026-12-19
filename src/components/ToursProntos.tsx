// Caixa flutuante da visão 3D do prédio: as plantas que já têm tour 360° pronto.
// A lista vem de public/tour/tour.json (useTours relê a cada 30 s), então cada
// apartamento que termina de renderizar aparece aqui sozinho.
import { useMemo, useState } from 'react';
import { APARTAMENTOS } from '../systems/ApartmentSelection';
import { Cubo } from './Icones';
import type { Tours } from '../hooks/useTours';

/** "C_3d" -> "C · 3 dorm." (o mesmo nome da folha de plantas) */
export function nomePosicao(pos: string) {
  return pos
    .replace('_quit', ' · kitnet')
    .replace('_1d', ' · 1 dorm.')
    .replace('_2d', ' · 2 dorm.')
    .replace('_3d', ' · 3 dorm.');
}

/** uma unidade de verdade que repete esta planta (de preferência disponível) */
export function unidadeDaPosicao(pos: string) {
  const todas = APARTAMENTOS.filter((a) => a.posicao === pos);
  return todas.find((a) => a.disponivel) ?? todas[0];
}

/** plantas que não aparecem nesta caixa (o tour continua na ficha do apartamento) */
const FORA_DA_CAIXA = new Set(['A1', 'B20', 'B_quit', 'E2']);

export default function ToursProntos({
  tours,
  aoVer3D,
  aoTour,
  acimaDoRelogio = true,
}: {
  tours: Tours;
  aoVer3D: (idUnidade: string) => void;
  aoTour: (posicao: string) => void;
  /** no celular a caixa fica embaixo: acima do controle de horário, se ele estiver na tela */
  acimaDoRelogio?: boolean;
}) {
  // no celular começa fechada, para não cobrir o prédio
  const [aberta, setAberta] = useState(() => !window.matchMedia('(max-width: 640px)').matches);
  const lista = useMemo(
    () =>
      Object.keys(tours)
        .filter((pos) => !FORA_DA_CAIXA.has(pos))
        .flatMap((pos) => {
          const unidade = unidadeDaPosicao(pos);
          return unidade ? [{ pos, unidade, comodos: tours[pos].pontos.length }] : [];
        }),
    [tours],
  );
  if (lista.length === 0) return null;

  return (
    <section
      aria-label="Tours 360° prontos"
      className={`vidro movel-compacto anim-aparecer absolute right-3 z-20 w-[min(19rem,calc(100vw-1.5rem))] rounded-[20px] p-3 text-xs sm:right-7 sm:top-[100px] sm:bottom-auto ${
        acimaDoRelogio ? 'bottom-[160px]' : 'bottom-3'
      }`}
    >
      <button
        type="button"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
        className="aperta flex w-full items-center justify-between rounded-xl px-2 py-1.5"
      >
        <span className="rotulo">Tour 360° pronto</span>
        <span className="flex items-center gap-2 font-semibold">
          {lista.length} {lista.length === 1 ? 'planta' : 'plantas'}
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden className={aberta ? 'rotate-180' : ''}>
            <path d="M2 3.5 5 6.5 8 3.5" />
          </svg>
        </span>
      </button>

      {aberta && (
        <ul className="m-0 mt-1 flex max-h-[min(45vh,26rem)] sm:max-h-[min(55vh,26rem)] list-none flex-col gap-1.5 overflow-y-auto p-0">
          {lista.map(({ pos, unidade, comodos }) => (
            <li key={pos} className="vidro-leve flex items-center gap-2 rounded-[14px] py-2 pl-3 pr-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold">{nomePosicao(pos)}</div>
                <div className="text-apoio text-[10.5px]">
                  ex.: {unidade.codigo} · {comodos} cômodos
                </div>
              </div>
              <button
                type="button"
                onClick={() => aoVer3D(unidade.id)}
                title={`Ver o ${unidade.codigo} em 3D`}
                aria-label={`Ver ${nomePosicao(pos)} em 3D`}
                className="vidro-leve aperta flex h-9 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-semibold uppercase tracking-[0.12em]"
              >
                <Cubo t={14} /> 3D
              </button>
              <button
                type="button"
                onClick={() => aoTour(pos)}
                aria-label={`Abrir o tour 360° de ${nomePosicao(pos)}`}
                className="acao aperta h-9 rounded-full px-3 text-[10.5px] uppercase tracking-[0.12em]"
              >
                360°
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
