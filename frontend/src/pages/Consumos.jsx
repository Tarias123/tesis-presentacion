import { useState, useEffect, useContext } from 'react';
import { FaFlask, FaBoxOpen, FaPlus, FaMinus } from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';

const ALMACEN_CONSUMOS_ID = 2;

function Consumos() {
    const { user } = useContext(AuthContext);
    const [stockItems, setStockItems] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modal movimiento
    const [movModal, setMovModal] = useState({ open: false, item: null, tipo: 'salida' });
    const [movCantidad, setMovCantidad] = useState('');
    const [movNotas, setMovNotas] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => { fetchStock(); }, []);

    const fetchStock = async () => {
        try {
            setLoading(true);
            const res = await api.get(`/almacenes/${ALMACEN_CONSUMOS_ID}/stock`);
            setStockItems(res.data);
        } catch {
            Swal.fire('Error', 'No se pudo cargar el inventario de consumos.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const openMov = (item, tipo) => {
        setMovCantidad('');
        setMovNotas('');
        setMovModal({ open: true, item, tipo });
    };

    const handleMovimiento = async () => {
        const cant = parseInt(movCantidad);
        if (!cant || cant <= 0) {
            return Swal.fire('Atención', 'Ingresa una cantidad válida mayor a 0.', 'warning');
        }
        setGuardando(true);
        try {
            await api.post('/kardex', {
                producto_id: movModal.item.producto_id,
                almacen_id: ALMACEN_CONSUMOS_ID,
                tipo: movModal.tipo,
                cantidad: cant,
                notas: movNotas || null,
                usuario_id: user?.id || null,
            });
            Swal.fire({
                icon: 'success',
                title: movModal.tipo === 'salida' ? '¡Consumo registrado!' : '¡Entrada registrada!',
                timer: 1500,
                showConfirmButton: false
            });
            setMovModal({ open: false, item: null, tipo: 'salida' });
            await fetchStock();
        } catch (err) {
            Swal.fire('Error', err.response?.data?.error || 'No se pudo registrar el movimiento.', 'error');
        } finally {
            setGuardando(false);
        }
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                    <FaFlask className="text-blue-600" /> Inventario de Consumos
                </h1>
                <p className="text-sm text-gray-500 mt-1">Productos e insumos usados en los servicios del salón</p>
            </div>

            <div className="bg-white rounded-2xl shadow overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-700">Stock actual — Almacén Consumos</h2>
                    <span className="text-xs text-gray-400">{stockItems.length} producto{stockItems.length !== 1 ? 's' : ''}</span>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-gray-400">Cargando...</div>
                ) : stockItems.length === 0 ? (
                    <div className="p-12 text-center text-gray-400">
                        <FaBoxOpen size={36} className="mx-auto mb-3 text-gray-300" />
                        <p>No hay productos en el almacén de consumos.</p>
                        <p className="text-xs mt-1">Ingresa una compra y almacénala en "Consumos" para que aparezca aquí.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-blue-50 text-blue-700 text-left">
                                    <th className="px-4 py-3 font-semibold">Producto</th>
                                    <th className="px-4 py-3 font-semibold text-right">Stock</th>
                                    <th className="px-4 py-3 font-semibold text-center">Movimiento</th>
                                </tr>
                            </thead>
                            <tbody>
                                {stockItems.map((s, i) => (
                                    <tr key={s.producto_id} className={`border-t border-gray-100 hover:bg-gray-50 ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                {s.imagen_url ? (
                                                    <img src={s.imagen_url} alt={s.producto_nombre} className="w-8 h-8 rounded-lg object-cover" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                                                        <FaBoxOpen size={12} className="text-blue-400" />
                                                    </div>
                                                )}
                                                <span className="font-medium text-gray-800">{s.producto_nombre}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <span className={`px-2 py-1 rounded-lg font-semibold text-sm ${s.cantidad <= 0 ? 'bg-red-100 text-red-600' : s.cantidad <= 5 ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
                                                {s.cantidad}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-center gap-2">
                                                <button
                                                    onClick={() => openMov(s, 'salida')}
                                                    className="flex items-center gap-1 px-3 py-1 bg-orange-100 text-orange-600 hover:bg-orange-200 rounded-lg text-xs font-semibold transition-colors"
                                                    title="Registrar consumo (salida)"
                                                >
                                                    <FaMinus size={9} /> Consumo
                                                </button>
                                                <button
                                                    onClick={() => openMov(s, 'entrada')}
                                                    className="flex items-center gap-1 px-3 py-1 bg-green-100 text-green-600 hover:bg-green-200 rounded-lg text-xs font-semibold transition-colors"
                                                    title="Registrar entrada"
                                                >
                                                    <FaPlus size={9} /> Entrada
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal movimiento */}
            {movModal.open && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                {movModal.tipo === 'salida'
                                    ? <><FaMinus className="text-orange-500" /> Registrar Consumo</>
                                    : <><FaPlus className="text-green-500" /> Registrar Entrada</>
                                }
                            </h2>
                            <button onClick={() => setMovModal({ open: false, item: null, tipo: 'salida' })} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
                        </div>
                        <div className="p-6 space-y-4">
                            <div className="bg-gray-50 rounded-xl p-3">
                                <p className="text-xs text-gray-500">Producto</p>
                                <p className="font-bold text-gray-800">{movModal.item?.producto_nombre}</p>
                                <p className="text-xs text-gray-500">Stock actual: <strong>{movModal.item?.cantidad}</strong></p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Cantidad {movModal.tipo === 'salida' ? 'consumida' : 'ingresada'} <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    value={movCantidad}
                                    onChange={e => setMovCantidad(e.target.value)}
                                    placeholder="0"
                                    autoFocus
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Notas <span className="text-gray-400 text-xs">(opcional)</span></label>
                                <input
                                    type="text"
                                    value={movNotas}
                                    onChange={e => setMovNotas(e.target.value)}
                                    placeholder="Ej: Usado en servicio de coloración"
                                    className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400"
                                />
                            </div>
                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => setMovModal({ open: false, item: null, tipo: 'salida' })}
                                    className="flex-1 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleMovimiento}
                                    disabled={guardando}
                                    className={`flex-1 py-2 text-white rounded-xl font-semibold transition-colors disabled:opacity-60 ${movModal.tipo === 'salida' ? 'bg-orange-500 hover:bg-orange-600' : 'bg-green-600 hover:bg-green-700'}`}
                                >
                                    {guardando ? 'Guardando...' : 'Confirmar'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Consumos;
