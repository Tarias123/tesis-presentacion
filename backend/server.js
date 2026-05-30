require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
    .split(',')
    .map(o => o.trim());

app.use(cors({
    origin: (origin, callback) => {
        // Permitir peticiones sin origin (Postman, mobile, server-to-server)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        callback(new Error(`CORS: origen no permitido — ${origin}`));
    },
    credentials: true
}));
app.use(express.json());

// Main Entry Point Route
app.get('/', (req, res) => {
    res.send('API Salón de Belleza Funcionando!');
});

// Middleware de autenticación
const authMiddleware = require('./middleware/authMiddleware');
const roleMiddleware = require('./middleware/roleMiddleware');

const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const clientesRoutes = require('./routes/clientes');
const serviciosRoutes = require('./routes/servicios');
const citasRoutes = require('./routes/citas');
const dashboardRoutes = require('./routes/dashboard');
const authRoutes = require('./routes/auth');
const usuariosRoutes = require('./routes/usuarios');
const ventasRoutes = require('./routes/ventas');
const inventarioRoutes = require('./routes/inventario');
const reportesRoutes = require('./routes/reportes');
const gastosRoutes = require('./routes/gastos');
const configuracionRoutes = require('./routes/configuracion');
const pagosRoutes = require('./routes/pagos');
const galeriaRoutes = require('./routes/galeria');
const mantenimientoRoutes = require('./routes/mantenimiento');
const boletasRoutes = require('./routes/boletas');
const notificacionesRoutes = require('./routes/notificaciones');
const databaseRoutes = require('./routes/database');
const proveedoresRoutes = require('./routes/proveedores');
const almacenesRoutes = require('./routes/almacenes');
const kardexRoutes = require('./routes/kardex');
const comprasRoutes = require('./routes/compras');
const ventaMostradorRoutes = require('./routes/ventaMostrador');

app.use('/api/auth', authRoutes); // Público
app.use('/api/clientes', authMiddleware, clientesRoutes); // Protegido
app.use('/api/servicios', authMiddleware, serviciosRoutes); // Protegido
app.use('/api/citas', authMiddleware, citasRoutes); // Protegido
app.use('/api/dashboard', authMiddleware, dashboardRoutes); // Protegido
app.use('/api/usuarios', authMiddleware, usuariosRoutes); // Protegido
app.use('/api/ventas', authMiddleware, ventasRoutes); // Protegido
app.use('/api/inventario', authMiddleware, inventarioRoutes); // Protegido
app.use('/api/reportes', authMiddleware, reportesRoutes); // Protegido
app.use('/api/gastos', authMiddleware, gastosRoutes); // Protegido
app.use('/api/configuracion', configuracionRoutes); // La protección es por ruta dentro del controlador
app.use('/api/pagos', authMiddleware, pagosRoutes); // Protegido
app.use('/api/galeria', authMiddleware, galeriaRoutes); // Protegido
app.use('/api/mantenimiento', authMiddleware, mantenimientoRoutes); // Protegido
app.use('/api/boletas', authMiddleware, boletasRoutes); // Protegido
app.use('/api/notificaciones', authMiddleware, notificacionesRoutes); // Protegido
app.use('/api/database', authMiddleware, roleMiddleware(['admin']), databaseRoutes); // Solo admin
app.use('/api/proveedores', authMiddleware, proveedoresRoutes); // Protegido
app.use('/api/almacenes', authMiddleware, almacenesRoutes); // Protegido
app.use('/api/kardex', authMiddleware, kardexRoutes); // Protegido
app.use('/api/compras', authMiddleware, comprasRoutes); // Protegido
app.use('/api/venta-mostrador', authMiddleware, ventaMostradorRoutes); // Protegido

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
