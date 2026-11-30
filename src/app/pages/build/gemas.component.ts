import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { GemasDoConjunto } from '../../core/build/build/resumo-do-conjunto';
import type { GemaExplicada } from '../../core/build/gemas/gemas';
import { TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { IconeDaGemaComponent, MarcaComponent } from './item-do-jogo.component';

type Grupo = GemasDoConjunto['grupos'][number];

/**
 * Um link do jogo: a skill num encaixe maior e os suportes ligados abaixo dela por um fio, cada um com o que faz.
 * Com `suas` (as gemas que você tem), marca cada gema com tem/falta.
 */
@Component({
  selector: 'app-link-de-gemas',
  imports: [TPipe, IconeDaGemaComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = grupo();
    <article class="link" [class.principal]="g.principal">
    <div class="no skill" [class.falta]="tem(g.skill) === false">
      <span class="soquete grande"><app-icone-gema [nome]="g.skill.nomeIngles" [tamanho]="g.principal ? 46 : 38" /></span>
      <div class="txt">
        <h4>
          {{ b.nomeDaGema(g.skill) }}
          <small class="papel">{{ (g.principal ? 'build.gems.main' : 'build.roleOne.' + g.skill.papel) | t }}</small>
        </h4>
        @if (g.skill.explicacao) {
          <p class="exp">
            @if (g.skill.descricaoOficial) {
              <em>{{ 'build.open.officialDesc' | t }} </em>
            }
            {{ g.skill.explicacao }}
          </p>
        }
        @if (g.skill.comoUsar) {
          <p class="dica"><b>{{ 'build.open.howToUse' | t }}</b> {{ g.skill.comoUsar }}</p>
        }
      </div>
      @if (tem(g.skill) !== null) {
        <span class="estado" [class.ok]="tem(g.skill)">{{ (tem(g.skill) ? 'build.gems.have' : 'build.gems.notYet') | t }}</span>
      }
    </div>
    @for (s of g.suportes; track $index) {
      <div class="no sup" [class.falta]="tem(s) === false">
        <span class="soquete"><app-icone-gema [nome]="s.nomeIngles" [tamanho]="26" /></span>
        <div class="txt">
          <span class="sup-nome">{{ b.nomeDaGema(s) }}</span>
          @if (s.explicacao) {
            <span class="sup-exp" [title]="s.explicacao">{{ s.explicacao }}</span>
          }
        </div>
        @if (tem(s) !== null) {
          <app-marca [tem]="tem(s)!" [tamanho]="16" />
        }
      </div>
    }
    </article>
  `,
  styleUrl: './telas.scss',
  host: { '[class.inteiro]': 'grupo().principal' },
})
export class LinkDeGemasComponent {
  protected b = inject(BuildService);
  readonly grupo = input.required<Grupo>();
  /** Nomes (minúsculos) das gemas que você tem; null = não comparar. */
  readonly suas = input<Set<string> | null>(null);

  protected tem(g: GemaExplicada): boolean | null {
    const suas = this.suas();
    return suas ? suas.has(g.nomeIngles.trim().toLowerCase()) : null;
  }
}

/** Gemas da etapa: cada skill da build como um link do jogo, a principal primeiro, ocupando a largura toda. */
@Component({
  selector: 'app-build-gemas',
  imports: [TPipe, LinkDeGemasComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (grupos().length === 0) {
      <section class="card painel"><p class="nota">{{ 'build.gems.empty' | t }}</p></section>
    } @else {
      <section class="card links">
        @for (g of grupos(); track $index) {
          <app-link-de-gemas [grupo]="g" [suas]="suas()" />
        }
      </section>
    }
  `,
  styleUrl: './telas.scss',
})
export class GemasComponent {
  readonly grupos = input.required<Grupo[]>();
  readonly suas = input<Set<string> | null>(null);
}
