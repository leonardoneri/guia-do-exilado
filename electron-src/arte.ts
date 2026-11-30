import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, sep } from 'node:path'
import { net, protocol } from 'electron'
import { ESQUEMA_DA_ARTE } from '../src/app/core/build/itens/arte'

// De onde vem cada tipo de arquivo: imagens do jogo pelo poe2db, a fonte do jogo pelo site da GGG.
const ORIGENS: Record<string, string> = {
  imagem: 'https://cdn.poe2db.tw/image/',
  fonte: 'https://web.poecdn.com/font/',
}

const TIPOS: Record<string, string> = { '.webp': 'image/webp', '.png': 'image/png', '.woff': 'font/woff' }

// Precisa rodar antes de o app ficar pronto.
export function registrarEsquemaDaArte() {
  protocol.registerSchemesAsPrivileged([
    { scheme: ESQUEMA_DA_ARTE, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
  ])
}

// Atende `poeguia-arte://imagem/...` e `poeguia-arte://fonte/...`: baixa na primeira vez e guarda na pasta do app,
// para as imagens aparecerem também sem internet.
export function servirArte(pastaDoCache: string) {
  const baixando = new Map<string, Promise<Buffer | null>>()

  async function obter(tipo: string, caminho: string): Promise<Buffer | null> {
    const arquivo = join(pastaDoCache, tipo, caminho)
    if (existsSync(arquivo)) return readFileSync(arquivo)
    const resposta = await net.fetch(ORIGENS[tipo] + caminho, { signal: AbortSignal.timeout(15_000) }).catch(() => null)
    if (!resposta?.ok) return null
    const conteudo = Buffer.from(await resposta.arrayBuffer())
    mkdirSync(dirname(arquivo), { recursive: true })
    writeFileSync(arquivo + '.tmp', conteudo)
    renameSync(arquivo + '.tmp', arquivo)
    return conteudo
  }

  protocol.handle(ESQUEMA_DA_ARTE, async (pedido) => {
    const url = new URL(pedido.url)
    const tipo = url.hostname
    const caminho = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    // Só caminhos dentro da pasta do tipo: nada de "..".
    const seguro = normalize(caminho)
    if (!ORIGENS[tipo] || !seguro || seguro.startsWith('..') || seguro.includes(`${sep}..`)) {
      return new Response(null, { status: 404 })
    }
    const chave = `${tipo}/${caminho}`
    if (!baixando.has(chave)) baixando.set(chave, obter(tipo, caminho).finally(() => baixando.delete(chave)))
    const conteudo = await baixando.get(chave)!
    if (!conteudo) return new Response(null, { status: 404 })
    const extensao = caminho.slice(caminho.lastIndexOf('.'))
    return new Response(new Uint8Array(conteudo), {
      headers: { 'content-type': TIPOS[extensao] ?? 'application/octet-stream', 'cache-control': 'max-age=31536000' },
    })
  })
}
