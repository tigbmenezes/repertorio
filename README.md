# Repertório

App (PWA) para organizar o repertório e guiar a apresentação no iPhone. Funciona offline e não precisa de login: os dados ficam salvos no aparelho.

## Estrutura
```
index.html          página do app
manifest.json       instalação na Tela de Início
sw.js               funcionamento offline (aumente VERSION ao publicar mudanças)
css/app.css         visual
js/app.js           lógica
js/seed.js          repertório inicial (usado na primeira abertura)
vendor/Sortable.min.js  arrastar e soltar
icons/              ícones
```

## Publicar grátis
**GitHub Pages:** suba esta pasta num repositório e vá em Settings → Pages → Branch `main` / pasta raiz → Save. O link fica `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.

**Vercel:** em vercel.com → Add New → Project → importe o repositório (ou use `npx vercel` dentro da pasta). Não precisa de build: o framework é "Other".

## Instalar no iPhone
1. Abra o link no **Safari**.
2. Toque em **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.
3. Abra pelo ícone: o app abre em tela cheia e funciona sem internet.

## Backup
Ajustes (engrenagem) → **Exportar repertório (JSON)** → Salvar em Arquivos. Para recuperar: **Importar JSON**.
