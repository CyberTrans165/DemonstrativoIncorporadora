// Modo apartamento: aviso da luz e a barra de vista, paredes e contato.
import type { Paredes, Vista } from '../scenes/ApartmentScene';
import { CONTATO } from '../systems/marca';
import { Sol, WhatsApp } from './Icones';

interface Props {
  codigo: string;
  vista: Vista;
  paredes: Paredes;
  aoMudarVista: (v: Vista) => void;
  aoMudarParedes: (p: Paredes) => void;
}

const VISTAS: [Vista, string][] = [
  ['orbita', '3D'],
  ['cima', 'De cima'],
  ['planta', 'Planta 2D'],
];

const PAREDES: [Paredes, string][] = [
  ['inteiras', 'Inteiras'],
  ['baixas', 'Baixas'],
  ['ocultas', 'Ocultas'],
];

function Grupo<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoMudar,
  desativado,
}: {
  rotulo: string;
  opcoes: [T, string][];
  valor: T;
  aoMudar: (v: T) => void;
  desativado?: boolean;
}) {
  return (
    <div role="group" aria-label={rotulo} className="flex items-center gap-2.5">
      <span className="rotulo hidden lg:inline">{rotulo}</span>
      <div className="flex gap-[5px]">
        {opcoes.map(([v, nome]) => (
          <button
            key={v}
            type="button"
            className={`aperta h-9 whitespace-nowrap rounded-full px-[17px] text-xs ${
              valor === v ? 'acao' : 'vidro-leve text-[#e4dfd6]'
            }`}
            aria-pressed={valor === v}
            disabled={desativado}
            onClick={() => aoMudar(v)}
          >
            {nome}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ApartmentToolbar(p: Props) {
  return (
    <>
      <p className="vidro absolute left-7 top-[94px] z-20 m-0 hidden items-center gap-2.5 rounded-full border-[rgba(240,201,140,0.3)] px-4 py-2.5 text-[11.5px] text-[#d8d2c8] lg:flex">
        <span className="text-luz">
          <Sol />
        </span>
        Luz interna fixa às <strong className="font-semibold text-luz">10h</strong> · lâmpadas acesas
      </p>

      <div className="vidro movel-compacto absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center overflow-x-auto rounded-[18px] px-4 py-2.5 sm:bottom-7">
        <div className="shrink-0 pr-4 sm:pr-[18px]">
          <Grupo rotulo="Vista" opcoes={VISTAS} valor={p.vista} aoMudar={p.aoMudarVista} />
        </div>
        <span className="h-9 w-px shrink-0 bg-white/[0.16]" />
        <div className="shrink-0 pl-4 sm:pl-[18px]">
          <Grupo
            rotulo="Paredes"
            opcoes={PAREDES}
            valor={p.paredes}
            aoMudar={p.aoMudarParedes}
            desativado={p.vista === 'planta'}
          />
        </div>
        <span className="hidden h-9 w-px shrink-0 bg-white/[0.16] sm:block" />
        <a
          href={CONTATO.whatsapp(p.codigo)}
          target="_blank"
          rel="noreferrer"
          className="aperta ml-4 hidden h-9 shrink-0 items-center gap-2.5 rounded-full border border-[#f3eee6] bg-[#f3eee6] px-[17px] text-xs font-semibold text-[#14130f] hover:bg-[#fffcf6] sm:ml-[18px] sm:flex"
        >
          <WhatsApp t={15} />
          Entre em contato conosco
        </a>
      </div>
    </>
  );
}
