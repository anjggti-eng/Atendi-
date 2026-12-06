// Chave pública do emissor de licenças do Ateendi+ (William John).
//
// O par de chaves Ed25519 fica em scripts/chaves/ (gitignored) e é usado
// apenas por `scripts/emitir-licenca.js`. Aqui entra só a PÚBLICA: ela é
// embutida no app para verificar, offline, a assinatura da chave digitada
// pelo cliente. Sem a privada ninguém forja uma licença válida.

export const CHAVE_PUBLICA_LICENCA = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEApr2pFlCyeD/+pBu8cDFjoXBQU5z97NUT1rERCaE9fT0=
-----END PUBLIC KEY-----`;
