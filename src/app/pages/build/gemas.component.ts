import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { GrupoDaBuild } from '../../core/build/acompanhamento/comparacao';
import { TPipe } from '../../core/i18n/i18n';
import { IconeDaGemaComponent, MarcaComponent } from './item-do-jogo.component';

/** Gemas: cada skill da build (a principal primeiro) com os suportes ligados, marcando o que você tem. */
@Component({
  selector: 'app-build-gemas',
  imports: [TPipe, IconeDaGemaComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ordem().length === 0) {
      <section class="card painel"><p class="nota">{{ 'build.gems.empty' | t }}</p></section>
    } @else {
      <section class="card painel">
        <ul class="gemas">
          @for (g of ordem(); track $index) {
            <li [class.falta]="!g.skill.tem" [class.principal]="g.principal">
              <app-icone-gema [nome]="g.skill.nome" [tamanho]="44" />
              <div class="skill">
                <strong>{{ g.skill.nome }}</strong>
                <span class="nota">
                  {{ (g.principal ? 'build.gems.main' : 'build.gems.skill') | t }}@if (!g.skill.tem) {<span class="falta-txt">, {{ 'build.gems.notYet' | t }}</span>}
                </span>
              </div>
              @if (g.suportes.length) {
                <ul class="suportes">
                  @for (s of g.suportes; track $index) {
                    <li [class.tem]="s.tem">
                      <app-marca [tem]="s.tem" [tamanho]="15" />
                      {{ s.nome }}
                    </li>
                  }
                </ul>
              }
            </li>
          }
        </ul>
      </section>
    }
  `,
  styleUrl: './telas.scss',
})
export class GemasComponent {
  readonly gemas = input.required<GrupoDaBuild[]>();
  protected readonly ordem = computed(() => [...this.gemas().filter((g) => g.principal), ...this.gemas().filter((g) => !g.principal)]);
}
