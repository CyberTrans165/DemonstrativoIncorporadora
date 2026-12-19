// Endereço base do site. Em casa (npm run dev) é "/"; no GitHub Pages o site fica em
// /DemonstrativoIncorporadora/. Os caminhos do código e dos JSON começam com "/" (raiz do
// public/), então aqui eles ganham o prefixo certo. Sem three.js: a página inicial usa isto.
const BASE = import.meta.env.BASE_URL;

/** "/models/x.glb" -> "/DemonstrativoIncorporadora/models/x.glb" (no GitHub Pages) */
export function comBase<T>(url: T): T {
  if (typeof url !== 'string' || BASE === '/') return url;
  if (!url.startsWith('/') || url.startsWith('//') || url.startsWith(BASE)) return url;
  return (BASE + url.slice(1)) as T;
}

/** endereço das duas páginas do site */
export const PAGINA = {
  inicio: BASE,
  visao3d: `${BASE}visao-3d/`,
};
