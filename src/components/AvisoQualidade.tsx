// Caixa que abre ao entrar na visão 3D: escolha da qualidade do modelo.
import { useEffect, useRef } from 'react';
import type { Qualidade } from '../types';
import { Cubo, Fechar } from './Icones';

interface Props {
  aoEscolher: (q: Qualidade) => void;
  aoFechar: () => void;
}

const OPCOES: {
  q: Qualidade;
  nome: string;
  selo: string;
  recomendada: boolean;
  resumo: string;
  linhas: string[];
}[] = [
  {
    q: 'alta',
    nome: 'Alta',
    selo: '',
    recomendada: true,
    resumo: 'Texturas completas, entorno, sombras e mudança de horário do dia.',
    linhas: ['Computador com placa de vídeo', 'Prédio, entorno e horário do dia', 'Carrega em alguns segundos'],
  },
  {
    q: 'leve',
    nome: 'Leve',
    selo: 'Celular',
    recomendada: false,
    resumo: 'Só o prédio, sem o entorno e com o horário fixo à tarde. Abre leve no celular.',
    linhas: ['Celular e notebook sem placa', 'Sem praça, carros e árvores', 'Abre quase na hora'],
  },
];

export default function AvisoQualidade({ aoEscolher, aoFechar }: Props) {
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    caixa.current?.querySelector('button')?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  return (
    <div className="anim-aparecer absolute inset-0 z-40 flex items-center justify-center bg-[rgba(20,13,8,0.62)] p-4 backdrop-blur-[7px]">
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-qualidade"
        className="vidro movel-compacto anim-subir max-h-full w-full max-w-[680px] overflow-y-auto rounded-[22px] p-6 sm:p-[34px]"
      >
        <div className="flex items-start justify-between gap-5">
          <div>
            <p className="rotulo flex items-center gap-2.5">
              <Cubo t={15} />
              Visão 3D
            </p>
            <h2
              id="titulo-qualidade"
              className="m-0 mt-3 text-[26px] font-semibold leading-tight tracking-[-0.015em] sm:text-[31px]"
            >
              Qual qualidade do modelo?
            </h2>
            <p className="mt-2.5 max-w-[470px] text-[13px] leading-[1.65] text-[#c7c0b6]">
              O prédio inteiro é carregado no seu navegador. A qualidade alta mostra texturas, caixilhos e sombras; a
              leve abre rápido em qualquer máquina.
            </p>
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="vidro aperta flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[11px] text-[#efe9e0]"
          >
            <Fechar />
          </button>
        </div>

        <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
          {OPCOES.map((o) => (
            <button
              key={o.q}
              type="button"
              onClick={() => aoEscolher(o.q)}
              className={`aperta block rounded-2xl p-5 text-left ${
                o.recomendada
                  ? 'border border-white/30 bg-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                  : 'vidro-leve'
              }`}
            >
              <span className="flex items-center justify-between">
                <span className="text-[19px] font-semibold">{o.nome}</span>
                {o.selo && (
                <span
                  className={`rounded-full px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] ${
                    o.recomendada ? 'bg-[#f3eee6] text-[#14130f]' : 'border border-white/20 bg-white/[0.08] text-[#c7c0b6]'
                  }`}
                >
                  {o.selo}
                </span>
                )}
              </span>
              <span className="mt-3 block text-xs leading-[1.7] text-[#c7c0b6]">{o.resumo}</span>
              <span className="mt-3.5 block border-t border-white/[0.13] pt-3 text-[11.5px] leading-[1.9] text-[#aea79d]">
                {o.linhas.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>

        <p className="mt-5 text-center text-[11.5px] text-[#9f988e]">
          Dá para trocar a qualquer momento, no canto superior direito da visão 3D.
        </p>
      </div>
    </div>
  );
}
