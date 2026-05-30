import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { FaPlus, FaTrash, FaEdit, FaImages, FaSearch, FaFilter, FaTimes, FaUsers, FaHistory, FaCalendarAlt, FaCut, FaUserTie } from 'react-icons/fa';
import GaleriaModal from '../components/GaleriaModal';
import Swal from 'sweetalert2';
import api from '../services/api';
import ExportButtons from '../components/ExportButtons';

function Clientes() {
    const [clientes, setClientes] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({ id: null, nombre: '', telefono: '', email: '' });
    const [showGaleriaModal, setShowGaleriaModal] = useState(false);
    const [selectedClienteForGaleria, setSelectedClienteForGaleria] = useState(null);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showHistorialModal, setShowHistorialModal] = useState(false);
    const [historialCliente, setHistorialCliente] = useState(null);
    const [historialCitas, setHistorialCitas] = useState([]);
    const [loadingHistorial, setLoadingHistorial] = useState(false);
    const [filtroAnio, setFiltroAnio] = useState('');
    const [filtroMes, setFiltroMes] = useState('');

    const location = useLocation();
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const q = queryParams.get('q');
        if (q !== null) {
            setSearchTerm(q);
        }
    }, [location.search]);

    const fetchClientes = async (sd = '', ed = '') => {
        try {
            let url = '/clientes';
            if (sd && ed) url += `?startDate=${sd}&endDate=${ed}`;
            const response = await api.get(url);
            setClientes(response.data);
        } catch (error) {
            console.error('Error fetching clientes:', error);
        }
    };

    const handleFiltrar = () => fetchClientes(startDate, endDate);

    const handleLimpiarFiltro = () => {
        setStartDate('');
        setEndDate('');
        fetchClientes('', '');
    };

    useEffect(() => {
        fetchClientes();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            if (isEditing) {
                await api.put(`/clientes/${formData.id}`, formData);
                Swal.fire('Actualizado!', 'El cliente ha sido actualizado.', 'success');
            } else {
                await api.post('/clientes', formData);
                Swal.fire('Guardado!', 'El cliente ha sido registrado.', 'success');
            }
            setShowModal(false);
            setFormData({ id: null, nombre: '', telefono: '', email: '' });
            setIsEditing(false);
            fetchClientes();
        } catch (error) {
            console.error('Error saving cliente:', error);
            Swal.fire('Error', 'Hubo un error al guardar el cliente.', 'error');
        }
    };

    const handleVerHistorial = async (cliente) => {
        setHistorialCliente(cliente);
        setShowHistorialModal(true);
        setFiltroAnio('');
        setFiltroMes('');
        setLoadingHistorial(true);
        try {
            const res = await api.get(`/clientes/${cliente.id}/historial`);
            setHistorialCitas(res.data);
        } catch (err) {
            console.error('Error cargando historial:', err);
            setHistorialCitas([]);
        } finally {
            setLoadingHistorial(false);
        }
    };

    const handleEdit = (cliente) => {
        setFormData(cliente);
        setIsEditing(true);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: "No podrás revertir esto!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar!'
        });

        if (result.isConfirmed) {
            try {
                await api.delete(`/clientes/${id}`);
                Swal.fire('Eliminado!', 'El cliente ha sido eliminado.', 'success');
                fetchClientes();
            } catch (error) {
                console.error("Error deleting cliente", error);
                Swal.fire('Error', 'No se pudo eliminar el cliente.', 'error');
            }
        }
    };

    const filteredClientes = clientes.filter(c => 
        c.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (c.telefono && c.telefono.includes(searchTerm)) ||
        (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase()))
    );

    const exportColumns = [
        { label: 'ID', key: 'id' },
        { label: 'Nombre', key: 'nombre' },
        { label: 'Teléfono', key: 'telefono' },
        { label: 'Email', key: 'email' }
    ];

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaUsers className="text-purple-600" /> Clientes
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">{clientes.length} cliente{clientes.length !== 1 ? 's' : ''} registrado{clientes.length !== 1 ? 's' : ''}</p>
                </div>
                <button
                    onClick={() => { setIsEditing(false); setFormData({ id: null, nombre: '', telefono: '', email: '' }); setShowModal(true); }}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow"
                >
                    <FaPlus /> Nuevo Cliente
                </button>
            </div>

            {/* Filtros */}
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <div className="relative flex-1">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input type="text" placeholder="Buscar por nombre, teléfono o email..."
                        value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
                </div>
                <div className="flex items-center gap-2">
                    <FaFilter className="text-gray-400" size={13} />
                    <input type="date" value={startDate}
                        onChange={e => { setStartDate(e.target.value); if (endDate && e.target.value > endDate) setEndDate(''); }}
                        className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
                    <span className="text-gray-400">—</span>
                    <input type="date" value={endDate} min={startDate || undefined}
                        onChange={e => setEndDate(e.target.value)}
                        className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
                    <button onClick={handleFiltrar} disabled={!startDate || !endDate}
                        className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold disabled:opacity-40 transition-colors">
                        Filtrar
                    </button>
                    {(startDate || endDate) && (
                        <button onClick={handleLimpiarFiltro}
                            className="px-3 py-2 border border-gray-200 rounded-xl text-gray-500 hover:bg-gray-50 text-sm flex items-center gap-1 transition-colors">
                            <FaTimes size={11} /> Limpiar
                        </button>
                    )}
                </div>
            </div>

            {/* Tabla */}
            <div className="bg-white rounded-2xl shadow overflow-hidden">
                {filteredClientes.length === 0 ? (
                    <div className="p-12 text-center text-gray-400">
                        <FaUsers size={40} className="mx-auto mb-3 text-gray-300" />
                        <p>{searchTerm ? 'No se encontraron resultados.' : 'Aún no hay clientes registrados.'}</p>
                    </div>
                ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-purple-50 text-purple-700 text-left">
                                <th className="px-4 py-3 font-semibold">ID</th>
                                <th className="px-4 py-3 font-semibold">Nombre</th>
                                <th className="px-4 py-3 font-semibold">Teléfono</th>
                                <th className="px-4 py-3 font-semibold">Email</th>
                                <th className="px-4 py-3 font-semibold">Última cita</th>
                                <th className="px-4 py-3 font-semibold text-center">Visitas</th>
                                <th className="px-4 py-3 font-semibold text-center">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredClientes.map((cliente, i) => (
                                <tr key={cliente.id} className={`border-t border-gray-100 hover:bg-gray-50 transition-colors ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                    <td className="px-4 py-3 text-gray-500">#{cliente.id}</td>
                                    <td className="px-4 py-3 font-medium text-gray-800">{cliente.nombre}</td>
                                    <td className="px-4 py-3 text-gray-600">{cliente.telefono || <span className="text-gray-300">—</span>}</td>
                                    <td className="px-4 py-3 text-gray-600">{cliente.email || <span className="text-gray-300">—</span>}</td>
                                    <td className="px-4 py-3 text-gray-500 text-sm">
                                        {cliente.ultima_cita
                                            ? new Date(cliente.ultima_cita).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })
                                            : <span className="text-gray-300">Sin citas</span>}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <button
                                            onClick={() => handleVerHistorial(cliente)}
                                            className={`px-2 py-0.5 rounded-full text-xs font-bold transition-colors ${parseInt(cliente.total_visitas) > 0 ? 'bg-purple-100 text-purple-700 hover:bg-purple-200' : 'bg-gray-100 text-gray-400 hover:bg-gray-200'}`}
                                            title="Ver historial de citas"
                                        >
                                            {parseInt(cliente.total_visitas) > 0 ? cliente.total_visitas : '0'}
                                        </button>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-center gap-2">
                                            <button onClick={() => { setSelectedClienteForGaleria(cliente); setShowGaleriaModal(true); }}
                                                className="p-2 rounded-lg bg-purple-50 text-purple-600 hover:bg-purple-100 transition-colors" title="Galería">
                                                <FaImages size={13} />
                                            </button>
                                            <button onClick={() => handleEdit(cliente)}
                                                className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors" title="Editar">
                                                <FaEdit size={13} />
                                            </button>
                                            <button onClick={() => handleDelete(cliente.id)}
                                                className="p-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors" title="Eliminar">
                                                <FaTrash size={13} />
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

            {/* Modal Nuevo Cliente */}
            {showModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
                    <div className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl scale-100 transition-transform">
                        <h3 className="text-xl font-bold text-gray-800 mb-6">{isEditing ? 'Editar Cliente' : 'Registrar Cliente'}</h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Completo</label>
                                <input
                                    type="text" required
                                    value={formData.nombre}
                                    onChange={e => setFormData({ ...formData, nombre: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#a42ca1] focus:border-transparent outline-none bg-gray-50 text-gray-800"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono</label>
                                <input
                                    type="text"
                                    value={formData.telefono}
                                    onChange={e => setFormData({ ...formData, telefono: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#a42ca1] focus:border-transparent outline-none bg-gray-50 text-gray-800"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                <input
                                    type="email"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#a42ca1] focus:border-transparent outline-none bg-gray-50 text-gray-800"
                                />
                            </div>
                            <div className="flex space-x-4 mt-8">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowModal(false);
                                        setIsEditing(false);
                                    }}
                                    className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-medium transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 text-white rounded-xl font-medium shadow-md transition-transform hover:scale-105"
                                    style={{ background: 'linear-gradient(90deg, #811e86 0%, #30176b 100%)' }}
                                >
                                    Guardar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Historial de Citas */}
            {showHistorialModal && historialCliente && (() => {
                const meses = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
                const aniosDisponibles = [...new Set(historialCitas.map(c => new Date(c.fecha_hora).getFullYear()))].sort((a,b) => b - a);
                const citasFiltradas = historialCitas.filter(c => {
                    const fecha = new Date(c.fecha_hora);
                    if (filtroAnio && fecha.getFullYear() !== parseInt(filtroAnio)) return false;
                    if (filtroMes && fecha.getMonth() + 1 !== parseInt(filtroMes)) return false;
                    return true;
                });
                return (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[85vh]">
                        {/* Header */}
                        <div className="flex items-center justify-between p-6 border-b border-gray-100">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-100 rounded-xl">
                                    <FaHistory className="text-purple-600" size={18} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-800">Historial de Citas</h3>
                                    <p className="text-sm text-gray-500">{historialCliente.nombre}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => { setShowHistorialModal(false); setHistorialCitas([]); setHistorialCliente(null); }}
                                className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <FaTimes size={16} />
                            </button>
                        </div>

                        {/* Filtros */}
                        {!loadingHistorial && historialCitas.length > 0 && (
                            <div className="px-6 pt-4 pb-3 border-b border-gray-100">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {/* Años */}
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <button
                                            onClick={() => { setFiltroAnio(''); setFiltroMes(''); }}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${!filtroAnio ? 'bg-purple-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                        >
                                            Todos
                                        </button>
                                        {aniosDisponibles.map(a => (
                                            <button key={a}
                                                onClick={() => { setFiltroAnio(String(a)); setFiltroMes(''); }}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${filtroAnio === String(a) ? 'bg-purple-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                            >
                                                {a}
                                            </button>
                                        ))}
                                    </div>

                                    {/* Divisor */}
                                    {filtroAnio && <div className="w-px h-5 bg-gray-200" />}

                                    {/* Meses — solo si hay un año seleccionado */}
                                    {filtroAnio && (
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {meses.map((m, i) => {
                                                const tieneData = historialCitas.some(c => {
                                                    const f = new Date(c.fecha_hora);
                                                    return f.getFullYear() === parseInt(filtroAnio) && f.getMonth() === i;
                                                });
                                                if (!tieneData) return null;
                                                return (
                                                    <button key={i}
                                                        onClick={() => setFiltroMes(filtroMes === String(i+1) ? '' : String(i+1))}
                                                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${filtroMes === String(i+1) ? 'bg-purple-100 text-purple-700 ring-1 ring-purple-300' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                                    >
                                                        {m.slice(0,3)}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <span className="ml-auto text-xs text-gray-400 shrink-0">
                                        {citasFiltradas.length} de {historialCitas.length} cita{historialCitas.length !== 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>
                        )}

                        {/* Contenido */}
                        <div className="overflow-y-auto flex-1 p-6 pt-3">
                            {loadingHistorial ? (
                                <div className="flex items-center justify-center py-12 text-gray-400">
                                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-400 border-t-transparent mr-3" />
                                    Cargando historial...
                                </div>
                            ) : historialCitas.length === 0 ? (
                                <div className="text-center py-12 text-gray-400">
                                    <FaCalendarAlt size={36} className="mx-auto mb-3 text-gray-300" />
                                    <p>Este cliente no tiene citas registradas.</p>
                                </div>
                            ) : citasFiltradas.length === 0 ? (
                                <div className="text-center py-12 text-gray-400">
                                    <FaCalendarAlt size={36} className="mx-auto mb-3 text-gray-300" />
                                    <p>No hay citas para el período seleccionado.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {citasFiltradas.map(cita => (
                                        <div key={cita.id} className="flex items-start gap-4 p-4 rounded-2xl border border-gray-100 hover:border-purple-100 hover:bg-purple-50/30 transition-colors">
                                            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center">
                                                <FaCalendarAlt className="text-purple-500" size={14} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <span className="font-semibold text-gray-800 text-sm">
                                                        {new Date(cita.fecha_hora).toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                                                        {' '}
                                                        <span className="text-gray-400 font-normal">
                                                            {new Date(cita.fecha_hora).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                                                        cita.estado === 'completada' ? 'bg-green-100 text-green-700' :
                                                        cita.estado === 'cancelada'  ? 'bg-red-100 text-red-600' :
                                                        cita.estado === 'confirmada' ? 'bg-blue-100 text-blue-700' :
                                                        'bg-yellow-100 text-yellow-700'
                                                    }`}>
                                                        {cita.estado}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-4 mt-1 text-xs text-gray-500 flex-wrap">
                                                    <span className="flex items-center gap-1">
                                                        <FaCut size={10} /> {cita.servicio_nombre}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <FaUserTie size={10} /> {cita.estilista_nombre}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                );
            })()}

            {/* Modal Galería */}
            {showGaleriaModal && selectedClienteForGaleria && (
                <GaleriaModal 
                    cliente={selectedClienteForGaleria}
                    onClose={() => {
                        setShowGaleriaModal(false);
                        setSelectedClienteForGaleria(null);
                    }}
                />
            )}
        </div>
    );
}

export default Clientes;
