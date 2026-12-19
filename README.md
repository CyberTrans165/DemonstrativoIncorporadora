# Edifício Salles 3D

Site de apresentação do Edifício Salles: prédio em 3D com cada apartamento selecionável,
visualização 3D dos apartamentos e tour 360° dos que já estão prontos.

Feito com React, TypeScript, Vite, Three.js (React Three Fiber) e Tailwind.

## Rodar

```bash
npm install
npm run dev
```

Abra http://localhost:5173.

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | confere os tipos e gera a versão final em `dist/` |
| `npm run preview` | serve o `dist/` |

## Pastas

- `src/` — código do site
- `public/models/` — prédio, entorno e apartamentos (GLB comprimidos)
- `public/textures/` — texturas e luz assada
- `public/images/` — abertura e plantas
- `public/tour/` — panoramas do tour 360° e `tour.json`

O site usa caminhos a partir da raiz (`/models/...`), então deve ser publicado na raiz
de um domínio (Vercel, Netlify, Cloudflare Pages ou `usuario.github.io`).
