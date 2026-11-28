# React + Vite

## Testes do filtro da dashboard

- Cálculo e validação do intervalo: `node --test src/provider/dashboard.test.mjs` nesta pasta.
- Interface: com `npm run dev -- --host 127.0.0.1` em execução na porta 5173, rode `python testes-dashboard.py` na raiz do repositório. Requer Python com Playwright e Chromium instalados, como os demais testes de interface do projeto. Um caminho opcional como primeiro argumento salva uma captura da dashboard filtrada.
- O teste de interface simula a API: verifica atualização das três KPIs, limites de horário, validação, intervalo vazio, limpeza, respostas atrasadas, erro/recuperação, responsividade e preservação do gráfico. Não substitui a validação integrada com o backend.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation)

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
