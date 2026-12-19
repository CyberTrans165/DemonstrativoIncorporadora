// O entorno do Copan como está no Blender (01/12/2026): terreno com morros, rua e praça, rodovia, lago com
// beira-rio, parque com quadras, pedalinhos e passarela. Substitui a cidade. Carrega depois do prédio.
// Árvores (Jacaranda e Tree Small) e pedras (Rock Moss) vêm do natureza.glb, com níveis de detalhe.
import { useGLTF } from '@react-three/drei';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { FileLoader, Mesh, type MeshStandardMaterial } from 'three';
import { criarInstancias, geometriasDosMoldes, type DadosInstancias } from '../systems/instancias';
import { materialDosMoldes } from '../systems/materials/cidade';
import { materiaisDoEntorno, TEMPO } from '../systems/materials/entorno';
import { aplicarLuzAssada } from '../systems/luzAssada';
import { ENTORNO, useModelo } from '../systems/ModelLoader';
import { criarNatureza, partesDaNatureza } from '../systems/natureza';
import { criarTrafego, type DadosAnimacao } from '../systems/trafego';
import type { Qualidade } from '../types';

// o que projeta sombra (o resto só recebe): estruturas altas e mobiliário
const FAZ_SOMBRA = /Concreto|Madeira|Metal|Aco|Inox|Poste|Reboco|Placa|Lixeira|Luz/;
const SEM_SOMBRA = /Alambrado|Rede/;

function Trafego({
  moldes,
  animacao,
  qualidade,
  material,
}: {
  moldes: ReturnType<typeof geometriasDosMoldes>;
  animacao: DadosAnimacao;
  qualidade: Qualidade;
  material: MeshStandardMaterial;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const sim = useMemo(() => criarTrafego(moldes, animacao, qualidade, material), [moldes, animacao, qualidade, material]);
  useEffect(() => () => sim.descartar(), [sim]);

  // carros e pedalinhos andam o tempo todo: pede o próximo quadro sempre
  useFrame((state, delta) => {
    sim.passo(Math.min(delta, 0.1), state.clock.elapsedTime);
    TEMPO.value = state.clock.elapsedTime;
    invalidate();
  });

  return (
    <>
      {sim.malhas.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

export default function EntornoScene({
  qualidade,
  animacao,
  aoPronto,
}: {
  qualidade: Qualidade;
  animacao: DadosAnimacao;
  aoPronto?: () => void;
}) {
  // pede os arquivos de uma vez; sem isto eles chegariam um depois do outro
  useGLTF.preload(ENTORNO.fixo, false, true);
  useGLTF.preload(ENTORNO.modelos, false, true);
  useGLTF.preload(ENTORNO.natureza, false, true);
  useLoader.preload(FileLoader, ENTORNO.instancias);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const fixo = useModelo(ENTORNO.fixo).scene;
  const modelos = useModelo(ENTORNO.modelos).scene;
  const natureza = useModelo(ENTORNO.natureza).scene;
  const texto = useLoader(FileLoader, ENTORNO.instancias) as string;

  const materiais = useMemo(
    () => ({ entorno: materiaisDoEntorno(invalidate), pintura: materialDosMoldes('pintura'), folha: materialDosMoldes('folha') }),
    [invalidate],
  );
  const moldes = useMemo(() => geometriasDosMoldes(modelos), [modelos]);
  const dados = useMemo(() => JSON.parse(texto) as DadosInstancias, [texto]);
  const instancias = useMemo(() => {
    // árvores e pedras saem do natureza.glb; o resto (carros parados, pedalinhos atracados) dos moldes
    const { arvores, pedras, ...resto } = dados;
    const partes = partesDaNatureza(natureza, qualidade, invalidate);
    return [
      ...criarInstancias(moldes, resto, qualidade, materiais),
      ...criarNatureza(partes, { arvores, pedras }, qualidade),
    ];
  }, [moldes, natureza, dados, qualidade, materiais, invalidate]);

  useLayoutEffect(() => {
    const alta = qualidade === 'alta';
    fixo.traverse((objeto) => {
      const malha = objeto as Mesh;
      if (!malha.isMesh) return;
      const atual = Array.isArray(malha.material) ? malha.material[0] : malha.material;
      const nome = atual.name;
      const novo = materiais.entorno[nome];
      if (novo) malha.material = novo;
      malha.receiveShadow = alta;
      malha.castShadow = alta && FAZ_SOMBRA.test(nome) && !SEM_SOMBRA.test(nome);
    });
    // luz do céu assada no Cycles: o terreno tem um atlas só dele
    aplicarLuzAssada(fixo, (nome) => (nome === 'ENT_Terreno_Grama' ? 'terreno' : 'entorno'), invalidate);
    gl.shadowMap.needsUpdate = true;
    invalidate();
    aoPronto?.();
  }, [fixo, materiais, qualidade, gl, invalidate, aoPronto]);

  useEffect(
    () => () => {
      instancias.forEach((malha) => {
        malha.geometry.dispose();
        malha.dispose();
      });
    },
    [instancias],
  );

  useEffect(
    () => () => {
      [...Object.values(materiais.entorno), materiais.pintura, materiais.folha].forEach((m) => m.dispose());
    },
    [materiais],
  );

  return (
    <>
      <primitive object={fixo} />
      {instancias.map((malha) => (
        <primitive key={malha.uuid} object={malha} />
      ))}
      <Trafego moldes={moldes} animacao={animacao} qualidade={qualidade} material={materiais.pintura} />
    </>
  );
}
