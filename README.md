# Versy Web - Leitura Bíblica estilo Feed

App web inspirado no **Versy** (feed de versículos bíblicos com curtidas e salvamentos).

## Versão

- **NVI** (Nova Versão Internacional) e **AA** em português
- Texto carregado dinamicamente de fonte pública

## Como usar

1. Faça o upload desta pasta para um repositório no **GitHub**.
2. Ative o **GitHub Pages** (Settings → Pages → Branch: main / root).
3. Acesse o link gerado (ex: `https://seuusuario.github.io/nome-do-repo/`).

O app é 100% estático (HTML + CSS + JS). Funciona offline após o primeiro carregamento (o JSON da Bíblia fica em cache do navegador).

## Funcionalidades

- Feed vertical estilo Instagram/TikTok de versículos
- Navegação por livro e capítulo
- Curtir versículos (coração) — salvo no localStorage
- Compartilhar (Web Share API ou copiar)
- Botão **Notas** com anotações pessoais
- Suporte a **NVI** e **AA** (Almeida Revisada Imprensa Bíblica), selecionável nas configurações
- Tema claro e escuro
- Ajuste de tamanho da fonte
- Interface mobile-first

## Copyright

O texto da NVI é protegido por direitos autorais (Biblica / Sociedade Bíblica do Brasil).  
Este app apenas consome o texto de uma fonte já pública no GitHub para uso pessoal/educacional.  
Para uso comercial ou redistribuição, obtenha a licença adequada.

## Personalização

- Em `script.js` (objeto `VERSIONS`) você pode trocar ou adicionar URLs de outras versões (ex.: `pt_acf.json`).
- Estilos em `styles.css`.
- Ícones SVG inline no HTML.

Feito para rodar direto no GitHub Pages. Aproveite a leitura!
