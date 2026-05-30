import { useState, useEffect, useContext } from 'react';
import api from '../services/api';
import {
    Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, ArcElement, Filler
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import { ConfigContext } from '../context/ConfigContext';
import { FaUserTie, FaCut, FaWallet, FaChevronLeft, FaChevronRight, FaTimes, FaBan, FaReceipt } from 'react-icons/fa';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Title, Tooltip, Legend, Filler);

const MONTH_NAMES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MIN_YEAR  = 2026;
const MIN_MONTH = 1;

function Dashboard() {
    const { config } = useContext(ConfigContext);
    const [stats, setStats] = useState(null);

    const now = new Date();
    const [selectedYear,  setSelectedYear]  = useState(now.getFullYear());
    const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

    // Estados de modales
    const [showCitasModal,      setShowCitasModal]      = useState(false);
    const [showCanceladasModal, setShowCanceladasModal] = useState(false);
    const [showGastosModal,     setShowGastosModal]     = useState(false);
    const [showIngresosModal,   setShowIngresosModal]   = useState(false);
    const [showClientesModal,   setShowClientesModal]   = useState(false);
    const [listaCitas,       setListaCitas]       = useState([]);
    const [listaCanceladas,  setListaCanceladas]  = useState([]);
    const [listaGastos,      setListaGastos]      = useState([]);
    const [listaIngresos,    setListaIngresos]    = useState([]);
    const [listaClientes,    setListaClientes]    = useState([]);
    const [loadingModal,     setLoadingModal]     = useState(false);

    const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === now.getMonth() + 1;
    const canGoPrev = !(selectedYear === MIN_YEAR && selectedMonth === MIN_MONTH);
    const canGoNext = !isCurrentMonth;

    const goPrev = () => {
        if (!canGoPrev) return;
        if (selectedMonth === 1) { setSelectedYear(y => y - 1); setSelectedMonth(12); }
        else setSelectedMonth(m => m - 1);
    };
    const goNext = () => {
        if (!canGoNext) return;
        if (selectedMonth === 12) { setSelectedYear(y => y + 1); setSelectedMonth(1); }
        else setSelectedMonth(m => m + 1);
    };

    const fetchStats = async (year, month) => {
        try {
            const res = await api.get(`/dashboard/stats?year=${year}&month=${month}`);
            setStats(res.data);
        } catch (e) { console.error('Error cargando dashboard:', e); }
    };

    useEffect(() => {
        setStats(null);
        fetchStats(selectedYear, selectedMonth);
    }, [selectedYear, selectedMonth]);

    const firstDay = `${selectedYear}-${String(selectedMonth).padStart(2,'0')}-01`;
    const lastDay  = (() => {
        const d = new Date(selectedYear, selectedMonth, 0);
        return `${selectedYear}-${String(selectedMonth).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    })();

    const openModal = async (setter, showSetter, fetchFn) => {
        setLoadingModal(true);
        showSetter(true);
        try { setter(await fetchFn()); }
        catch (e) { console.error(e); }
        finally { setLoadingModal(false); }
    };

    const openCitasModal      = () => openModal(setListaCitas,      setShowCitasModal,      async () => (await api.get('/citas', { params: { startDate: firstDay, endDate: lastDay } })).data);
    const openCanceladasModal = () => openModal(setListaCanceladas, setShowCanceladasModal, async () => (await api.get('/citas', { params: { startDate: firstDay, endDate: lastDay, estado: 'cancelada' } })).data);
    const openGastosModal     = () => openModal(setListaGastos,     setShowGastosModal,     async () => (await api.get('/gastos', { params: { startDate: firstDay, endDate: lastDay } })).data);
    const openIngresosModal   = () => openModal(setListaIngresos,   setShowIngresosModal,   async () => {
        const [servicios, productos] = await Promise.all([
            api.get('/ventas',          { params: { startDate: firstDay, endDate: lastDay } }),
            api.get('/venta-mostrador', { params: { startDate: firstDay, endDate: lastDay } }),
        ]);
        const sRows = (servicios.data  || []).map(r => ({ ...r, _tipo: 'servicio' }));
        const pRows = (productos.data  || []).map(r => ({ ...r, _tipo: 'producto', servicio_nombre: r.producto_nombre }));
        return [...sRows, ...pRows].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    });
    const openClientesModal   = () => openModal(setListaClientes,   setShowClientesModal,   async () => (await api.get('/clientes', { params: { startDate: firstDay, endDate: lastDay } })).data);

    const fmtDate = (d) => { if (!d) return '—'; return new Date(d).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }); };
    const fmtMoney = (v) => `${config?.simbolo_moneda || '$'}${parseFloat(v || 0).toLocaleString()}`;
    const getFechaAtencion = (c) => (c.estado === 'completada' || c.estado === 'cancelada')
        ? fmtDate(c.fecha_hora)
        : <span className="text-amber-500 font-semibold text-xs">Pendiente</span>;

    if (!stats) return (
        <div className="flex justify-center items-center h-full">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-[#a42ca1]"></div>
        </div>
    );

    const moneda  = config?.simbolo_moneda || '$';
    const safeNum = (v, fb = 0) => { const n = parseFloat(v); return isNaN(n) ? fb : n; };

    const ingresos        = stats.ingresos        ?? { mes_actual: 0, mes_anterior: 0 };
    const clientes        = stats.clientes        ?? { total: 0, nuevos_mes: 0 };
    const citas           = stats.citas           ?? { total_mes: 0, completadas_mes: 0, canceladas_mes: 0 };
    const gastos          = stats.gastos          ?? { total_mes: 0 };
    const ingresosVsGastos     = stats.ingresosVsGastos     ?? [];
    const crecimientoSemanal   = stats.crecimientoSemanal   ?? [];
    const traficoSemanal       = stats.traficoSemanal       ?? [];

    // ── Bar chart Ingresos vs Gastos ──
    const ivgData = {
        labels: ingresosVsGastos.map(s => s.semana),
        datasets: [
            {
                label: 'Ingresos',
                data: ingresosVsGastos.map(s => s.ingresos),
                backgroundColor: 'rgba(34, 197, 94, 0.85)',
                borderRadius: 6, barPercentage: 0.55,
            },
            {
                label: 'Gastos',
                data: ingresosVsGastos.map(s => s.gastos),
                backgroundColor: 'rgba(239, 68, 68, 0.85)',
                borderRadius: 6, barPercentage: 0.55,
            },
        ]
    };
    const ivgOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: {
            legend: { display: true, position: 'top', labels: { usePointStyle: true, pointStyle: 'circle', font: { size: 11, weight: 'bold' } } },
            tooltip: { callbacks: { label: (c) => ` ${moneda}${c.parsed.y.toLocaleString()}` } }
        },
        scales: { y: { display: false }, x: { grid: { display: false } } }
    };

    // ── Bar chart Crecimiento Semanal ──
    const barData = {
        labels: crecimientoSemanal.map(s => s.semana),
        datasets: [
            { label: 'Citas',    data: crecimientoSemanal.map(s => s.citas),    backgroundColor: (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0,0,0,150); g.addColorStop(0,'#00d2ff'); g.addColorStop(1,'#3a7bd5'); return g; }, borderRadius: 6, barPercentage: 0.5 },
            { label: 'Clientes', data: crecimientoSemanal.map(s => s.clientes), backgroundColor: (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0,0,0,150); g.addColorStop(0,'#ff2a7a'); g.addColorStop(1,'#7a28cb'); return g; }, borderRadius: 6, barPercentage: 0.5 },
        ]
    };
    const barOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { display: false }, x: { grid: { display: false } } } };

    // ── Line chart ingresos diarios del mes ──
    const diasEnMes = new Date(selectedYear, selectedMonth, 0).getDate();
    const diasLabels = Array.from({ length: diasEnMes }, (_, i) => i + 1);
    const dailyMap = {};
    (stats.ingresosDiarios || []).forEach(r => { dailyMap[parseInt(r.dia)] = parseFloat(r.total); });
    const dailyData = diasLabels.map(d => dailyMap[d] || 0);

    const areaLineData = {
        labels: diasLabels.map(d => `${d}`),
        datasets: [{
            label: 'Ingresos', data: dailyData,
            borderColor: '#ff2a7a', borderWidth: 2.5, tension: 0.4, fill: true,
            backgroundColor: (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0,0,0,300); g.addColorStop(0,'rgba(255,42,122,0.35)'); g.addColorStop(1,'rgba(255,42,122,0.0)'); return g; },
            pointBackgroundColor: '#fff', pointBorderColor: '#ff2a7a', pointBorderWidth: 2,
            pointRadius: (ctx) => dailyData[ctx.dataIndex] > 0 ? 4 : 0,
            pointHoverRadius: 6,
        }]
    };
    const areaLineOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#ff2a7a', titleColor: '#fff', bodyColor: '#fff',
                callbacks: {
                    title: (items) => `Día ${items[0].label}`,
                    label: (c) => ` ${moneda}${c.parsed.y.toLocaleString()}`
                }
            }
        },
        scales: {
            y: { grid: { color: 'rgba(0,0,0,0.05)' }, ticks: { callback: (v) => `${moneda}${v}` } },
            x: { grid: { display: false }, ticks: { maxTicksLimit: 15, font: { size: 10 } } }
        }
    };

    // ── Spline tráfico ──
    const splineData = {
        labels: traficoSemanal.map(d => d.dia),
        datasets: [
            { data: traficoSemanal.map(d => d.nuevos),      borderColor: '#00d2ff', borderWidth: 3, tension: 0.4, pointRadius: 0 },
            { data: traficoSemanal.map(d => d.recurrentes), borderColor: '#ff2a7a', borderWidth: 3, tension: 0.4, pointRadius: 0 },
        ]
    };
    const splineOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: 'rgba(0,0,0,0.05)', borderDash: [5,5] }, ticks: { display: false } }, x: { grid: { color: 'rgba(0,0,0,0.05)' } } } };

    const balanceMes = safeNum(ingresos.mes_actual) - safeNum(gastos.total_mes);

    return (
        <div className="h-full bg-transparent p-2 sm:p-6 overflow-y-auto w-full text-gray-800" style={{ fontFamily: "'Inter', sans-serif" }}>

            {/* Header */}
            <div className="mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-[#a42ca1] to-[#3a1b75]">Resumen Analítico</h1>
                    <p className="text-gray-500 mt-2 font-medium">Monitorea el estatus general y rendimiento comercial del local.</p>
                </div>
                <div className="flex items-center gap-2 bg-white rounded-2xl px-5 py-3 shadow-sm border border-gray-100">
                    <button onClick={goPrev} disabled={!canGoPrev} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                        <FaChevronLeft size={13} />
                    </button>
                    <div className="text-center min-w-[140px]">
                        <p className="text-sm font-black text-gray-800">{MONTH_NAMES[selectedMonth - 1]} {selectedYear}</p>
                        {isCurrentMonth && <p className="text-[10px] text-[#a42ca1] font-bold mt-0.5">Mes actual</p>}
                    </div>
                    <button onClick={goNext} disabled={!canGoNext} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                        <FaChevronRight size={13} />
                    </button>
                </div>
            </div>

            {/* FILA 1: KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">

                <div onClick={openIngresosModal} className="bg-gradient-to-br from-[#ff2a7a] to-[#d81b60] text-white rounded-3xl p-6 shadow-xl shadow-pink-500/20 border border-[#ff2a7a]/50 flex flex-col justify-between transform transition hover:-translate-y-1 relative overflow-hidden cursor-pointer">
                    <div className="absolute -top-6 -right-6 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <span className="text-pink-100 text-xs font-bold uppercase tracking-wider">Ingresos Netos</span>
                        <div className="bg-white/20 p-2 rounded-xl text-white shadow-sm backdrop-blur-sm"><FaWallet size={20} /></div>
                    </div>
                    <div className="relative z-10">
                        <div className="text-3xl font-black drop-shadow-md">{moneda}{safeNum(ingresos.mes_actual).toLocaleString()}</div>
                        <div className="text-pink-100 text-[11px] mt-1.5 font-semibold">
                            Servicios {moneda}{safeNum(ingresos.servicios).toLocaleString()} · Prod. {moneda}{safeNum(ingresos.productos).toLocaleString()}
                        </div>
                        <div className="text-pink-100 text-[10px] mt-1 font-medium opacity-70">Mes anterior: {moneda}{safeNum(ingresos.mes_anterior).toLocaleString()}</div>
                    </div>
                </div>

                <div onClick={openClientesModal} className="bg-gradient-to-br from-[#a42ca1] to-[#7d1b82] text-white rounded-3xl p-6 shadow-xl shadow-purple-500/20 border border-[#a42ca1]/50 flex flex-col justify-between transform transition hover:-translate-y-1 relative overflow-hidden cursor-pointer">
                    <div className="absolute -bottom-6 -right-6 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <span className="text-purple-200 text-xs font-bold uppercase tracking-wider">Total Clientes</span>
                        <div className="bg-white/20 p-2 rounded-xl text-white shadow-sm backdrop-blur-sm"><FaUserTie size={20} /></div>
                    </div>
                    <div className="relative z-10">
                        <div className="text-3xl font-black drop-shadow-md">{clientes.total}</div>
                        <div className="text-purple-100 text-[11px] mt-2 font-medium opacity-80">+{clientes.nuevos_mes} nuevos este mes · clic para ver</div>
                    </div>
                </div>

                <div onClick={openCitasModal} className="bg-gradient-to-br from-[#00d2ff] to-[#3a7bd5] text-white rounded-3xl p-6 shadow-xl shadow-cyan-500/20 border border-[#00d2ff]/50 flex flex-col justify-between transform transition hover:-translate-y-1 relative overflow-hidden cursor-pointer">
                    <div className="absolute -top-6 -left-6 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <span className="text-cyan-100 text-xs font-bold uppercase tracking-wider">Citas Programadas</span>
                        <div className="bg-white/20 p-2 rounded-xl text-white shadow-sm backdrop-blur-sm"><FaCut size={20} /></div>
                    </div>
                    <div className="relative z-10">
                        <div className="text-3xl font-black drop-shadow-md">{citas.total_mes}</div>
                        <div className="text-cyan-50 text-[11px] mt-2 font-bold opacity-70">Este mes · clic para ver lista</div>
                    </div>
                </div>

                <div onClick={openCanceladasModal} className="bg-gradient-to-br from-[#3a1b75] to-[#1e1a3b] text-white rounded-3xl p-6 shadow-xl shadow-indigo-500/20 border border-[#3a1b75]/50 flex flex-col justify-between transform transition hover:-translate-y-1 relative overflow-hidden cursor-pointer">
                    <div className="absolute -top-6 -right-6 w-24 h-24 bg-white opacity-10 rounded-full blur-xl"></div>
                    <div className="flex justify-between items-start mb-4 relative z-10">
                        <span className="text-purple-200 text-xs font-bold uppercase tracking-wider">Citas Canceladas</span>
                        <div className="bg-white/20 p-2 rounded-xl text-white shadow-sm backdrop-blur-sm"><FaBan size={20} /></div>
                    </div>
                    <div className="relative z-10">
                        <div className="text-3xl font-black drop-shadow-md">{citas.canceladas_mes}</div>
                        <div className="text-purple-200 text-[11px] mt-2 font-bold opacity-70">Este mes · clic para ver lista</div>
                    </div>
                </div>
            </div>

            {/* FILA 2: Crecimiento Semanal + Ingresos vs Gastos */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">

                <div className="lg:col-span-2 bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-widest">Crecimiento Semanal</h3>
                        <div className="bg-gray-50 text-gray-500 px-4 py-1.5 rounded-lg text-xs font-bold border border-gray-100">Citas vs Clientes</div>
                    </div>
                    <div className="flex-1 w-full min-h-[220px]">
                        <Bar data={barData} options={barOptions} />
                    </div>
                </div>

                {/* Ingresos vs Gastos */}
                <div className="lg:col-span-1 bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-widest">Ingresos vs Gastos</h3>
                        <button
                            onClick={openGastosModal}
                            className="text-[10px] font-bold text-white bg-red-400 hover:bg-red-500 px-3 py-1.5 rounded-lg transition-colors"
                        >
                            Ver gastos
                        </button>
                    </div>
                    {/* Balance del mes */}
                    <div className={`text-center mb-4 px-3 py-2 rounded-xl text-sm font-bold ${balanceMes >= 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'}`}>
                        Balance: {moneda}{balanceMes.toLocaleString()} {balanceMes >= 0 ? '✅' : '⚠️'}
                    </div>
                    <div className="flex-1 w-full min-h-[180px]">
                        <Bar data={ivgData} options={ivgOptions} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400 font-medium mt-3">
                        <span>Gastos: <span className="text-red-500 font-bold">{fmtMoney(gastos.total_mes)}</span></span>
                        <span>Ingresos: <span className="text-green-500 font-bold">{fmtMoney(ingresos.mes_actual)}</span></span>
                    </div>
                </div>
            </div>

            {/* FILA 3: Gráfica ingresos año + Spline tráfico */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
                <div className="lg:col-span-2 bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-widest">Ingresos por Día</h3>
                        <div className="bg-gray-50 text-gray-500 px-4 py-1.5 rounded-lg text-xs font-bold">{MONTH_NAMES[selectedMonth - 1]} {selectedYear}</div>
                    </div>
                    <div className="flex-1 w-full min-h-[220px]">
                        <Line data={areaLineData} options={areaLineOptions} />
                    </div>
                </div>

                <div className="lg:col-span-1 bg-white rounded-3xl p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col">
                    <div className="flex flex-col mb-6">
                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Comparativa Tráfico</h3>
                        <div className="flex justify-start space-x-4">
                            <div className="flex items-center text-[10px] font-bold text-gray-500 uppercase">
                                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 mr-2"></span> Nuevos
                            </div>
                            <div className="flex items-center text-[10px] font-bold text-gray-500 uppercase">
                                <span className="w-2.5 h-2.5 rounded-full bg-pink-500 mr-2"></span> Recurrentes
                            </div>
                        </div>
                    </div>
                    <div className="flex-1 w-full min-h-[160px]">
                        <Line data={splineData} options={splineOptions} />
                    </div>
                </div>
            </div>

            {/* ── MODALES ── */}

            {/* Modal Citas Programadas */}
            {showCitasModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[85vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <div><h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><FaCut className="text-[#00d2ff]" /> Citas Programadas</h3><p className="text-sm text-gray-400 mt-1">{MONTH_NAMES[selectedMonth-1]} {selectedYear}</p></div>
                            <button onClick={() => setShowCitasModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"><FaTimes size={18} /></button>
                        </div>
                        <div className="overflow-auto flex-1 p-6">
                            {loadingModal ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-[#00d2ff]"></div></div>
                            : listaCitas.length === 0 ? <p className="text-center text-gray-400 py-12">No hay citas en este mes.</p>
                            : <table className="w-full text-left border-collapse text-sm">
                                <thead><tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                                    <th className="pb-3 font-semibold">Cliente</th><th className="pb-3 font-semibold">Servicio</th><th className="pb-3 font-semibold">Fecha de Atención</th><th className="pb-3 font-semibold">Estado</th>
                                </tr></thead>
                                <tbody>{listaCitas.map(c => {
                                    const cls = { pendiente:'bg-amber-100 text-amber-700', confirmada:'bg-blue-100 text-blue-700', completada:'bg-green-100 text-green-700', cancelada:'bg-red-100 text-red-700' }[c.estado] || 'bg-gray-100 text-gray-700';
                                    return <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50/50">
                                        <td className="py-3 font-medium text-gray-800">{c.cliente_nombre}</td>
                                        <td className="py-3 text-gray-600">{c.servicio_nombre}</td>
                                        <td className="py-3 text-gray-500">{getFechaAtencion(c)}</td>
                                        <td className="py-3"><span className={`px-2 py-1 rounded-full text-xs font-bold ${cls}`}>{c.estado}</span></td>
                                    </tr>;
                                })}</tbody>
                            </table>}
                        </div>
                        <div className="p-4 border-t border-gray-100 text-right"><span className="text-xs text-gray-400">{listaCitas.length} cita(s)</span></div>
                    </div>
                </div>
            )}

            {/* Modal Citas Canceladas */}
            {showCanceladasModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[85vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <div><h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><FaBan className="text-red-400" /> Citas Canceladas</h3><p className="text-sm text-gray-400 mt-1">{MONTH_NAMES[selectedMonth-1]} {selectedYear}</p></div>
                            <button onClick={() => setShowCanceladasModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"><FaTimes size={18} /></button>
                        </div>
                        <div className="overflow-auto flex-1 p-6">
                            {loadingModal ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-red-400"></div></div>
                            : listaCanceladas.length === 0 ? <p className="text-center text-gray-400 py-12">No hay citas canceladas en este mes.</p>
                            : <table className="w-full text-left border-collapse text-sm">
                                <thead><tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                                    <th className="pb-3 font-semibold">Cliente</th><th className="pb-3 font-semibold">Servicio</th><th className="pb-3 font-semibold">Estilista</th><th className="pb-3 font-semibold">Fecha de la Cita</th>
                                </tr></thead>
                                <tbody>{listaCanceladas.map(c => (
                                    <tr key={c.id} className="border-b border-gray-50 hover:bg-red-50/30">
                                        <td className="py-3 font-medium text-gray-800">{c.cliente_nombre}</td>
                                        <td className="py-3 text-gray-600">{c.servicio_nombre}</td>
                                        <td className="py-3 text-gray-500">{c.estilista_nombre}</td>
                                        <td className="py-3 text-gray-500">{fmtDate(c.fecha_hora)}</td>
                                    </tr>
                                ))}</tbody>
                            </table>}
                        </div>
                        <div className="p-4 border-t border-gray-100 text-right"><span className="text-xs text-gray-400">{listaCanceladas.length} cita(s)</span></div>
                    </div>
                </div>
            )}

            {/* Modal Gastos */}
            {showGastosModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <div><h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><FaReceipt className="text-red-400" /> Gastos del Mes</h3><p className="text-sm text-gray-400 mt-1">{MONTH_NAMES[selectedMonth-1]} {selectedYear} · Total: <span className="text-red-500 font-bold">{fmtMoney(gastos.total_mes)}</span></p></div>
                            <button onClick={() => setShowGastosModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"><FaTimes size={18} /></button>
                        </div>
                        <div className="overflow-auto flex-1 p-6">
                            {loadingModal ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-red-400"></div></div>
                            : listaGastos.length === 0 ? <p className="text-center text-gray-400 py-12">No hay gastos registrados en este mes.</p>
                            : <table className="w-full text-left border-collapse text-sm">
                                <thead><tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                                    <th className="pb-3 font-semibold">Concepto</th><th className="pb-3 font-semibold">Categoría</th><th className="pb-3 font-semibold">Fecha</th><th className="pb-3 font-semibold text-right">Monto</th>
                                </tr></thead>
                                <tbody>{listaGastos.map(g => (
                                    <tr key={g.id} className="border-b border-gray-50 hover:bg-red-50/20">
                                        <td className="py-3 font-medium text-gray-800">{g.concepto}</td>
                                        <td className="py-3"><span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">{g.categoria || '—'}</span></td>
                                        <td className="py-3 text-gray-500">{fmtDate(g.fecha)}</td>
                                        <td className="py-3 text-right font-bold text-red-500">{fmtMoney(g.monto)}</td>
                                    </tr>
                                ))}</tbody>
                            </table>}
                        </div>
                        <div className="p-4 border-t border-gray-100 text-right"><span className="text-xs text-gray-400">{listaGastos.length} gasto(s)</span></div>
                    </div>
                </div>
            )}

            {/* Modal Ingresos */}
            {showIngresosModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <div>
                                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><FaWallet className="text-pink-500" /> Ingresos del Mes</h3>
                                <p className="text-sm text-gray-400 mt-1">{MONTH_NAMES[selectedMonth-1]} {selectedYear} · Total: <span className="text-green-600 font-bold">{fmtMoney(ingresos.mes_actual)}</span></p>
                                <div className="flex gap-3 mt-2">
                                    <span className="text-xs bg-purple-50 text-purple-600 font-semibold px-2 py-0.5 rounded-full">Servicios: {fmtMoney(ingresos.servicios)}</span>
                                    <span className="text-xs bg-pink-50 text-pink-600 font-semibold px-2 py-0.5 rounded-full">Productos: {fmtMoney(ingresos.productos)}</span>
                                </div>
                            </div>
                            <button onClick={() => setShowIngresosModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"><FaTimes size={18} /></button>
                        </div>
                        <div className="overflow-auto flex-1 p-6">
                            {loadingModal ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-pink-500"></div></div>
                            : listaIngresos.length === 0 ? <p className="text-center text-gray-400 py-12">No hay ingresos en este mes.</p>
                            : <table className="w-full text-left border-collapse text-sm">
                                <thead><tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                                    <th className="pb-3 font-semibold">Tipo</th><th className="pb-3 font-semibold">Descripción</th><th className="pb-3 font-semibold">Cliente</th><th className="pb-3 font-semibold">Fecha</th><th className="pb-3 font-semibold text-right">Monto</th>
                                </tr></thead>
                                <tbody>{listaIngresos.map((v, i) => (
                                    <tr key={`${v._tipo}-${v.id}-${i}`} className="border-b border-gray-50 hover:bg-pink-50/20">
                                        <td className="py-3">
                                            {v._tipo === 'producto'
                                                ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-pink-100 text-pink-600">Producto</span>
                                                : <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-600">Servicio</span>
                                            }
                                        </td>
                                        <td className="py-3 font-medium text-gray-800">{v.servicio_nombre || <span className="text-gray-400 italic">—</span>}</td>
                                        <td className="py-3 text-gray-600">{v.cliente_nombre || '—'}</td>
                                        <td className="py-3 text-gray-500">{fmtDate(v.fecha)}</td>
                                        <td className="py-3 text-right font-bold text-green-600">{fmtMoney(v.total)}</td>
                                    </tr>
                                ))}</tbody>
                            </table>}
                        </div>
                        <div className="p-4 border-t border-gray-100 text-right"><span className="text-xs text-gray-400">{listaIngresos.length} registro(s)</span></div>
                    </div>
                </div>
            )}

            {/* Modal Clientes */}
            {showClientesModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh]">
                        <div className="flex justify-between items-center p-6 border-b border-gray-100">
                            <div><h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><FaUserTie className="text-[#a42ca1]" /> Directorio de Clientes</h3><p className="text-sm text-gray-400 mt-1">Total registrados hasta {MONTH_NAMES[selectedMonth-1]} {selectedYear}</p></div>
                            <button onClick={() => setShowClientesModal(false)} className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"><FaTimes size={18} /></button>
                        </div>
                        <div className="overflow-auto flex-1 p-6">
                            {loadingModal ? <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-t-2 border-[#a42ca1]"></div></div>
                            : listaClientes.length === 0 ? <p className="text-center text-gray-400 py-12">No hay clientes registrados.</p>
                            : <table className="w-full text-left border-collapse text-sm">
                                <thead><tr className="border-b-2 border-gray-100 text-gray-500 text-xs uppercase tracking-wider">
                                    <th className="pb-3 font-semibold">Nombre</th><th className="pb-3 font-semibold">Teléfono</th><th className="pb-3 font-semibold">Email</th>
                                </tr></thead>
                                <tbody>{listaClientes.map(c => (
                                    <tr key={c.id} className="border-b border-gray-50 hover:bg-purple-50/20">
                                        <td className="py-3 font-medium text-gray-800">{c.nombre}</td>
                                        <td className="py-3 text-gray-600">{c.telefono || '—'}</td>
                                        <td className="py-3 text-gray-500">{c.email || '—'}</td>
                                    </tr>
                                ))}</tbody>
                            </table>}
                        </div>
                        <div className="p-4 border-t border-gray-100 text-right"><span className="text-xs text-gray-400">{listaClientes.length} cliente(s)</span></div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Dashboard;
