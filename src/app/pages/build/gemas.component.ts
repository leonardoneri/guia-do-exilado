import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { GemasDoConjunto } from '../../core/build/build/resumo-do-conjunto';
import type { GemaExplicada } from '../../core/build/gemas/gemas';
import { TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { IconeDaGemaComponent, MarcaComponent } from './item-do-jogo.component';

type Grupo = GemasDoConjunto['grupos'][number];

/**
 * Gemas da etapa: cada skill da build (a principal primeiro, em destaque) com o que ela faz e os suportes
 * ligados nela. Com `suas` (as gemas que você tem), marca cada gema com tem/falta.
 */
@Component({
  selector: 'app-build-gemas',
  imports: [TPipe, IconeDaGemaComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (grupos().length === 0) {
      <section class="card painel"><p class="nota">{{ 'build.gems.empty' | t }}</p></section>
    } @else {
      <div class="grupos-gemas">
        @for (g of grupos(); track $index) {
          <section class="card painel grupo-gema" [class.principal]="g.principal">
            <div class="skill-topo">
              <app-icone-gema [nome]="g.skill.nomeIngles" [tamanho]="g.principal ? 56 : 44" />
              <div class="skill-nome">
                <span class="eyebrow">{{ papel(g) | t }}</span>
                <strong [class.falta-txt]="tem(g.skill) === false">{{ b.nomeDaGema(g.skill) }}</strong>
              </div>
              @if (tem(g.skill)) {
                <app-marca [tem]="true" [tamanho]="22" />
              } @else if (tem(g.skill) === false) {
                <span class="falta-chip">{{ 'build.gems.notYet' | t }}</span>
              }
            </div>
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
            @if (g.suportes.length) {
              <p class="set-group">{{ 'build.gems.linked' | t: { n: g.suportes.length } }}</p>
              <ul class="sup-lista">
                @for (s of g.suportes; track $index) {
                  <li [class.falta]="tem(s) === false">
                    <app-icone-gema [nome]="s.nomeIngles" [tamanho]="32" />
                    <div>
                      <span class="sup-nome">{{ b.nomeDaGema(s) }}</span>
                      @if (s.explicacao) {
                        <span class="sup-exp">{{ s.explicacao }}</span>
                      }
                    </div>
                    @if (tem(s) !== null) {
                      <app-marca [tem]="tem(s)!" [tamanho]="18" />
                    }
                  </li>
                }
              </ul>
            }
          </section>
        }
      </div>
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
