import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import type { BuildAberta } from '../../core/build/build/builds-salvas';
import type { ConjuntoDaBuild } from '../../core/build/build/importar-build';
import { resistenciasNaFase } from '../../core/build/fases/fases';
import type { GemaExplicada } from '../../core/build/gemas/gemas';
import type { TipoDeDano } from '../../core/build/motor-pob/motor-pob';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService, contagemDasGemas, contagemDasPassivas, contagemDoEquipamento } from './build.service';
import { IconeDaGemaComponent, IconeDoItemComponent, MarcaComponent, raridade } from './item-do-jogo.component';

export type TelaDaBuild = 'gemas' | 'equipamento' | 'passivas' | 'progresso';

const ORDEM_DOS_TIPOS: TipoDeDano[] = ['fisico', 'fogo', 'frio', 'raio', 'caos'];
/** A partir de quantas linhas as notas do autor começam recolhidas. */
const NOTAS_RECOLHIDAS = 16;

/**
 * Visão geral da etapa, no jeito de um guia de build: à esquerda, como jogar (a skill principal e o link dela,
 * como os encaixes de um item) e as skills da build por função, só ícone e nome; à direita, o perfil da etapa
 * (que tipo de dano, como se defende, os atributos). O que falta só aparece com "Mostrar o que me falta".
 */
@Component({
  selector: 'app-build-visao',
  imports: [TPipe, IconeDaGemaComponent, IconeDoItemComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './visao-geral.component.html',
  styleUrl: './telas.scss',
})
export class VisaoGeralComponent {
  protected b = inject(BuildService);
  private i18n = inject(I18n);
  readonly conjunto = input.required<ConjuntoDaBuild>();
  readonly build = input.required<BuildAberta>();
  /** Nomes (minúsculos) das gemas que você tem; null = não comparar. */
  readonly suas = input<Set<string> | null>(null);
  readonly ir = output<TelaDaBuild>();

  private numero = computed(() => new Intl.NumberFormat(this.i18n.lang(), { maximumFractionDigits: 0 }));
  protected formatar = (n: number) => this.numero().format(n);

  protected readonly principal = computed(() => this.conjunto().gemas.grupos.find((g) => g.principal) ?? this.conjunto().gemas.grupos[0] ?? null);
  protected readonly resistencias = computed(() => resistenciasNaFase(this.conjunto().resistencias, this.conjunto().fase));
  protected readonly unicos = computed(() => this.conjunto().itens.filter((i) => raridade(i) === 'unique'));

  /** As notas que o autor escreveu no PoB; builds salvas antes desta versão não têm. */
  protected readonly notas = computed(() => this.build().resumo.notas ?? []);
  /** Notas compridas começam recolhidas. */
  protected readonly longas = computed(() => this.notas().length > NOTAS_RECOLHIDAS);
  protected readonly notasAbertas = signal(false);

  /** A parte de cada tipo no dano dos golpes, para a barra (só proporções, nada de números de dano). */
  protected readonly tipos = computed(() => {
    const porTipo = this.conjunto().fontesDeDano.porTipo;
    return ORDEM_DOS_TIPOS.filter((t) => porTipo[t] > 0)
      .sort((a, b) => porTipo[b] - porTipo[a])
      .map((t) => ({ tipo: t, parte: porTipo[t] }));
  });
  /** As frases de conversão e de dano ao longo do tempo (as de tipo e de lacaio já estão na barra e no título). */
  protected readonly detalhesDoDano = computed(() =>
    this.conjunto().dano.filter((f) => !f.startsWith('Dano de golpes') && !f.startsWith('Quem causa')),
  );

  protected readonly atributos = computed(() => {
    const c = this.conjunto();
    return [
      { chave: 'build.num.life', valor: c.vida },
      { chave: 'build.num.es', valor: c.escudoDeEnergia },
      { chave: 'build.num.armour', valor: c.armadura },
      { chave: 'build.num.evasion', valor: c.evasao },
      { chave: 'build.num.spirit', valor: c.espirito },
    ].filter((x) => x.valor > 0);
  });

  /** Quanto da etapa você já tem; só comparando. */
  protected readonly progresso = computed(() => {
    const g = this.b.guia();
    if (!g || this.suas() === null) return null;
    const linhas = [
      { tela: 'equipamento' as const, chave: 'build.tab.gear', c: contagemDoEquipamento(g) },
      { tela: 'gemas' as const, chave: 'build.tab.gems', c: contagemDasGemas(g) },
      { tela: 'passivas' as const, chave: 'build.tab.passives', c: contagemDasPassivas(g) },
    ].flatMap((x) => (x.c && x.c.total > 0 ? [{ ...x, tem: x.c.tem, total: x.c.total }] : []));
    return { linhas, fracas: g.veredito.pontosFracos.length > 0 };
  });

  protected tem(g: GemaExplicada): boolean | null {
    const suas = this.suas();
    return suas ? suas.has(g.nomeIngles.trim().toLowerCase()) : null;
  }

  /** Nome curto para a corrente de suportes: só o nome no idioma do app. */
  protected nomeCurto(g: GemaExplicada): string {
    return g.nomePt && this.i18n.lang() === 'pt-BR' ? g.nomePt : g.nomeIngles;
  }
}
