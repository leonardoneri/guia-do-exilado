import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { ComparacaoDePassivas } from '../../core/build/acompanhamento/comparacao';
import { resumirArvore, type Arvore, type Passiva } from '../../core/build/arvore/arvore';
import { TPipe } from '../../core/i18n/i18n';
import { ArvoreComponent, carregarArvore } from './arvore.component';
import { MarcaComponent } from './item-do-jogo.component';

type Notavel = ComparacaoDePassivas['notaveis'][number];

/**
 * Passivas: a árvore da build como no PoB e, embaixo, os notáveis e keystones. Comparando, a árvore pinta onde
 * você está (o que já pegou igual à build, o que falta e o que pegou fora dela) e as listas levam até cada um.
 */
@Component({
  selector: 'app-build-passivas',
  imports: [TPipe, MarcaComponent, ArvoreComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card arvore-card">
      <div class="arvore-topo">
        <p class="arvore-pontos">
          @for (p of pontos(); track p.chave) {
            <span>
              {{ p.chave | t }}
              @if (comparando()) {
                <b [class.abaixo]="p.seus < p.daBuild">{{ 'build.ov.ofTotal' | t: { tem: p.seus, total: p.daBuild } }}</b>
              } @else {
                <b>{{ p.daBuild }}</b>
              }
            </span>
          }
        </p>
        <ul class="legenda-arvore">
          @if (comparando()) {
            <li><i class="tem"></i>{{ 'build.tree.state.tem' | t }} <b>{{ resumo()?.tem?.length ?? '' }}</b></li>
            <li><i class="falta"></i>{{ 'build.tree.state.falta' | t }} <b>{{ resumo()?.falta?.length ?? '' }}</b></li>
            <li><i class="fora"></i>{{ 'build.tree.state.fora' | t }} <b>{{ resumo()?.fora?.length ?? '' }}</b></li>
          } @else {
            <li><i class="tem"></i>{{ 'build.tree.state.build' | t }}</li>
          }
        </ul>
      </div>
      @if (nosDaBuild().length) {
        <app-arvore [daBuild]="nosDaBuild()" [seus]="comparando() ? seusNos() : null" [ascendencia]="ascendencia()" [foco]="foco()" />
        <p class="nota arvore-ajuda">{{ 'build.tree.help' | t }}</p>
      } @else {
        <p class="nota">{{ 'build.tree.noData' | t }}</p>
      }
    </section>

    @if (resumo(); as r) {
      <div class="arvore-listas">
        <section class="card painel">
          <h3 class="titulo">{{ 'build.tree.missingTitle' | t }}</h3>
          @if (r.falta.length === 0) {
            <p class="nota">{{ 'build.tree.missingNone' | t }}</p>
          } @else {
            <ul class="passivas-lista">
              @for (p of destaques(r.falta); track p.id) {
                <li>
                  <button type="button" (click)="focar(p)"><span class="losango" [class.keystone]="p.tipo === 2"></span>{{ p.nome }}</button>
                </li>
              }
            </ul>
            @if (pequenas(r.falta); as n) {
              <p class="nota">{{ 'build.tree.smallMore' | t: { n } }}</p>
            }
          }
        </section>
        <section class="card painel">
          <h3 class="titulo">{{ 'build.tree.wrongTitle' | t }}</h3>
          @if (r.fora.length === 0) {
            <p class="nota">{{ 'build.tree.wrongNone' | t }}</p>
          } @else {
            <p class="nota">{{ 'build.tree.wrongExp' | t }}</p>
            <ul class="passivas-lista fora">
              @for (p of destaques(r.fora); track p.id) {
                <li>
                  <button type="button" (click)="focar(p)"><span class="losango" [class.keystone]="p.tipo === 2"></span>{{ p.nome }}</button>
                </li>
              }
            </ul>
            @if (pequenas(r.fora); as n) {
              <p class="nota">{{ 'build.tree.smallMore' | t: { n } }}</p>
            }
          }
        </section>
      </div>
    } @else {
      <section class="card painel">
        <h3 class="titulo">{{ 'build.pass.title' | t }}</h3>
        @for (g of grupos(); track g.titulo) {
          @if (g.lista.length) {
            <p class="set-group">{{ g.titulo | t }}</p>
            <ul class="notaveis">
              @for (n of g.lista; track $index) {
                <li [class.falta]="comparar() && !n.tem">
                  @if (comparar()) {
                    <app-marca [tem]="n.tem" [tamanho]="18" />
                  } @else {
                    <span class="losango" [class.keystone]="n.keystone" aria-hidden="true"></span>
                  }
                  {{ n.nome }}
                </li>
              }
            </ul>
          }
        }
      </section>
    }
  `,
  styleUrl: './telas.scss',
})
export class PassivasComponent {
  readonly passivas = input.required<ComparacaoDePassivas>();
  /** false: só o que a build pega; true: marca o que você já pegou. */
  readonly comparar = input(false);
  /** Ids das passivas da build (da árvore do PoB). */
  readonly nosDaBuild = input<number[]>([]);
  /** Ids das suas passivas; null quando o cálculo do seu personagem não tem. */
  readonly seusNos = input<number[] | null>(null);
  readonly ascendencia = input<string | null>(null);

  private readonly arvore = signal<Arvore | null>(null);
  protected readonly foco = signal<{ id: number } | null>(null);

  constructor() {
    carregarArvore().then(
      (a) => this.arvore.set(a),
      () => undefined,
    );
  }

  /** A árvore só compara quando você pediu e as suas passivas foram lidas. */
  protected readonly comparando = computed(() => this.comparar() && this.seusNos() !== null);

  protected readonly pontos = computed(() => [
    { chave: 'build.pass.points', ...this.passivas().pontos },
    { chave: 'build.pass.asc', ...this.passivas().ascendencia },
  ]);

  /** Comparando: o que você tem, o que falta e o que está fora da build, pela árvore. */
  protected readonly resumo = computed(() => {
    const a = this.arvore();
    const seus = this.seusNos();
    if (!a || !seus || !this.comparando()) return null;
    return resumirArvore(a, new Set(this.nosDaBuild()), new Set(seus));
  });

  /** Keystones, notáveis e encaixes de joia; as pequenas viram só um número. */
  protected destaques(lista: Passiva[]): Passiva[] {
    return lista
      .filter((p) => p.tipo === 1 || p.tipo === 2 || p.tipo === 3)
      .sort((a, b) => b.tipo - a.tipo || a.nome.localeCompare(b.nome));
  }
  protected pequenas(lista: Passiva[]): number {
    return lista.filter((p) => p.tipo === 0).length;
  }

  protected focar(p: Passiva) {
    this.foco.set({ id: p.id });
  }

  protected readonly grupos = computed(() => {
    const n = this.passivas().notaveis;
    const ordem = (lista: Notavel[]) => (this.comparar() ? [...lista.filter((x) => !x.tem), ...lista.filter((x) => x.tem)] : lista);
    return [
      { titulo: 'build.pass.keystones', lista: ordem(n.filter((x) => x.keystone)) },
      { titulo: 'build.pass.asc', lista: ordem(n.filter((x) => x.ascendencia && !x.keystone)) },
      { titulo: 'build.pass.notables', lista: ordem(n.filter((x) => !x.ascendencia && !x.keystone)) },
    ];
  });
}
