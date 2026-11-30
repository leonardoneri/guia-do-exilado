import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { BuildAberta } from '../../core/build/build/builds-salvas';
import type { ConjuntoDaBuild } from '../../core/build/build/importar-build';
import { resistenciasNaFase } from '../../core/build/fases/fases';
import type { TipoDeDano } from '../../core/build/motor-pob/motor-pob';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService, contagemDasGemas, contagemDasPassivas, contagemDoEquipamento } from './build.service';
import { LinkDeGemasComponent } from './gemas.component';

export type TelaDaBuild = 'passivas' | 'progresso';

const ORDEM_DOS_TIPOS: TipoDeDano[] = ['fisico', 'fogo', 'frio', 'raio', 'caos'];

/**
 * Visão geral da etapa, abaixo do equipamento: à esquerda, como jogar (frases curtas) e as skills com os suportes
 * ao lado; à direita, o perfil da etapa (tipo de dano, defesa, atributos). O que falta só aparece com
 * "Mostrar o que me falta".
 */
@Component({
  selector: 'app-build-visao',
  imports: [TPipe, LinkDeGemasComponent],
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
  /**
   * Como jogar, em poucas linhas: o que a skill principal faz, o cuidado para ela funcionar, as outras skills por
   * função e como a build aguenta o dano. Só com o que o app sabe da etapa (nada inventado).
   */
  protected readonly comoJogar = computed(() => {
    const c = this.conjunto();
    const grupos = c.gemas.grupos;
    const principal = grupos.find((g) => g.principal) ?? grupos[0];
    const linhas: { rotulo: string; texto: string }[] = [];
    if (principal) {
      const nome = this.b.nomeCurtoDaGema(principal.skill);
      linhas.push({ rotulo: 'build.play.main', texto: principal.skill.explicacao ? `${nome}: ${principal.skill.explicacao}` : nome });
      if (principal.skill.comoUsar) linhas.push({ rotulo: 'build.play.use', texto: principal.skill.comoUsar });
    }
    const porPapel = new Map<string, string[]>();
    for (const g of grupos) {
      if (g === principal) continue;
      const papel = this.i18n.t('build.roleOne.' + g.skill.papel).toLocaleLowerCase(this.i18n.lang());
      porPapel.set(papel, [...(porPapel.get(papel) ?? []), this.b.nomeCurtoDaGema(g.skill)]);
    }
    if (porPapel.size) {
      const texto = [...porPapel].map(([papel, nomes]) => `${nomes.join(', ')} (${papel})`).join('; ');
      linhas.push({ rotulo: 'build.play.with', texto });
    }
    const defesa = [this.i18n.t('build.ov.poolExp.' + c.defesa.reserva), this.i18n.t('build.ov.mitExp.' + c.defesa.mitigacao)];
    linhas.push({ rotulo: 'build.play.defense', texto: defesa.join(' ') });
    return linhas;
  });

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
