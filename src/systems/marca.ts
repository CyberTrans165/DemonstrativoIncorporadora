/**
 * Nome do empreendimento e canais de contato, num lugar só.
 * Para voltar a chamar de Copan, basta trocar NOME/NOME_SCRIPT/CURTO aqui.
 */
export const MARCA = {
  /** primeira palavra do lettering, em caixa alta */
  nome: 'EDIFÍCIO',
  /** segunda palavra, na fonte manuscrita e maior */
  nomeScript: 'Salles',
  /** marca curta do cabeçalho */
  curto: 'SALLES',
  assinatura: 'residencial',
  local: 'São Paulo, Centro',
  entrega: '2029',
  incorporadora: 'Salles',
  arquitetura: 'Oscar Niemeyer',
  unidades: '1.160 · 39 plantas',
  areas: '28 a 350 m²',
} as const;

// TODO: trocar pelos canais reais do cliente antes de publicar.
const TELEFONE = '5511999999999';
const EMAIL = 'contato@edificiosalles.com.br';
const INSTAGRAM = 'https://instagram.com/edificiosalles';

/** link de WhatsApp já com a mensagem escrita */
export function whatsapp(unidade?: string) {
  const texto = unidade
    ? `Olá! Vi o apartamento ${unidade} no site do ${MARCA.nome} ${MARCA.nomeScript} e quero falar com um corretor.`
    : `Olá! Vi o site do ${MARCA.nome} ${MARCA.nomeScript} e quero falar com um corretor.`;
  return `https://wa.me/${TELEFONE}?text=${encodeURIComponent(texto)}`;
}

/** link de e-mail já com assunto */
export function email(unidade?: string) {
  const assunto = unidade
    ? `Interesse no apartamento ${unidade} — ${MARCA.nome} ${MARCA.nomeScript}`
    : `Interesse no ${MARCA.nome} ${MARCA.nomeScript}`;
  return `mailto:${EMAIL}?subject=${encodeURIComponent(assunto)}`;
}

/** landing page de contato (Gaby Digital Designer) */
export const LANDING_PAGE = 'https://cybertrans165.github.io/GabyDigitalDesinger/';

export const CONTATO = { instagram: INSTAGRAM, whatsapp, email };
