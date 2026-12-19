// Ficha da unidade. Sem dado, escreve "Não informado".
import type { ReactNode } from 'react';
import { TIPOLOGIAS } from '../systems/ApartmentSelection';
import { CONTATO } from '../systems/marca';
import type { Apartamento } from '../types';
import { Cubo, Fechar, Seta, WhatsApp } from './Icones';
import { comBase } from '../systems/base';

const SEM_DADO = <span className="text-[#8b857c]">Não informado</span>;

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  const vazio = children === null || children === undefined || children === '';
  return (
    <div className="flex justify-between gap-3 border-b border-white/10 py-2 last:border-0">
      <dt className="text-apoio">{rotulo}</dt>
      <dd className="m-0 text-right">{vazio ? SEM_DADO : children}</dd>
    </div>
  );
}

function Numero({ valor, rotulo }: { valor: string; rotulo: string }) {
  return (
    <div className="vidro-leve rounded-xl px-2.5 py-[11px]">
      <div className="text-[18px] font-semibold leading-none">{valor}</div>
      <div className="mt-1 text-[9.5px] uppercase tracking-[0.1em] text-apoio">{rotulo}</div>
    </div>
  );
}

interface Props {
  apartamento: Apartamento;
  emApartamento: boolean;
  aoAbrir3D: () => void;
  /** abre o tour 360° (só quando já existe para esta planta) */
  aoTour?: () => void;
  aoVoltar: () => void;
  aoFechar: () => void;
}

export default function ApartmentPanel({ apartamento: a, emApartamento, aoAbrir3D, aoTour, aoVoltar, aoFechar }: Props) {
  const tipologia = TIPOLOGIAS[a.tipologia];
  const area = a.area_m2 === null ? null : a.area_m2.toLocaleString('pt-BR', { minimumFractionDigits: 1 });

  return (
    <aside
      className="vidro movel-compacto absolute inset-x-2 bottom-2 z-20 max-h-[62vh] overflow-y-auto rounded-[20px] p-5 text-xs sm:inset-x-auto sm:bottom-7 sm:right-7 sm:top-[94px] sm:max-h-none sm:w-[348px]"
      aria-label={`Apartamento ${a.codigo}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="rotulo m-0">
            Bloco {a.bloco} · {a.pavimento}º pavimento
          </p>
          <h2 className="m-0 mt-1.5 text-[30px] font-semibold leading-none tracking-[-0.01em]">{a.codigo}</h2>
        </div>
        <button
          type="button"
          className="vidro-leve aperta flex h-[30px] w-[30px] items-center justify-center rounded-lg text-[#e4dfd6]"
          onClick={aoFechar}
          aria-label="Fechar a ficha"
        >
          <Fechar t={12} />
        </button>
      </div>

      <p
        className={`mt-3 inline-flex items-center gap-2 rounded-full px-[11px] py-1.5 text-[10.5px] font-semibold ${
          a.disponivel
            ? 'border border-[rgba(169,200,174,0.4)] bg-[rgba(169,200,174,0.14)] text-[#c3dcc7]'
            : 'vidro-leve text-apoio'
        }`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${a.disponivel ? 'bg-ok' : 'bg-[#6b6760]'}`} />
        {a.disponivel ? 'Disponível' : 'Indisponível'}
        <span className="font-normal text-[#8b857c]">· dado fictício</span>
      </p>

      <div className="mt-4 grid grid-cols-3 gap-[7px]">
        <Numero valor={area ?? '—'} rotulo="m² úteis" />
        <Numero valor={String(a.ambientes.length || '—')} rotulo="Cômodos" />
        <Numero valor={a.banheiros === null ? '—' : String(a.banheiros)} rotulo={a.banheiros === 1 ? 'Banheiro' : 'Banheiros'} />
      </div>

      <dl className="m-0 mt-4 text-[12.5px]">
        <Linha rotulo="Configuração">{tipologia.nome}</Linha>
        <Linha rotulo="Quartos">{a.quartos === 0 ? 'Sem quarto separado' : a.quartos}</Linha>
        <Linha rotulo="Ambientes">{a.ambientes.join(', ')}</Linha>
        <Linha rotulo="Dimensões">{a.dimensoes}</Linha>
        <Linha rotulo="Orientação">{a.orientacao}</Linha>
        <Linha rotulo="Características">{a.caracteristicas.join(', ')}</Linha>
      </dl>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="rotulo m-0">Planta baixa</h3>
        {a.planta && (
          <a href={comBase(a.planta)} target="_blank" rel="noreferrer" className="text-[11px] text-[#cfc7ba] underline-offset-2 hover:underline">
            Ampliar
          </a>
        )}
      </div>
      {a.planta ? (
        <figure className="m-0">
          <a href={comBase(a.planta)} target="_blank" rel="noreferrer" title="Abrir a planta">
            <img
              src={comBase(a.planta)}
              alt={`Planta do apartamento ${a.codigo}: ${tipologia.nome}`}
              loading="lazy"
              className="mt-2 max-h-72 w-full rounded-xl bg-[#f4f2ed] object-contain p-1"
            />
          </a>
          {a.planta_aproximada && (
            <figcaption className="mt-1.5 text-[10px] uppercase tracking-[0.12em] text-[#8b857c]">
              Planta aproximada
            </figcaption>
          )}
        </figure>
      ) : (
        <p className="mt-2">{SEM_DADO}</p>
      )}

      <div className="mt-5 grid gap-2">
        {emApartamento ? (
          <button
            type="button"
            className="vidro aperta flex h-12 items-center justify-center gap-3 rounded-[14px] text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#efe9e0]"
            onClick={aoVoltar}
          >
            Voltar ao edifício
          </button>
        ) : (
          <button
            type="button"
            className="acao aperta h-12 w-full rounded-[14px] text-[11.5px] uppercase tracking-[0.16em]"
            onClick={aoAbrir3D}
          >
            <Cubo t={17} />
            Ver o apartamento em 3D
          </button>
        )}

        {aoTour && (
          <button
            type="button"
            className="vidro aperta flex h-12 w-full items-center justify-center gap-3 rounded-[14px] text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#efe9e0]"
            onClick={aoTour}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <ellipse cx="12" cy="12" rx="9.5" ry="4.2" />
              <path d="M12 2.5v19M17.5 9.5l2.3 2.5-2.3 2.5" />
            </svg>
            Tour 360° do apartamento
          </button>
        )}

        <a
          href={CONTATO.whatsapp(a.codigo)}
          target="_blank"
          rel="noreferrer"
          className={`aperta flex h-12 w-full items-center justify-center gap-3 rounded-[14px] text-[11.5px] font-semibold uppercase tracking-[0.16em] ${
            emApartamento
              ? 'border border-[#f3eee6] bg-[#f3eee6] text-[#14130f] hover:bg-[#fffcf6]'
              : 'vidro text-[#efe9e0]'
          }`}
        >
          <WhatsApp t={17} />
          Entre em contato conosco
          <Seta l={22} />
        </a>
      </div>

      <p className="mt-2 text-center text-[10.5px] text-[#8b857c]">
        Resposta por WhatsApp.{aoTour ? ' Tour 360° renderizado cômodo a cômodo.' : ' Tour 360° desta planta: em breve.'}
      </p>
    </aside>
  );
}
