// Pavimento: uma seta para cada lado e o andar atual no meio (lista completa no select).
import { ANDARES } from '../systems/ApartmentSelection';
import { Chevron } from './Icones';

interface Props {
  pavimento: number | null;
  aoMudar: (p: number | null) => void;
}

export default function FloorSelector({ pavimento, aoMudar }: Props) {
  const ultimo = ANDARES[ANDARES.length - 1].pavimento;
  const andar = (passo: number) => {
    const alvo = pavimento === null ? (passo > 0 ? 1 : ultimo) : pavimento + passo;
    aoMudar(Math.min(ultimo, Math.max(1, alvo)));
  };

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        className="vidro-leve aperta flex h-11 w-10 shrink-0 items-center justify-center rounded-[11px] text-[#e4dfd6]"
        onClick={() => andar(-1)}
        aria-label="Descer um pavimento"
        disabled={pavimento === 1}
      >
        <Chevron lado="baixo" />
      </button>

      <div className="vidro-leve relative flex h-11 flex-1 items-center justify-center gap-2 rounded-[11px]">
        <span className="rotulo">Pavimento</span>
        <span className="text-[17px] font-semibold">{pavimento === null ? 'Todos' : `${pavimento}º`}</span>
        <label className="sr-only" htmlFor="pavimento">
          Pavimento
        </label>
        <select
          id="pavimento"
          className="absolute inset-0 w-full cursor-pointer opacity-0"
          value={pavimento ?? ''}
          onChange={(e) => aoMudar(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">Todos os pavimentos</option>
          {[...ANDARES].reverse().map((a) => (
            <option key={a.pavimento} value={a.pavimento}>
              {a.pavimento}º pavimento
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        className="vidro-leve aperta flex h-11 w-10 shrink-0 items-center justify-center rounded-[11px] text-[#e4dfd6]"
        onClick={() => andar(1)}
        aria-label="Subir um pavimento"
        disabled={pavimento === ultimo}
      >
        <Chevron lado="cima" />
      </button>
    </div>
  );
}
