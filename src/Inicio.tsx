// Página inicial: abertura e escolha da qualidade. A visão 3D fica em outra página
// (visao-3d/), então nada do three.js é baixado aqui.
import { useState } from 'react';
import Abertura from './components/Abertura';
import AvisoQualidade from './components/AvisoQualidade';
import { salvarQualidade } from './hooks/useQualidade';
import { useVidroLiquido } from './hooks/useVidroLiquido';
import { PAGINA } from './systems/base';

export default function Inicio() {
  const [aviso, setAviso] = useState(false);
  useVidroLiquido();
  return (
    <>
      <Abertura aoEntrar={() => setAviso(true)} />
      {aviso && (
        <AvisoQualidade
          aoEscolher={(q) => {
            salvarQualidade(q);
            window.location.href = PAGINA.visao3d;
          }}
          aoFechar={() => setAviso(false)}
        />
      )}
    </>
  );
}
