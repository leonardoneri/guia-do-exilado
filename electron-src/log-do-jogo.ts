import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync, unwatchFile, watchFile } from 'node:fs'
import { join } from 'node:path'
import { lerSituacao, situacaoInicial, type SituacaoNoJogo } from '../src/app/core/build/jogo/log-do-jogo'

// O Client.txt pode ter gigabytes; ao abrir, só o final interessa.
const FINAL_LIDO = 5_000_000

function pastasDaSteam(): string[] {
  const steam = 'C:\\Program Files (x86)\\Steam'
  const bibliotecas = [steam]
  try {
    const vdf = readFileSync(join(steam, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    for (const [, caminho] of vdf.matchAll(/"path"\s+"([^"]+)"/g)) bibliotecas.push(caminho.replace(/\\\\/g, '\\'))
  } catch {
    // Sem Steam instalada.
  }
  return bibliotecas.map((b) => join(b, 'steamapps', 'common', 'Path of Exile 2'))
}

function pastasDaGgg(): string[] {
  const pastas: string[] = []
  for (const programas of ['C:\\Program Files (x86)', 'C:\\Program Files']) {
    const ggg = join(programas, 'Grinding Gear Games')
    try {
      for (const nome of readdirSync(ggg)) if (nome.startsWith('Path of Exile 2')) pastas.push(join(ggg, nome))
    } catch {
      // Sem instalação da GGG nesse disco.
    }
  }
  return pastas
}

// O Client.txt mais recente entre as instalações comuns do PoE 2.
export function encontrarClientTxt(): string | null {
  const candidatos = [...pastasDaGgg(), ...pastasDaSteam()]
    .map((pasta) => join(pasta, 'logs', 'Client.txt'))
    .filter((arquivo) => existsSync(arquivo))
  candidatos.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
  return candidatos[0] ?? null
}

function lerTrecho(caminho: string, inicio: number, fim: number): Buffer {
  const trecho = Buffer.alloc(fim - inicio)
  const arquivo = openSync(caminho, 'r')
  try {
    readSync(arquivo, trecho, 0, trecho.length, inicio)
  } finally {
    closeSync(arquivo)
  }
  return trecho
}

// Lê o final do log e continua lendo o que o jogo escreve. Devolve a função que para de acompanhar.
export function acompanharLog(caminho: string, aoMudar: (situacao: SituacaoNoJogo) => void): () => void {
  let situacao = situacaoInicial
  let lidoAte = 0
  // Pedaço de linha que o jogo ainda não terminou de escrever.
  let resto = ''

  function lerAte(tamanho: number) {
    if (tamanho < lidoAte) {
      // O jogo começou o arquivo de novo.
      lidoAte = 0
      resto = ''
    }
    if (tamanho === lidoAte) return
    const inicio = lidoAte === 0 ? Math.max(0, tamanho - FINAL_LIDO) : lidoAte
    // Ao pular o começo do arquivo, a primeira linha lida vem cortada.
    const comecouNoMeio = lidoAte === 0 && inicio > 0
    let texto = resto + lerTrecho(caminho, inicio, tamanho).toString('utf8')
    if (comecouNoMeio) texto = texto.slice(texto.indexOf('\n') + 1)
    lidoAte = tamanho
    const fimDaUltimaLinha = texto.lastIndexOf('\n') + 1
    resto = texto.slice(fimDaUltimaLinha)
    const nova = lerSituacao(texto.slice(0, fimDaUltimaLinha), situacao)
    if (JSON.stringify(nova) !== JSON.stringify(situacao)) {
      situacao = nova
      aoMudar(situacao)
    }
  }

  try {
    lerAte(statSync(caminho).size)
  } catch {
    // Arquivo ainda não existe: o jogo cria quando abrir.
  }
  // O jogo mantém o arquivo aberto e o Windows nem sempre avisa mudanças; consultar o tamanho é o mais confiável.
  const aoMudarArquivo = (atual: { size: number }) => {
    try {
      lerAte(atual.size)
    } catch {
      // Arquivo sumiu no meio da leitura; tenta de novo na próxima consulta.
    }
  }
  watchFile(caminho, { interval: 1000 }, aoMudarArquivo)
  return () => unwatchFile(caminho, aoMudarArquivo)
}
