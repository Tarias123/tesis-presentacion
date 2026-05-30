import { useState, useEffect, useContext, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    FaStore, FaPlus, FaShoppingBag, FaMoneyBillWave,
    FaSearch, FaFilter, FaTimes, FaPrint
} from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { ConfigContext } from '../context/ConfigContext';

function VentaMostrador() {
    const { user } = useContext(AuthContext);
    const { config } = useContext(ConfigContext);
    const [searchParams] = useSearchParams();

    const [productos, setProductos]     = useState([]);
    const [almacenes, setAlmacenes]     = useState([]);
    const [clientes, setClientes]       = useState([]);
    const [ventas, setVentas]           = useState([]);
    const [loading, setLoading]         = useState(true);
    const [saving, setSaving]           = useState(false);

    // Highlight por referencia desde Kardex
    const rowRefs       = useRef({});
    const [highlightedId, setHighlightedId] = useState(null);

    // Map producto_id → stock en el almacén seleccionado
    const [stockEnAlmacen, setStockEnAlmacen] = useState({});

    const [formData, setFormData] = useState({
        producto_id:     '',
        almacen_id:      '',
        cantidad:        1,
        precio_unitario: '',
        metodo_pago:     'efectivo',
        cliente_id:      '',
        notas:           '',
    });

    // Filtros historial
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate]   = useState('');
    const [endDate, setEndDate]       = useState('');

    useEffect(() => {
        Promise.all([
            api.get('/inventario'),
            api.get('/almacenes'),
            api.get('/clientes'),
        ]).then(([prodRes, almRes, cliRes]) => {
            setProductos(prodRes.data);
            setAlmacenes(almRes.data);
            setClientes(cliRes.data);
            // Seleccionar el primer almacén por defecto (Principal)
            if (almRes.data.length > 0) {
                const defaultId = String(almRes.data[0].id);
                setFormData(f => ({ ...f, almacen_id: defaultId }));
                fetchStockAlmacen(defaultId);
            }
        }).catch(err => console.error('[VentaMostrador] metadata:', err));

        fetchVentas();
    }, []);

    // Cuando llegamos desde Kardex con ?ref=ID, limpiar TODOS los filtros y recargar sin restricciones
    useEffect(() => {
        const refId = parseInt(searchParams.get('ref'));
        if (!refId) return;
        setSearchTerm('');
        setStartDate('');
        setEndDate('');
        fetchVentas('', ''); // Carga todos los registros para que la fila esté en el DOM
    }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

    // Una vez que ventas está cargado, hacer scroll + highlight a la fila referenciada
    useEffect(() => {
        const refId = parseInt(searchParams.get('ref'));
        if (!refId || ventas.length === 0) return;

        setHighlightedId(refId);

        setTimeout(() => {
            rowRefs.current[refId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 120);

        setTimeout(() => setHighlightedId(null), 3200);
    }, [ventas, searchParams]);

    const fetchStockAlmacen = async (almacenId) => {
        if (!almacenId) { setStockEnAlmacen({}); return; }
        try {
            const res = await api.get(`/almacenes/${almacenId}/stock`);
            const map = {};
            res.data.forEach(item => { map[item.producto_id] = parseInt(item.cantidad); });
            setStockEnAlmacen(map);
        } catch { /* silencioso */ }
    };

    const fetchVentas = async (sd = '', ed = '') => {
        try {
            setLoading(true);
            let url = '/venta-mostrador';
            if (sd && ed) url += `?startDate=${sd}&endDate=${ed}`;
            const res = await api.get(url);
            setVentas(res.data);
        } catch (err) {
            console.error('[VentaMostrador] ventas:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleProductChange = (e) => {
        const pid = e.target.value;
        const prod = productos.find(p => String(p.id) === pid);
        setFormData(f => ({
            ...f,
            producto_id:     pid,
            precio_unitario: prod ? String(prod.precio) : '',
        }));
    };

    const handleAlmacenChange = (e) => {
        const aid = e.target.value;
        setFormData(f => ({ ...f, almacen_id: aid }));
        fetchStockAlmacen(aid);
    };

    const handleChange = (key, value) => setFormData(f => ({ ...f, [key]: value }));

    // Stock disponible del producto seleccionado en el almacén seleccionado
    const stockDisponible = (formData.producto_id && formData.almacen_id)
        ? (stockEnAlmacen[parseInt(formData.producto_id)] ?? null)
        : null;

    const total = (formData.precio_unitario && formData.cantidad)
        ? (parseFloat(formData.precio_unitario || 0) * parseInt(formData.cantidad || 0)).toFixed(2)
        : '0.00';

    const fmtTicketDate = (d) => {
        const f = new Date(d);
        return `${String(f.getDate()).padStart(2,'0')}/${String(f.getMonth()+1).padStart(2,'0')}/${f.getFullYear()} ${String(f.getHours()).padStart(2,'0')}:${String(f.getMinutes()).padStart(2,'0')}`;
    };

    const generarTicketProductoHTML = ({ ticketCode, fechaStr, salonName, moneda,
        cliente, vendedor, producto, cantidad, precioUnitario, total, metodoPago }) =>
    `<!DOCTYPE html>
<html><head>
  <meta charset="UTF-8">
  <title>Ticket ${ticketCode}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;}
    @page{size:58mm auto;margin:1mm;}
    body{font-family:'Courier New',Courier,monospace;font-size:9pt;color:#000;background:#fff;width:56mm;padding:0 1mm;}
    .sep{border-top:1px dashed #000;margin:5px 0;}
    .salon{font-size:10pt;font-weight:bold;text-align:center;margin-bottom:1px;}
    .sub{font-size:8pt;text-align:center;margin-bottom:2px;}
    .field{margin:2px 0;font-size:9pt;}
    .ticket-val{font-weight:bold;}
    .estado-ok{text-align:center;font-size:9pt;margin:4px 0;}
    .footer{font-size:8pt;text-align:center;margin-top:5px;}
  </style>
</head><body>
  <div class="salon">${salonName}</div>
  <div class="sub">Venta de Producto</div>
  <div class="sep"></div>
  <div class="field">Ticket: <span class="ticket-val">${ticketCode}</span></div>
  <div class="field">Fecha: ${fechaStr}</div>
  <div class="sep"></div>
  <div class="field">Cliente: ${cliente}</div>
  <div class="field">Vendedor: ${vendedor}</div>
  <div class="sep"></div>
  <div class="field">Producto: ${producto}</div>
  <div class="field">Cantidad: ${cantidad}</div>
  <div class="field">P.Unit.: ${moneda}${parseFloat(precioUnitario).toFixed(2)}</div>
  <div class="sep"></div>
  <div class="field"><b>TOTAL: ${moneda}${parseFloat(total).toFixed(2)}</b></div>
  <div class="field">Pago: ${metodoPago}</div>
  <div class="sep"></div>
  <div class="estado-ok">*** PAGADO ***</div>
  <div class="sep"></div>
  <div class="footer">* Gracias por su compra *</div>
  <script>window.onload=function(){window.print();window.onafterprint=function(){window.close();};};</script>
</body></html>`;

    const abrirTicket = (data) => {
        const html = generarTicketProductoHTML(data);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        window.open(URL.createObjectURL(blob), '_blank', 'width=300,height=640');
    };

    // Reimprimir desde el historial (regenera ticket_code desde fecha + id)
    const imprimirDesdeHistorial = (v) => {
        const d = new Date(v.fecha);
        const datePart = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
        abrirTicket({
            ticketCode:    `VM-${datePart}-${v.id}`,
            fechaStr:      fmtTicketDate(d),
            salonName:     config?.nombre_negocio || 'Salón de Belleza',
            moneda:        config?.simbolo_moneda || 'S/',
            cliente:       v.cliente_nombre || 'Sin cliente',
            vendedor:      v.usuario_nombre || '—',
            producto:      v.producto_nombre,
            cantidad:      v.cantidad,
            precioUnitario: v.precio_unitario,
            total:         v.total,
            metodoPago:    v.metodo_pago,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.producto_id || !formData.almacen_id || !formData.cantidad || !formData.precio_unitario) {
            return Swal.fire('Atención', 'Completa los campos obligatorios.', 'warning');
        }
        if (parseInt(formData.cantidad) <= 0) {
            return Swal.fire('Atención', 'La cantidad debe ser mayor a 0.', 'warning');
        }
        if (stockDisponible !== null && parseInt(formData.cantidad) > stockDisponible) {
            return Swal.fire('Sin stock', `Stock insuficiente. Disponible: ${stockDisponible} uds.`, 'warning');
        }

        setSaving(true);
        try {
            const res = await api.post('/venta-mostrador', {
                ...formData,
                usuario_id: user?.id || null,
                cliente_id: formData.cliente_id || null,
            });

            const ventaId    = res.data.id;
            const ventaTotal = res.data.total;
            const d          = new Date();
            const datePart   = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
            const ticketCode = `VM-${datePart}-${ventaId}`;

            const prod = productos.find(p => String(p.id) === String(formData.producto_id));
            const cli  = clientes.find(c => String(c.id) === String(formData.cliente_id));

            // Guardar boleta
            try {
                await api.post('/boletas', {
                    ticket_code:      ticketCode,
                    cita_id:          null,       // null indica que es venta de producto (no cita)
                    pago_id:          ventaId,
                    cliente_nombre:   cli?.nombre || 'Sin cliente',
                    estilista_nombre: user?.nombre || null,
                    servicio_nombre:  `${prod?.nombre || '?'} x${formData.cantidad}`,
                    monto_pagado:     ventaTotal,
                    total_abonado:    ventaTotal,
                    total_servicio:   ventaTotal,
                    estado_pago:      'completada',
                    saldo_pendiente:  0,           // Siempre 0: las ventas de mostrador se cobran íntegras al momento
                    metodo_pago:      formData.metodo_pago,
                    tipo:             'producto',  // Distingue del tipo 'servicio' en la tabla boletas
                });
            } catch (boletaErr) {
                console.error('[VentaMostrador] Error guardando boleta:', boletaErr.response?.data || boletaErr.message);
                Swal.fire({
                    icon: 'warning',
                    title: 'Venta registrada',
                    text: 'La venta se guardó correctamente, pero no se pudo registrar la boleta. Puedes reimprimir el ticket desde el historial.',
                    confirmButtonColor: '#a42ca1',
                });
            }

            // Abrir ticket de impresión
            abrirTicket({
                ticketCode,
                fechaStr:      fmtTicketDate(d),
                salonName:     config?.nombre_negocio || 'Salón de Belleza',
                moneda:        config?.simbolo_moneda || 'S/',
                cliente:       cli?.nombre || 'Sin cliente',
                vendedor:      user?.nombre || '—',
                producto:      prod?.nombre || '?',
                cantidad:      parseInt(formData.cantidad),
                precioUnitario: parseFloat(formData.precio_unitario),
                total:         ventaTotal,
                metodoPago:    formData.metodo_pago,
            });

            Swal.fire({ icon: 'success', title: '¡Venta registrada!', text: 'El ticket se abrió para imprimir.', timer: 2000, showConfirmButton: false });

            // Reset form, mantener almacén
            const almacenId = formData.almacen_id;
            setFormData({
                producto_id: '', almacen_id: almacenId,
                cantidad: 1, precio_unitario: '',
                metodo_pago: 'efectivo', cliente_id: '', notas: '',
            });

            // Refrescar stock y ventas
            fetchStockAlmacen(almacenId);
            fetchVentas(startDate, endDate);
        } catch (err) {
            const msg = err.response?.data?.error
                || err.response?.data?.message
                || err.message
                || 'No se pudo registrar la venta.';
            Swal.fire('Error', msg, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleFiltrar = () => fetchVentas(startDate, endDate);
    const handleLimpiar = () => { setStartDate(''); setEndDate(''); fetchVentas('', ''); };

    const formatCurrency = (amount) =>
        (config?.simbolo_moneda || 'S/') + ' ' + parseFloat(amount || 0).toFixed(2);

    const formatDate = (d) => new Date(d).toLocaleDateString('es-PE', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });

    const getPaymentBadge = (method) => {
        const styles = {
            efectivo:      'bg-green-100 text-green-700',
            tarjeta:       'bg-blue-100 text-blue-700',
            transferencia: 'bg-purple-100 text-purple-700',
        };
        return (
            <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${styles[method] || 'bg-gray-100 text-gray-700'}`}>
                {method}
            </span>
        );
    };

    const today = new Date().toDateString();
    const ventasHoy    = ventas.filter(v => new Date(v.fecha).toDateString() === today);
    const totalHoy     = ventasHoy.reduce((s, v) => s + parseFloat(v.total), 0);
    const totalHistorial = ventas.reduce((s, v) => s + parseFloat(v.total), 0);

    const filteredVentas = ventas.filter(v =>
        v.producto_nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.cliente_nombre?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.usuario_nombre?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="h-full flex flex-col animation-fade-in">

            {/* ── Header ──────────────────────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 flex items-center">
                        <FaStore className="text-[#a42ca1] mr-3" /> Venta Mostrador
                    </h1>
                    <p className="text-gray-500 mt-1">Vende productos físicos directamente, sin necesidad de una cita.</p>
                </div>
            </div>

            {/* ── KPI cards ────────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
                        <FaShoppingBag className="text-purple-600" size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Ventas hoy</p>
                        <p className="text-2xl font-bold text-gray-800">{ventasHoy.length}</p>
                    </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
                        <FaMoneyBillWave className="text-green-600" size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Ingresos hoy</p>
                        <p className="text-2xl font-bold text-green-700">{formatCurrency(totalHoy)}</p>
                    </div>
                </div>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-pink-100 flex items-center justify-center flex-shrink-0">
                        <FaStore className="text-pink-600" size={20} />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-wide">Total histórico</p>
                        <p className="text-2xl font-bold text-gray-800">{formatCurrency(totalHistorial)}</p>
                    </div>
                </div>
            </div>

            {/* ── Form ────────────────────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6">
                <h2 className="text-base font-bold text-gray-800 mb-5 flex items-center gap-2">
                    <FaPlus className="text-[#a42ca1]" size={12} /> Nueva Venta
                </h2>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Producto + Almacén */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Producto <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.producto_id}
                                onChange={handleProductChange}
                                required
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                            >
                                <option value="">— Selecciona un producto —</option>
                                {productos.map(p => (
                                    <option key={p.id} value={p.id}>
                                        {p.nombre} — S/ {parseFloat(p.precio).toFixed(2)}
                                    </option>
                                ))}
                            </select>
                            {/* Indicador de stock en almacén seleccionado */}
                            {stockDisponible !== null && (
                                <p className={`text-xs mt-1 font-medium ${
                                    stockDisponible === 0 ? 'text-red-500'
                                    : stockDisponible <= 5 ? 'text-yellow-600'
                                    : 'text-green-600'
                                }`}>
                                    {stockDisponible === 0
                                        ? '⚠ Sin stock en este almacén'
                                        : `✓ Disponible en este almacén: ${stockDisponible} uds.`}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Almacén <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.almacen_id}
                                onChange={handleAlmacenChange}
                                required
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                            >
                                <option value="">— Selecciona un almacén —</option>
                                {almacenes.map(a => (
                                    <option key={a.id} value={a.id}>{a.nombre}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Cantidad + Precio + Total */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Cantidad <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="number"
                                min="1"
                                max={stockDisponible ?? undefined}
                                value={formData.cantidad}
                                onChange={e => handleChange('cantidad', e.target.value)}
                                required
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Precio unitario <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm select-none">S/</span>
                                <input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={formData.precio_unitario}
                                    onChange={e => handleChange('precio_unitario', e.target.value)}
                                    required
                                    placeholder="0.00"
                                    className="w-full border border-gray-200 rounded-xl pl-8 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Total</label>
                            <div className="w-full border border-gray-100 rounded-xl px-3 py-2.5 bg-gray-50 text-sm font-bold text-gray-800">
                                S/ {total}
                            </div>
                        </div>
                    </div>

                    {/* Cliente + Método de pago */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Cliente <span className="text-gray-400 text-xs">(opcional)</span>
                            </label>
                            <select
                                value={formData.cliente_id}
                                onChange={e => handleChange('cliente_id', e.target.value)}
                                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                            >
                                <option value="">— Sin cliente —</option>
                                {clientes.map(c => (
                                    <option key={c.id} value={c.id}>{c.nombre}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Método de pago <span className="text-red-500">*</span>
                            </label>
                            <div className="flex gap-2">
                                {['efectivo', 'tarjeta', 'transferencia'].map(m => (
                                    <label
                                        key={m}
                                        className={`flex-1 flex items-center justify-center py-2.5 border-2 rounded-xl cursor-pointer text-xs font-semibold capitalize transition-all
                                            ${formData.metodo_pago === m
                                                ? 'border-[#a42ca1] bg-[#a42ca1]/10 text-[#a42ca1]'
                                                : 'border-gray-200 text-gray-500 hover:border-gray-300'
                                            }`}
                                    >
                                        <input
                                            type="radio"
                                            name="metodo_pago"
                                            value={m}
                                            checked={formData.metodo_pago === m}
                                            onChange={e => handleChange('metodo_pago', e.target.value)}
                                            className="hidden"
                                        />
                                        {m}
                                    </label>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Notas */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Notas <span className="text-gray-400 text-xs">(opcional)</span>
                        </label>
                        <input
                            type="text"
                            value={formData.notas}
                            onChange={e => handleChange('notas', e.target.value)}
                            placeholder="Ej: cliente frecuente, descuento especial..."
                            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/30 focus:border-[#a42ca1]"
                        />
                    </div>

                    <div className="flex justify-end pt-1">
                        <button
                            type="submit"
                            disabled={saving || stockDisponible === 0}
                            className="px-8 py-3 rounded-xl text-white font-bold text-sm transition-all shadow-md hover:opacity-90 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{ background: 'linear-gradient(90deg, #a42ca1 0%, #651b75 100%)' }}
                        >
                            {saving ? 'Registrando...' : '💰 Registrar Venta'}
                        </button>
                    </div>
                </form>
            </div>

            {/* ── Historial de ventas ───────────────────────────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex-1 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-3 items-center justify-between">
                    <h2 className="text-base font-bold text-gray-700">Ventas Recientes</h2>
                    <div className="flex flex-wrap items-center gap-2">
                        {/* Búsqueda */}
                        <div className="relative">
                            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={12} />
                            <input
                                type="text"
                                placeholder="Buscar..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="pl-8 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20 focus:border-[#a42ca1] w-40"
                            />
                        </div>
                        {/* Filtro por fecha */}
                        <span className="text-sm text-gray-400 flex items-center gap-1"><FaFilter size={11} /></span>
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            className="px-2 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20"
                        />
                        <span className="text-gray-400 text-xs">—</span>
                        <input
                            type="date"
                            value={endDate}
                            min={startDate || undefined}
                            onChange={e => setEndDate(e.target.value)}
                            className="px-2 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20"
                        />
                        <button
                            onClick={handleFiltrar}
                            disabled={!startDate || !endDate}
                            className="px-3 py-2 rounded-lg text-xs font-semibold text-white disabled:opacity-40"
                            style={{ background: 'linear-gradient(90deg, #811e86 0%, #d82e88 100%)' }}
                        >
                            Filtrar
                        </button>
                        {(startDate || endDate) && (
                            <button
                                onClick={handleLimpiar}
                                className="px-2 py-2 rounded-lg text-xs text-gray-500 bg-gray-100 hover:bg-gray-200 flex items-center gap-1"
                            >
                                <FaTimes size={10} /> Limpiar
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-auto">
                    {loading ? (
                        <div className="flex justify-center items-center h-32">
                            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#a42ca1]"></div>
                        </div>
                    ) : filteredVentas.length === 0 ? (
                        <div className="p-12 text-center text-gray-400">
                            <FaStore size={42} className="mx-auto mb-3 text-gray-200" />
                            <p className="font-medium text-gray-500">No hay ventas mostrador registradas.</p>
                            <p className="text-sm mt-1">Usa el formulario de arriba para registrar tu primera venta.</p>
                        </div>
                    ) : (
                        <table className="min-w-full divide-y divide-gray-100 text-sm">
                            <thead className="bg-gray-50 sticky top-0 z-10">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">#</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Fecha</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Producto</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Almacén</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Cant.</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">P.Unit.</th>
                                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Total</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Método</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Cliente</th>
                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Vendedor</th>
                                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase">Ticket</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-100">
                                {filteredVentas.map(v => (
                                    <tr
                                        key={v.id}
                                        ref={el => rowRefs.current[v.id] = el}
                                        className={`transition-colors duration-700
                                            ${highlightedId === v.id
                                                ? 'bg-amber-50 border-l-4 border-l-amber-400 shadow-sm'
                                                : 'hover:bg-gray-50 border-t border-gray-100'
                                            }`}
                                    >
                                        <td className="px-4 py-3 text-gray-400 font-mono text-xs">#{v.id}</td>
                                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap text-xs">{formatDate(v.fecha)}</td>
                                        <td className="px-4 py-3 font-medium text-gray-800">{v.producto_nombre}</td>
                                        <td className="px-4 py-3 text-gray-500 text-xs">{v.almacen_nombre}</td>
                                        <td className="px-4 py-3 text-right text-gray-700 font-semibold">{v.cantidad}</td>
                                        <td className="px-4 py-3 text-right text-gray-500 text-xs">
                                            S/ {parseFloat(v.precio_unitario).toFixed(2)}
                                        </td>
                                        <td className="px-4 py-3 text-right font-bold text-gray-800">
                                            {formatCurrency(v.total)}
                                        </td>
                                        <td className="px-4 py-3">{getPaymentBadge(v.metodo_pago)}</td>
                                        <td className="px-4 py-3 text-gray-500">
                                            {v.cliente_nombre || <span className="text-gray-300 italic">—</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            {v.usuario_nombre
                                                ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">{v.usuario_nombre}</span>
                                                : <span className="text-gray-300 italic text-xs">—</span>
                                            }
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <button
                                                onClick={() => imprimirDesdeHistorial(v)}
                                                className="p-1.5 text-[#a42ca1] hover:bg-[#a42ca1]/10 rounded-full transition-colors"
                                                title="Reimprimir ticket"
                                            >
                                                <FaPrint size={13} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

export default VentaMostrador;
