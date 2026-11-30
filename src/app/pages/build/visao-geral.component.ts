import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { BuildAberta } from '../../core/build/build/builds-salvas';
import type { ConjuntoDaBuild } from '../../core/build/build/importar-build';
import { resistenciasNaFase } from '../../core/build/fases/fases';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService, contagemDasGemas, contagemDasPassivas, contagemDoEquipamento } from './build.service';
import { LinkDeGemasComponent } from './gemas.component';
import { IconeDaGemaComponent, IconeDoItemComponent, raridade } from './item-do-jogo.component';

export type TelaDaBuild = 'gemas' | 'equipamento' | 'passivas' | 'progresso';

/**
 * Visão geral da etapa da build seguida, como a página de um guia: como a build joga (skill principal e
 * suportes), as outras skills, de onde vem o dano, como ela se defende e os únicos que usa. No canto, o seu
 * progresso nesta etapa, para quem quiser ver o que falta.
 */
@Component({
  selector: 'app-build-visao',
  imports: [TPipe, IconeDaGemaComponent, IconeDoItemComponent, LinkDeGemasComponent],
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

  protected readonly defesas = computed(() => {
    const c = this.conjunto();
    return [
      { chave: 'build.num.life', valor: c.vida },
      { chave: 'build.num.es', valor: c.escudoDeEnergia },
      { chave: 'build.num.armour', valor: c.armadura },
      { chave: 'build.num.evasion', valor: c.evasao },
      { chave: 'build.num.mana', valor: c.mana },
      { chave: 'build.num.spirit', valor: c.espirito },
    ].filter((x) => x.valor > 0);
  });

  /** Quanto da etapa você já tem; só com o seu personagem lido. */
  protected readonly progresso = computed(() => {
    const g = this.b.guia();
    if (!g || !this.b.personagem()) return null;
    const linhas = [
      { tela: 'equipamento' as const, chave: 'build.tab.gear', c: contagemDoEquipamento(g) },
      { tela: 'gemas' as const, chave: 'build.tab.gems', c: contagemDasGemas(g) },
      { tela: 'passivas' as const, chave: 'build.tab.passives', c: contagemDasPassivas(g) },
    ].flatMap((x) => (x.c && x.c.total > 0 ? [{ ...x, tem: x.c.tem, total: x.c.total, pct: Math.round((x.c.tem / x.c.total) * 100) }] : []));
    return { linhas, passos: g.proximosPassos.length, fracas: g.veredito.pontosFracos.length > 0 };
  });
}
