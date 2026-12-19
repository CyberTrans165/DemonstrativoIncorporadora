// Cabeçalho da visão 3D, nos dois modos: edifício e apartamento.
import { MARCA } from '../systems/marca';
import type { Qualidade } from '../types';
import { Chevron, Ficha, Grade, Interrogacao, Mira } from './Icones';

interface Props {
  qualidade: Qualidade;
  ajuda: boolean;
  /** no modo apartamento, os dados da unidade aberta */
  apartamento: { codigo: string; resumo: string; fichaAberta: boolean; aoAlternarFicha: () => void } | null;
  aoVoltar: () => void;
  aoCentralizar: () => void;
  aoTrocarQualidade: (q: Qualidade) => void;
  aoAlternarAjuda: () => void;
}

export default function Navigation({
  qualidade,
  ajuda,
  apartamento,
  aoVoltar,
  aoCentralizar,
  aoTrocarQualidade,
  aoAlternarAjuda,
}: Props) {
  const toque = window.matchMedia('(pointer: coarse)').matches;
  const instrucoes = toque
    ? ['Arraste com um dedo para girar', 'Pinça para aproximar', 'Dois dedos para mover', 'Toque num apartamento']
    : ['Arraste para girar', 'Role para aproximar', 'Botão direito para mover', 'Clique num apartamento'];

  return (
    <header className="movel-compacto pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 sm:p-7">
      <div className="pointer-events-auto flex items-center gap-2.5">
        <button
          type="button"
          onClick={aoVoltar}
          className="vidro aperta flex h-[46px] items-center gap-2.5 rounded-full px-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe9e0] sm:h-[50px]"
        >
          <Chevron />
          {apartamento ? 'Prédio' : 'Início'}
        </button>

        {apartamento ? (
          <div className="vidro hidden h-[50px] items-center gap-3.5 rounded-full px-5 lg:flex">
            <span className="text-[18px] font-semibold tracking-[-0.01em]">{apartamento.codigo}</span>
            <span className="h-5 w-px bg-white/20" />
            <span className="text-[11.5px] text-[#c7c0b6]">{apartamento.resumo}</span>
          </div>
        ) : (
          <div className="vidro hidden h-[46px] items-center gap-2.5 rounded-full px-[18px] sm:h-[50px] md:flex">
            <span className="text-[#efe9e0]">
              <Grade t={18} />
            </span>
            <span className="text-[13px] font-semibold tracking-[0.04em]">{MARCA.curto}</span>
            <span className="font-script text-[14px] text-[#cfc7ba]">{MARCA.assinatura}</span>
          </div>
        )}
      </div>

      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="vidro flex h-[46px] items-center gap-3 rounded-full py-0 pl-3 pr-2 sm:h-[50px] sm:pl-[18px]">
            <span className="rotulo hidden sm:inline">Qualidade</span>
            {(['alta', 'leve'] as const).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => aoTrocarQualidade(q)}
                aria-pressed={qualidade === q}
                className={`aperta h-8 rounded-full px-[15px] text-[11.5px] ${
                  qualidade === q ? 'acao' : 'border border-transparent bg-transparent text-[#c7c0b6]'
                }`}
              >
                {q === 'alta' ? 'Alta' : 'Leve'}
              </button>
            ))}
          </div>

          {apartamento && (
            <button
              type="button"
              onClick={apartamento.aoAlternarFicha}
              aria-pressed={apartamento.fichaAberta}
              className="vidro aperta flex h-[46px] items-center gap-2.5 rounded-full px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#efe9e0] sm:h-[50px] sm:px-[18px]"
            >
              <Ficha />
              <span className="hidden sm:inline">Ficha</span>
            </button>
          )}

          <button
            type="button"
            onClick={aoCentralizar}
            aria-label="Reenquadrar a vista"
            className="vidro aperta flex h-[46px] w-[46px] items-center justify-center rounded-[14px] text-[#efe9e0] sm:h-[50px] sm:w-[50px]"
          >
            <Mira />
          </button>
          <button
            type="button"
            onClick={aoAlternarAjuda}
            aria-expanded={ajuda}
            aria-label="Instruções de navegação"
            className="vidro aperta hidden h-[46px] w-[46px] items-center justify-center rounded-[14px] text-[#efe9e0] sm:flex sm:h-[50px] sm:w-[50px]"
          >
            <Interrogacao />
          </button>
        </div>

        {ajuda && (
          <ul className="vidro anim-subir m-0 list-none space-y-1 rounded-2xl px-4 py-3 text-xs text-[#d8d2c8]">
            {instrucoes.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
