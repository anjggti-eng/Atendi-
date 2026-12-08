// Código do computador — identifica a máquina onde o app está rodando.
//
// Serve para AMARRAR a licença ao computador: o emissor inclui esse código no
// payload assinado e o app só aceita a chave se o código do payload bater com
// o código local. Assim, repassar a chave para outro PC não libera o app.
//
// De onde vem o identificador:
//   • Windows: MachineGuid do registro (estável por instalação do Windows);
//   • macOS: IOPlatformUUID (hardware);
//   • Linux: /etc/machine-id;
//   • último recurso: hostname + CPU (menos estável, mas funciona).
//
// O código mostrado é um hash SHA-256 em base32 (16 caracteres, 4 grupos),
// sem os caracteres ambíguos (0/O, 1/I). É só um identificador: não revela
// nada do computador.
//
// Limite honesto: isso é uma trava de conveniência, não criptografia forte.
// Quem editar o app ou o localStorage consegue burlar; o objetivo é impedir
// o compartilhamento casual de chaves entre clientes.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { cpus, hostname } from 'node:os';

const ALFABETO = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Converte bytes em base32 (5 bits por caractere) usando o alfabeto acima. */
function emBase32(bytes: Buffer, caracteres: number): string {
  let bits = 0;
  let valor = 0;
  let saida = '';

  for (const byte of bytes) {
    valor = valor * 256 + byte;
    bits += 8;
    while (bits >= 5 && saida.length < caracteres) {
      const divisor = 2 ** (bits - 5);
      saida += ALFABETO[Math.floor(valor / divisor) % 32];
      valor %= divisor;
      bits -= 5;
    }
    if (saida.length >= caracteres) break;
  }

  return saida.padEnd(caracteres, ALFABETO[0]);
}

function guidDoWindows(): string | null {
  try {
    const saida = execFileSync(
      'reg',
      ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
      { encoding: 'utf8', timeout: 4000, windowsHide: true },
    );
    const achado = saida.match(/MachineGuid\s+REG_SZ\s+([\dA-Fa-f-]{36})/);
    return achado?.[1] ?? null;
  } catch {
    return null;
  }
}

function uuidDoMac(): string | null {
  try {
    const saida = execFileSync(
      'ioreg',
      ['-rd1', '-c', 'IOPlatformExpertDevice'],
      { encoding: 'utf8', timeout: 4000 },
    );
    const achado = saida.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/);
    return achado?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Semente estável da máquina, específica do sistema operacional. */
function sementeDaMaquina(): string {
  if (process.platform === 'win32') {
    const guid = guidDoWindows();
    if (guid) return `win:${guid}`;
  } else if (process.platform === 'darwin') {
    const uuid = uuidDoMac();
    if (uuid) return `mac:${uuid}`;
  } else {
    for (const arquivo of ['/etc/machine-id', '/var/lib/dbus/machine-id']) {
      try {
        if (existsSync(arquivo)) {
          const id = readFileSync(arquivo, 'utf8').trim();
          if (id) return `linux:${id}`;
        }
      } catch {
        // tenta o próximo
      }
    }
  }

  const cpu = cpus()?.[0]?.model ?? 'cpu';
  return `fallback:${hostname()}|${process.arch}|${cpu}`;
}

let cache: string | null = null;

/** Código do computador no formato XXXX-XXXX-XXXX-XXXX. */
export function codigoMaquina(): string {
  if (cache) return cache;

  const hash = createHash('sha256')
    .update(`ateendi-plus:${sementeDaMaquina()}`)
    .digest();
  const bruto = emBase32(hash, 16);
  cache = (bruto.match(/.{4}/g) ?? [bruto]).join('-');
  return cache;
}

/** Normaliza um código digitado (maiúsculas, sem separadores). */
export function normalizarCodigo(codigo: string): string {
  return codigo.replaceAll(/[^\dA-Za-z]/g, '').toUpperCase();
}
