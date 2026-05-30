import { useState, useEffect, useRef } from 'react';
import { FaPlus, FaTrash, FaEdit, FaBoxOpen, FaSearch, FaExclamationTriangle, FaImage, FaClipboardList, FaArrowUp, FaArrowDown } from 'react-icons/fa';
import Swal from 'sweetalert2';
import api from '../services/api';
import { ConfigContext } from '../context/ConfigContext';
import { useContext } from 'react';
import ExportButtons from '../components/ExportButtons';

function Inventario() {
    const [productos, setProductos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const { config } = useContext(ConfigContext);

    // Estado del modal de formulario
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        id: null,
        nombre: '',
        descripcion: '',
        precio: '',
        stock: '',
        imagen_url_actual: ''
    });
    const [imagenFile, setImagenFile] = useState(null);
    const [imagenPreview, setImagenPreview] = useState(null);
    const [uploadingImg, setUploadingImg] = useState(false);
    const fileInputRef = useRef(null);
    const [lightboxImg, setLightboxImg] = useState(null);

    // Modal kardex del producto
    const [kardexModal, setKardexModal] = useState({ open: false, producto: null, movimientos: [], loading: false });

    useEffect(() => {
        fetchProductos();
    }, []);

    const fetchProductos = async () => {
        try {
            setLoading(true);
            const response = await api.get('/inventario');
            setProductos(response.data);
        } catch (error) {
            console.error('Error fetching productos:', error);
            Swal.fire('Error', 'No se pudieron cargar los productos del inventario.', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };

    const openModal = () => {
        setIsEditing(false);
        setFormData({ id: null, nombre: '', descripcion: '', precio: '', stock: '', imagen_url_actual: '' });
        setImagenFile(null);
        setImagenPreview(null);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setImagenFile(null);
        setImagenPreview(null);
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formatosPermitidos = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (!formatosPermitidos.includes(file.type)) {
            Swal.fire({
                icon: 'warning',
                title: 'Formato no compatible',
                text: `El archivo "${file.name}" no es compatible. Solo se permiten imágenes JPG, PNG o WEBP.`,
                confirmButtonColor: '#a42ca1'
            });
            e.target.value = '';
            return;
        }

        setImagenFile(file);
        setImagenPreview(URL.createObjectURL(file));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            setUploadingImg(true);
            const fd = new FormData();
            fd.append('nombre', formData.nombre);
            fd.append('descripcion', formData.descripcion);
            fd.append('precio', parseFloat(formData.precio));
            if (!isEditing) fd.append('stock', parseInt(formData.stock, 10)); // Solo en creación — editar stock se hace vía Compras/Kardex
            fd.append('imagen_url_actual', formData.imagen_url_actual || '');
            if (imagenFile) fd.append('imagen', imagenFile);

            if (isEditing) {
                await api.put(`/inventario/${formData.id}`, fd);
                Swal.fire('¡Actualizado!', 'Producto actualizado correctamente.', 'success');
            } else {
                await api.post('/inventario', fd);
                Swal.fire('¡Creado!', 'Producto creado correctamente.', 'success');
            }
            fetchProductos();
            closeModal();
        } catch (error) {
            console.error('Error guardando producto:', error);
            Swal.fire('Error', 'Ocurrió un error al guardar el producto.', 'error');
        } finally {
            setUploadingImg(false);
        }
    };

    const handleEdit = (producto) => {
        setIsEditing(true);
        setFormData({
            id: producto.id,
            nombre: producto.nombre,
            descripcion: producto.descripcion || '',
            precio: producto.precio,
            stock: producto.stock,
            imagen_url_actual: producto.imagen_url || ''
        });
        setImagenFile(null);
        setImagenPreview(producto.imagen_url || null);
        setIsModalOpen(true);
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: '¿Estás seguro?',
            text: "Se eliminará permanentemente este producto del inventario.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.delete(`/inventario/${id}`);
                    Swal.fire('¡Eliminado!', 'El producto ha sido eliminado.', 'success');
                    fetchProductos();
                } catch (error) {
                    console.error('Error eliminando producto:', error);
                    Swal.fire('Error', error.response?.data?.error || 'No se pudo eliminar el producto.', 'error');
                }
            }
        });
    };

    const openKardexModal = async (prod) => {
        setKardexModal({ open: true, producto: prod, movimientos: [], loading: true });
        try {
            const res = await api.get('/kardex', { params: { producto_id: prod.id } });
            setKardexModal(m => ({ ...m, movimientos: res.data, loading: false }));
        } catch {
            setKardexModal(m => ({ ...m, loading: false }));
        }
    };

    const getStockBadge = (stock) => {
        if (stock <= 0) {
            return <span className="flex items-center px-3 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold"><FaExclamationTriangle className="mr-1" /> Agotado</span>;
        } else if (stock <= 5) {
            return <span className="flex items-center px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-semibold"><FaExclamationTriangle className="mr-1" /> Bajo (Quedan {stock})</span>;
        } else {
            return <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">{stock} unidades</span>;
        }
    };

    const formatCurrency = (amount) => {
        return (config?.simbolo_moneda || '$') + parseFloat(amount).toLocaleString();
    };

    const filteredProductos = productos.filter(p =>
        p.nombre.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const exportColumns = [
        { label: 'ID', key: 'id' },
        { label: 'Producto', key: 'nombre' },
        { label: 'Precio', key: 'precio' },
        { label: 'Stock', key: 'stock' },
        { label: 'Descripción', key: 'descripcion' }
    ];

    return (
        <div>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <FaBoxOpen className="text-purple-600" /> Inventario de Productos
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">{productos.length} producto{productos.length !== 1 ? 's' : ''} registrado{productos.length !== 1 ? 's' : ''}</p>
                </div>
                <button onClick={openModal}
                    className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl font-semibold transition-colors shadow">
                    <FaPlus /> Añadir Producto
                </button>
            </div>

            {/* Search */}
            <div className="relative mb-4">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input type="text" placeholder="Buscar producto..."
                    value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white" />
            </div>

            {/* Tabla */}
            <div className="bg-white rounded-2xl shadow overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-purple-600 mx-auto"></div>
                    </div>
                ) : filteredProductos.length === 0 ? (
                    <div className="p-12 text-center text-gray-400">
                        <FaBoxOpen size={40} className="mx-auto mb-3 text-gray-300" />
                        <p>{searchTerm ? 'No se encontraron resultados.' : 'Aún no hay productos registrados.'}</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-purple-50 text-purple-700 text-left">
                                    <th className="px-4 py-3 font-semibold">Producto</th>
                                    <th className="px-4 py-3 font-semibold">Precio</th>
                                    <th className="px-4 py-3 font-semibold">Stock</th>
                                    <th className="px-4 py-3 font-semibold hidden md:table-cell">Descripción</th>
                                    <th className="px-4 py-3 font-semibold text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProductos.map((prod, i) => (
                                    <tr key={prod.id} className={`border-t border-gray-100 hover:bg-gray-50 transition-colors ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 flex-shrink-0 rounded-xl overflow-hidden bg-purple-50 flex items-center justify-center">
                                                    {prod.imagen_url
                                                        ? <img src={prod.imagen_url} alt={prod.nombre}
                                                            className="w-10 h-10 object-cover cursor-zoom-in hover:opacity-80 transition-opacity"
                                                            onClick={() => setLightboxImg(prod.imagen_url)} />
                                                        : <FaBoxOpen size={16} className="text-purple-300" />}
                                                </div>
                                                <span className="font-medium text-gray-800">{prod.nombre}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-bold text-gray-800">{formatCurrency(prod.precio)}</td>
                                        <td className="px-4 py-3">{getStockBadge(prod.stock)}</td>
                                        <td className="px-4 py-3 text-gray-500 hidden md:table-cell max-w-xs truncate">{prod.descripcion || <span className="text-gray-300">—</span>}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center justify-center gap-2">
                                                <button onClick={() => openKardexModal(prod)} className="p-2 rounded-lg bg-purple-50 text-purple-600 hover:bg-purple-100 transition-colors" title="Kardex">
                                                    <FaClipboardList size={13} />
                                                </button>
                                                <button onClick={() => handleEdit(prod)} className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors" title="Editar">
                                                    <FaEdit size={13} />
                                                </button>
                                                <button onClick={() => handleDelete(prod.id)} className="p-2 rounded-lg bg-red-50 text-red-500 hover:bg-red-100 transition-colors" title="Eliminar">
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

            {/* Lightbox */}
            {lightboxImg && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm"
                    onClick={() => setLightboxImg(null)}
                >
                    <button
                        onClick={() => setLightboxImg(null)}
                        className="absolute top-4 right-4 text-white bg-black/50 hover:bg-black/80 rounded-full p-2 transition-colors"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                    <img
                        src={lightboxImg}
                        alt="Vista ampliada"
                        className="max-w-[90vw] max-h-[90vh] rounded-2xl shadow-2xl object-contain"
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}

            {/* Modal Kardex del producto */}
            {kardexModal.open && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animation-fade-in">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 flex flex-col max-h-[85vh]">
                        {/* Header */}
                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                    <FaClipboardList className="text-purple-600" /> Historial de Movimientos
                                </h3>
                                <p className="text-sm text-gray-500 mt-0.5">
                                    {kardexModal.producto?.nombre}
                                </p>
                            </div>
                            <button
                                onClick={() => setKardexModal(m => ({ ...m, open: false }))}
                                className="text-gray-400 hover:text-gray-600 text-2xl leading-none"
                            >&times;</button>
                        </div>

                        {/* Contenido */}
                        <div className="flex-1 overflow-auto p-4">
                            {kardexModal.loading ? (
                                <div className="flex justify-center items-center h-32">
                                    <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-purple-600"></div>
                                </div>
                            ) : kardexModal.movimientos.length === 0 ? (
                                <div className="text-center text-gray-400 py-12">
                                    <FaClipboardList size={36} className="mx-auto mb-3 text-gray-200" />
                                    <p>Sin movimientos registrados para este producto.</p>
                                </div>
                            ) : (
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-purple-50 text-purple-700 text-left text-xs">
                                            <th className="px-3 py-2 font-semibold">Fecha</th>
                                            <th className="px-3 py-2 font-semibold">Tipo</th>
                                            <th className="px-3 py-2 font-semibold">Almacén</th>
                                            <th className="px-3 py-2 font-semibold text-right">Cantidad</th>
                                            <th className="px-3 py-2 font-semibold">Referencia</th>
                                            <th className="px-3 py-2 font-semibold">Notas</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {kardexModal.movimientos.map((m, i) => (
                                            <tr key={m.id} className={`border-t border-gray-100 hover:bg-gray-50 ${i % 2 !== 0 ? 'bg-gray-50/40' : ''}`}>
                                                <td className="px-3 py-2 text-gray-500 whitespace-nowrap text-xs">
                                                    {new Date(m.fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                    <span className="block text-gray-400">
                                                        {new Date(m.fecha).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 w-fit
                                                        ${m.tipo === 'entrada' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                                                        {m.tipo === 'entrada' ? <FaArrowDown size={9} /> : <FaArrowUp size={9} />}
                                                        {m.tipo === 'entrada' ? 'Entrada' : 'Salida'}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-gray-600 text-xs">{m.almacen_nombre}</td>
                                                <td className="px-3 py-2 text-right">
                                                    <span className={`font-bold ${m.tipo === 'entrada' ? 'text-green-600' : 'text-red-500'}`}>
                                                        {m.tipo === 'entrada' ? '+' : '-'}{Math.abs(m.cantidad)}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2">
                                                    <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-xs capitalize">
                                                        {m.referencia_tipo}{m.referencia_id ? ` #${m.referencia_id}` : ''}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-2 text-gray-500 text-xs max-w-[120px] truncate">
                                                    {m.notas || <span className="text-gray-300">—</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="px-6 py-3 border-t border-gray-100 flex justify-end flex-shrink-0">
                            <button
                                onClick={() => setKardexModal(m => ({ ...m, open: false }))}
                                className="px-4 py-2 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 text-sm font-medium"
                            >Cerrar</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overflow-x-hidden bg-black/50 backdrop-blur-sm animation-fade-in">
                    <div className="relative w-full max-w-md p-4 mx-auto">
                        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100">
                            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
                                <h3 className="text-xl font-bold text-gray-800">
                                    {isEditing ? 'Editar Producto' : 'Añadir Producto'}
                                </h3>
                                <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 focus:outline-none transition-colors">
                                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="p-6">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Nombre de Producto *</label>
                                        <input
                                            type="text"
                                            name="nombre"
                                            value={formData.nombre}
                                            onChange={handleInputChange}
                                            required
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/50 focus:border-[#a42ca1]"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Precio *</label>
                                            <input
                                                type="number"
                                                name="precio"
                                                step="0.01"
                                                min="0"
                                                value={formData.precio}
                                                onChange={handleInputChange}
                                                required
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/50 focus:border-[#a42ca1]"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Stock Actual</label>
                                            {isEditing ? (
                                                <div className="w-full px-4 py-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-500 text-sm flex items-center justify-between">
                                                    <span className="font-semibold text-gray-700">{formData.stock ?? 0} unidades</span>
                                                    <span className="text-xs text-gray-400">Modificar vía Compras / Kardex</span>
                                                </div>
                                            ) : (
                                                <input
                                                    type="number"
                                                    name="stock"
                                                    min="0"
                                                    value={formData.stock}
                                                    onChange={handleInputChange}
                                                    required
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/50 focus:border-[#a42ca1]"
                                                />
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
                                        <textarea
                                            name="descripcion"
                                            rows="3"
                                            value={formData.descripcion}
                                            onChange={handleInputChange}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#a42ca1]/50 focus:border-[#a42ca1] resize-none"
                                        ></textarea>
                                    </div>

                                    {/* Imagen */}
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Imagen del Producto</label>
                                        <div
                                            onClick={() => fileInputRef.current.click()}
                                            className="w-full border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-colors"
                                            style={{ borderColor: imagenPreview ? '#a42ca1' : '#d1d5db', background: imagenPreview ? '#fdf4ff' : '#f9fafb' }}
                                        >
                                            {imagenPreview ? (
                                                <img src={imagenPreview} alt="preview" className="h-32 object-contain rounded-lg" />
                                            ) : (
                                                <>
                                                    <div className="w-12 h-12 rounded-xl bg-purple-100 flex items-center justify-center mb-2">
                                                        <FaImage size={22} className="text-purple-400" />
                                                    </div>
                                                    <span className="text-sm font-medium text-gray-600">Click para subir imagen</span>
                                                    <span className="text-xs text-gray-400 mt-1">JPG, PNG o WEBP</span>
                                                </>
                                            )}
                                        </div>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={handleImageChange}
                                        />
                                        {imagenPreview && (
                                            <button
                                                type="button"
                                                onClick={() => { setImagenFile(null); setImagenPreview(null); setFormData(prev => ({ ...prev, imagen_url_actual: '' })); }}
                                                className="mt-1 text-xs text-red-400 hover:text-red-600"
                                            >
                                                Quitar imagen
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-8 flex justify-end space-x-3">
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="px-5 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#a42ca1] transition-all font-medium"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={uploadingImg}
                                        className="px-5 py-2.5 bg-gradient-to-r from-[#a42ca1] to-[#651b75] hover:opacity-90 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#a42ca1] shadow-md transition-all font-medium disabled:opacity-60"
                                    >
                                        {uploadingImg ? 'Subiendo...' : isEditing ? 'Actualizar' : 'Guardar'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Inventario;
