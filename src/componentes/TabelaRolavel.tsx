import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Tabela larga com rolagem própria: cabeçalho, primeira coluna e linha de total ficam fixos,
 * e a barra lateral está sempre à vista. As setas só aparecem quando há o que rolar.
 */
export function TabelaRolavel({ children }: { children: ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [rolagem, setRolagem] = useState({ esquerda: false, direita: false });

  function medir() {
    const el = caixa.current;
    if (!el) return;
    const esquerda = el.scrollLeft > 1;
    const direita = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setRolagem((r) => (r.esquerda === esquerda && r.direita === direita ? r : { esquerda, direita }));
  }

  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    if (el.firstElementChild) observador.observe(el.firstElementChild);
    return () => observador.disconnect();
  }, []);

  const rolar = (sentido: 1 | -1) => {
    const el = caixa.current;
    el?.scrollBy({ left: sentido * el.clientWidth * 0.6, behavior: 'smooth' });
  };

  return (
    <div className="card p-2">
      {(rolagem.esquerda || rolagem.direita) && (
        <div className="mb-2 flex items-center justify-end gap-2">
          <span className="text-xs text-gray-500">Rolar para o lado</span>
          <button type="button" className="btn-secundario px-4 py-1 text-lg" onClick={() => rolar(-1)} disabled={!rolagem.esquerda} aria-label="Rolar para a esquerda">
            ←
          </button>
          <button type="button" className="btn-secundario px-4 py-1 text-lg" onClick={() => rolar(1)} disabled={!rolagem.direita} aria-label="Rolar para a direita">
            →
          </button>
        </div>
      )}
      <div ref={caixa} onScroll={medir} tabIndex={0} role="region" aria-label="Tabela com rolagem lateral" className="tabela-rolavel">
        {children}
      </div>
    </div>
  );
}
