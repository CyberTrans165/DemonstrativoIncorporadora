// Horário do dia: trilha com a cor do céu, marcador e atalhos por período.
import { useMemo } from 'react';
import { PERIODOS, periodoDe } from '../systems/LightingSystem';
import { formatarHora, nascerEPorDoSol, type DataCivil } from '../systems/sun';

interface Props {
  data: DataCivil;
  minutos: number;
  aoArrastar: (m: number) => void;
  aoEscolherPeriodo: (m: number) => void;
}

/** madrugada → amanhecer → dia → pôr do sol → noite */
const CEU =
  'linear-gradient(90deg,#14181f 0%,#1e2838 20%,#7a6048 29%,#d6ae78 36%,#f0e0bc 50%,#dfae74 64%,#8e5a3c 72%,#232838 80%,#14181f 100%)';

export default function TimeController({ data, minutos, aoArrastar, aoEscolherPeriodo }: Props) {
  const sol = useMemo(() => nascerEPorDoSol(data), [data]);
  const periodo = periodoDe(minutos);
  const dd = (n: number) => String(n).padStart(2, '0');
  const pct = (minutos / 1439) * 100;

  return (
    <div className="vidro w-full rounded-[18px] px-5 pb-4 pt-[15px]">
      <div className="flex items-baseline justify-between gap-3">
        <p className="m-0 flex items-baseline gap-3">
          <span className="text-[25px] font-semibold leading-none tabular-nums">{formatarHora(minutos)}</span>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#d9cdb6]">{periodo.nome}</span>
        </p>
        <p className="m-0 text-right text-[11px] text-apoio">
          {dd(data.dia)}/{dd(data.mes)}/{data.ano}
          {sol.nascer !== null && sol.por !== null && ` · sol ${formatarHora(sol.nascer)}–${formatarHora(sol.por)}`}
        </p>
      </div>

      <div className="relative mt-3.5 h-2.5 rounded-full border border-white/15" style={{ background: CEU }}>
        <span
          className="pointer-events-none absolute -top-2 h-[26px] w-1 -translate-x-1/2 rounded-[3px] bg-white shadow-[0_0_0_3px_rgba(255,255,255,0.18),0_2px_10px_rgba(0,0,0,0.5)]"
          style={{ left: `${pct}%` }}
        />
        <input
          type="range"
          min={0}
          max={1439}
          value={Math.round(minutos)}
          onChange={(e) => aoArrastar(Number(e.target.value))}
          className="absolute -top-3 left-0 h-8 w-full cursor-pointer opacity-0"
          aria-label="Horário do dia"
          aria-valuetext={formatarHora(minutos)}
        />
      </div>

      <div className="mt-4 flex gap-[7px] overflow-x-auto">
        {PERIODOS.map((p) => (
          <button
            key={p.nome}
            type="button"
            onClick={() => aoEscolherPeriodo(p.atalho)}
            aria-pressed={p.nome === periodo.nome}
            className={`aperta h-[34px] flex-1 whitespace-nowrap rounded-[10px] px-2 text-[11.5px] ${
              p.nome === periodo.nome ? 'acao' : 'vidro-leve text-[#e4dfd6]'
            }`}
          >
            {p.nome}
          </button>
        ))}
      </div>
    </div>
  );
}
