import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { ORDEM_DOS_SLOTS } from '../../core/build/acompanhamento/equipamento';
import type { BuildAberta } from '../../core/build/build/builds-salvas';
import type { ConjuntoDaBuild } from '../../core/build/build/importar-build';
import { resistenciasNaFase } from '../../core/build/fases/fases';
import type { TipoDeDano } from '../../core/build/motor-pob/motor-pob';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService, contagemDasGemas, contagemDasPassivas, contagemDoEquipamento } from './build.service';
import { LUGAR_NO_BONECO } from './equipamento.component';
import { LinkDeGemasComponent } from './gemas.component';
import { IconeDoItemComponent, raridade, tituloDoItem } from './item-do-jogo.component';

export type TelaDaBuild = 'gemas' | 'equipamento' | 'passivas' | 'progresso';

const ORDEM_DOS_TIPOS: TipoDeDano[] = ['fisico', 'fogo', 'frio', 'raio', 'caos'];

/**
 * Visão geral da etapa, no jeito de um guia de build (Mobalytics): à esquerda, as skills com os suportes ao lado
 * e os itens que a build usa na etapa, só ícone e nome (o resto no cartão ao passar o mouse); à direita, o perfil
 * da etapa (tipo de dano, defesa, atributos). O que falta só aparece com "Mostrar o que me falta".
 */
@Component({
  selector: 'app-build-visao',
  imports: [TPipe, IconeDoItemComponent, LinkDeGemasComponent],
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

  protected readonly resistencias = computed(() => resistenciasNaFase(this.conjunto().resistencias, this.conjunto().fase));
  /** Os itens da etapa no boneco do inventário, na ordem em que ele é lido (armas, armaduras, joias, frascos). */
  protected readonly itens = computed(() =>
    this.conjunto()
      .itens.filter((i) => ORDEM_DOS_SLOTS.includes(i.slot) && LUGAR_NO_BONECO[i.slot])
      .sort((a, b) => ORDEM_DOS_SLOTS.indexOf(a.slot) - ORDEM_DOS_SLOTS.indexOf(b.slot))
      .map((item) => ({ item, lugar: LUGAR_NO_BONECO[item.slot], titulo: tituloDoItem(item), raridade: raridade(item) })),
  );

  /** Sem frascos nem talismãs, as duas fileiras de baixo do boneco ficariam vazias. */
  protected readonly semFrascos = computed(() => !this.itens().some((x) => /^(Flask|Charm)/.test(x.item.slot)));

  /** As notas que o autor escreveu no PoB (começam fechadas); builds salvas antes desta versão não têm. */
  protected readonly notas = computed(() => this.build().resumo.notas ?? []);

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
}
