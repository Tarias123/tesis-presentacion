import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaClipboardList, FaPlus, FaArrowUp, FaArrowDown, FaFilter, FaExternalLinkAlt, FaExchangeAlt, FaBan } from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';

const TIPO_LABELS = {
    entrada: { label: 'Entrada', cls: 'bg-green-100 text-green-700' },
    salida:  { label: 'Salida',  cls: 'bg-red-100 text-red-600'   },
};

const REF_LABELS = {
    compra:          'Compra',
    venta:           'Venta',
    venta_mostrador: 'Venta Prod.',
    manual:          'Manual',
    traslado:        'Traslado',
};

const REF_ROUTES = {
    compra:          '/compras',
    venta:           '/venta-mostrador',
    venta_mostrador: '/venta-mostrador',
};

// Etiqueta del costo según tipo de movimiento y referencia
const costoLabel = (m) => {
    if (m.tipo === 'entrada' && m.referencia_tipo === 'compra') return 'Costo compra';
    if (m.tipo === 'salida'  && ['venta','venta_mostrador'].includes(m.referencia_tipo)) return 'Precio vta.';
    return 'Costo unit.';
};

function Kardex() {
    const { user } = useContext(AuthContext);
    const navigate = useNavigate();

    const [todosMovimientos, setTodosMovimientos] = useState([]); // sin filtro fecha — para saldo
    const [loading,   setLoading]   = useState(true);
    const [productos, setProductos] = useState([]);
    const [almacenes, setAlmacenes] = useState([]);

    const [filtros, setFiltros] = useState({
        producto_id: '',
        almacen_id:  '',
        tipo:        '',
        startDate:   '',
        endDate:     '',
        search:      '',
    });

    // Modal movimiento manual
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({
        tipo: 'entrada', producto_id: '', almacen_id: '', cantidad: '', costo: '', notas: '',
    });
    const [saving, setSaving] = useState(false);

    // Modal trasladar
    const [trasladoModal, setTrasladoModal]     = useState({ open: false });
    const [trasladoCantidad, setTrasladoCantidad] = useState('');
    const [trasladoDestino, setTrasladoDestino]   = useState('');
    const [trasladando, setTrasladando]           = useState(false);

    // Modal dar de baja
    const [bajaModal, setBajaModal]   = useState({ open: false });
    const [bajaCantidad, setBajaCantidad] = useState('');
    const [dandoBaja, setDandoBaja]   = useState(false);

    useEffect(() => {
        fetchMetadata();
    }, []);

    // Cuando carga la metadata, setear primer producto por defecto
    const fetchMetadata = async () => {
        try {
            const [prodRes, almRes] = await Promise.all([
                api.get('/inventario'),
                api.get('/almacenes'),
            ]);
            const prods = prodRes.data || [];
            const alms  = almRes.data  || [];
            setProductos(prods);
            setAlmacenes(alms);

            // Seleccionar primer producto por defecto
            if (prods.length > 0) {
                const primerProd = prods[0].id;
                setFiltros(f => ({ ...f, producto_id: String(primerProd) }));
                fetchMovimientos({ producto_id: String(primerProd), almacen_id: '', tipo: '', startDate: '', endDate: '', search: '' });
            } else {
                fetchMovimientos();
            }
        } catch { /* silencioso */ }
    };

    // Siempre trae TODOS los movimientos del producto+almacén sin filtro de fecha
    // El filtro de fecha se aplica solo en display para no afectar el saldo
    const fetchMovimientos = async (overrideFiltros) => {
        const f = overrideFiltros || filtros;
        const params = {};
        if (f.producto_id) params.producto_id = f.producto_id;
        if (f.almacen_id)  params.almacen_id  = f.almacen_id;
        // NO enviamos tipo ni fechas al backend — filtramos localmente para mantener el saldo correcto

        try {
            setLoading(true);
            const res = await api.get('/kardex', { params });
            const raw = res.data || [];

            // Ordenar ASC para calcular saldo acumulado correctamente
            const sorted = [...raw].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
            let saldoAcum = 0;
            const withSaldo = sorted.map(m => {
                const cant = Math.abs(parseInt(m.cantidad));
                if (m.tipo === 'entrada') saldoAcum += cant;
                else                      saldoAcum -= cant;
                return { ...m, saldo: saldoAcum };
            });

            // Invertir para mostrar más reciente primero, pero el saldo ya está calculado
            setTodosMovimientos(withSaldo.reverse());
        } catch {
            Swal.fire('Error', 'No se pudieron cargar los movimientos.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleFiltroChange = (key, value) => {
        setFiltros(f => ({ ...f, [key]: value }));
    };

    const handleBuscar = () => fetchMovimientos();

    const handleLimpiar = () => {
        const limpios = {
            producto_id: productos.length > 0 ? String(productos[0].id) : '',
            almacen_id: '', tipo: '', startDate: '', endDate: '', search: '',
        };
        setFiltros(limpios);
        fetchMovimientos(limpios);
    };

    // Aplicar filtros de tipo, fecha y búsqueda LOCALMENTE (sin re-fetch, para preservar saldo)
    const displayed = todosMovimientos.filter(m => {
        if (filtros.tipo && m.tipo !== filtros.tipo) return false;
        if (filtros.startDate && filtros.endDate) {
            const fecha = new Date(m.fecha).toISOString().split('T')[0];
            if (fecha < filtros.startDate || fecha > filtros.endDate) return false;
        }
        if (filtros.search) {
            const t = filtros.search.toLowerCase();
            if (!m.producto_nombre?.toLowerCase().includes(t) &&
                !m.almacen_nombre?.toLowerCase().includes(t) &&
                !m.usuario_nombre?.toLowerCase().includes(t) &&
                !m.notas?.toLowerCase().includes(t)) return false;
        }
        return true;
    });

    // Saldo actual = último saldo del historial completo (sin filtros)
    const saldoActual = todosMovimientos.length > 0 ? todosMovimientos[0].saldo : 0;

    const openModal = () => {
        setFormData({ tipo: 'entrada', producto_id: filtros.producto_id || '', almacen_id: filtros.almacen_id || '', cantidad: '', costo: '', notas: '' });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.producto_id || !formData.almacen_id || !formData.cantidad) {
            return Swal.fire('Atención', 'Completa los campos requeridos.', 'warning');
        }
        setSaving(true);
        try {
            await api.post('/kardex', { ...formData, usuario_id: user?.id || null });
            Swal.fire({ icon: 'success', title: 'Movimiento registrado', timer: 1800, showConfirmButton: false });
            setIsModalOpen(false);
            fetchMovimientos();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo registrar.', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleTraslado = async () => {
        const cant = parseInt(trasladoCantidad);
        if (!cant || cant <= 0) return Swal.fire('Atención', 'Ingresa una cantidad válida.', 'warning');
        if (!trasladoDestino)   return Swal.fire('Atención', 'Selecciona el almacén destino.', 'warning');
        if (cant > saldoActual) return Swal.fire('Atención', `Stock insuficiente. Disponible: ${saldoActual}`, 'warning');
        setTrasladando(true);
        try {
            await api.post('/almacenes/traslado', {
                producto_id: filtros.producto_id,
                origen_id:   filtros.almacen_id,
                destino_id:  parseInt(trasladoDestino),
                cantidad:    cant,
                usuario_id:  user?.id || null,
            });
            const destNombre = almacenes.find(a => a.id === parseInt(trasladoDestino))?.nombre || 'destino';
            Swal.fire({ icon: 'success', title: '¡Traslado exitoso!', text: `${cant} unidades movidas al almacén ${destNombre}.`, timer: 2000, showConfirmButton: false });
            setTrasladoModal({ open: false });
            fetchMovimientos();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo trasladar.', 'error');
        } finally { setTrasladando(false); }
    };

    const handleBaja = async () => {
        const cant = parseInt(bajaCantidad);
        if (!cant || cant <= 0) return Swal.fire('Atención', 'Ingresa una cantidad válida.', 'warning');
        if (cant > saldoActual) return Swal.fire('Atención', `Stock insuficiente. Disponible: ${saldoActual}`, 'warning');
        const vencidos = almacenes.find(a => a.nombre.toLowerCase().includes('vencido'));
        if (!vencidos) return Swal.fire('Error', 'No existe un almacén de "Vencidos".', 'error');
        setDandoBaja(true);
        try {
            await api.post('/almacenes/traslado', {
                producto_id: filtros.producto_id,
                origen_id:   filtros.almacen_id,
                destino_id:  vencidos.id,
                cantidad:    cant,
                usuario_id:  user?.id || null,
            });
            Swal.fire({ icon: 'success', title: 'Producto dado de baja', text: `${cant} unidades movidas a ${vencidos.nombre}.`, timer: 2200, showConfirmButton: false });
            setBajaModal({ open: false });
            fetchMovimientos();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo dar de baja.', 'error');
        } finally { setDandoBaja(false); }
    };

    const fmtFecha = (d) => {
        const f = new Date(d);
        return {
            date: f.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }),
            time: f.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        };
    };

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaClipboardList className="text-purple-600" /> Kardex
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Registro de movimientos de inventario</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Trasladar y Dar de baja: solo cuando hay producto Y almacén seleccionados */}
                    {filtros.producto_id && filtros.almacen_id && (
                        <>
                            <button onClick={() => { setTrasladoDestino(''); setTrasladoCantidad(''); setTrasladoModal({ open: true }); }}
                                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow text-sm">
                                <FaExchangeAlt size={13} /> Trasladar
                            </button>
                            {!almacenes.find(a => a.id === parseInt(filtros.almacen_id))?.nombre.toLowerCase().includes('vencido') && (
                                <button onClick={() => { setBajaCantidad(''); setBajaModal({ open: true }); }}
                                    className="flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow text-sm">
                                    <FaBan size={13} /> Dar de baja
                                </button>
                            )}
                        </>
                    )}
                    <button onClick={openModal}
                        className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow">
                        <FaPlus /> Movimiento Manual
                    </button>
                </div>
            </div>

            {/* Filtros */}
            <div className="bg-white rounded-2xl shadow p-4 mb-4">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <FaFilter className="text-purple-400" size={13} />
                        <span className="text-sm font-semibold text-gray-700">Filtros</span>
                    </div>
                    {/* Movimientos + Saldo destacados a la derecha */}
                    <div className="flex items-center gap-2">
                        <div className="flex flex-col items-center px-4 py-1.5 rounded-xl bg-purple-50 border border-purple-100">
                            <span className="text-lg font-black text-purple-700 leading-tight">{displayed.length}</span>
                            <span className="text-[10px] font-semibold text-purple-400 uppercase tracking-wide">movimientos</span>
                        </div>
                        <div className={`flex flex-col items-center px-4 py-1.5 rounded-xl border ${saldoActual >= 0 ? 'bg-blue-50 border-blue-100' : 'bg-red-50 border-red-100'}`}>
                            <span className={`text-lg font-black leading-tight ${saldoActual >= 0 ? 'text-blue-700' : 'text-red-600'}`}>{saldoActual}</span>
                            <span className={`text-[10px] font-semibold uppercase tracking-wide ${saldoActual >= 0 ? 'text-blue-400' : 'text-red-400'}`}>saldo actual</span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {/* Producto */}
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Producto</label>
                        <select value={filtros.producto_id}
                            onChange={e => {
                                handleFiltroChange('producto_id', e.target.value);
                                fetchMovimientos({ ...filtros, producto_id: e.target.value });
                            }}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                            <option value="">Todos los productos</option>
                            {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                    </div>

                    {/* Almacén */}
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Almacén</label>
                        <select value={filtros.almacen_id}
                            onChange={e => {
                                handleFiltroChange('almacen_id', e.target.value);
                                fetchMovimientos({ ...filtros, almacen_id: e.target.value });
                            }}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                            <option value="">Todos los almacenes</option>
                            {almacenes.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                        </select>
                    </div>

                    {/* Tipo */}
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Tipo</label>
                        <select value={filtros.tipo}
                            onChange={e => handleFiltroChange('tipo', e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                            <option value="">Entrada y Salida</option>
                            <option value="entrada">Solo Entradas</option>
                            <option value="salida">Solo Salidas</option>
                        </select>
                    </div>

                    {/* Botones */}
                    <div className="flex items-end gap-2">
                        <button onClick={handleBuscar}
                            className="flex-1 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold transition-colors">
                            Aplicar
                        </button>
                        <button onClick={handleLimpiar}
                            className="px-3 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 text-sm transition-colors">
                            ✕
                        </button>
                    </div>
                </div>

                {/* Fechas — solo afectan qué filas se muestran, NO el saldo */}
                <div className="grid grid-cols-2 gap-3 mt-3">
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Desde (solo filtra vista)</label>
                        <input type="date" value={filtros.startDate}
                            onChange={e => handleFiltroChange('startDate', e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Hasta (solo filtra vista)</label>
                        <input type="date" value={filtros.endDate}
                            onChange={e => handleFiltroChange('endDate', e.target.value)}
                            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-400" />
                    </div>
                </div>
            </div>

            {/* Tabla */}
            <div className="bg-white rounded-2xl shadow overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center text-gray-400">Cargando movimientos...</div>
                ) : displayed.length === 0 ? (
                    <div className="p-12 text-center text-gray-400">
                        <FaClipboardList size={40} className="mx-auto mb-3 text-gray-300" />
                        <p>No hay movimientos para los filtros seleccionados.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-purple-50 text-purple-700 text-left">
                                    <th className="px-4 py-3 font-semibold">Fecha</th>
                                    <th className="px-4 py-3 font-semibold">Tipo</th>
                                    <th className="px-4 py-3 font-semibold">Producto</th>
                                    <th className="px-4 py-3 font-semibold">Almacén</th>
                                    <th className="px-4 py-3 font-semibold text-right">Cantidad</th>
                                    <th className="px-4 py-3 font-semibold text-right">Costo unit.</th>
                                    <th className="px-4 py-3 font-semibold text-right">Costo total</th>
                                    <th className="px-4 py-3 font-semibold text-right bg-blue-50 text-blue-700">Saldo</th>
                                    <th className="px-4 py-3 font-semibold">Referencia</th>
                                    <th className="px-4 py-3 font-semibold">Usuario</th>
                                    <th className="px-4 py-3 font-semibold">Notas</th>
                                </tr>
                            </thead>
                            <tbody>
                                {displayed.map((m, i) => {
                                    const tipo      = TIPO_LABELS[m.tipo] || { label: m.tipo, cls: 'bg-gray-100 text-gray-600' };
                                    const cant      = Math.abs(parseInt(m.cantidad));
                                    const costo     = parseFloat(m.costo) || 0;
                                    const costoTotal = cant * costo;
                                    const { date, time } = fmtFecha(m.fecha);

                                    return (
                                        <tr key={m.id} className={`border-t border-gray-100 hover:bg-gray-50 transition-colors ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                                                {date}
                                                <span className="block text-xs text-gray-400">{time}</span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1 w-fit ${tipo.cls}`}>
                                                    {m.tipo === 'entrada' ? <FaArrowDown size={10} /> : <FaArrowUp size={10} />}
                                                    {tipo.label}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-medium text-gray-800">{m.producto_nombre}</td>
                                            <td className="px-4 py-3 text-gray-600">{m.almacen_nombre}</td>
                                            <td className="px-4 py-3 text-right">
                                                <span className={`font-bold ${m.tipo === 'entrada' ? 'text-green-600' : 'text-red-500'}`}>
                                                    {m.tipo === 'entrada' ? '+' : '-'}{cant}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {costo > 0 ? (
                                                    <div>
                                                        <span className="text-gray-700">S/ {costo.toFixed(2)}</span>
                                                        <span className="block text-[10px] text-gray-400">{costoLabel(m)}</span>
                                                    </div>
                                                ) : <span className="text-gray-300">—</span>}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {costoTotal > 0
                                                    ? <span className="font-semibold text-gray-700">S/ {costoTotal.toFixed(2)}</span>
                                                    : <span className="text-gray-300">—</span>}
                                            </td>
                                            <td className="px-4 py-3 text-right bg-blue-50/30">
                                                <span className={`font-bold text-base ${m.saldo >= 0 ? 'text-blue-700' : 'text-red-600'}`}>
                                                    {m.saldo}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {REF_ROUTES[m.referencia_tipo] ? (
                                                    <button
                                                        onClick={() => navigate(`${REF_ROUTES[m.referencia_tipo]}?ref=${m.referencia_id}`)}
                                                        title={`Ir a ${REF_LABELS[m.referencia_tipo]} #${m.referencia_id}`}
                                                        className="bg-purple-50 text-purple-700 hover:bg-purple-100 px-2 py-0.5 rounded text-xs flex items-center gap-1 transition-colors">
                                                        {REF_LABELS[m.referencia_tipo]}
                                                        {m.referencia_id ? ` #${m.referencia_id}` : ''}
                                                        <FaExternalLinkAlt size={9} className="opacity-60" />
                                                    </button>
                                                ) : (
                                                    <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-xs">
                                                        {REF_LABELS[m.referencia_tipo] || m.referencia_tipo}
                                                        {m.referencia_id ? ` #${m.referencia_id}` : ''}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{m.usuario_nombre || <span className="text-gray-300">—</span>}</td>
                                            <td className="px-4 py-3 text-gray-500 text-xs max-w-[140px] truncate">{m.notas || <span className="text-gray-300">—</span>}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal Movimiento Manual */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <FaClipboardList className="text-purple-600" /> Movimiento Manual
                            </h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de movimiento</label>
                                <div className="flex gap-3">
                                    {['entrada', 'salida'].map(t => (
                                        <label key={t} className={`flex-1 flex items-center justify-center gap-2 p-3 border-2 rounded-xl cursor-pointer transition-all ${formData.tipo === t ? (t === 'entrada' ? 'border-green-400 bg-green-50 text-green-700' : 'border-red-400 bg-red-50 text-red-600') : 'border-gray-200 text-gray-500'}`}>
                                            <input type="radio" name="tipo" value={t} checked={formData.tipo === t} onChange={e => setFormData(f => ({ ...f, tipo: e.target.value }))} className="hidden" />
                                            {t === 'entrada' ? <FaArrowDown size={13} /> : <FaArrowUp size={13} />}
                                            <span className="font-semibold capitalize">{t}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Producto <span className="text-red-500">*</span></label>
                                <select value={formData.producto_id} onChange={e => setFormData(f => ({ ...f, producto_id: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" required>
                                    <option value="">— Selecciona un producto —</option>
                                    {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Almacén <span className="text-red-500">*</span></label>
                                <select value={formData.almacen_id} onChange={e => setFormData(f => ({ ...f, almacen_id: e.target.value }))}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" required>
                                    <option value="">— Selecciona un almacén —</option>
                                    {almacenes.map(a => <option key={a.id} value={a.id}>{a.nombre}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad <span className="text-red-500">*</span></label>
                                    <input type="number" min="1" value={formData.cantidad}
                                        onChange={e => setFormData(f => ({ ...f, cantidad: e.target.value }))}
                                        className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" required />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        {formData.tipo === 'entrada' ? 'Costo compra' : 'Precio vta.'} <span className="text-gray-400 text-xs">(opc.)</span>
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">S/</span>
                                        <input type="number" min="0" step="0.01" value={formData.costo}
                                            onChange={e => setFormData(f => ({ ...f, costo: e.target.value }))}
                                            placeholder="0.00"
                                            className="w-full border border-gray-200 rounded-xl pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                                    </div>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Notas <span className="text-gray-400 text-xs">(opc.)</span></label>
                                <textarea value={formData.notas} onChange={e => setFormData(f => ({ ...f, notas: e.target.value }))}
                                    placeholder="Ej: Ajuste de inventario, producto dañado..."
                                    rows={2}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400 resize-none text-sm" />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button type="button" onClick={() => setIsModalOpen(false)}
                                    className="flex-1 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 font-medium">Cancelar</button>
                                <button type="submit" disabled={saving}
                                    className="flex-1 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold disabled:opacity-60">
                                    {saving ? 'Guardando...' : 'Registrar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Kardex;
