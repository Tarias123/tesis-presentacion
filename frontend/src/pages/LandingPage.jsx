import { useState, useEffect, useRef } from 'react';
import {
    FaCut, FaStar, FaWhatsapp, FaInstagram, FaFacebook,
    FaMapMarkerAlt, FaClock, FaPhone, FaBars, FaTimes,
    FaChevronLeft, FaChevronRight, FaShoppingBag, FaCalendarAlt,
    FaArrowRight, FaCheckCircle, FaLeaf, FaMagic, FaHeart
} from 'react-icons/fa';
import api from '../services/api';

const HORARIOS = [
    { dia: 'Lunes – Viernes', hora: '9:00 am – 7:00 pm' },
    { dia: 'Sábado', hora: '9:00 am – 6:00 pm' },
    { dia: 'Domingo', hora: 'Cerrado' },
];

const VALORES = [
    { icon: <FaLeaf size={20} />, title: 'Productos de calidad', desc: 'Solo usamos marcas profesionales certificadas.' },
    { icon: <FaMagic size={20} />, title: 'Estilistas expertos', desc: 'Nuestro equipo se capacita constantemente.' },
    { icon: <FaHeart size={20} />, title: 'Atención personalizada', desc: 'Cada cliente es único, tú lo decides.' },
];

const GALERIA_PLACEHOLDER = [
    { color: 'from-purple-300 to-pink-300', label: 'Coloración' },
    { color: 'from-pink-300 to-rose-300', label: 'Peinados' },
    { color: 'from-violet-300 to-purple-400', label: 'Cortes' },
    { color: 'from-rose-300 to-pink-400', label: 'Manicura' },
    { color: 'from-fuchsia-300 to-purple-300', label: 'Tratamientos' },
    { color: 'from-pink-400 to-fuchsia-300', label: 'Maquillaje' },
];

export default function LandingPage() {
    const [menuOpen, setMenuOpen]   = useState(false);
    const [scrolled, setScrolled]   = useState(false);
    const [servicios, setServicios] = useState([]);
    const [productos, setProductos] = useState([]);
    const [config, setConfig]       = useState(null);
    const [catActiva, setCatActiva] = useState('todos');
    const [prodIdx, setProdIdx]     = useState(0);
    const sliderRef                 = useRef(null);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 40);
        window.addEventListener('scroll', onScroll);
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        // Carga pública: servicios, productos y config del salón
        Promise.allSettled([
            api.get('/servicios'),
            api.get('/inventario'),
            api.get('/configuracion'),
        ]).then(([sRes, pRes, cRes]) => {
            if (sRes.status === 'fulfilled') setServicios(sRes.value.data || []);
            if (pRes.status === 'fulfilled') setProductos((pRes.value.data || []).slice(0, 8));
            if (cRes.status === 'fulfilled') setConfig(cRes.value.data);
        });
    }, []);

    const moneda      = config?.simbolo_moneda || 'S/';
    const salonName   = config?.nombre_negocio || 'Salón de Belleza';
    const telefono    = config?.telefono        || '';
    const direccion   = config?.direccion       || '';

    const waLink = (msg = '¡Hola! Quisiera agendar una cita 💇‍♀️') =>
        `https://wa.me/${telefono.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;

    // Categorías únicas de servicios (si tuviesen categoria; si no, usamos nombre)
    const categorias = ['todos', ...new Set(servicios.map(s => s.categoria || 'Servicios').filter(Boolean))];
    const serviciosFiltrados = catActiva === 'todos'
        ? servicios
        : servicios.filter(s => (s.categoria || 'Servicios') === catActiva);

    const prevProd = () => setProdIdx(i => Math.max(0, i - 1));
    const nextProd = () => setProdIdx(i => Math.min(productos.length - 1, i + 1));

    return (
        <div className="min-h-screen bg-white font-sans overflow-x-hidden">

            {/* ── NAV ── */}
            <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white/95 backdrop-blur-md shadow-md' : 'bg-transparent'}`}>
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    {/* Logo */}
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg"
                            style={{ background: 'linear-gradient(135deg,#811e86,#d82e88)' }}>
                            <FaCut className="text-white" size={15} />
                        </div>
                        <span className={`font-black text-xl transition-colors ${scrolled ? 'text-gray-800' : 'text-white'}`}>
                            {salonName}
                        </span>
                    </div>

                    {/* Links */}
                    <div className={`hidden md:flex items-center gap-8 text-sm font-semibold transition-colors ${scrolled ? 'text-gray-600' : 'text-white/90'}`}>
                        <a href="#servicios" className="hover:text-[#d82e88] transition-colors">Servicios</a>
                        <a href="#productos" className="hover:text-[#d82e88] transition-colors">Productos</a>
                        <a href="#galeria"   className="hover:text-[#d82e88] transition-colors">Galería</a>
                        <a href="#nosotros"  className="hover:text-[#d82e88] transition-colors">Nosotros</a>
                        <a href="#contacto"  className="hover:text-[#d82e88] transition-colors">Contacto</a>
                    </div>

                    {/* CTA */}
                    <a href={waLink()} target="_blank" rel="noreferrer"
                        className="hidden md:inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-lg hover:shadow-pink-300/40 transition-all hover:-translate-y-0.5"
                        style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                        <FaCalendarAlt size={13} /> Agendar cita
                    </a>

                    <button className={`md:hidden ${scrolled ? 'text-gray-700' : 'text-white'}`} onClick={() => setMenuOpen(!menuOpen)}>
                        {menuOpen ? <FaTimes size={22} /> : <FaBars size={22} />}
                    </button>
                </div>

                {menuOpen && (
                    <div className="md:hidden bg-white border-t border-gray-100 px-6 py-5 flex flex-col gap-4 shadow-xl">
                        {['servicios','productos','galeria','nosotros','contacto'].map(s => (
                            <a key={s} href={`#${s}`} className="text-gray-700 font-semibold capitalize"
                                onClick={() => setMenuOpen(false)}>{s}</a>
                        ))}
                        <a href={waLink()} target="_blank" rel="noreferrer"
                            className="text-center py-3 rounded-xl font-bold text-white"
                            style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                            <FaCalendarAlt className="inline mr-2" size={13} />Agendar cita
                        </a>
                    </div>
                )}
            </nav>

            {/* ── HERO ── */}
            <section className="relative min-h-screen flex items-center justify-center text-white overflow-hidden"
                style={{ background: 'linear-gradient(135deg,#3d0a4f 0%,#811e86 45%,#d82e88 100%)' }}>
                {/* Círculos decorativos */}
                <div className="absolute top-20 right-20 w-72 h-72 rounded-full opacity-15 blur-3xl bg-pink-300" />
                <div className="absolute bottom-20 left-10 w-80 h-80 rounded-full opacity-10 blur-3xl bg-purple-200" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full opacity-5 border-2 border-white" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full opacity-10 border border-white" />

                <div className="relative text-center px-6 max-w-3xl mx-auto space-y-6 pt-20">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/15 backdrop-blur-sm text-xs font-bold border border-white/20">
                        ✨ Tu belleza, nuestra pasión
                    </div>
                    <h1 className="text-5xl md:text-7xl font-black leading-tight tracking-tight">
                        {salonName}
                    </h1>
                    <p className="text-lg md:text-xl text-pink-100 leading-relaxed max-w-xl mx-auto">
                        Cortes, coloración, uñas, peinados y más. Un espacio pensado para hacerte sentir increíble.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                        <a href={waLink()} target="_blank" rel="noreferrer"
                            className="inline-flex items-center justify-center gap-2 px-8 py-4 bg-white rounded-2xl font-bold text-[#811e86] text-base shadow-2xl hover:shadow-white/30 transition-all hover:-translate-y-1">
                            <FaWhatsapp size={18} className="text-green-500" />
                            Agendar por WhatsApp
                        </a>
                        <a href="#servicios"
                            className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl font-semibold border-2 border-white/40 hover:bg-white/10 transition-all text-base">
                            Ver servicios <FaArrowRight size={13} />
                        </a>
                    </div>

                    {/* Estrellas */}
                    <div className="flex items-center justify-center gap-1.5 pt-2">
                        {[...Array(5)].map((_,i) => <FaStar key={i} className="text-yellow-300" size={16} />)}
                        <span className="text-pink-200 text-sm ml-2">+200 clientes satisfechas</span>
                    </div>
                </div>

                {/* Wave bottom */}
                <div className="absolute bottom-0 left-0 w-full overflow-hidden leading-none">
                    <svg viewBox="0 0 1440 60" xmlns="http://www.w3.org/2000/svg" className="w-full">
                        <path d="M0,30 C360,60 1080,0 1440,30 L1440,60 L0,60 Z" fill="white"/>
                    </svg>
                </div>
            </section>

            {/* ── VALORES ── */}
            <section className="py-16 bg-white">
                <div className="max-w-4xl mx-auto px-6 grid md:grid-cols-3 gap-6">
                    {VALORES.map((v, i) => (
                        <div key={i} className="flex items-start gap-4 p-5 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow">
                            <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white flex-shrink-0 shadow-md"
                                style={{ background: 'linear-gradient(135deg,#811e86,#d82e88)' }}>
                                {v.icon}
                            </div>
                            <div>
                                <h3 className="font-bold text-gray-800 mb-1">{v.title}</h3>
                                <p className="text-sm text-gray-500">{v.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* ── SERVICIOS ── */}
            <section id="servicios" className="py-20" style={{ background: 'linear-gradient(180deg,#fdf4ff,#fff)' }}>
                <div className="max-w-6xl mx-auto px-6">
                    <div className="text-center mb-12">
                        <span className="text-sm font-bold px-4 py-1.5 rounded-full"
                            style={{ background: 'linear-gradient(90deg,#f3e8ff,#ffe0f0)', color: '#811e86' }}>
                            ✂️ Lo que ofrecemos
                        </span>
                        <h2 className="text-4xl font-black text-gray-900 mt-4 mb-3">Nuestros Servicios</h2>
                        <p className="text-gray-500 max-w-md mx-auto">Encuentra el servicio perfecto para ti y agenda en segundos.</p>
                    </div>

                    {/* Filtros de categoría */}
                    {categorias.length > 2 && (
                        <div className="flex flex-wrap gap-2 justify-center mb-8">
                            {categorias.map(c => (
                                <button key={c} onClick={() => setCatActiva(c)}
                                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all capitalize ${catActiva === c ? 'text-white shadow-md' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                    style={catActiva === c ? { background: 'linear-gradient(90deg,#811e86,#d82e88)' } : {}}>
                                    {c}
                                </button>
                            ))}
                        </div>
                    )}

                    {serviciosFiltrados.length === 0 ? (
                        <div className="text-center py-16 text-gray-400">
                            <FaCut size={40} className="mx-auto mb-3 opacity-30" />
                            <p>Cargando servicios...</p>
                        </div>
                    ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {serviciosFiltrados.map((s, i) => (
                                <div key={s.id || i}
                                    className="group bg-white rounded-3xl border-2 border-gray-100 hover:border-[#d82e88] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden">
                                    {/* Header colorido */}
                                    <div className="h-3 w-full" style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }} />
                                    <div className="p-5">
                                        <div className="flex justify-between items-start mb-3">
                                            <h3 className="font-bold text-gray-800 text-base leading-tight flex-1 pr-2">{s.nombre}</h3>
                                            <span className="text-lg font-black flex-shrink-0"
                                                style={{ color: '#a42ca1' }}>
                                                {moneda}{parseFloat(s.precio || 0).toFixed(2)}
                                            </span>
                                        </div>
                                        {s.descripcion && (
                                            <p className="text-xs text-gray-500 mb-4 leading-relaxed line-clamp-2">{s.descripcion}</p>
                                        )}
                                        <div className="flex items-center justify-between">
                                            {s.duracion_minutos && (
                                                <span className="text-xs text-gray-400 flex items-center gap-1">
                                                    <FaClock size={10} /> {s.duracion_minutos} min
                                                </span>
                                            )}
                                            <a href={waLink(`¡Hola! Quisiera agendar: ${s.nombre} 💇‍♀️`)}
                                                target="_blank" rel="noreferrer"
                                                className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all hover:scale-105"
                                                style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                                                <FaWhatsapp size={11} /> Agendar
                                            </a>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="text-center mt-10">
                        <a href={waLink()} target="_blank" rel="noreferrer"
                            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl font-bold text-white shadow-xl hover:shadow-pink-300/40 transition-all hover:-translate-y-0.5"
                            style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                            <FaCalendarAlt size={14} /> Agendar mi cita ahora
                        </a>
                    </div>
                </div>
            </section>

            {/* ── PRODUCTOS ── */}
            {productos.length > 0 && (
                <section id="productos" className="py-20 bg-white">
                    <div className="max-w-6xl mx-auto px-6">
                        <div className="text-center mb-12">
                            <span className="text-sm font-bold px-4 py-1.5 rounded-full"
                                style={{ background: 'linear-gradient(90deg,#f3e8ff,#ffe0f0)', color: '#811e86' }}>
                                🛍️ Tienda
                            </span>
                            <h2 className="text-4xl font-black text-gray-900 mt-4 mb-3">Productos disponibles</h2>
                            <p className="text-gray-500 max-w-md mx-auto">Lleva a casa los mejores productos para cuidar tu cabello.</p>
                        </div>

                        <div className="relative">
                            {/* Slider de productos */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {productos.slice(prodIdx, prodIdx + 4).map((p, i) => (
                                    <div key={p.id || i}
                                        className="group bg-white rounded-2xl border-2 border-gray-100 hover:border-[#d82e88] hover:shadow-lg transition-all duration-300 overflow-hidden">
                                        {/* Imagen o placeholder */}
                                        <div className="aspect-square bg-gradient-to-br from-purple-50 to-pink-50 flex items-center justify-center relative overflow-hidden">
                                            {p.imagen_url ? (
                                                <img src={p.imagen_url} alt={p.nombre}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                            ) : (
                                                <FaShoppingBag size={36} className="text-purple-200" />
                                            )}
                                            {p.stock <= 5 && p.stock > 0 && (
                                                <span className="absolute top-2 right-2 text-[10px] font-bold bg-orange-100 text-orange-600 px-2 py-0.5 rounded-full">
                                                    ¡Últimas!
                                                </span>
                                            )}
                                        </div>
                                        <div className="p-3">
                                            <h4 className="font-bold text-gray-800 text-sm mb-1 line-clamp-2">{p.nombre}</h4>
                                            <div className="flex items-center justify-between mt-2">
                                                <span className="font-black text-base" style={{ color: '#a42ca1' }}>
                                                    {moneda}{parseFloat(p.precio || 0).toFixed(2)}
                                                </span>
                                                <a href={waLink(`¡Hola! Quisiera comprar: ${p.nombre} 🛍️`)}
                                                    target="_blank" rel="noreferrer"
                                                    className="text-[10px] font-bold text-white px-2 py-1 rounded-lg"
                                                    style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                                                    Pedir
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Controles slider */}
                            {productos.length > 4 && (
                                <div className="flex justify-center gap-3 mt-6">
                                    <button onClick={prevProd} disabled={prodIdx === 0}
                                        className="w-10 h-10 rounded-full border-2 border-gray-200 flex items-center justify-center text-gray-500 hover:border-[#a42ca1] hover:text-[#a42ca1] disabled:opacity-30 transition-all">
                                        <FaChevronLeft size={14} />
                                    </button>
                                    <button onClick={nextProd} disabled={prodIdx >= productos.length - 4}
                                        className="w-10 h-10 rounded-full border-2 border-gray-200 flex items-center justify-center text-gray-500 hover:border-[#a42ca1] hover:text-[#a42ca1] disabled:opacity-30 transition-all">
                                        <FaChevronRight size={14} />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* ── GALERÍA ── */}
            <section id="galeria" className="py-20" style={{ background: 'linear-gradient(180deg,#fdf4ff,#fff0f6)' }}>
                <div className="max-w-6xl mx-auto px-6">
                    <div className="text-center mb-12">
                        <span className="text-sm font-bold px-4 py-1.5 rounded-full"
                            style={{ background: 'linear-gradient(90deg,#f3e8ff,#ffe0f0)', color: '#811e86' }}>
                            📸 Nuestro trabajo
                        </span>
                        <h2 className="text-4xl font-black text-gray-900 mt-4 mb-3">Galería</h2>
                        <p className="text-gray-500">Un vistazo a lo que hacemos cada día.</p>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {GALERIA_PLACEHOLDER.map((g, i) => (
                            <div key={i} className={`bg-gradient-to-br ${g.color} rounded-2xl aspect-square flex items-end p-4 cursor-pointer hover:scale-[1.02] transition-transform shadow-sm`}>
                                <span className="text-white text-sm font-bold bg-black/20 backdrop-blur-sm px-3 py-1 rounded-lg">{g.label}</span>
                            </div>
                        ))}
                    </div>
                    <p className="text-center text-xs text-gray-400 mt-6">
                        📱 Síguenos en Instagram para ver más trabajos
                    </p>
                </div>
            </section>

            {/* ── NOSOTROS ── */}
            <section id="nosotros" className="py-20 bg-white">
                <div className="max-w-4xl mx-auto px-6 text-center">
                    <span className="text-sm font-bold px-4 py-1.5 rounded-full"
                        style={{ background: 'linear-gradient(90deg,#f3e8ff,#ffe0f0)', color: '#811e86' }}>
                        💜 Quiénes somos
                    </span>
                    <h2 className="text-4xl font-black text-gray-900 mt-4 mb-6">Más que un salón,<br/>un lugar para ti</h2>
                    <p className="text-gray-500 text-lg leading-relaxed max-w-2xl mx-auto mb-10">
                        Somos un equipo apasionado por la belleza y el bienestar. Cada cliente que entra por nuestra puerta merece salir sintiéndose la mejor versión de sí misma. Usamos productos de primera calidad y técnicas actualizadas para garantizar resultados que te enamoren.
                    </p>
                    <div className="grid sm:grid-cols-3 gap-6">
                        {[
                            { val: '+5', label: 'Años de experiencia' },
                            { val: '+200', label: 'Clientas satisfechas' },
                            { val: '100%', label: 'Pasión y dedicación' },
                        ].map((s, i) => (
                            <div key={i} className="p-6 rounded-3xl border-2 border-gray-100">
                                <div className="text-4xl font-black bg-clip-text text-transparent mb-2"
                                    style={{ backgroundImage: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                                    {s.val}
                                </div>
                                <div className="text-sm text-gray-500 font-medium">{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── CONTACTO ── */}
            <section id="contacto" className="py-20" style={{ background: 'linear-gradient(135deg,#3d0a4f,#811e86,#d82e88)' }}>
                <div className="max-w-5xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
                    <div className="text-white space-y-6">
                        <h2 className="text-4xl font-black leading-tight">¿Lista para tu cambio de look? 💇‍♀️</h2>
                        <p className="text-pink-100 leading-relaxed">
                            Agéndanos por WhatsApp o encuéntranos en nuestra ubicación. ¡Te esperamos!
                        </p>
                        <div className="space-y-4">
                            {direccion && (
                                <div className="flex items-start gap-3 text-pink-100">
                                    <FaMapMarkerAlt className="mt-0.5 flex-shrink-0 text-pink-300" size={16} />
                                    <span className="text-sm">{direccion}</span>
                                </div>
                            )}
                            {telefono && (
                                <div className="flex items-center gap-3 text-pink-100">
                                    <FaPhone className="flex-shrink-0 text-pink-300" size={15} />
                                    <span className="text-sm">{telefono}</span>
                                </div>
                            )}
                            {HORARIOS.map((h, i) => (
                                <div key={i} className="flex items-center gap-3 text-pink-100">
                                    <FaClock className="flex-shrink-0 text-pink-300" size={14} />
                                    <span className="text-sm"><b>{h.dia}:</b> {h.hora}</span>
                                </div>
                            ))}
                        </div>
                        <div className="flex gap-3 pt-2">
                            <a href={waLink()} target="_blank" rel="noreferrer"
                                className="w-10 h-10 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors">
                                <FaWhatsapp size={18} />
                            </a>
                            <a href="#" className="w-10 h-10 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors">
                                <FaInstagram size={18} />
                            </a>
                            <a href="#" className="w-10 h-10 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors">
                                <FaFacebook size={18} />
                            </a>
                        </div>
                    </div>

                    {/* Card de agendamiento */}
                    <div className="bg-white rounded-3xl p-8 shadow-2xl">
                        <h3 className="text-xl font-black text-gray-800 mb-2">Agenda tu cita</h3>
                        <p className="text-sm text-gray-500 mb-6">Te contactaremos por WhatsApp para confirmar tu reserva.</p>
                        <div className="space-y-3">
                            <input type="text" placeholder="Tu nombre" className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm focus:outline-none focus:border-[#a42ca1] transition-colors" />
                            <input type="tel" placeholder="Tu WhatsApp" className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm focus:outline-none focus:border-[#a42ca1] transition-colors" />
                            <select className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm focus:outline-none focus:border-[#a42ca1] transition-colors text-gray-600">
                                <option value="">¿Qué servicio necesitas?</option>
                                {servicios.map(s => (
                                    <option key={s.id} value={s.nombre}>{s.nombre} — {moneda}{parseFloat(s.precio||0).toFixed(2)}</option>
                                ))}
                            </select>
                            <textarea placeholder="¿Algún comentario adicional?" rows={3}
                                className="w-full px-4 py-3 border-2 border-gray-100 rounded-xl text-sm focus:outline-none focus:border-[#a42ca1] transition-colors resize-none" />
                            <a href={waLink()} target="_blank" rel="noreferrer"
                                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-white text-sm shadow-lg hover:shadow-pink-300/40 transition-all hover:-translate-y-0.5"
                                style={{ background: 'linear-gradient(90deg,#811e86,#d82e88)' }}>
                                <FaWhatsapp size={16} /> Enviar por WhatsApp
                            </a>
                        </div>
                        <p className="text-[11px] text-gray-400 text-center mt-3 flex items-center justify-center gap-1">
                            <FaCheckCircle size={10} className="text-green-400" />
                            Respuesta en menos de 30 minutos
                        </p>
                    </div>
                </div>
            </section>

            {/* ── FOOTER ── */}
            <footer className="bg-gray-900 text-gray-400 py-8 px-6">
                <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center"
                            style={{ background: 'linear-gradient(135deg,#811e86,#d82e88)' }}>
                            <FaCut className="text-white" size={13} />
                        </div>
                        <span className="font-black text-white text-lg">{salonName}</span>
                    </div>
                    <p className="text-xs text-center">© 2026 {salonName} · Todos los derechos reservados</p>
                    <a href={waLink()} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 text-sm text-green-400 hover:text-green-300 transition-colors font-semibold">
                        <FaWhatsapp size={16} /> Contáctanos
                    </a>
                </div>
            </footer>

            {/* ── FAB WhatsApp flotante ── */}
            <a href={waLink()} target="_blank" rel="noreferrer"
                className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-green-500 hover:bg-green-400 rounded-full flex items-center justify-center shadow-2xl shadow-green-500/40 hover:scale-110 transition-all">
                <FaWhatsapp className="text-white" size={26} />
            </a>
        </div>
    );
}
