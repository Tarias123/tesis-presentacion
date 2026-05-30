import { useState, useEffect, useContext } from 'react';
import { FaWarehouse, FaBoxOpen, FaExchangeAlt, FaBan, FaPlus, FaEdit, FaTrash } from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';

// Paleta de colores que se cicla para cualquier cantidad de almacenes
const COLOR_PALETTE = [
    { bg: 'bg-purple-50', border: 'border-purple-200', badge: 'bg-purple-100 text-purple-700' },
    { bg: 'bg-blue-50',   border: 'border-blue-200',   badge: 'bg-blue-100 text-blue-700'   },
    { bg: 'bg-red-50',    border: 'border-red-200',     badge: 'bg-red-100 text-red-600'     },
    { bg: 'bg-emerald-50',border: 'border-emerald-200', badge: 'bg-emerald-100 text-emerald-700'},
    { bg: 'bg-orange-50', border: 'border-orange-200',  badge: 'bg-orange-100 text-orange-700'},
    { bg: 'bg-cyan-50',   border: 'border-cyan-200',    badge: 'bg-cyan-100 text-cyan-700'   },
];

const getColors = (idx) => COLOR_PALETTE[idx % COLOR_PALETTE.length];

function Almacenes() {
    const { user } = useContext(AuthContext);
    const [almacenes,    setAlmacenes]    = useState([]);
    const [loading,      setLoading]      = useState(true);
    const [selected,     setSelected]     = useState(null);
    const [stockDetalle, setStockDetalle] = useState([]);
    const [loadingStock, setLoadingStock] = useState(false);

    // Modal crear/editar almacén
    const [almacenModal, setAlmacenModal] = useState({ open: false, editing: null });
    const [almacenForm,  setAlmacenForm]  = useState({ nombre: '', descripcion: '' });
    const [savingAlmacen, setSavingAlmacen] = useState(false);

    // Modal traslado
    const [trasladoModal,   setTrasladoModal]   = useState({ open: false, item: null });
    const [trasladoCantidad, setTrasladoCantidad] = useState('');
    const [trasladoDestino,  setTrasladoDestino]  = useState('');
    const [trasladando,      setTrasladando]      = useState(false);

    // Modal dar de baja
    const [bajaModal,    setBajaModal]    = useState({ open: false, item: null });
    const [bajaCantidad, setBajaCantidad] = useState('');
    const [dandoBaja,    setDandoBaja]    = useState(false);

    useEffect(() => { fetchAlmacenes(); }, []);

    const fetchAlmacenes = async () => {
        try {
            setLoading(true);
            const res = await api.get('/almacenes');
            setAlmacenes(res.data);
        } catch { /* silencioso */ }
        finally { setLoading(false); }
    };

    const handleSelectAlmacen = async (almacen) => {
        setSelected(almacen);
        setTrasladoModal({ open: false, item: null });
        setLoadingStock(true);
        try {
            const res = await api.get(`/almacenes/${almacen.id}/stock`);
            setStockDetalle(res.data);
        } catch { setStockDetalle([]); }
        finally { setLoadingStock(false); }
    };

    const refreshDetail = async () => {
        if (!selected) return;
        try {
            const [stockRes, almRes] = await Promise.all([
                api.get(`/almacenes/${selected.id}/stock`),
                api.get('/almacenes'),
            ]);
            setStockDetalle(stockRes.data);
            setAlmacenes(almRes.data);
        } catch { /* silencioso */ }
    };

    // ── CRUD Almacenes ──
    const openCrearAlmacen = () => {
        setAlmacenForm({ nombre: '', descripcion: '' });
        setAlmacenModal({ open: true, editing: null });
    };

    const openEditarAlmacen = (a, e) => {
        e.stopPropagation();
        setAlmacenForm({ nombre: a.nombre, descripcion: a.descripcion || '' });
        setAlmacenModal({ open: true, editing: a });
    };

    const handleSaveAlmacen = async () => {
        if (!almacenForm.nombre.trim()) {
            return Swal.fire('Atención', 'El nombre del almacén es obligatorio.', 'warning');
        }
        setSavingAlmacen(true);
        try {
            if (almacenModal.editing) {
                await api.patch(`/almacenes/${almacenModal.editing.id}`, almacenForm);
                Swal.fire({ icon: 'success', title: 'Almacén actualizado', timer: 1500, showConfirmButton: false });
            } else {
                await api.post('/almacenes', almacenForm);
                Swal.fire({ icon: 'success', title: 'Almacén creado', timer: 1500, showConfirmButton: false });
            }
            setAlmacenModal({ open: false, editing: null });
            fetchAlmacenes();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo guardar.', 'error');
        } finally { setSavingAlmacen(false); }
    };

    const handleEliminarAlmacen = async (a, e) => {
        e.stopPropagation();
        const confirm = await Swal.fire({
            title: `¿Eliminar "${a.nombre}"?`,
            text: 'Solo puedes eliminar almacenes sin stock. Esta acción no se puede deshacer.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonText: 'Cancelar',
            confirmButtonText: 'Eliminar',
        });
        if (!confirm.isConfirmed) return;
        try {
            await api.delete(`/almacenes/${a.id}`);
            Swal.fire({ icon: 'success', title: 'Almacén eliminado', timer: 1500, showConfirmButton: false });
            if (selected?.id === a.id) setSelected(null);
            fetchAlmacenes();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo eliminar.', 'error');
        }
    };

    // ── Dar de baja ──
    const openBaja = (item) => {
        const vencidosExiste = almacenes.some(a => a.nombre.toLowerCase().includes('vencido'));
        if (!vencidosExiste) {
            return Swal.fire({
                icon: 'error',
                title: 'Almacén no disponible',
                text: 'No existe un almacén de "Vencidos". Por favor créalo primero.',
            });
        }
        setBajaCantidad(String(item.cantidad));
        setBajaModal({ open: true, item });
    };

    const handleBaja = async () => {
        const cant = parseInt(bajaCantidad);
        if (!cant || cant <= 0) return Swal.fire('Atención', 'Ingresa una cantidad válida mayor a 0.', 'warning');
        if (cant > bajaModal.item.cantidad) return Swal.fire('Atención', `Solo hay ${bajaModal.item.cantidad} unidades disponibles.`, 'warning');

        const vencidos = almacenes.find(a => a.nombre.toLowerCase().includes('vencido'));
        setDandoBaja(true);
        try {
            await api.post('/almacenes/traslado', {
                producto_id: bajaModal.item.producto_id,
                origen_id:   selected.id,
                destino_id:  vencidos.id,
                cantidad:    cant,
                usuario_id:  user?.id || null,
            });
            Swal.fire({ icon: 'success', title: 'Producto dado de baja', text: `${cant} unidades movidas al almacén ${vencidos.nombre}.`, timer: 2200, showConfirmButton: false });
            setBajaModal({ open: false, item: null });
            await refreshDetail();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo dar de baja.', 'error');
        } finally { setDandoBaja(false); }
    };

    // ── Traslado ──
    const openTraslado = (item) => {
        const otros = almacenes.filter(a => a.id !== selected?.id);
        setTrasladoCantidad('');
        setTrasladoDestino(otros[0]?.id?.toString() || '');
        setTrasladoModal({ open: true, item });
    };

    const handleTraslado = async () => {
        const cant = parseInt(trasladoCantidad);
        if (!cant || cant <= 0) return Swal.fire('Atención', 'Ingresa una cantidad válida mayor a 0.', 'warning');
        if (!trasladoDestino)   return Swal.fire('Atención', 'Selecciona el almacén destino.', 'warning');
        setTrasladando(true);
        try {
            await api.post('/almacenes/traslado', {
                producto_id: trasladoModal.item.producto_id,
                origen_id:   selected.id,
                destino_id:  parseInt(trasladoDestino),
                cantidad:    cant,
                usuario_id:  user?.id || null,
            });
            const destNombre = almacenes.find(a => a.id === parseInt(trasladoDestino))?.nombre || 'destino';
            Swal.fire({ icon: 'success', title: '¡Traslado exitoso!', text: `${cant} unidades movidas al almacén ${destNombre}.`, timer: 2000, showConfirmButton: false });
            setTrasladoModal({ open: false, item: null });
            await refreshDetail();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo realizar el traslado.', 'error');
        } finally { setTrasladando(false); }
    };

    const otrosAlmacenes = selected ? almacenes.filter(a => a.id !== selected.id) : [];

    if (loading) return <div className="p-12 text-center text-gray-400">Cargando almacenes...</div>;

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaWarehouse className="text-purple-600" /> Almacenes
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">Gestión de almacenes y stock por ubicación</p>
                </div>
                <button onClick={openCrearAlmacen}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow text-sm">
                    <FaPlus size={13} /> Nuevo almacén
                </button>
            </div>

            {/* Cards de almacenes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                {almacenes.map((a, idx) => {
                    const colors  = getColors(idx);
                    const isActive = selected?.id === a.id;
                    return (
                        <div key={a.id} onClick={() => handleSelectAlmacen(a)}
                            className={`relative text-left p-5 rounded-2xl border-2 transition-all shadow-sm hover:shadow-md cursor-pointer ${colors.bg} ${isActive ? colors.border : 'border-transparent'}`}>
                            {/* Botones editar/eliminar */}
                            <div className="absolute top-3 right-3 flex gap-1" onClick={e => e.stopPropagation()}>
                                <button onClick={(e) => openEditarAlmacen(a, e)}
                                    className="w-7 h-7 rounded-lg bg-white/70 hover:bg-white flex items-center justify-center text-gray-500 hover:text-purple-600 transition-colors">
                                    <FaEdit size={11} />
                                </button>
                                <button onClick={(e) => handleEliminarAlmacen(a, e)}
                                    className="w-7 h-7 rounded-lg bg-white/70 hover:bg-white flex items-center justify-center text-gray-500 hover:text-red-500 transition-colors">
                                    <FaTrash size={11} />
                                </button>
                            </div>

                            <div className="flex items-center gap-3 mb-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors.badge}`}>
                                    <FaWarehouse size={18} />
                                </div>
                                <div>
                                    <p className="font-bold text-gray-800">{a.nombre}</p>
                                    {a.descripcion && <p className="text-xs text-gray-500">{a.descripcion}</p>}
                                </div>
                            </div>
                            <div className="mt-2">
                                <p className="text-2xl font-bold text-gray-800">{a.total_productos}</p>
                                <p className="text-xs text-gray-500">productos</p>
                            </div>
                            {isActive && (
                                <div className={`mt-3 text-xs font-semibold px-2 py-1 rounded-lg inline-block ${colors.badge}`}>
                                    Viendo detalle
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Tabla de stock */}
            {selected && (
                <div className="bg-white rounded-2xl shadow overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                        <h2 className="font-bold text-gray-800 flex items-center gap-2">
                            <FaBoxOpen className="text-purple-500" /> Stock — {selected.nombre}
                        </h2>
                        <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-sm">Cerrar</button>
                    </div>
                    {loadingStock ? (
                        <div className="p-8 text-center text-gray-400">Cargando stock...</div>
                    ) : stockDetalle.length === 0 ? (
                        <div className="p-8 text-center text-gray-400">
                            <FaBoxOpen size={32} className="mx-auto mb-2 text-gray-300" />
                            <p>Este almacén no tiene productos con stock.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 text-gray-600 text-left">
                                        <th className="px-4 py-3 font-semibold">Producto</th>
                                        <th className="px-4 py-3 font-semibold text-right">Precio venta</th>
                                        <th className="px-4 py-3 font-semibold text-right">Cantidad</th>
                                        <th className="px-4 py-3 font-semibold text-center">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {stockDetalle.map((s, i) => (
                                        <tr key={s.producto_id} className={`border-t border-gray-100 hover:bg-gray-50 ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    {s.imagen_url ? (
                                                        <img src={s.imagen_url} alt={s.producto_nombre} className="w-8 h-8 rounded-lg object-cover" />
                                                    ) : (
                                                        <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                                                            <FaBoxOpen size={12} className="text-purple-400" />
                                                        </div>
                                                    )}
                                                    <span className="font-medium text-gray-800">{s.producto_nombre}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right text-gray-600">
                                                {parseFloat(s.precio) > 0 ? `S/ ${parseFloat(s.precio).toFixed(2)}` : <span className="text-gray-300 text-xs">Sin precio</span>}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className={`px-2 py-1 rounded-lg font-semibold text-sm ${s.cantidad <= 0 ? 'bg-red-100 text-red-600' : s.cantidad <= 5 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                                                    {s.cantidad}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-center gap-2">
                                                    {otrosAlmacenes.length > 0 && (
                                                        <button onClick={() => openTraslado(s)}
                                                            className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg text-xs font-semibold transition-colors">
                                                            <FaExchangeAlt size={10} /> Trasladar
                                                        </button>
                                                    )}
                                                    {!selected.nombre.toLowerCase().includes('vencido') && (
                                                        <button onClick={() => openBaja(s)}
                                                            className="flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-500 hover:bg-red-100 rounded-lg text-xs font-semibold transition-colors">
                                                            <FaBan size={10} /> Dar de baja
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* Modal Crear/Editar almacén */}
            {almacenModal.open && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-800">
                                {almacenModal.editing ? 'Editar almacén' : 'Nuevo almacén'}
                            </h2>
                            <button onClick={() => setAlmacenModal({ open: false, editing: null })} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre <span className="text-red-500">*</span></label>
                                <input type="text" value={almacenForm.nombre}
                                    onChange={e => setAlmacenForm(f => ({ ...f, nombre: e.target.value }))}
                                    placeholder="Ej: Almacén Principal"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Descripción <span className="text-gray-400 text-xs">(opc.)</span></label>
                                <input type="text" value={almacenForm.descripcion}
                                    onChange={e => setAlmacenForm(f => ({ ...f, descripcion: e.target.value }))}
                                    placeholder="Ej: Productos para venta"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-400" />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button onClick={() => setAlmacenModal({ open: false, editing: null })}
                                    className="flex-1 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50">Cancelar</button>
                                <button onClick={handleSaveAlmacen} disabled={savingAlmacen}
                                    className="flex-1 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-semibold disabled:opacity-60">
                                    {savingAlmacen ? 'Guardando...' : almacenModal.editing ? 'Guardar' : 'Crear'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Dar de baja */}
            {bajaModal.open && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><FaBan className="text-red-500" /> Dar de baja</h2>
                            <button onClick={() => setBajaModal({ open: false, item: null })} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                                <p className="text-xs text-red-400 font-semibold uppercase tracking-wide mb-1">Producto</p>
                                <p className="font-bold text-gray-800">{bajaModal.item?.producto_nombre}</p>
                                <p className="text-xs text-gray-500 mt-1">Stock en <strong>{selected?.nombre}</strong>: {bajaModal.item?.cantidad} uds.</p>
                            </div>
                            <p className="text-sm text-gray-600">Las unidades se moverán al almacén <span className="font-semibold text-red-600">Vencidos</span>.</p>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad a dar de baja</label>
                                <input type="number" min="1" max={bajaModal.item?.cantidad} value={bajaCantidad}
                                    onChange={e => setBajaCantidad(e.target.value)}
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-300" autoFocus />
                                <p className="text-xs text-gray-400 mt-1">Máximo: {bajaModal.item?.cantidad} uds.</p>
                            </div>
                            <div className="flex gap-3">
                                <button onClick={() => setBajaModal({ open: false, item: null })}
                                    className="flex-1 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50">Cancelar</button>
                                <button onClick={handleBaja} disabled={dandoBaja}
                                    className="flex-1 py-2 bg-red-500 hover:bg-red-600 text-white rounded-xl font-semibold disabled:opacity-60 flex items-center justify-center gap-2">
                                    <FaBan size={12} /> {dandoBaja ? 'Moviendo...' : 'Confirmar baja'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Traslado */}
            {trasladoModal.open && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2"><FaExchangeAlt className="text-blue-500" /> Trasladar Stock</h2>
                            <button onClick={() => setTrasladoModal({ open: false, item: null })} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-gray-50 rounded-xl p-4 flex items-center gap-3">
                                <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                                    <FaBoxOpen size={14} className="text-blue-500" />
                                </div>
                                <div>
                                    <p className="font-bold text-gray-800 text-sm">{trasladoModal.item?.producto_nombre}</p>
                                    <p className="text-xs text-gray-500">Stock en <span className="font-semibold">{selected?.nombre}</span>: {trasladoModal.item?.cantidad} uds.</p>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Almacén destino</label>
                                <div className="space-y-2">
                                    {otrosAlmacenes.map((a, idx) => {
                                        const colors = getColors(almacenes.findIndex(x => x.id === a.id));
                                        const isSel  = trasladoDestino === String(a.id);
                                        return (
                                            <label key={a.id} className={`flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all ${isSel ? `${colors.border} ${colors.bg}` : 'border-gray-100 hover:border-gray-200 bg-white'}`}>
                                                <input type="radio" name="trasladoDestino" value={String(a.id)} checked={isSel}
                                                    onChange={e => setTrasladoDestino(e.target.value)} className="hidden" />
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${colors.badge}`}>
                                                    <FaWarehouse size={13} />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="font-semibold text-gray-800 text-sm">{a.nombre}</p>
                                                    {a.descripcion && <p className="text-xs text-gray-400">{a.descripcion}</p>}
                                                </div>
                                                {isSel && <div className="w-4 h-4 rounded-full bg-blue-500 flex-shrink-0" />}
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Cantidad a trasladar</label>
                                <div className="flex items-center gap-3">
                                    <input type="number" min="1" max={trasladoModal.item?.cantidad} value={trasladoCantidad}
                                        onChange={e => setTrasladoCantidad(e.target.value)} placeholder="0"
                                        className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-300 text-sm" autoFocus />
                                    <button type="button" onClick={() => setTrasladoCantidad(String(trasladoModal.item?.cantidad))}
                                        className="px-3 py-2.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors whitespace-nowrap">
                                        Todo ({trasladoModal.item?.cantidad})
                                    </button>
                                </div>
                            </div>
                            <div className="flex gap-3">
                                <button onClick={() => setTrasladoModal({ open: false, item: null })}
                                    className="flex-1 py-2.5 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 text-sm font-medium">Cancelar</button>
                                <button onClick={handleTraslado} disabled={trasladando}
                                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold disabled:opacity-60 flex items-center justify-center gap-2 text-sm">
                                    <FaExchangeAlt size={12} /> {trasladando ? 'Trasladando...' : 'Confirmar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Almacenes;
