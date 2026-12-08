import React, { useState, useMemo, useEffect } from 'react';
import { Lock, RefreshCw, Copy, Check, Smartphone } from 'lucide-react';

const URL_VER_RESPALDO = 'https://www.barlosprimos.com/api/respaldo-ver';

const formatoPesos = (valor) =>
  `$${(parseFloat(valor) || 0).toLocaleString('es-AR')}`;

const obtenerMedioPago = (p) => {
  if (!p?.pagado || p.pagado === '0' || p.pagado === 0) return 'PENDIENTE';
  if (p.pagado === 'TRANSF') return '[TRANSF]';
  if (p.pagado === 'EFECTIVO' || p.pagado === 1 || p.pagado === '1') return 'EFECTIVO';
  return String(p.pagado).toUpperCase();
};

const esSinEntrega = (p) => {
  return !p?.statu || p.statu === '0' || p.statu === 0 || !String(p.statu).startsWith('ENTREGADO_');
};

const obtenerEstadoEntrega = (p) => {
  if (p?.statu === 'ENTREGADO_0') return 'MOSTRADOR';
  if (typeof p?.statu === 'string' && p.statu.startsWith('ENTREGADO_')) {
    return p.statu.replace('ENTREGADO_', '').trim() || 'ENTREGADO';
  }
  return 'PENDIENTE';
};

const ordenarPedidosAscendente = (lista = []) => {
  return [...lista].sort((a, b) => {
    const idA = parseInt(a?.id, 10);
    const idB = parseInt(b?.id, 10);
    if (!Number.isNaN(idA) && !Number.isNaN(idB) && idA !== idB) {
      return idA - idB;
    }
    return 0;
  });
};

const parsearDetalle = (detalleRaw) => {
  if (!detalleRaw) return [];
  if (Array.isArray(detalleRaw)) return detalleRaw;
  if (typeof detalleRaw !== 'string') return [];

  const limpio = detalleRaw.trim();
  if (!limpio) return [];

  try {
    const normalizado = limpio.includes('}{')
      ? `[${limpio.replace(/\}\s*\{/g, '},{')}]`
      : limpio.startsWith('[')
      ? limpio
      : `[${limpio}]`;
    const data = JSON.parse(normalizado);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
};

const contarProductosPedido = (p) => {
  const items = parsearDetalle(p.pedido ?? p.detalle);
  if (items.length > 0) {
    return items.reduce(
      (acc, item) => acc + Math.max(1, parseInt(item.cantidad, 10) || 1),
      0
    );
  }
  const cantCampo = parseInt(p.cantidad, 10);
  return !Number.isNaN(cantCampo) && cantCampo > 0 ? cantCampo : 1;
};

const obtenerTextoDetallePedido = (p) => {
  const items = parsearDetalle(p.pedido ?? p.detalle);
  if (items.length > 0) {
    return items
      .map((i) => `${i.cantidad || 1}x ${i.hidden_nombre || i.nombre || 'Ítem'}`)
      .join(', ');
  }
  if (typeof p.detalleTicket === 'string' && p.detalleTicket.trim() !== '') {
    return p.detalleTicket;
  }
  return typeof p.detalle === 'string' && p.detalle.trim() !== '' ? p.detalle : '-';
};

const parsearDatosRespaldo = (rawData) => {
  let actual = rawData;
  while (typeof actual === 'string') {
    try {
      actual = JSON.parse(actual);
    } catch {
      return null;
    }
  }
  return actual && typeof actual === 'object' ? actual : null;
};

const VistaRespaldoEmergencia = () => {
  const [clave, setClave] = useState('');
  const [claveAutorizada, setClaveAutorizada] = useState('');
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [comisionPorProd, setComisionPorProd] = useState(0);

  useEffect(() => {
    if (datos && datos.valorComisionBase !== undefined && datos.valorComisionBase !== null) {
      setComisionPorProd(parseFloat(datos.valorComisionBase) || 0);
    }
  }, [datos]);

  const consultarRespaldo = async (claveAUsar) => {
    if (!claveAUsar.trim()) {
      setError('Ingresá la clave de emergencia.');
      return;
    }

    setCargando(true);
    setError('');

    try {
      const resp = await fetch(URL_VER_RESPALDO, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clave: claveAUsar.trim() })
      });

      const json = await resp.json().catch(() => ({}));

      if (!resp.ok || !json.ok) {
        setError(json.error || 'No se pudo consultar el respaldo.');
        return;
      }

      setClaveAutorizada(claveAUsar.trim());
      setDatos(parsearDatosRespaldo(json.data));
    } catch {
      setError('Sin conexión para consultar el servidor.');
    } finally {
      setCargando(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    await consultarRespaldo(clave);
  };

  const handleCopiarTexto = async () => {
    const texto = datos?.textoPlano || '';
    if (!texto) return;

    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setError('No se pudo copiar automáticamente.');
    }
  };

  const pedidosOrdenados = useMemo(() => {
    const lista = Array.isArray(datos?.pedidos) ? datos.pedidos : [];
    return ordenarPedidosAscendente(lista);
  }, [datos]);

  const metricasCaja = useMemo(() => {
    const res = datos?.resumen;
    const totalVentas =
      res?.totalVentas ??
      pedidosOrdenados.reduce((acc, p) => acc + (parseFloat(p.importe) || 0), 0);

    const montoEfectivo =
      res?.montoEfectivo ??
      pedidosOrdenados
        .filter((p) => p.pagado === 'EFECTIVO' || p.pagado === 1 || p.pagado === '1')
        .reduce((acc, p) => acc + (parseFloat(p.importe) || 0), 0);

    const pedidosTransf = pedidosOrdenados.filter((p) => p.pagado === 'TRANSF');
    const montoTransf =
      res?.montoTransf ??
      pedidosTransf.reduce((acc, p) => acc + (parseFloat(p.importe) || 0), 0);

    const totalCaja = res?.totalCaja ?? montoEfectivo + montoTransf;
    const pendienteCobro = Math.max(0, totalVentas - totalCaja);

    return {
      montoEfectivo,
      montoTransf,
      cantTransf: pedidosTransf.length,
      totalCaja,
      totalVentas,
      pendienteCobro
    };
  }, [datos, pedidosOrdenados]);

  const repartidoresResumen = useMemo(() => {
    const comisionBase = parseFloat(comisionPorProd) || 0;
    const mapa = {};
    let viajesMostrador = 0;

    pedidosOrdenados.forEach((p) => {
      if (p.statu === 'ENTREGADO_0') {
        viajesMostrador += 1;
        return;
      }

      if (typeof p.statu === 'string' && p.statu.startsWith('ENTREGADO_')) {
        const nombre = p.statu.replace('ENTREGADO_', '').trim() || 'Sin nombre';
        const productos = contarProductosPedido(p);
        const extra = parseFloat(p.pago_repartidor) || 0;

        if (!mapa[nombre]) {
          mapa[nombre] = {
            repartidor: nombre,
            viajes: 0,
            productos: 0,
            extras: 0
          };
        }

        mapa[nombre].viajes += 1;
        mapa[nombre].productos += productos;
        mapa[nombre].extras += extra;
      }
    });

    const lista = Object.values(mapa).map((item) => ({
      ...item,
      totalPagar: item.productos * comisionBase + item.extras
    }));

    const totalViajes = lista.reduce((acc, r) => acc + r.viajes, 0);
    const totalProductos = lista.reduce((acc, r) => acc + r.productos, 0);
    const totalPagar = lista.reduce((acc, r) => acc + r.totalPagar, 0);

    return {
      lista,
      viajesMostrador,
      totalViajes,
      totalProductos,
      totalPagar,
      comisionBase
    };
  }, [pedidosOrdenados, comisionPorProd]);

  const borradosLista = useMemo(() => {
    return Array.isArray(datos?.borrados) ? datos.borrados : [];
  }, [datos]);

  const totalAnuladoBorrados = useMemo(() => {
    return borradosLista.reduce((acc, b) => acc + (parseFloat(b.importe) || 0), 0);
  }, [borradosLista]);

  if (!claveAutorizada) {
    return (
      <div className="min-h-screen bg-[#090a0d] text-white flex items-center justify-center p-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-sm bg-[#111318] border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
              <Lock size={18} />
            </div>
            <div>
              <h1 className="text-sm font-black uppercase tracking-wider">
                Bar Los Primos · Cierre Vivo
              </h1>
              <p className="text-[11px] text-gray-400">
                Respaldo de emergencia
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-400 mb-1">
              Clave de acceso
            </label>
            <input
              type="password"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              placeholder="Ingresá tu clave"
              className="w-full bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-orange-500"
            />
          </div>

          {error && (
            <p className="text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={cargando}
            className="w-full bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-colors cursor-pointer"
          >
            {cargando ? 'Consultando...' : 'Ver reporte en vivo'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090a0d] text-white p-3 sm:p-5 pb-12">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* ENCABEZADO ESTILO REPORTE */}
        <div className="bg-[#141414] border border-white/15 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-black uppercase tracking-wide">
              Bar Los Primos - Cierre de Caja
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-bold mt-0.5">
              <Smartphone size={13} />
              <span>
                Respaldo sync: {datos?.horaLocal || 'Sin datos'} · Pedidos:{' '}
                {pedidosOrdenados.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => consultarRespaldo(claveAutorizada)}
              disabled={cargando}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={14} className={cargando ? 'animate-spin' : ''} />
              Actualizar
            </button>
            {datos?.textoPlano && (
              <button
                type="button"
                onClick={handleCopiarTexto}
                className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer"
              >
                {copiado ? <Check size={14} /> : <Copy size={14} />}
                {copiado ? 'Copiado' : 'Copiar'}
              </button>
            )}
          </div>
        </div>

        {error && (
          <p className="text-xs font-bold text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        {/* TABLA SUPERIOR: EFECTIVO / TRANSFERENCIAS / TOTAL CAJA / VENTA-PENDIENTE */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="bg-[#111318] border border-white/15 rounded-xl p-3 text-center">
            <div className="text-[10px] font-black uppercase text-gray-400">Efectivo</div>
            <div className="text-sm font-black text-white mt-1">
              {formatoPesos(metricasCaja.montoEfectivo)}
            </div>
          </div>

          <div className="bg-[#111318] border border-white/15 rounded-xl p-3 text-center">
            <div className="text-[10px] font-black uppercase text-gray-400">Transferencias</div>
            <div className="text-sm font-black text-blue-400 mt-1">
              {formatoPesos(metricasCaja.montoTransf)} ({metricasCaja.cantTransf})
            </div>
          </div>

          <div className="bg-[#111318] border border-white/15 rounded-xl p-3 text-center">
            <div className="text-[10px] font-black uppercase text-gray-400">Total Caja</div>
            <div className="text-sm font-black text-emerald-400 mt-1">
              {formatoPesos(metricasCaja.totalCaja)}
            </div>
          </div>

          <div className="bg-[#111318] border border-white/15 rounded-xl p-3 text-center">
            <div className="text-[10px] font-black uppercase text-gray-400">Venta / Pendiente</div>
            <div className="text-sm font-black text-amber-300 mt-1">
              {formatoPesos(metricasCaja.totalVentas)} ({formatoPesos(metricasCaja.pendienteCobro)})
            </div>
          </div>
        </div>

        {/* 1. DETALLE DE PEDIDOS */}
        <section className="bg-[#111318] border border-white/15 rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-white/[0.04] border-b border-white/10 text-xs font-black uppercase tracking-wider">
            1. Detalle de pedidos
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-gray-400 bg-black/30">
                  <th className="p-2.5">Pedido / Cliente</th>
                  <th className="p-2.5">Detalle</th>
                  <th className="p-2.5">Entrega</th>
                  <th className="p-2.5 text-center">Pago</th>
                  <th className="p-2.5 text-right">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {pedidosOrdenados.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-gray-500">
                      Sin pedidos en el último respaldo.
                    </td>
                  </tr>
                ) : (
                  pedidosOrdenados.map((p, idx) => {
                    const sinEntrega = esSinEntrega(p);
                    const entrega = obtenerEstadoEntrega(p);
                    const pago = obtenerMedioPago(p);

                    return (
                      <tr
                        key={p.id ?? idx}
                        className={
                          sinEntrega
                            ? 'bg-amber-500/15 hover:bg-amber-500/20'
                            : 'hover:bg-white/[0.02]'
                        }
                      >
                        <td className="p-2.5 font-bold whitespace-nowrap">
                          #{p.id ?? 'S/N'} / {p.cliente || 'S/N'}
                        </td>
                        <td className="p-2.5 text-gray-200 min-w-[180px]">
                          {obtenerTextoDetallePedido(p)}
                        </td>
                        <td className="p-2.5 whitespace-nowrap">
                          {sinEntrega ? (
                            <span className="inline-block bg-amber-500 text-black font-black text-[10px] px-2 py-0.5 rounded-md uppercase tracking-wide">
                              PENDIENTE
                            </span>
                          ) : (
                            <span className="font-semibold text-gray-300">{entrega}</span>
                          )}
                        </td>
                        <td className="p-2.5 text-center font-black whitespace-nowrap">
                          {pago}
                        </td>
                        <td className="p-2.5 text-right font-black whitespace-nowrap">
                          {formatoPesos(p.importe)}
                        </td>
                      </tr>
                    );
                  })
                )}
                {pedidosOrdenados.length > 0 && (
                  <tr className="bg-white/[0.06] font-black">
                    <td className="p-2.5">TOTAL</td>
                    <td className="p-2.5 text-gray-300">
                      {pedidosOrdenados.length} pedidos ({metricasCaja.cantTransf} TRANSF)
                    </td>
                    <td className="p-2.5"></td>
                    <td className="p-2.5"></td>
                    <td className="p-2.5 text-right">
                      {formatoPesos(metricasCaja.totalVentas)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. REPARTIDORES */}
        <section className="bg-[#111318] border border-white/15 rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-white/[0.04] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-black uppercase tracking-wider">
            <span>2. Repartidores</span>
            <label className="flex items-center gap-2 text-[10px] text-gray-300 font-bold">
              <span>Comisión prod.:</span>
              <input
                type="number"
                min="0"
                value={comisionPorProd}
                onChange={(e) => setComisionPorProd(e.target.value)}
                className="w-24 bg-black/60 border border-white/20 rounded-lg px-2 py-1 text-xs text-white font-black outline-none focus:border-orange-500"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-gray-400 bg-black/30">
                  <th className="p-2.5">Repartidor</th>
                  <th className="p-2.5 text-center">Viajes</th>
                  <th className="p-2.5 text-center">Productos</th>
                  <th className="p-2.5 text-right">Total a pagar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {repartidoresResumen.lista.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-gray-500">
                      Sin repartos registrados.
                    </td>
                  </tr>
                ) : (
                  <>
                    {repartidoresResumen.lista.map((r) => (
                      <tr key={r.repartidor}>
                        <td className="p-2.5 font-bold uppercase">{r.repartidor}</td>
                        <td className="p-2.5 text-center">{r.viajes}</td>
                        <td className="p-2.5 text-center">{r.productos}</td>
                        <td className="p-2.5 text-right font-black text-emerald-400">
                          {formatoPesos(r.totalPagar)}
                        </td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 border-t border-white/10 text-xs font-bold text-gray-300">
            Pedidos retirados por mostrador: {repartidoresResumen.viajesMostrador}
          </div>
        </section>

        {/* 3. PEDIDOS BORRADOS */}
        <section className="bg-[#111318] border border-white/15 rounded-2xl overflow-hidden">
          <div className="px-4 py-2.5 bg-white/[0.04] border-b border-white/10 text-xs font-black uppercase tracking-wider">
            3. Pedidos borrados
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase text-gray-400 bg-black/30">
                  <th className="p-2.5">Pedido</th>
                  <th className="p-2.5">Cliente</th>
                  <th className="p-2.5">Detalle</th>
                  <th className="p-2.5">Motivo</th>
                  <th className="p-2.5 text-right">Importe</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {borradosLista.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-gray-500">
                      Sin pedidos borrados registrados.
                    </td>
                  </tr>
                ) : (
                  <>
                    {borradosLista.map((b, idx) => (
                      <tr key={b.uid ?? b.id ?? idx}>
                        <td className="p-2.5 font-bold">#{b.id ?? 'S/N'}</td>
                        <td className="p-2.5">{b.cliente || 'S/N'}</td>
                        <td className="p-2.5 text-gray-300">{b.detalle || '-'}</td>
                        <td className="p-2.5 text-gray-400">{b.motivo || 'Sin motivo'}</td>
                        <td className="p-2.5 text-right font-bold">
                          {formatoPesos(b.importe)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-white/[0.06] font-black">
                      <td className="p-2.5">TOTAL ANULADO</td>
                      <td className="p-2.5 text-gray-300" colSpan={3}>
                        {borradosLista.length} borrados
                      </td>
                      <td className="p-2.5 text-right">
                        {formatoPesos(totalAnuladoBorrados)}
                      </td>
                    </tr>
                  </>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default VistaRespaldoEmergencia;