import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import type { ConjuntoDaBuild } from '../../core/build/build/importar-build';
import { fasesDoJogo, resistenciasNaFase } from '../../core/build/fases/fases';
import type { GemaExplicada } from '../../core/build/gemas/gemas';
import { I18n, TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { IconeDaGemaComponent, IconeDoItemComponent } from './item-do-jogo.component';

/** Minhas builds: importar, a lista das builds guardadas (seguir, atualizar, renomear, remover) e a build aberta. */
@Component({
  selector: 'app-build-minhas',
  imports: [TPipe, FormsModule, NgTemplateOutlet, IconeDaGemaComponent, IconeDoItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './minhas-builds.component.html',
  styleUrl: './telas.scss',
})
export class MinhasBuildsComponent {
  protected b = inject(BuildService);
  private i18n = inject(I18n);

  protected readonly entrada = signal('');
  protected readonly renomeando = signal<{ id: string; nome: string } | null>(null);
  protected readonly removendo = signal<string | null>(null);
  protected readonly selecionado = signal(0);
  protected readonly fases = fasesDoJogo;

  private data = computed(() => new Intl.DateTimeFormat(this.i18n.lang(), { dateStyle: 'short', timeStyle: 'short' }));
  private numero = computed(() => new Intl.NumberFormat(this.i18n.lang(), { maximumFractionDigits: 0 }));
  protected formatarData = (iso: string) => this.data().format(new Date(iso));
  protected formatarNumero = (n: number) => this.numero().format(n);

  protected readonly conjunto = computed<ConjuntoDaBuild | null>(() => this.b.aberta()?.conjuntos[this.selecionado()] ?? null);
  protected readonly resistencias = computed(() => {
    const c = this.conjunto();
    return c ? resistenciasNaFase(c.resistencias, c.fase) : null;
  });

  constructor() {
    this.b.iniciar();
    void this.b.recarregarLista();
    // Sem nada aberto, mostra a build que você segue (já calculada, não precisa do PoB de novo).
    const r = this.b.estado()?.referencia;
    if (!this.b.aberta() && r?.tipo === 'pronta') {
      this.b.aberta.set(r.build);
      this.abriuNova();
    }
  }

  protected async importar(): Promise<void> {
    if (await this.b.importar(this.entrada())) {
      this.entrada.set('');
      this.abriuNova();
    }
  }

  protected async abrir(id: string): Promise<void> {
    if (await this.b.abrir(id)) this.abriuNova();
  }

  protected async reimportar(id: string): Promise<void> {
    if (await this.b.reimportar(id)) this.abriuNova();
  }

  /** Abre no conjunto marcado como ativo no PoB. */
  private abriuNova(): void {
    const a = this.b.aberta();
    this.selecionado.set(Math.max(a?.conjuntos.findIndex((c) => c.ativo) ?? 0, 0));
  }

  protected salvarNome(): void {
    const r = this.renomeando();
    if (!r || !r.nome.trim()) return;
    void this.b.renomear(r.id, r.nome);
    this.renomeando.set(null);
  }

  protected remover(id: string): void {
    void this.b.remover(id);
    this.removendo.set(null);
  }

  /** Sempre "nome em português (nome em inglês)"; sem tradução oficial, só o nome em inglês. */
  protected nomeDaGema(g: GemaExplicada): string {
    return g.nomePt && this.i18n.lang() === 'pt-BR' ? `${g.nomePt} (${g.nomeIngles})` : g.nomeIngles;
  }
}
