import { useState, useEffect } from 'react';
import { FaMoneyBillWave, FaSearch, FaFileInvoiceDollar, FaFilter, FaTimes, FaCut, FaStore } from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { ConfigContext } from '../context/ConfigContext';
import { useContext } from 'react';
import ExportButtons from '../components/ExportButtons';

function Ventas() {
    const [ventas, setVentas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [filtroTipo, setFiltroTipo] = useState('todos'); // 'todos' | 'servicio' | 'producto'
    const { config } = useContext(ConfigContext);

    useEffect(() => {
        fetchVentas();
    }, []);

    const fetchVentas = async (sd = '', ed = '') => {
        try {
            setLoading(true);

            const params = {};
            if (sd && ed) { params.startDate = sd; params.endDate = ed; }

            const [resServicios, resProductos] = await Promise.all([
                api.get('/ventas', { params }),
                api.get('/venta-mostrador', { params }),
            ]);

            const servicios = (resServicios.data || []).map(r => ({
                ...r,
                _tipo: 'servicio',
                _descripcion: r.servicio_nombre || 'Venta libre',
            }));
            const productos = (resProductos.data || []).map(r => ({
                ...r,
                _tipo: 'producto',
                _descripcion: r.producto_nombre || '—',
            }));

            const combinadas = [...servicios, ...productos]
                .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

            setVentas(combinadas);
        } catch (error) {
            console.error('Error fetching ventas:', error);
            Swal.fire('Error', 'No se pudo cargar el historial de ventas', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleFiltrar = () => fetchVentas(startDate, endDate);

    const handleLimpiarFiltro = () => {
        setStartDate('');
        setEndDate('');
        fetchVentas('', '');
    };

    const formatCurrency = (amount) =>
        (config?.simbolo_moneda || '$') + parseFloat(amount || 0).toLocaleString();

    const formatDate = (dateString) => {
        if (!dateString) return '---';
        return new Intl.DateTimeFormat('es-ES', {
            year: 'numeric', month: 'short', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
        }).format(new Date(dateString));
    };

    const getPaymentBadge = (method) => {
        switch (method) {
            case 'efectivo':     return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">Efectivo</span>;
            case 'tarjeta':      return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Tarjeta</span>;
            case 'transferencia':return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-700">Transferencia</span>;
            default:             return <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">{method || '—'}</span>;
        }
    };

    const getTipoBadge = (tipo) =>
        tipo === 'producto'
            ? <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-pink-100 text-pink-600"><FaStore size={9} /> Producto</span>
            : <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-100 text-purple-600"><FaCut size={9} /> Servicio</span>;

    // Filtrado por tipo + búsqueda
    const filteredVentas = ventas.filter(v => {
        const matchTipo = filtroTipo === 'todos' || v._tipo === filtroTipo;
        const q = searchTerm.toLowerCase();
        const matchSearch = !q ||
            (v.cliente_nombre  && v.cliente_nombre.toLowerCase().includes(q)) ||
            (v._descripcion    && v._descripcion.toLowerCase().includes(q));
        return matchTipo && matchSearch;
    });

    const totalIngresos   = filteredVentas.reduce((acc, v) => acc + parseFloat(v.total || 0), 0);
    const totalServicios  = ventas.filter(v => v._tipo === 'servicio').reduce((acc, v) => acc + parseFloat(v.total || 0), 0);
    const totalProductos  = ventas.filter(v => v._tipo === 'producto').reduce((acc, v) => acc + parseFloat(v.total || 0), 0);

    const exportColumns = [
        { label: 'ID',           key: 'id' },
        { label: 'Tipo',         key: '_tipo' },
        { label: 'Fecha/Hora',   key: 'fecha' },
        { label: 'Cliente',      key: 'cliente_nombre' },
        { label: 'Descripción',  key: '_descripcion' },
        { label: 'Total',        key: 'total' },
        { label: 'Método Pago',  key: 'metodo_pago' },
        { label: 'Vendedor',     key: 'usuario_nombre' },
    ];

    return (
        <div className="h-full flex flex-col animation-fade-in">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-4 sm:space-y-0">
                <div>
                    <h1 className="text-3xl font-bold text-gray-800 flex items-center">
                        <FaFileInvoiceDollar className="text-[#a42ca1] mr-3" /> Historial de Ventas
                    </h1>
                    <p className="text-gray-500 mt-1">Registro combinado de servicios y ventas de productos.</p>
                </div>
                <div className="flex items-center space-x-4">
                    <ExportButtons title="Historial de Ventas" columns={exportColumns} data={filteredVentas} fileName="reporte_ventas" />
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Ingresos</p>
                        <p className="text-2xl font-bold text-green-600">{formatCurrency(totalIngresos)}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{filteredVentas.length} registro(s)</p>
                    </div>
                    <div className="h-12 w-12 bg-green-50 rounded-full flex items-center justify-center text-green-500">
                        <FaMoneyBillWave size={22} />
                    </div>
                </div>
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider mb-1">Servicios</p>
                        <p className="text-2xl font-bold text-purple-600">{formatCurrency(totalServicios)}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{ventas.filter(v => v._tipo === 'servicio').length} venta(s)</p>
                    </div>
                    <div className="h-12 w-12 bg-purple-50 rounded-full flex items-center justify-center text-purple-500">
                        <FaCut size={20} />
                    </div>
                </div>
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between">
                    <div>
                        <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider mb-1">Productos</p>
                        <p className="text-2xl font-bold text-pink-600">{formatCurrency(totalProductos)}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{ventas.filter(v => v._tipo === 'producto').length} venta(s)</p>
                    </div>
                    <div className="h-12 w-12 bg-pink-50 rounded-full flex items-center justify-center text-pink-500">
                        <FaStore size={20} />
                    </div>
                </div>
            </div>

            {/* Tabla */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex-1 flex flex-col overflow-hidden">
                {/* Barra de filtros */}
                <div className="p-6 border-b border-gray-100 flex flex-wrap gap-3 items-center justify-between bg-gray-50/50">
                    <div className="flex items-center gap-3 flex-wrap">
                        {/* Búsqueda */}
                        <div className="relative w-56">
                            <span className="absolute inset-y-0 left-0 flex items-center pl-3">
                                <FaSearch className="text-gray-400" />
                            </span>
                            <input
                                type="text"
                                placeholder="Buscar cliente o descripción..."
                                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20 focus:border-[#a42ca1] transition-all"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>

                        {/* Filtro tipo */}
                        <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs font-semibold">
                            {[['todos','Todos'],['servicio','Servicios'],['producto','Productos']].map(([val, label]) => (
                                <button
                                    key={val}
                                    onClick={() => setFiltroTipo(val)}
                                    className={`px-3 py-2 transition-colors ${filtroTipo === val ? 'bg-[#a42ca1] text-white' : 'text-gray-500 hover:bg-gray-100'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Filtro fecha */}
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm text-gray-500 font-medium flex items-center gap-1"><FaFilter className="text-gray-400" /> Fecha:</span>
                        <input
                            type="date"
                            value={startDate}
                            onChange={e => { setStartDate(e.target.value); if (endDate && e.target.value > endDate) setEndDate(''); }}
                            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20 focus:border-[#a42ca1] bg-white"
                        />
                        <span className="text-gray-400 text-sm">—</span>
                        <input
                            type="date"
                            value={endDate}
                            min={startDate || undefined}
                            onChange={e => setEndDate(e.target.value)}
                            className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/20 focus:border-[#a42ca1] bg-white"
                        />
                        <button
                            onClick={handleFiltrar}
                            disabled={!startDate || !endDate || endDate < startDate}
                            className="px-4 py-2 rounded-lg text-sm font-semibold text-white transition-all hover:scale-105 disabled:opacity-40 disabled:cursor-not-allowed"
                            style={{ background: 'linear-gradient(90deg, #811e86 0%, #d82e88 100%)' }}
                        >
                            Filtrar
                        </button>
                        {(startDate || endDate) && (
                            <button
                                onClick={handleLimpiarFiltro}
                                className="px-3 py-2 rounded-lg text-sm font-medium text-gray-500 bg-gray-100 hover:bg-gray-200 flex items-center gap-1 transition-colors"
                            >
                                <FaTimes size={12} /> Limpiar
                            </button>
                        )}
                    </div>
                </div>

                {/* Tabla de registros */}
                <div className="flex-1 overflow-auto">
                    {loading ? (
                        <div className="flex justify-center items-center h-64">
                            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#a42ca1]"></div>
                        </div>
                    ) : (
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50 sticky top-0 z-10">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">ID</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Tipo</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Fecha / Hora</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Cliente</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Descripción</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Total</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Método Pago</th>
                                    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Vendedor</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-100">
                                {filteredVentas.length > 0 ? (
                                    filteredVentas.map((venta, idx) => (
                                        <tr key={`${venta._tipo}-${venta.id}-${idx}`} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">#{venta.id}</td>
                                            <td className="px-6 py-4 whitespace-nowrap">{getTipoBadge(venta._tipo)}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-800">{formatDate(venta.fecha)}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                {venta.cliente_nombre || <span className="text-gray-400 italic">Sin cliente</span>}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                                                {venta._descripcion || <span className="text-gray-400 italic">—</span>}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-800">
                                                {formatCurrency(venta.total)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {getPaymentBadge(venta.metodo_pago)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {venta.usuario_nombre
                                                    ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-100 text-violet-700">{venta.usuario_nombre}</span>
                                                    : <span className="text-gray-300 italic text-xs">—</span>
                                                }
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                                            <div className="flex flex-col items-center justify-center">
                                                <FaMoneyBillWave size={48} className="text-gray-200 mb-3" />
                                                <p className="text-lg font-medium text-gray-600">No hay ventas registradas</p>
                                                <p className="text-sm text-gray-400">Completa una cita o registra una venta de mostrador.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

export default Ventas;
