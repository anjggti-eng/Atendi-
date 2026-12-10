# Publicar o site e os instaladores

O site fica em `site/` e roda **sem build** (HTML/CSS/JS estáticos). Os
instaladores **não entram no git** nem no deploy: ficam como assets de um
GitHub Release, e o site aponta para essas URLs.

```
GitHub Release  ->  Ateendi-Setup-x64.exe
                    Ateendi-Portable-x64.exe
                    Ateendi-Windows-x64.zip
                    SHA256SUMS.txt
                          ^
                          | URLs absolutas em site/downloads.js
                          |
Vercel (site/)  ->  index.html, styles.css, script.js, assets/
```

## 1. Gerar o build (x64, local)

```powershell
node ./node_modules/electron-builder/cli.js --win nsis:x64 portable:x64 zip:x64 --x64 --publish never
```

## 2. Copiar para o site e publicar o Release

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\preparar-site.ps1
node scripts\publicar-release.js
```

- `preparar-site.ps1` copia os artefatos de `out\` para `site\downloads\`,
  calcula SHA-256, regrava `site/downloads.js`, `SHA256SUMS.txt` e a versão
  em `site/config.js`. As URLs de download saem apontando para
  `https://github.com/anjggti-eng/Atendi-/releases/download/v<versao>/...`.
- `publicar-release.js` cria/localiza o Release da versão e envia os quatro
  arquivos. Ele usa a credencial do git (`git push` precisa funcionar); o
  token nunca é impresso.

Para testar o site com os arquivos locais (sem Release):

```powershell
powershell -NoProfile -File scripts\preparar-site.ps1 -BaseUrl ''
cd site; python -m http.server 8099
```

## 3. Publicar na Vercel

Projeto: `ateendi-plus` (`johns-projects-30da4f70`), root directory `site`.

```powershell
cd site
npx vercel@latest deploy --prod --yes
```

- Produção: <https://ateendi-plus.vercel.app>
- O repositório está conectado ao projeto: um `git push` na `main` também
  publica o site, porque o root directory é `site`.
- `site/.vercelignore` exclui `downloads/` do upload (os binários estão no
  Release), então o deploy fica leve.
- `site/.gitignore` mantém `.vercel/` e `.env*` fora do git.

## 4. Domínio próprio

Em **Vercel → ateendi-plus → Settings → Domains**, adicione o domínio e
aponte o DNS conforme a instrução (normalmente `A 76.76.21.21` para o
domínio raiz e `CNAME cname.vercel-dns.com` para `www`). O HTTPS é
automático.

## 5. Checklist antes de divulgar

- [ ] `site/downloads.js` com as URLs do Release da versão atual.
- [ ] Os quatro links baixando (`Ateendi-*.exe`, `.zip`, `SHA256SUMS.txt`).
- [ ] SHA-256 do arquivo baixado igual ao do site.
- [ ] `contato` e `precos` preenchidos em `site/config.js` (opcional).
- [ ] Prints em `site/assets/` sem dados de conversa.
