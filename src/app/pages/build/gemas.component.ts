import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { GemasDoConjunto } from '../../core/build/build/resumo-do-conjunto';
import type { GemaExplicada } from '../../core/build/gemas/gemas';
import { TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { IconeDaGemaComponent, MarcaComponent } from './item-do-jogo.component';

type Grupo = GemasDoConjunto['grupos'][number];

/**
 * Gemas da etapa, como os links do jogo: a skill num encaixe maior e os suportes ligados abaixo dela por um fio,
 * cada um com o que faz. A skill principal vem primeiro, ocupando a largura toda. Com `suas` (as gemas que você
 * tem), marca cada gema com tem/falta.
 */
@Component({
  selector: 'app-build-gemas',
  imports: [TPipe, IconeDaGemaComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (grupos().length === 0) {
      <section class="card painel"><p class="nota">{{ 'build.gems.empty' | t }}</p></section>
    } @else {
      <section class="card links">
        @for (g of grupos(); track $index) {
          <article class="link" [class.principal]="g.principal">
            <div class="no skill" [class.falta]="tem(g.skill) === false">
              <span class="soquete grande"><app-icone-gema [nome]="g.skill.nomeIngles" [tamanho]="g.principal ? 46 : 38" /></span>
              <div class="txt">
                <span class="papel">{{ papel(g) | t }}</span>
                <h4>{{ b.nomeDaGema(g.skill) }}</h4>
                @if (g.skill.explicacao) {
                  <p class="exp">
                    @if (g.skill.descricaoOficial) {
                      <em>{{ 'build.open.officialDesc' | t }} </em>
                    }
                    {{ g.skill.explicacao }}
                  </p>
                }
                @if (g.skill.comoUsar) {
                  <p class="como-usar"><b>{{ 'build.open.howToUse' | t }}</b> {{ g.skill.comoUsar }}</p>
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
        }
      </section>
    }
  `,
  styleUrl: './telas.scss',
})
export class GemasComponent {
  protected b = inject(BuildService);
  readonly grupos = input.required<Grupo[]>();
  /** Nomes (minúsculos) das gemas que você tem; null = não comparar. */
  readonly suas = input<Set<string> | null>(null);

  protected tem(g: GemaExplicada): boolean | null {
    const suas = this.suas();
    return suas ? suas.has(g.nomeIngles.trim().toLowerCase()) : null;
  }

  protected papel(g: Grupo): string {
    return g.principal ? 'build.gems.main' : 'build.roleOne.' + g.skill.papel;
  }
}
