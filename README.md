# Biblegram - Leitura Bíblica estilo Feed

App web de leitura bíblica estilo feed (com curtidas, salvamentos e notas).

## Versão

- **NVI**, **AA** (Almeida Revista e Atualizada, Imprensa Bíblica), **ARA** (Almeida Revista e Atualizada, SBB) e **NTLH** em português
- Texto carregado dinamicamente (NVI e AA de fonte pública; ARA e NTLH da pasta `bibles/`)

### Como habilitar ARA e NTLH

1. Baixe `ARA.json` e `NTLH.json` em https://github.com/damarals/biblias/releases/latest
2. Coloque os dois arquivos junto do `index.html` (ou numa pasta `bibles/`).
3. Faça o upload para o GitHub Pages. Hospedar no mesmo domínio evita bloqueios de CORS.

Na NTLH alguns versículos são agrupados na origem; o app mostra "(incluído no versículo anterior)" nos números que ficam sem texto.

## Como usar

1. Faça o upload desta pasta para um repositório no **GitHub**.
2. Ative o **GitHub Pages** (Settings → Pages → Branch: main / root).
3. Acesse o link gerado (ex: `https://seuusuario.github.io/nome-do-repo/`).

O app é 100% estático (HTML + CSS + JS). Funciona offline após o primeiro carregamento (o JSON da Bíblia fica em cache do navegador).

## Autenticação (Login com e-mail)

O app usa **Supabase** para login com e-mail + senha e confirmação por e-mail.

As credenciais já estão configuradas no `script.js`.

Fluxo:
- Usuários podem criar conta (recebem e-mail de confirmação automaticamente).
- Depois de confirmar o e-mail, podem fazer login.
- Senha mínima: 8 caracteres.

**Importante**: No painel do Supabase, em **Authentication → URL Configuration**, adicione a URL do seu site (ex: GitHub Pages) em "Site URL" e "Redirect URLs" para o link de confirmação funcionar corretamente.

## Funcionalidades

- Feed vertical estilo Instagram/TikTok de versículos
- Navegação por livro e capítulo
- Curtir versículos (coração) e marcadores — salvos no aparelho e sincronizados com a conta (Supabase)
- Compartilhar (Web Share API ou copiar)
- Botão **Notas** com anotações pessoais
- **Categorias com #** em cada versículo e busca por `#tag` (na lupa do topo ou no botão # do menu inferior)
- Suporte a **NVI** e **AA**
- Tema claro, escuro e **Kindle** (fundo amarelo/sepia)
- Ajuste de tamanho da fonte em 12 níveis (12 a 48 px)
- Seletor de **livro → capítulo → versículo**
- **6 opções de fonte** (sistema + Literata, Merriweather, Lora, EB Garamond, Libre Baskerville, Source Sans 3)
- Interface mobile-first
- Login com e-mail e senha + confirmação por e-mail

## Copyright

O texto da NVI é protegido por direitos autorais (Biblica / Sociedade Bíblica do Brasil).  
Este app apenas consome o texto de uma fonte já pública no GitHub para uso pessoal/educacional.  
Para uso comercial ou redistribuição, obtenha a licença adequada.

## Personalização

- Em `script.js` (objeto `VERSIONS`) você pode trocar ou adicionar URLs de outras versões.
- Estilos em `styles.css`.
- Ícones SVG inline no HTML.

Feito para rodar direto no GitHub Pages. Aproveite a leitura!


## Sincronização na nuvem (Supabase)

Para curtidas, marcadores, notas e categorias sincronizarem entre aparelhos, rode o arquivo `supabase_setup.sql` uma vez no painel do Supabase (SQL Editor). Sem a tabela `user_data`, o app funciona só com os dados do próprio aparelho/navegador e mostra um aviso vermelho.
