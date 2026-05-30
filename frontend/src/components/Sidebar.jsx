import { useContext, useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
    FaHome, FaCog, FaSignOutAlt, FaUsers, FaCut, FaCalendarAlt,
    FaUserTie, FaMoneyBillWave, FaBoxOpen, FaChartBar, FaWallet,
    FaReceipt, FaTruck, FaWarehouse, FaClipboardList, FaShoppingCart,
    FaFlask, FaSort, FaCheck, FaStore
} from 'react-icons/fa';
import { AuthContext } from '../context/AuthContext';
import { ConfigContext } from '../context/ConfigContext';

// ── Definición de todos los módulos ──────────────────────────────────────────
const ALL_NAV_ITEMS = [
    { id: 'dashboard',     to: '/dashboard',     Icon: FaHome,          label: 'Inicio',      adminOnly: false },
    { id: 'clientes',      to: '/clientes',      Icon: FaUsers,         label: 'Clientes',    adminOnly: false },
    { id: 'proveedores',   to: '/proveedores',   Icon: FaTruck,         label: 'Proveedores', adminOnly: false },
    { id: 'servicios',     to: '/servicios',     Icon: FaCut,           label: 'Servicios',   adminOnly: false },
    { id: 'inventario',    to: '/inventario',    Icon: FaBoxOpen,       label: 'Productos',   adminOnly: false },
    { id: 'almacenes',     to: '/almacenes',     Icon: FaWarehouse,     label: 'Almacenes',   adminOnly: false },
    { id: 'consumos',      to: '/consumos',      Icon: FaFlask,         label: 'Consumos',    adminOnly: false },
    { id: 'usuarios',      to: '/usuarios',      Icon: FaUserTie,       label: 'Personal',    adminOnly: true  },
    { id: 'compras',       to: '/compras',       Icon: FaShoppingCart,  label: 'Compras',     adminOnly: false },
    { id: 'gastos',        to: '/gastos',        Icon: FaWallet,        label: 'Gastos',      adminOnly: false },
    { id: 'kardex',        to: '/kardex',        Icon: FaClipboardList, label: 'Kardex',      adminOnly: false },
    { id: 'citas',         to: '/citas',         Icon: FaCalendarAlt,   label: 'Citas',       adminOnly: false },
    { id: 'ventamostrador', to: '/venta-mostrador', Icon: FaStore,         label: 'Mostrador',   adminOnly: false },
    { id: 'ventas',         to: '/ventas',          Icon: FaMoneyBillWave, label: 'Ventas',      adminOnly: false },
    { id: 'boletas',       to: '/boletas',       Icon: FaReceipt,       label: 'Boletas',     adminOnly: false },
    { id: 'reportes',      to: '/reportes',      Icon: FaChartBar,      label: 'Reportes',    adminOnly: true  },
    { id: 'configuracion', to: '/configuracion', Icon: FaCog,           label: 'Ajustes',     adminOnly: true  },
];

const STORAGE_KEY = 'sidebar_order_v1';

function getInitialOrder() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (!Array.isArray(saved) || saved.length === 0) return ALL_NAV_ITEMS.map(i => i.id);
        // Mantener items nuevos al final si se añaden en futuras versiones
        const allIds = ALL_NAV_ITEMS.map(i => i.id);
        const valid  = saved.filter(id => allIds.includes(id));
        const extras = allIds.filter(id => !valid.includes(id));
        return [...valid, ...extras];
    } catch {
        return ALL_NAV_ITEMS.map(i => i.id);
    }
}

function Sidebar({ isOpen, closeSidebar }) {
    const { logout, user }  = useContext(AuthContext);
    const { config }        = useContext(ConfigContext);
    const navigate          = useNavigate();

    const [order, setOrder]           = useState(getInitialOrder);
    const [isReordering, setIsReordering] = useState(false);
    const [dragOverId, setDragOverId] = useState(null);
    const draggedId = useRef(null);

    // Guardar orden en localStorage cada vez que cambia
    useEffect(() => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(order));
    }, [order]);

    const handleLogout = () => { logout(); navigate('/login'); };

    const getInitials = (name) => {
        if (!name) return 'AD';
        const words = name.split(' ');
        return words.length > 1
            ? (words[0][0] + words[1][0]).toUpperCase()
            : name.substring(0, 2).toUpperCase();
    };

    // ── Drag & Drop handlers ────────────────────────────────────────────────
    const onDragStart = (e, id) => {
        draggedId.current = id;
        e.dataTransfer.effectAllowed = 'move';
    };

    const onDragEnter = (id) => {
        if (!draggedId.current || draggedId.current === id) return;
        setDragOverId(id);
        setOrder(prev => {
            const next    = [...prev];
            const fromIdx = next.indexOf(draggedId.current);
            const toIdx   = next.indexOf(id);
            if (fromIdx < 0 || toIdx < 0) return prev;
            next.splice(fromIdx, 1);
            next.splice(toIdx, 0, draggedId.current);
            return next;
        });
    };

    const onDragEnd = () => {
        draggedId.current = null;
        setDragOverId(null);
    };

    const onDragOver = (e) => e.preventDefault();

    // ── Items filtrados por rol y ordenados ─────────────────────────────────
    const visibleItems = order
        .map(id => ALL_NAV_ITEMS.find(i => i.id === id))
        .filter(item => item && (!item.adminOnly || user?.rol === 'admin'));

    return (
        <aside
            className={`${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:relative w-32 flex flex-col items-center py-8 rounded-r-3xl m-0 shadow-lg h-full flex-shrink-0 transition-transform duration-300 ease-in-out`}
            style={{ background: 'linear-gradient(180deg, #a42ca1 0%, #31186b 100%)', zIndex: 50 }}
        >
            {/* Indicador lateral activo */}
            <div className="absolute right-0 top-[180px] w-3 h-3 bg-white rounded-full translate-x-1.5 shadow-md border-2 border-[#a42ca1]" />

            {/* Logo */}
            <div
                className="h-20 w-20 rounded-full flex items-center justify-center text-white text-2xl font-bold shadow-lg mb-6 overflow-hidden bg-cover bg-center"
                style={{
                    background: config?.logo_url
                        ? `url(${config.logo_url}) no-repeat center center / cover`
                        : 'linear-gradient(135deg, #d82e88 0%, #651b75 100%)',
                    boxShadow: '0 4px 15px rgba(0,0,0,0.2)'
                }}
            >
                {!config?.logo_url && (config?.nombre_empresa ? getInitials(config.nombre_empresa) : 'AD')}
            </div>

            {/* Botón reordenar */}
            <button
                onClick={() => setIsReordering(r => !r)}
                title={isReordering ? 'Guardar orden' : 'Reordenar módulos'}
                className={`mb-4 flex items-center justify-center w-8 h-8 rounded-full transition-all shadow-md text-white text-xs font-bold
                    ${isReordering
                        ? 'bg-green-400 hover:bg-green-500 scale-110'
                        : 'bg-white/20 hover:bg-white/40'
                    }`}
            >
                {isReordering ? <FaCheck size={13} /> : <FaSort size={13} />}
            </button>

            {/* Nav items */}
            <nav
                className="flex-1 w-full flex flex-col items-center text-white relative overflow-y-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                onClick={() => { if (!isReordering && window.innerWidth < 768) closeSidebar(); }}
            >
                {visibleItems.map(({ id, to, Icon, label }) => {
                    const isDragging = draggedId.current === id;
                    const isOver     = dragOverId === id;

                    return (
                        <div
                            key={id}
                            draggable={isReordering}
                            onDragStart={isReordering ? (e) => onDragStart(e, id) : undefined}
                            onDragEnter={isReordering ? () => onDragEnter(id)     : undefined}
                            onDragOver={isReordering  ? onDragOver                : undefined}
                            onDragEnd={isReordering   ? onDragEnd                 : undefined}
                            className={`
                                flex flex-col items-center mb-5 select-none transition-all duration-150
                                ${isReordering ? 'sidebar-wiggle' : ''}
                                ${isDragging   ? 'opacity-40 scale-90' : ''}
                                ${isOver && !isDragging ? 'scale-110' : ''}
                            `}
                            style={isReordering
                                ? { animationDelay: `${Math.random() * 0.15}s` }
                                : undefined
                            }
                        >
                            {isReordering ? (
                                // En modo reorden: div en lugar de NavLink para no navegar
                                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-white/20 text-white ring-2 ring-white/50 shadow-lg">
                                    <Icon size={22} />
                                </div>
                            ) : (
                                <NavLink
                                    to={to}
                                    className={({ isActive }) =>
                                        `flex items-center justify-center w-14 h-14 rounded-full transition-all
                                        ${isActive ? 'bg-white text-[#7d1b82] shadow-md' : 'hover:bg-white/20 text-white'}`
                                    }
                                >
                                    <Icon size={22} />
                                </NavLink>
                            )}
                            <span className={`text-xs font-semibold mt-1 opacity-90 ${isReordering ? 'text-yellow-200' : ''}`}>
                                {label}
                            </span>
                        </div>
                    );
                })}
            </nav>

            {/* Logout */}
            <div className="mt-auto flex flex-col items-center">
                <button
                    onClick={handleLogout}
                    className="flex items-center justify-center w-14 h-14 rounded-2xl bg-[#4b1670] hover:bg-[#340b54] text-white transition-all shadow-md"
                    title="Cerrar Sesión"
                >
                    <FaSignOutAlt size={22} />
                </button>
                <span className="text-xs font-semibold mt-2 text-[#463261]">Salir</span>
            </div>
        </aside>
    );
}

export default Sidebar;
