import type { Armazenamento } from '../src/app/core/build/build/builds-salvas'

// Escolhas do jogador na aba Build. null = o app procura sozinho (ou ainda não escolheu).
export type Configuracoes = {
  clientTxt: string | null
  pastaDoPob: string | null
  arquivoDoPersonagem: string | null
  buildDeReferencia: string | null
}

const padrao: Configuracoes = {
  clientTxt: null,
  pastaDoPob: null,
  arquivoDoPersonagem: null,
  buildDeReferencia: null,
}

export function abrirConfiguracoes(armazenamento: Armazenamento) {
  let atuais = { ...padrao }
  try {
    atuais = { ...padrao, ...JSON.parse(armazenamento.ler() ?? '{}') }
  } catch {
    // Arquivo ilegível: volta ao padrão.
  }
  return {
    ler: (): Configuracoes => atuais,
    mudar(mudancas: Partial<Configuracoes>): Configuracoes {
      atuais = { ...atuais, ...mudancas }
      armazenamento.gravar(JSON.stringify(atuais, null, 1))
      return atuais
    },
  }
}
