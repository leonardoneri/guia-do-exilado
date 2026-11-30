import { Injectable, computed, inject, signal } from '@angular/core';
import type { EstadoDaReferencia, EstadoDoAcompanhamento } from '../../core/build/acompanhamento/estado';
import { contagemDoEspaco } from '../../core/build/acompanhamento/equipamento';
import type { GuiaDoAcompanhamento } from '../../core/build/acompanhamento/comparacao';
import type { BuildAberta, ErroBuildSalva, ItemDaLista, ResultadoBuildSalva } from '../../core/build/build/builds-salvas';
import { fasesDoJogo } from '../../core/build/fases/fases';
import { bridge } from '../../core/bridge';
import { I18n } from '../../core/i18n/i18n';

export type Contagem = { tem: number; total: number };

const somar = (contagens: Contagem[]): Contagem =>
  contagens.reduce((a, c) => ({ tem: a.tem + c.tem, total: a.total + c.total }), { tem: 0, total: 0 });
const marcadas = (lista: { tem: boolean }[]): Contagem => somar(lista.map((x) => ({ tem: x.tem ? 1 : 0, total: 1 })));

export const contagemDoEquipamento = (g: GuiaDoAcompanhamento): Contagem | null =>
  g.equipamento ? somar(g.equipamento.map(contagemDoEspaco)) : null;
export const contagemDasGemas = (g: GuiaDoAcompanhamento): Contagem | null =>
  g.gemas ? marcadas(g.gemas.flatMap((x) => [x.skill, ...x.suportes])) : null;
export const contagemDasPassivas = (g: GuiaDoAcompanhamento): Contagem | null =>
  g.passivas ? marcadas(g.passivas.notaveis) : null;

export function idDaReferencia(referencia: EstadoDaReferencia): string | null {
  if (referencia.tipo === 'nenhuma') return null;
  return referencia.tipo === 'pronta' ? referencia.build.id : referencia.id;
}

/** Estado da aba Build: o acompanhamento (vem do processo principal) e as builds importadas. */
@Injectable({ providedIn: 'root' })
export class BuildService {
  private i18n = inject(I18n);

  readonly estado = signal<EstadoDoAcompanhamento | null>(null);
  readonly lista = signal<ItemDaLista[]>([]);
  readonly aberta = signal<BuildAberta | null>(null);
  readonly erro = signal<ErroBuildSalva | null>(null);
  /** Chave do texto do que está rodando no PoB; null quando nada roda. */
  readonly ocupado = signal<string | null>(null);
  readonly versaoDoPob = signal<string | null>(null);
  /** Respondeu ao menos uma vez: sem isso, o motor não iniciou (ex.: electron/build.cjs não gerado). */
  readonly disponivel = signal(true);

  readonly guia = computed(() => this.estado()?.guia ?? null);
  readonly seguidaId = computed(() => {
    const e = this.estado();
    return e ? idDaReferencia(e.referencia) : null;
  });

  private iniciado = false;

  iniciar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    bridge.build.onEstado((e) => this.estado.set(e));
    bridge.build
      .estado()
      .then((e) => {
        if (e) this.estado.set(e);
        else if (bridge.isElectron) this.disponivel.set(false);
      })
      .catch(() => this.disponivel.set(false));
    void bridge.build.versaoDoPob().then((v) => this.versaoDoPob.set(v), () => {});
    void this.recarregarLista();
  }

  async recarregarLista(): Promise<void> {
    try {
      this.lista.set(await bridge.build.listar());
    } catch {
      this.disponivel.set(false);
    }
  }

  /** Roda uma ação no PoB; abre a build devolvida. */
  async executar(chave: string, acao: () => Promise<ResultadoBuildSalva>): Promise<boolean> {
    this.ocupado.set(chave);
    this.erro.set(null);
    try {
      const r = await acao();
      if (r.ok) this.aberta.set(r.build);
      else this.erro.set(r.erro);
      return r.ok;
    } finally {
      await this.recarregarLista();
      this.ocupado.set(null);
    }
  }

  importar = (entrada: string) => this.executar('build.imp.busy', () => bridge.build.importar(entrada));
  abrir = (id: string) => this.executar('build.busy.open', () => bridge.build.abrir(id));
  reimportar = (id: string) => this.executar('build.busy.reimport', () => bridge.build.reimportar(id));

  async renomear(id: string, nome: string): Promise<void> {
    await bridge.build.renomear(id, nome);
    const aberta = this.aberta();
    if (aberta?.id === id && nome.trim()) this.aberta.set({ ...aberta, nome: nome.trim() });
    await this.recarregarLista();
  }

  async remover(id: string): Promise<void> {
    await bridge.build.remover(id);
    if (this.aberta()?.id === id) this.aberta.set(null);
    await this.recarregarLista();
  }

  seguir = (id: string | null) => bridge.build.seguir(id);

  mudarFase(indice: number, fase: string): void {
    const aberta = this.aberta();
    if (!aberta) return;
    void bridge.build.mudarFase(aberta.id, aberta.conjuntos[indice].titulo, fase);
    this.aberta.set({ ...aberta, conjuntos: aberta.conjuntos.map((c, i) => (i === indice ? { ...c, fase } : c)) });
  }

  // --- Textos ---

  nomeDaFase(id: string): string {
    const nome = fasesDoJogo.find((f) => f.id === id)?.nome ?? id;
    if (this.i18n.lang() === 'pt-BR') return nome;
    return nome.replace('Ato', 'Act').replace('Interlúdios', 'Interludes');
  }

  nomeDoSlot(slot: string): string {
    const direto = this.i18n.t('build.slot.' + slot);
    if (direto !== 'build.slot.' + slot) return direto;
    if (slot.startsWith('Flask')) return this.i18n.t('build.slot.flask');
    if (slot.startsWith('Charm')) return this.i18n.t('build.slot.charm');
    if (slot.startsWith('Jewel')) return this.i18n.t('build.slot.jewel');
    return slot;
  }

  mensagemDeErro(erro: ErroBuildSalva): string {
    return this.i18n.t('build.err.' + erro.tipo, 'site' in erro ? { site: erro.site } : undefined);
  }
}
