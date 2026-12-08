# Vender licenças do Ateendi+

Guia prático para emitir e vender licenças **offline**, sem servidor e sem
depender de internet na máquina do cliente.

## 1. Como o modelo funciona

```
Seu PC (você)                              PC do cliente
├─ chave privada (scripts/chaves/)         └─ app com a chave PÚBLICA embutida
└─ emitir-licenca.js  ──── chave ATP1… ────►  valida a assinatura sozinho
```

- O cliente instala o Ateendi+ e usa **7 dias grátis**, sem cadastro.
- No 8º dia (ou quando a licença vence), o app bloqueia e mostra o campo
  **Chave de licença**.
- Você emite a chave no seu PC e envia por WhatsApp/e-mail. Ele cola e ativa.
- A validação é offline: não existe consulta a servidor, nada para hospedar.

## 2. Planos e preço (sugestão — você decide)

| Plano   | Prazo    | Preço sugerido | Equivalente/mês |
| ------- | -------- | -------------- | --------------- |
| 1 mês   | 30 dias  | R$ 49,90       | R$ 49,90        |
| 6 meses | 180 dias | R$ 249,00      | R$ 41,50        |
| 1 ano   | 365 dias | R$ 399,00      | R$ 33,25        |

O plano anual é o que dá previsibilidade: menos emissões, mais caixa adiantado.
Teste os primeiros clientes com um valor de lançamento e ajuste depois.

## 3. Como receber

| Forma                                         | Prós                                  | Contras                              |
| --------------------------------------------- | ------------------------------------- | ------------------------------------ |
| **Pix direto** (chave/QR do seu banco)        | Sem taxa, cai na hora                 | Controle manual, sem nota automática |
| **Mercado Pago / Stripe** (link de pagamento) | Cartão, Pix e boleto                  | Taxa por transação                   |
| **Kiwify / Hotmart**                          | Checkout + página de vendas + suporte | Taxa maior                           |

Para começar, Pix + emissor resolve. Quando o volume crescer, vale migrar para
um checkout (Kiwify/Hotmart) e continuar enviando a chave manualmente.

## 4. Passo a passo da venda

1. Cliente instala o app e testa os 7 dias.
2. Ele escolhe o plano e paga.
3. No seu PC, dê **duplo clique em `Emitir-licenca.cmd`** (na pasta do
   projeto) e informe cliente + plano. A chave aparece na tela.
4. Copie a linha `ATP1...` e envie para o cliente.
5. Ele cola em **Configurações → Licença → Ativar licença** (funciona a
   qualquer momento, inclusive durante o teste) ou, se o app já estiver
   bloqueado, na tela “Período gratuito encerrado”.
6. A emissão é registrada sozinha em `scripts/chaves/licencas.csv`.

Sem interface? Use o comando direto:

```powershell
cd C:\Users\JOHN\Documents\ateendi-plus
node scripts/emitir-licenca.js --cliente "João Silva" --plano 1ano
```

Em lote (uma venda por linha, `cliente;plano`):

```powershell
node scripts/emitir-licenca.js --lote clientes.csv
```

Conferir o que já foi vendido:

```powershell
node scripts/emitir-licenca.js --listar
```

## 5. Mensagem pronta para o cliente

> Olá, [nome]! Sua licença do **Ateendi+** do plano **[plano]** está pronta. ✅
>
> 1. Abra o Ateendi+.
> 2. Quando aparecer a tela “Período gratuito encerrado”, cole a chave abaixo
>    no campo **Chave de licença** e clique em **Ativar**.
>
> `ATP1....`
>
> Sua licença vale até **[data]**. Guarde esta mensagem: a chave é o seu
> comprovante. Qualquer dúvida, me chame por aqui.

## 6. Renovação

Perto do vencimento, emita uma chave nova e envie. Ao ativar, a chave nova
substitui a antiga. Um lembrete 7 dias antes do vencimento reduz cancelamento.

## 7. Reembolso e o limite do modelo offline

O Código de Defesa do Consumidor (art. 49) dá 7 dias de arrependimento em
compras fora da loja. Tenha uma política clara e cumpra.

**Ponto importante:** licença offline **não pode ser revogada**. Depois de
enviada, a chave vale até a data de expiração — mesmo que o cliente peça
reembolso. Para um negócio pequeno isso costuma ser aceitável; se virar
problema, o caminho é validar online (servidor) ou amarrar a licença ao
computador, o que exige desenvolvimento extra.

## 8. Segurança

- **Nunca** envie `scripts/chaves/licenca.ed25519.pem` para cliente nenhum.
- **Nunca** inclua a pasta `scripts/chaves/` no instalador (ela já é
  gitignored e não entra no build).
- **Faça backup** de `scripts/chaves/` (chave privada + pública + o CSV de
  vendas). Sem a privada, você não emite mais licenças para o app atual.
- A chave atual do app (`src/features/licenca/chave-publica.ts`) corresponde à
  privada em `scripts/chaves/`. Se gerar um par novo, atualize esse arquivo e
  recompile o app — senão as chaves novas não serão aceitas.

## 9. Impostos e nota fiscal

Vender software é atividade comercial: o ideal é ter CNPJ (MEI costuma
atender) e emitir nota. Converse com um contador antes de escalar as vendas —
os limites e as regras mudam com o faturamento.

## 10. Próximos passos técnicos recomendados

1. ~~**Aba “Licença” nas configurações**~~ — feito: a chave pode ser ativada
   a qualquer momento em **Configurações → Licença**.
2. **Amarrar a licença ao computador** — reduz o compartilhamento de chaves
   entre clientes.
3. **Página de vendas** com os planos e um botão de pagamento.
