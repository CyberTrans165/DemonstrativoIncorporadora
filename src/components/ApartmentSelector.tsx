// Lista das unidades do pavimento escolhido, agrupadas por bloco.
import { useMemo } from 'react';
import { unidadesDoPavimento } from '../systems/ApartmentSelection';
import type { Apartamento } from '../types';

interface Props {
  pavimento: number;
  selecionado: string | null;
  aoEscolher: (id: string) => void;
}

export default function ApartmentSelector({ pavimento, selecionado, aoEscolher }: Props) {
  const blocos = useMemo(() => {
    const grupos = new Map<string, Apartamento[]>();
    for (const a of unidadesDoPavimento(pavimento)) {
      grupos.set(a.bloco, [...(grupos.get(a.bloco) ?? []), a]);
    }
    return [...grupos].sort(([a], [b]) => a.localeCompare(b));
  }, [pavimento]);

  return (
    <div className="mt-4 max-h-[26vh] overflow-y-auto pr-1 sm:max-h-[40vh]">
      {blocos.map(([bloco, unidades]) => (
        <section key={bloco} className="mb-3.5">
          <h3 className="mb-[7px] flex items-center gap-2.5">
            <span className="rotulo">Bloco {bloco}</span>
            <span className="h-px flex-1 bg-white/[0.14]" />
          </h3>
          <div className="grid grid-cols-6 gap-[5px]">
            {unidades.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => aoEscolher(a.id)}
                aria-pressed={selecionado === a.id}
                title={a.disponivel ? 'Disponível (demonstração)' : 'Indisponível (demonstração)'}
                className={`aperta relative h-[34px] rounded-[9px] text-xs ${
                  selecionado === a.id ? 'acao' : 'vidro-leve text-[#e4dfd6]'
                }`}
              >
                {a.numero}
                {a.disponivel && selecionado !== a.id && (
                  <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-ok" />
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
      <div className="flex items-center gap-3.5 border-t border-white/[0.12] pt-3">
        <span className="flex items-center gap-1.5 text-[11px] text-apoio">
          <span className="h-1.5 w-1.5 rounded-full bg-ok" />
          Disponível
        </span>
        <span className="flex items-center gap-1.5 text-[11px] text-apoio">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6b6760]" />
          Indisponível
        </span>
        <span className="ml-auto text-[10px] text-[#8b857c]">demonstração</span>
      </div>
    </div>
  );
}
