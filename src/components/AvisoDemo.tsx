// Aviso que abre ao entrar na visão 3D do prédio: o site é uma demonstração, ainda em construção.
// Só fecha depois que a pessoa marca que está ciente.
import { useEffect, useId, useRef, useState } from 'react';
import { Cubo, Seta } from './Icones';

const ITENS = [
  'Alguns apartamentos ainda não têm o tour 360°.',
  'Texturas, móveis e iluminação podem mudar.',
  'Valores, áreas e plantas são ilustrativos.',
];

export default function AvisoDemo({ aoConfirmar }: { aoConfirmar: () => void }) {
  const [ciente, setCiente] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    caixa.current?.querySelector('input')?.focus();
  }, []);

  return (
    <div className="anim-aparecer fixed inset-0 z-[60] flex items-center justify-center bg-[rgba(10,12,18,0.6)] p-4 text-[#fbf8f2] backdrop-blur-[8px]">
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        aria-describedby={`${id}-texto`}
        className="vidro movel-compacto anim-subir w-full max-w-[520px] rounded-[24px] p-6 sm:p-9"
      >
        <p className="rotulo flex items-center gap-2.5">
          <Cubo t={15} />
          Versão demonstrativa
        </p>

        <h2
          id={`${id}-titulo`}
          className="m-0 mt-3 font-titulo text-[28px] font-light leading-[1.15] tracking-[0.01em] sm:text-[34px]"
        >
          Este é um demo demonstrativo
        </h2>

        <p id={`${id}-texto`} className="mt-3.5 text-[13.5px] leading-[1.7] text-[#d6d0c6]">
          Que bom ter você por aqui! O que você vai ver é uma prévia do Edifício Salles em 3D, feita para mostrar
          como será a experiência. Ela ainda <strong className="font-semibold text-[#fbf8f2]">não está 100% pronta</strong>:
          estamos lapidando cada detalhe.
        </p>

        <ul className="mt-5 space-y-2 border-t border-white/[0.14] pt-4 text-[12.5px] leading-[1.6] text-[#c7c0b6]">
          {ITENS.map((t) => (
            <li key={t} className="flex gap-2.5">
              <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#e9c79a]" />
              {t}
            </li>
          ))}
        </ul>

        <label
          htmlFor={`${id}-ciente`}
          className={`mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
            ciente ? 'border-white/40 bg-white/[0.12]' : 'border-white/20 bg-white/[0.05] hover:bg-white/[0.08]'
          }`}
        >
          <input
            id={`${id}-ciente`}
            type="checkbox"
            checked={ciente}
            onChange={(e) => setCiente(e.target.checked)}
            className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-[#e9c79a]"
          />
          <span className="text-[13px] leading-[1.55]">
            Estou ciente de que esta é uma <strong className="font-semibold">versão demonstrativa</strong>, ainda em
            desenvolvimento.
          </span>
        </label>

        <button
          type="button"
          disabled={!ciente}
          onClick={aoConfirmar}
          className="aperta mt-4 flex h-12 w-full items-center justify-between rounded-full bg-[#fbf8f2] pl-6 pr-1.5 font-titulo text-[12px] font-medium uppercase tracking-[0.2em] text-[#14130f] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
        >
          Explorar o prédio
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#14130f] text-[#fbf8f2]">
            <Seta l={16} />
          </span>
        </button>
      </div>
    </div>
  );
}
