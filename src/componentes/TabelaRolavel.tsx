import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

/** Quanto o mouse precisa andar (px) para ser arraste, e não clique. */
const MINIMO_ARRASTE = 5;

/**
 * Tabela larga com rolagem própria: cabeçalho, primeira coluna e linha de total ficam fixos,
 * e a barra lateral está sempre à vista. Também rola clicando e puxando com o mouse. As setas só aparecem quando há o que rolar.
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

  const arraste = useRef<{ x: number; y: number; left: number; top: number; moveu: boolean } | null>(null);
  const ignorarClique = useRef(false);
  const [arrastando, setArrastando] = useState(false);

  // Só o mouse: no toque, o navegador já rola com o dedo.
  function iniciarArraste(e: PointerEvent<HTMLDivElement>) {
    ignorarClique.current = false;
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = e.currentTarget;
    const area = el.getBoundingClientRect();
    const naBarra = e.clientX - area.left >= el.clientWidth || e.clientY - area.top >= el.clientHeight;
    if (naBarra || el.scrollWidth <= el.clientWidth) return;
    arraste.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moveu: false };
  }

  function moverArraste(e: PointerEvent<HTMLDivElement>) {
    const a = arraste.current;
    if (!a) return;
    // Botão solto fora da tabela
    if (!(e.buttons & 1)) return terminarArraste();
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (!a.moveu) {
      if (Math.hypot(dx, dy) < MINIMO_ARRASTE) return;
      a.moveu = true;
      ignorarClique.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      window.getSelection()?.removeAllRanges();
      setArrastando(true);
    }
    e.currentTarget.scrollLeft = a.left - dx;
    e.currentTarget.scrollTop = a.top - dy;
  }

  function terminarArraste() {
    arraste.current = null;
    setArrastando(false);
  }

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
      <div
        ref={caixa}
        onScroll={medir}
        onPointerDown={iniciarArraste}
        onPointerMove={moverArraste}
        onPointerUp={terminarArraste}
        onPointerCancel={terminarArraste}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          // Soltar o mouse depois de puxar não abre o cliente nem reordena a coluna.
          if (!ignorarClique.current) return;
          ignorarClique.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
        tabIndex={0}
        role="region"
        aria-label="Tabela com rolagem lateral"
        className={`tabela-rolavel ${arrastando ? 'arrastando' : rolagem.esquerda || rolagem.direita ? 'cursor-grab' : ''}`}
      >
        {children}
      </div>
    </div>
  );
}
