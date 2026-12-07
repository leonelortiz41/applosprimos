import React from 'react';
import { ShoppingBag, ChevronUp } from 'lucide-react';

const BarraCarritoFlotante = ({
  cantidadTotal,
  totalCarrito,
  tiendaAbierta,
  onAbrirCarrito,
  onAbrirCheckout,
  enviando = false
}) => {
  if (!tiendaAbierta || cantidadTotal <= 0) return null;

  const unidades = Math.max(0, Number(cantidadTotal) || 0);
  const totalFormateado = `$${Math.round(Number(totalCarrito) || 0).toLocaleString('es-AR')}`;

  return (
    <div className="anim-fade-up fixed bottom-0 inset-x-0 z-40 bg-gradient-to-t from-black via-[#111318]/95 to-[#111318]/90 backdrop-blur-md border-t border-white/10 px-3.5 sm:px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_32px_rgba(0,0,0,0.75)]">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onAbrirCarrito}
          aria-label={`Ver carrito con ${unidades} productos, total ${totalFormateado}`}
          className="group flex-1 flex items-center gap-3 bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-orange-500/40 rounded-2xl px-2.5 py-1.5 text-left min-w-0 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
        >
          <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/40 group-hover:bg-orange-600 group-hover:text-white text-orange-400 flex items-center justify-center font-black text-sm tabular-nums shrink-0 transition-colors">
            {unidades}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 group-hover:text-orange-300 flex items-center gap-1 transition-colors">
              <span>
                Ver {unidades === 1 ? 'ítem' : 'detalle'}
              </span>
              <ChevronUp
                size={13}
                className="text-orange-400 group-hover:-translate-y-0.5 transition-transform shrink-0"
              />
            </div>
            <div className="text-base sm:text-lg font-black text-white leading-tight tabular-nums truncate">
              {totalFormateado}
            </div>
          </div>
        </button>

        <button
          type="button"
          disabled={enviando}
          onClick={onAbrirCheckout}
          className="bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-amber-500 disabled:from-gray-800 disabled:to-gray-800 disabled:text-gray-500 text-white px-4 sm:px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 shrink-0 transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed shadow-lg shadow-orange-950/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          <ShoppingBag size={16} className="shrink-0" />
          <span>{enviando ? 'Enviando...' : 'Pedir ahora'}</span>
        </button>
      </div>
    </div>
  );
};

export default BarraCarritoFlotante;