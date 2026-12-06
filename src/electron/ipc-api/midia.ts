import { ipcMain } from 'electron';

/**
 * Baixa uma mídia (imagem/áudio) no processo principal e devolve os bytes.
 *
 * O monitor roda no preload do webview (web.whatsapp.com) e o `fetch` de lá
 * para uma URL externa morre em CORS. No processo principal não há restrição
 * de origem, então o download acontece aqui e só os bytes atravessam o IPC.
 */
export default () => {
  ipcMain.handle(
    'atendimento:baixar-midia',
    async (
      _event,
      url: unknown,
    ): Promise<{ nome: string; tipo: string; dados: Buffer } | null> => {
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return null;

      try {
        const resp = await fetch(url);
        if (!resp.ok) return null;

        const tipo =
          resp.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
        const dados = Buffer.from(await resp.arrayBuffer());
        const nome = url.split('?')[0].split('/').pop() || 'midia';
        return { nome, tipo, dados };
      } catch {
        return null;
      }
    },
  );
};
