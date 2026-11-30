import { Injectable, Injector, computed, effect, inject, signal, untracked } from '@angular/core';
import { listaDeIds, proximosPontos } from '../../core/build/arvore/arvore';
import { I18n } from '../../core/i18n/i18n';
import { ArvoreService } from './arvore.service';
import { BuildService } from './build.service';

/** Quanto tempo um aviso fica no HUD. */
const DURACAO_MS = 90_000;

export type AvisoDaBuild = { tipo: 'nivel' | 'etapa'; titulo: string; detalhe: string };

/**
 * Avisos da build seguida para o HUD, só com o que o log do jogo diz: subiu de nível (e para onde ir na
 * árvore) e a build trocou de etapa porque você chegou numa fase nova. Cada aviso some sozinho.
 */
@Injectable({ providedIn: 'root' })
export class AvisoDaBuildService {
  private b = inject(BuildService);
  private arvore = inject(ArvoreService);
  private i18n = inject(I18n);
  private injector = inject(Injector);

  readonly aviso = signal<AvisoDaBuild | null>(null);
  private relogio: ReturnType<typeof setTimeout> | null = null;
  private iniciado = false;

  /** Nível do personagem que está no jogo (pelo log). */
  private readonly nivel = computed(() => {
    const p = this.b.estado()?.situacao?.personagem;
    return p ? { nome: p.nome, nivel: p.nivel } : null;
  });
  /** A etapa que a fase do jogo pede, na build seguida. */
  private readonly etapaDoAto = computed(() => {
    const id = this.b.seguidaId();
    const e = this.b.etapa();
    return id && e ? { id, automatica: e.automatica } : null;
  });

  iniciar(): void {
    if (this.iniciado) return;
    this.iniciado = true;
    this.b.iniciar();
    // A árvore precisa estar pronta quando o nível subir.
    this.arvore.carregar();

    let anterior: { nome: string; nivel: number } | null = null;
    effect(
      () => {
        const agora = this.nivel();
        // Só avisa quando o mesmo personagem sobe (não ao abrir o app nem ao trocar de personagem).
        if (agora && anterior && agora.nome === anterior.nome && agora.nivel > anterior.nivel) {
          untracked(() => this.avisarNivel(agora.nivel));
        }
        anterior = agora;
      },
      { injector: this.injector },
    );

    let etapaAnterior: { id: string; automatica: number } | null = null;
    effect(
      () => {
        const agora = this.etapaDoAto();
        if (agora && etapaAnterior && agora.id === etapaAnterior.id && agora.automatica !== etapaAnterior.automatica) {
          untracked(() => this.avisarEtapa(agora.automatica));
        }
        etapaAnterior = agora;
      },
      { injector: this.injector },
    );
  }

  private mostrar(aviso: AvisoDaBuild) {
    this.aviso.set(aviso);
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = setTimeout(() => this.aviso.set(null), DURACAO_MS);
  }

  private avisarNivel(nivel: number) {
    const titulo = this.i18n.t('build.tip.level', { n: nivel });
    const seguida = this.b.conjuntoSeguido();
    const seus = this.b.personagem()?.passivas.nos;
    if (!seguida || seus === undefined) {
      this.mostrar({ tipo: 'nivel', titulo, detalhe: this.i18n.t('build.tip.levelOpen') });
      return;
    }
    const a = this.arvore.arvore();
    if (!a) {
      this.mostrar({ tipo: 'nivel', titulo, detalhe: this.i18n.t('build.tip.levelOpen') });
      return;
    }
    const proximos = proximosPontos(a, new Set(listaDeIds(seguida.passivas.nos)), new Set(listaDeIds(seus)));
    const primeiro = proximos[0];
    if (!primeiro) {
      this.mostrar({ tipo: 'nivel', titulo, detalhe: this.i18n.t('build.tip.levelDone') });
      return;
    }
    const ate = proximos.filter((x) => x.alvo.id === primeiro.alvo.id).length;
    this.mostrar({
      tipo: 'nivel',
      titulo,
      detalhe: this.i18n.t(ate === 1 ? 'build.tip.levelNextOne' : 'build.tip.levelNext', { alvo: this.arvore.nome(primeiro.alvo), n: ate }),
    });
  }

  private avisarEtapa(indice: number) {
    const s = this.b.seguida();
    const c = s?.conjuntos[indice];
    if (!s || !c) return;
    // Etapa escolhida à mão: o app não troca sozinho, então o aviso convida a trocar.
    const manual = this.b.etapa()?.manual ?? false;
    this.mostrar({
      tipo: 'etapa',
      titulo: this.i18n.t('build.tip.stage', { etapa: this.b.tituloDaEtapa(c, indice) }),
      detalhe: this.i18n.t(manual ? 'build.tip.stagePinned' : 'build.tip.stageSee'),
    });
  }
}
