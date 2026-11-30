import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { contagemDoEspaco, type EspacoDoEquipamento } from '../../core/build/acompanhamento/equipamento';
import { arteDoItem } from '../../core/build/itens/arte';
import { TPipe } from '../../core/i18n/i18n';
import { BuildService } from './build.service';
import { ArteComponent, IconeDoItemComponent, MarcaComponent, raridade, tituloDoItem } from './item-do-jogo.component';

/** Onde cada lugar fica no boneco do inventário (grid-area: linha / coluna / linha final / coluna final). */
const LUGAR_NO_BONECO: Record<string, string> = {
  'Weapon 1': '1 / 1 / 5 / 3',
  Helmet: '1 / 4 / 3 / 6',
  Amulet: '2 / 6 / 3 / 7',
  'Weapon 2': '1 / 7 / 5 / 9',
  'Body Armour': '3 / 4 / 6 / 6',
  'Ring 1': '4 / 3 / 5 / 4',
  'Ring 2': '4 / 6 / 5 / 7',
  Gloves: '5 / 1 / 7 / 3',
  Belt: '6 / 4 / 7 / 6',
  Boots: '5 / 7 / 7 / 9',
  'Flask 1': '7 / 3 / 9 / 4',
  'Charm 1': '7 / 4 / 8 / 5',
  'Charm 2': '7 / 5 / 8 / 6',
  'Charm 3': '8 / 4 / 9 / 6',
  'Flask 2': '7 / 6 / 9 / 7',
};

type Estado = 'completo' | 'incompleto' | 'neutro';

function estadoDoEspaco(e: EspacoDoEquipamento): Estado {
  const { tem, total } = contagemDoEspaco(e);
  if (total === 0) return 'neutro';
  return tem === total ? 'completo' : 'incompleto';
}

/** Só os números da linha do seu item: "+41 to maximum Life" vira "+41". */
function valorDoMod(linha: string): string {
  const numeros = linha.match(/[+-]?\d+(\.\d+)?%?/g);
  return numeros ? numeros.join(' / ') : '✓';
}

/** Equipamento: boneco do inventário com cada lugar marcado, e os mods da build no lugar escolhido. */
@Component({
  selector: 'app-build-equipamento',
  imports: [TPipe, ArteComponent, IconeDoItemComponent, MarcaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './equipamento.component.html',
  styleUrl: './telas.scss',
})
export class EquipamentoComponent {
  protected b = inject(BuildService);
  readonly equipamento = input.required<EspacoDoEquipamento[]>();
  readonly escolhido = input<string | null>(null);
  readonly escolher = output<string>();

  protected readonly espacos = computed(() =>
    this.equipamento()
      .filter((e) => LUGAR_NO_BONECO[e.slot])
      .map((e) => {
        const item = e.daBuild ?? e.seu;
        const c = contagemDoEspaco(e);
        return { e, lugar: LUGAR_NO_BONECO[e.slot], arte: item ? arteDoItem(item) : null, nome: item?.nome ?? '', estado: estadoDoEspaco(e), ...c };
      }),
  );

  /** Sem escolha, abre no primeiro lugar em que falta algo. */
  protected readonly atual = computed(() => {
    const lista = this.espacos();
    return lista.find((x) => x.e.slot === this.escolhido()) ?? lista.find((x) => x.estado === 'incompleto') ?? lista[0] ?? null;
  });

  protected readonly detalhe = computed(() => {
    const a = this.atual();
    if (!a) return null;
    const item = a.e.daBuild ?? a.e.seu;
    if (!item) return null;
    const r = raridade(item);
    return {
      item,
      titulo: tituloDoItem(item),
      raridade: r,
      base: item.base && r !== 'normal' && item.base !== tituloDoItem(item) ? item.base : null,
      daBuild: !!a.e.daBuild,
      unico: a.e.unico,
      mods: a.e.mods.map((m) => ({ ...m, valor: m.seu ? valorDoMod(m.seu) : null })),
      seu: a.e.seu,
      seuTitulo: a.e.seu ? tituloDoItem(a.e.seu) : null,
      seuRaridade: a.e.seu ? raridade(a.e.seu) : null,
    };
  });
}
