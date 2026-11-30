// A árvore de passivas do PoB (public/data/arvore.json, gerada por scripts/gerar-arvore.mjs) e o estado de cada
// passiva quando a build seguida é comparada com o seu personagem.

// 0 normal, 1 notável, 2 keystone, 3 encaixe de joia, 4 início de classe, 5 início de ascendência.
export type TipoDePassiva = 0 | 1 | 2 | 3 | 4 | 5

export type ArvoreGravada = {
  versao: string
  icones: string[]
  ascendencias: string[]
  // [id, x, y, tipo, ícone (-1 sem), ascendência (-1 sem), nome, linhas do texto]
  nos: [number, number, number, TipoDePassiva, number, number, string, string[]][]
  // [a, b] reta; [a, b, cx, cy, raio] arco
  ligacoes: ([number, number] | [number, number, number, number, number])[]
}

export type Passiva = {
  id: number
  x: number
  y: number
  tipo: TipoDePassiva
  icone: string | null
  ascendencia: string | null
  nome: string
  linhas: string[]
}

export type Ligacao = { a: Passiva; b: Passiva; arco: { cx: number; cy: number; r: number } | null }

export type Arvore = { versao: string; passivas: Map<number, Passiva>; ligacoes: Ligacao[] }

export function lerArvore(g: ArvoreGravada): Arvore {
  const passivas = new Map<number, Passiva>()
  for (const [id, x, y, tipo, icone, asc, nome, linhas] of g.nos) {
    passivas.set(id, { id, x, y, tipo, icone: g.icones[icone] ?? null, ascendencia: g.ascendencias[asc] ?? null, nome, linhas })
  }
  const ligacoes: Ligacao[] = []
  for (const l of g.ligacoes) {
    const a = passivas.get(l[0])
    const b = passivas.get(l[1])
    if (!a || !b) continue
    ligacoes.push({ a, b, arco: l.length === 5 ? { cx: l[2], cy: l[3], r: l[4] } : null })
  }
  return { versao: g.versao, passivas, ligacoes }
}

// "tem": a build pega e você também; "falta": a build pega e você não; "fora": você pegou e a build não;
// "build": a build pega (sem comparar); "nada": ninguém pegou.
export type EstadoDaPassiva = 'tem' | 'falta' | 'fora' | 'build' | 'nada'

export function estadoDaPassiva(id: number, daBuild: ReadonlySet<number>, seus: ReadonlySet<number> | null): EstadoDaPassiva {
  const naBuild = daBuild.has(id)
  if (!seus) return naBuild ? 'build' : 'nada'
  const sua = seus.has(id)
  if (naBuild) return sua ? 'tem' : 'falta'
  return sua ? 'fora' : 'nada'
}

// Os inícios de classe e de ascendência vêm de graça: não contam como passiva pega nem como erro.
const conta = (p: Passiva | undefined) => !!p && p.tipo !== 4 && p.tipo !== 5

export type ResumoDaArvore = { tem: Passiva[]; falta: Passiva[]; fora: Passiva[] }

export function resumirArvore(arvore: Arvore, daBuild: ReadonlySet<number>, seus: ReadonlySet<number>): ResumoDaArvore {
  const resumo: ResumoDaArvore = { tem: [], falta: [], fora: [] }
  for (const id of new Set([...daBuild, ...seus])) {
    const p = arvore.passivas.get(id)
    if (!conta(p)) continue
    const estado = estadoDaPassiva(id, daBuild, seus)
    if (estado === 'tem' || estado === 'falta' || estado === 'fora') resumo[estado].push(p!)
  }
  return resumo
}

// O arco menor entre os dois pontos, em ângulos do canvas (sentido horário a partir do eixo x).
export function anguloDoArco(a: { x: number; y: number }, b: { x: number; y: number }, cx: number, cy: number) {
  const inicio = Math.atan2(a.y - cy, a.x - cx)
  let delta = Math.atan2(b.y - cy, b.x - cx) - inicio
  if (delta > Math.PI) delta -= Math.PI * 2
  if (delta < -Math.PI) delta += Math.PI * 2
  return { inicio, fim: inicio + delta, antiHorario: delta < 0 }
}

// O JSON do Lua devolve lista vazia como objeto.
export const listaDeIds = (nos: unknown): number[] => (Array.isArray(nos) ? nos.filter((x): x is number => typeof x === 'number') : [])
