import { useMemo, useState } from 'react';
import { Diferenca, LinkCliente, SeloBalcao, SemDados, Seta, Titulo, Valor } from '../componentes/Comuns';
import { AvisosMes, Filtros } from '../componentes/Filtros';
import { Th, useOrdenacao } from '../componentes/Ordenacao';
import { TabelaRolavel } from '../componentes/TabelaRolavel';
import { usePainel } from '../estado/PainelContext';
import type { ClienteAnalise } from '../regras/analise';
import { reais } from '../utils/formato';
import { nomeMes, nomeMesCurto } from '../utils/meses';

interface Linha {
  c: ClienteAnalise;
  valores: number[];
  soma: number;
  ultimo: number;
  media: number | null;
  dif: number | null;
  difPct: number | null;
}

const VALORES = {
  nome: (l: Linha) => l.c.nome,
  ultimo: (l: Linha) => l.ultimo,
  soma: (l: Linha) => l.soma,
  media: (l: Linha) => l.media,
  dif: (l: Linha) => l.dif,
  difPct: (l: Linha) => l.difPct,
};

type Direcao = 'todos' | 'caiu' | 'subiu';

function CardTotal({ titulo, valor, detalhe }: { titulo: string; valor: number; detalhe: string }) {
  return (
    <div className="card-indicador px-4 py-3">
      <div className="rotulo">{titulo}</div>
      <div className="text-xl font-extrabold tabular-nums">
        <Diferenca valor={valor} />
      </div>
      <div className="mt-1 text-xs text-gray-500">{detalhe}</div>
    </div>
  );
}

export function Variacao() {
  const { analise, carregando } = usePainel();
  const [direcao, setDirecao] = useState<Direcao>('todos');
  const [somaAtiva, setSomaAtiva] = useState(false);
  const [minPct, setMinPct] = useState('');
  const [busca, setBusca] = useState('');

  const linhas = useMemo<Linha[]>(() => {
    if (!analise) return [];
    return analise.clientes
      .filter((c) => analise.meses.some((m) => c.porMes.has(m)))
      .map((c) => {
        const valores = analise.meses.map((m) => c.porMes.get(m)?.valorTotal ?? 0);
        const ultimo = valores.at(-1) ?? 0;
        const media = c.mediaAnteriores;
        const dif = media != null ? ultimo - media : null;
        const difPct = media != null && media > 0 ? (ultimo - media) / media : null;
        return { c, valores, soma: valores.reduce((s, v) => s + v, 0), ultimo, media, dif, difPct };
      });
  }, [analise]);

  // Busca e % valem também para os cards de total; a direção (caiu/subiu) só filtra a tabela.
  const semDirecao = useMemo(() => {
    const limite = Number(minPct.replace(',', '.')) / 100;
    const termo = busca.trim().toLowerCase();
    return linhas.filter((l) => {
      if (limite > 0 && !(l.difPct != null && Math.abs(l.difPct) > limite)) return false;
      if (termo && !l.c.nome.toLowerCase().includes(termo) && !l.c.codigo.includes(termo)) return false;
      return true;
    });
  }, [linhas, minPct, busca]);

  const subiram = useMemo(() => semDirecao.filter((l) => l.dif != null && l.dif > 0), [semDirecao]);
  const cairam = useMemo(() => semDirecao.filter((l) => l.dif != null && l.dif < 0), [semDirecao]);
  const filtradas = direcao === 'subiu' ? subiram : direcao === 'caiu' ? cairam : semDirecao;

  const { ordenada, ordem, alternar } = useOrdenacao(filtradas, VALORES, { campo: 'ultimo', desc: true });

  function mudarSoma(ativa: boolean) {
    setSomaAtiva(ativa);
    // Ordena pela soma ao entrar; ao sair, a coluna some e a ordem volta para o último mês.
    if (ativa && ordem.campo !== 'soma') alternar('soma');
    if (!ativa && ordem.campo === 'soma') alternar('ultimo');
  }

  if (carregando) return null;
  if (!analise) return <SemDados />;

  const { meses, mesRef } = analise;
  const totais = meses.map((_, i) => filtradas.reduce((s, l) => s + l.valores[i], 0));
  const totalSoma = totais.reduce((s, t) => s + t, 0);
  const totalUltimo = totais.at(-1) ?? 0;
  const totalMedia = filtradas.some((l) => l.media != null) ? filtradas.reduce((s, l) => s + (l.media ?? 0), 0) : null;
  const totalDif = totalMedia != null ? totalUltimo - totalMedia : null;
  const props = { ordem, alternar };
  const somaDif = (ls: Linha[]) => ls.reduce((s, l) => s + (l.dif ?? 0), 0);
  const temMedia = semDirecao.some((l) => l.media != null);

  return (
    <div>
      <Titulo titulo="Comprou mais ou menos" subtitulo={`Valor de cada cliente mês a mês, até ${nomeMes(mesRef)}. Embaixo de cada valor, a diferença para o mês anterior.`}>
        <Filtros soma={{ ativa: somaAtiva, mudar: mudarSoma }} />
      </Titulo>
      <AvisosMes />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="w-full sm:w-64">
          <span className="rotulo">Buscar cliente</span>
          <input className="campo w-full" placeholder="Nome ou código" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        <div>
          <span className="rotulo">Mostrar</span>
          <div className="flex overflow-hidden rounded-lg border border-gray-300 bg-white text-sm">
            {(
              [
                ['todos', 'Todos'],
                ['caiu', '▼ Só quem caiu'],
                ['subiu', '▲ Só quem subiu'],
              ] as [Direcao, string][]
            ).map(([id, nome]) => (
              <button
                key={id}
                onClick={() => setDirecao(id)}
                className={`px-3 py-2 font-semibold ${direcao === id ? 'bg-evaldo-azul text-white' : 'text-gray-600 hover:bg-evaldo-azul-claro'}`}
              >
                {nome}
              </button>
            ))}
          </div>
        </div>
        <label>
          <span className="rotulo">Variação maior que</span>
          <div className="flex items-center gap-1">
            <input className="campo w-20 text-right" inputMode="decimal" placeholder="0" value={minPct} onChange={(e) => setMinPct(e.target.value)} />
            <span className="text-sm font-semibold">%</span>
          </div>
        </label>
        <p className="w-full text-xs text-gray-500 lg:ml-auto lg:w-auto">
          Os filtros comparam {nomeMesCurto(mesRef)} com a média dos meses fechados anteriores.
        </p>
      </div>

      {meses.length < 2 && (
        <p className="mb-4 rounded-lg bg-evaldo-azul-claro px-4 py-3 text-sm text-evaldo-azul-escuro">
          ℹ Importe pelo menos dois meses para comparar a evolução dos clientes.
        </p>
      )}

      {somaAtiva && (
        <div className="card-indicador mb-4 px-4 py-3">
          <div className="rotulo">Soma de todos os meses</div>
          <div className="text-2xl font-extrabold tabular-nums text-evaldo-azul-escuro">
            <Valor valor={totalSoma} />
          </div>
          <div className="mt-1 text-xs text-gray-500">
            {filtradas.length} cliente(s), de {nomeMesCurto(meses[0])} a {nomeMesCurto(mesRef)}
          </div>
        </div>
      )}

      {temMedia && !somaAtiva && (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <CardTotal titulo="Total de quem comprou mais" valor={somaDif(subiram)} detalhe={`${subiram.length} cliente(s) acima da média`} />
          <CardTotal titulo="Total de quem comprou menos" valor={somaDif(cairam)} detalhe={`${cairam.length} cliente(s) abaixo da média`} />
          <CardTotal
            titulo="Resultado geral"
            valor={somaDif(semDirecao)}
            detalhe="Quem comprou mais e menos, somados"
          />
        </div>
      )}

      {ordenada.length === 0 ? (
        <p className="card px-4 py-8 text-center text-sm text-gray-500">Nenhum cliente com esse filtro.</p>
      ) : (
        <TabelaRolavel>
          <table className="tabela">
            <thead>
              <tr>
                <Th campo="nome" {...props}>Cliente</Th>
                {somaAtiva && <Th campo="soma" num {...props}>Soma dos meses</Th>}
                {meses.map((m) => (
                  <th key={m} className="text-right">
                    {nomeMesCurto(m)}
                    {analise.parciais.has(m) ? '*' : ''}
                  </th>
                ))}
                <Th campo="media" num {...props}>Média anteriores</Th>
                <Th campo="dif" num {...props}>Último x média</Th>
                <Th campo="difPct" num {...props}>%</Th>
              </tr>
            </thead>
            <tbody>
              {ordenada.map((l) => (
                <tr key={l.c.codigo}>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <LinkCliente codigo={l.c.codigo} nome={l.c.nome} />
                      {l.c.balcao && <SeloBalcao />}
                    </span>
                    <div className="text-xs text-gray-500">{l.c.codigo}</div>
                  </td>
                  {somaAtiva && (
                    <td className="num align-top font-bold">
                      <Valor valor={l.soma} />
                    </td>
                  )}
                  {l.valores.map((v, i) => (
                    <td key={meses[i]} className="num align-top">
                      <div className={i === meses.length - 1 ? 'font-bold' : ''}>{v === 0 && !l.c.porMes.has(meses[i]) ? <span className="text-gray-400">—</span> : <Valor valor={v} />}</div>
                      {i > 0 && (l.c.porMes.has(meses[i]) || l.c.porMes.has(meses[i - 1])) && (
                        <div className="text-xs">
                          <Diferenca valor={v - l.valores[i - 1]} />
                        </div>
                      )}
                    </td>
                  ))}
                  <td className="num">{l.media != null ? reais(l.media) : '—'}</td>
                  <td className="num font-semibold">
                    <Diferenca valor={l.dif} />
                  </td>
                  <td className="num">
                    <Seta variacao={l.difPct} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total da carteira ({filtradas.length})</td>
                {somaAtiva && <td className="num align-top">{reais(totalSoma)}</td>}
                {totais.map((t, i) => (
                  <td key={meses[i]} className="num align-top">
                    <div>{reais(t)}</div>
                    {i > 0 && (
                      <div className="text-xs">
                        <Diferenca valor={t - totais[i - 1]} />
                      </div>
                    )}
                  </td>
                ))}
                <td className="num">{totalMedia != null ? reais(totalMedia) : '—'}</td>
                <td className="num">
                  <Diferenca valor={totalDif} />
                </td>
                <td className="num">
                  <Seta variacao={totalMedia ? (totalUltimo - totalMedia) / totalMedia : null} />
                </td>
              </tr>
            </tfoot>
          </table>
        </TabelaRolavel>
      )}
    </div>
  );
}
