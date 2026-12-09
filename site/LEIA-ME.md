# Site do Ateendi+ — como publicar

Esta pasta é um site estático puro: `index.html`, `styles.css`, `script.js`,
`config.js`, `downloads.js`, `assets/` e `downloads/`. Não precisa de Node,
PHP, banco ou build. Basta enviar a pasta inteira para um servidor HTTPS.

---

## 1. O que tem aqui

| Arquivo | Para que serve |
| --- | --- |
| `index.html` | Página completa (hero, recursos, plataformas, capturas, download, licença, FAQ). |
| `styles.css` | Visual grafite/vidro. Sem fontes externas, sem imagens geradas. |
| `script.js` | Menu mobile, revelação no scroll, preenchimento de versão/tamanho/preço. |
| `config.js` | **Onde você edita** versão, contato, repositório e preços. |
| `downloads.js` | Gerado pelo script; liga cada botão ao arquivo e ao SHA-256. |
| `assets/*.png` | Capturas reais do app. |
| `downloads/` | Instaladores + `SHA256SUMS.txt` (não versionados no git). |

### Editar antes de publicar

Abra `config.js`:

```js
window.ATEENDI_SITE = {
  versao: '7.2.4-nightly.5',
  versaoCurta: '7.2.4',
  contato: '',        // ex.: 'https://wa.me/5511999999999'
  precos: {
    1: '',            // ex.: 'R$ 49,90'
    6: '',
    12: '',
  },
};
```

- `contato` vazio esconde o botão “Falar com o suporte”.
- Preço vazio mostra **Sob consulta**. Não invente valores: coloque os seus.
- `versaoCurta` é o que aparece no topo; `versao` é o que aparece nos cards.

### Regerar os downloads

Depois de rodar o build (`pnpm build` ou o fluxo x64 local), execute:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/preparar-site.ps1
```

Ele copia os três artefatos mais recentes de `out\` com nomes limpos,
calcula os SHA-256, grava `downloads/SHA256SUMS.txt`, reescreve
`downloads.js` e atualiza a versão em `config.js`.

---

## 2. Publicar — opção recomendada

**Cloudflare Pages** (ou Netlify Drop) + domínio próprio.

Por quê: HTTPS automático, CDN global (os instaladores têm ~140 MB cada),
deploy por arrastar-e-soltar e domínio personalizado sem configurar servidor.

1. Crie uma conta em <https://pages.cloudflare.com> (ou <https://app.netlify.com/drop>).
2. Envie a pasta `site/` (ou o `.zip` dela).
3. Em **Custom domains**, adicione `ateendi.com.br` (ou o seu domínio).
4. No painel do registrador (Registro.br, Cloudflare, etc.), crie o registro
   que o Pages pedir — normalmente `CNAME www → <projeto>.pages.dev` e o
   domínio raiz via `ALIAS`/`A` fornecido por eles.
5. Aguarde a emissão do certificado (leva minutos). O cadeado HTTPS deve
   aparecer antes de você divulgar o link.

Vantagem extra: o Pages aceita arquivos grandes e não dorme como um servidor
caseiro. Se um dia os instaladores passarem de 25 MB por arquivo e você
preferir não pagar banda, publique-os no **GitHub Releases** do repositório e
troque `downloads.js` para apontar às URLs `https://github.com/.../releases/download/...`.

### Alternativa: sua VPS/um servidor estático

Qualquer Nginx/Apache serve. Exemplo mínimo de Nginx:

```nginx
server {
  server_name ateendi.com.br;
  root /var/www/ateendi;
  index index.html;

  location /downloads/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

Depois: `certbot --nginx -d ateendi.com.br` para o HTTPS.

---

## 3. E o Umbrel?

O Umbrel é ótimo para hospedar serviços internos, mas **não é bom para uma
página pública de downloads**:

- fica atrás da sua internet residencial (upload pequeno para 140 MB);
- expor a porta 80/443 da casa exige liberar o roteador;
- não tem CDN nem proteção de banda.

Use o Umbrel como **espelho privado** (para você e sua equipe), não como site
de vendas. Duas formas seguras:

1. **Cloudflare Tunnel** (recomendado): instale o `cloudflared` no Umbrel,
   crie um túnel para o container que serve a pasta `site/` e proteja com
   Cloudflare Access. Nada de abrir porta no roteador.
2. **Acesso só na LAN**: sirva com um container Nginx apontando para a pasta
   e acesse por `http://umbrel.local:8080`. Não divulgue esse endereço.

Estrutura de container de exemplo (para o espelho no Umbrel):

```yaml
services:
  ateendi-site:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - "8088:80"
    volumes:
      - ./site:/usr/share/nginx/html:ro
```

Se optar por túnel público, coloque o site atrás do Cloudflare (proxy laranja)
para ganhar cache e esconder o IP da casa.

---

## 4. Checklist antes de divulgar

- [ ] `config.js` com contato e preços reais (ou “Sob consulta” de propósito).
- [ ] `scripts/preparar-site.ps1` rodado depois do último build.
- [ ] Os três links de download baixam e o arquivo abre.
- [ ] `downloads/SHA256SUMS.txt` confere com os arquivos publicados.
- [ ] Capturas sem conversa pessoal, telefone ou dado de cliente.
- [ ] HTTPS ativo e sem aviso de certificado.
- [ ] Teste no celular (menu hambúrguer, cards empilhados).
- [ ] SmartScreen: o aviso é esperado sem assinatura comercial; o texto da
      seção “Antes de instalar” já explica o passo a passo.
- [ ] `robots.txt`/`sitemap.xml` (opcional) se quiser indexar no Google.

---

## 5. Atualizar uma versão

1. Gere os instaladores.
2. Rode `scripts/preparar-site.ps1`.
3. Confira `config.js` (versão/data atualizadas pelo script).
4. Reenvie a pasta `site/` para o host.
5. Depois de alguns dias, apague os instaladores antigos do servidor se não
   quiser manter o histórico.

> A chave privada de licença **nunca** entra nesta pasta, no site, no
> instalador ou no git. Ela fica só na máquina que emite as chaves.
