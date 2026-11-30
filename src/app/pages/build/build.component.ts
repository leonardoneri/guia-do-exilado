import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TPipe } from '../../core/i18n/i18n';
import { IconComponent } from '../../shared/icon.component';
import { BuildService, contagemDasGemas, contagemDasPassivas, contagemDoEquipamento, type Contagem } from './build.service';
import { EquipamentoComponent } from './equipamento.component';
import { FontesComponent } from './fontes.component';
import { GemasComponent } from './gemas.component';
import { MinhasBuildsComponent } from './minhas-builds.component';
import { PassivasComponent } from './passivas.component';
import { ResumoComponent, type Destino } from './resumo.component';

export type Aba = 'resumo' | 'equipamento' | 'gemas' | 'passivas' | 'builds' | 'fontes';
const ABAS: Aba[] = ['resumo', 'equipamento', 'gemas', 'passivas', 'builds', 'fontes'];
/** As abas que comparam o seu personagem com a build seguida. */
const DO_PERSONAGEM: Aba[] = ['resumo', 'equipamento', 'gemas', 'passivas'];
/** Sufixo das chaves de texto de cada aba (build.tab.*, build.sub.*). */
const CHAVE: Record<Aba, string> = { resumo: 'summary', equipamento: 'gear', gemas: 'gems', passivas: 'passives', builds: 'builds', fontes: 'sources' };

/**
 * Aba Build: lê o seu personagem da pasta de builds do Path of Building, compara com a build que você segue
 * e mostra o que falta. Menu lateral no mesmo padrão de Ferramentas. Abre numa aba com ?tab=gemas etc.
 */
@Component({
  selector: 'app-build',
  imports: [TPipe, IconComponent, ResumoComponent, EquipamentoComponent, GemasComponent, PassivasComponent, MinhasBuildsComponent, FontesComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build.component.html',
  styleUrl: './build.component.scss',
})
export class BuildComponent {
  protected b = inject(BuildService);

  protected readonly aba = signal<Aba>('resumo');
  protected readonly slot = signal<string | null>(null);

  protected readonly grupos: { titulo: string; abas: { id: Aba; icon: string; title: string }[] }[] = [
    {
      titulo: 'build.menu.character',
      abas: [
        { id: 'resumo', icon: 'target', title: 'build.tab.summary' },
        { id: 'equipamento', icon: 'shirt', title: 'build.tab.gear' },
        { id: 'gemas', icon: 'spark', title: 'build.tab.gems' },
        { id: 'passivas', icon: 'branch', title: 'build.tab.passives' },
      ],
    },
    {
      titulo: 'build.menu.app',
      abas: [
        { id: 'builds', icon: 'book', title: 'build.tab.builds' },
        { id: 'fontes', icon: 'database', title: 'build.tab.sources' },
      ],
    },
  ];

  protected readonly contagens = computed<Partial<Record<Aba, Contagem | null>>>(() => {
    const g = this.b.guia();
    if (!g) return {};
    return { equipamento: contagemDoEquipamento(g), gemas: contagemDasGemas(g), passivas: contagemDasPassivas(g) };
  });

  protected readonly chave = computed(() => CHAVE[this.aba()]);
  protected readonly doPersonagem = computed(() => DO_PERSONAGEM.includes(this.aba()));
  protected readonly seguida = computed(() => {
    const r = this.b.estado()?.referencia;
    return r?.tipo === 'pronta' ? r.build : null;
  });
  protected readonly personagem = computed(() => {
    const p = this.b.estado()?.personagem;
    return p?.tipo === 'pronto' ? p.personagem.conjunto : null;
  });
  protected readonly semEquipamento = computed(() => {
    const p = this.personagem();
    return !!p && p.itens.length === 0 && (this.aba() === 'resumo' || this.aba() === 'equipamento');
  });
  /** Nome, nível e onde o personagem está, para o cartão do topo do menu. */
  protected readonly cartao = computed(() => {
    const e = this.b.estado();
    const doPob = this.personagem();
    const s = e?.situacao;
    return {
      nome: s?.personagem?.nome ?? null,
      nivel: s?.personagem?.nivel ?? doPob?.nivel ?? null,
      fase: s?.fase ? this.b.nomeDaFase(s.fase) : null,
      area: s?.area?.nome ?? null,
      temLog: !!e?.clientTxt,
      temPersonagem: !!doPob,
    };
  });

  constructor() {
    this.b.iniciar();
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe((q) => {
        const tab = q.get('tab') as Aba | null;
        if (tab && ABAS.includes(tab)) this.aba.set(tab);
      });
  }

  protected irPara(destino: Destino | Aba): void {
    if (typeof destino === 'string') {
      this.aba.set(destino);
      return;
    }
    if (destino.tela === 'equipamento') this.slot.set(destino.slot);
    this.aba.set(destino.tela);
  }
}
