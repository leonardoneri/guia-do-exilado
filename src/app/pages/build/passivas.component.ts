import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ComparacaoDePassivas } from '../../core/build/acompanhamento/comparacao';
import { TPipe } from '../../core/i18n/i18n';
import { MarcaComponent } from './item-do-jogo.component';

type Notavel = ComparacaoDePassivas['notaveis'][number];

/** Passivas: pontos gastos contra os da build, e os notáveis e keystones (os que faltam primeiro). */
@Component({
  selector: 'app-build-passivas',
  imports: [TPipe, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pontos">
      @for (p of pontos(); track p.chave) {
        <section class="card numero" [class.abaixo]="p.seus < p.daBuild">
          <span class="eyebrow">{{ p.chave | t }}</span>
          <strong>{{ p.seus }}<small> / {{ p.daBuild }}</small></strong>
        </section>
      }
    </div>
    <section class="card painel">
      <h3 class="titulo">{{ 'build.pass.title' | t }}</h3>
      @for (g of grupos(); track g.titulo) {
        @if (g.lista.length) {
          <p class="set-group">{{ g.titulo | t }}</p>
          <ul class="notaveis">
            @for (n of g.lista; track $index) {
              <li [class.falta]="!n.tem">
                <app-marca [tem]="n.tem" [tamanho]="18" />
                {{ n.nome }}
              </li>
            }
          </ul>
        }
      }
      <p class="nota rodape">{{ 'build.pass.treeSoon' | t }}</p>
    </section>
  `,
  styleUrl: './telas.scss',
})
export class PassivasComponent {
  readonly passivas = input.required<ComparacaoDePassivas>();

  protected readonly pontos = computed(() => [
    { chave: 'build.pass.points', ...this.passivas().pontos },
    { chave: 'build.pass.asc', ...this.passivas().ascendencia },
  ]);

  protected readonly grupos = computed(() => {
    const n = this.passivas().notaveis;
    const ordem = (lista: Notavel[]) => [...lista.filter((x) => !x.tem), ...lista.filter((x) => x.tem)];
    return [
      { titulo: 'build.pass.keystones', lista: ordem(n.filter((x) => x.keystone)) },
      { titulo: 'build.pass.asc', lista: ordem(n.filter((x) => x.ascendencia && !x.keystone)) },
      { titulo: 'build.pass.notables', lista: ordem(n.filter((x) => !x.ascendencia && !x.keystone)) },
    ];
  });
}
