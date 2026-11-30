import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import type { GuiaDoAcompanhamento, ProximoPasso } from '../../core/build/acompanhamento/comparacao';
import type { ItemEquipado, NumerosDoConjunto } from '../../core/build/motor-pob/motor-pob';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { IconeDaGemaComponent, IconeDoItemComponent, MarcaComponent } from './item-do-jogo.component';

export type Destino = { tela: 'equipamento'; slot: string } | { tela: 'gemas' };

type Passo = { texto: string; gema: string | null; item: ItemEquipado | null; destino: Destino | null };

/** Resumo: as defesas do personagem contra o mínimo da fase e a lista do que fazer em seguida. */
@Component({
  selector: 'app-build-resumo',
  imports: [TPipe, IconeDaGemaComponent, IconeDoItemComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumo.component.html',
  styleUrl: './telas.scss',
})
export class ResumoComponent {
  private i18n = inject(I18n);
  private b = inject(BuildService);
  readonly guia = input.required<GuiaDoAcompanhamento>();
  readonly personagem = input.required<NumerosDoConjunto>();
  readonly ir = output<Destino>();

  private numero = computed(() => new Intl.NumberFormat(this.i18n.lang(), { maximumFractionDigits: 0 }));
  protected readonly bem = computed(() => this.guia().veredito.pontosFracos.length === 0);
  protected readonly fase = computed(() => this.b.nomeDaFase(this.guia().fase.id));
  protected readonly dps = computed(() => this.numero().format(this.personagem().dps));

  protected readonly linhas = computed(() => {
    const { veredito } = this.guia();
    const p = this.personagem();
    const n = this.numero();
    const abaixo = (tem: number, meta: number | null) => meta !== null && tem < meta;
    const vida = p.vida + p.escudoDeEnergia;
    return [
      { nome: this.i18n.t('build.def.lifeEs'), voce: n.format(vida), meta: n.format(veredito.meta.vidaMaisEscudo), abaixo: abaixo(vida, veredito.meta.vidaMaisEscudo), el: '' },
      ...(['fogo', 'frio', 'raio'] as const).map((e) => ({
        nome: this.i18n.t('build.def.res', { el: this.i18n.t('build.el.' + e) }),
        voce: `${veredito.resistencias[e]}%`,
        meta: `${veredito.meta.resistenciaElemental}%`,
        abaixo: abaixo(veredito.resistencias[e], veredito.meta.resistenciaElemental),
        el: e,
      })),
      {
        nome: this.i18n.t('build.def.res', { el: this.i18n.t('build.el.caos') }),
        voce: `${veredito.resistencias.caos}%`,
        meta: veredito.meta.resistenciaCaos === null ? '—' : `${veredito.meta.resistenciaCaos}%`,
        abaixo: abaixo(veredito.resistencias.caos, veredito.meta.resistenciaCaos),
        el: 'caos',
      },
    ];
  });

  protected readonly passos = computed<Passo[]>(() => {
    const g = this.guia();
    const itens = g.conjuntoDaReferencia?.itens ?? [];
    return g.proximosPassos.map((p) => {
      const item =
        p.tipo === 'mod' ? (itens.find((i) => i.slot === p.slot) ?? null) : p.tipo === 'unico' ? (itens.find((i) => i.nome === p.nome) ?? null) : null;
      const gema = p.tipo === 'skill-principal' || p.tipo === 'suporte' || p.tipo === 'outra-skill' ? p.gema : null;
      return { texto: this.texto(p), gema, item, destino: this.destino(p, g, item) };
    });
  });

  private texto(p: ProximoPasso): string {
    const n = this.numero();
    switch (p.tipo) {
      case 'resistencia':
        return this.i18n.t('build.step.resistencia', { el: this.i18n.t('build.el.' + p.elemento), tem: p.tem, meta: p.meta });
      case 'vida':
        return this.i18n.t('build.step.vida', { tem: n.format(p.tem), meta: n.format(p.meta) });
      case 'skill-principal':
        return this.i18n.t('build.step.skill', { gema: p.gema });
      case 'suporte':
        return this.i18n.t('build.step.suporte', { gema: p.gema });
      case 'unico':
        return this.i18n.t('build.step.unico', { nome: p.nome });
      case 'mod':
        return this.i18n.t('build.step.mod', { slot: this.b.nomeDoSlot(p.slot), texto: p.texto });
      case 'outra-skill':
        return this.i18n.t('build.step.outra', { gema: p.gema });
    }
  }

  private destino(p: ProximoPasso, g: GuiaDoAcompanhamento, item: ItemEquipado | null): Destino | null {
    switch (p.tipo) {
      case 'skill-principal':
      case 'suporte':
      case 'outra-skill':
        return g.gemas ? { tela: 'gemas' } : null;
      case 'mod':
        return { tela: 'equipamento', slot: p.slot };
      case 'unico':
        return item ? { tela: 'equipamento', slot: item.slot } : null;
      default:
        return null;
    }
  }
}
