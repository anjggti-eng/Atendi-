// Copia texto para a área de transferência.
//
// navigator.clipboard pode falhar (janela sem foco, permissão), então há um
// fallback com textarea + execCommand — obrigatório no Electron em alguns
// estados de foco.

export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // tenta o fallback abaixo
  }

  try {
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    // eslint-disable-next-line sonar/deprecation -- fallback quando o clipboard moderno falha
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
