require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function insertarDatosFake() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_belleza_db'
    });

    console.log('Conectado. Insertando datos de prueba...\n');

    // --- USUARIOS ---
    const pass = await bcrypt.hash('pass123', 10);
    const passAdmin = await bcrypt.hash('admin123', 10);

    const usuarios = [
        ['Administrador',    'admin@salon.com',        passAdmin, 'admin'],
        ['María García',     'maria@salon.com',         pass,      'estilista'],
        ['Sofía López',      'sofia@salon.com',         pass,      'estilista'],
        ['Lucía Ramírez',    'lucia@salon.com',         pass,      'estilista'],
        ['Recepción',        'recepcion@salon.com',     pass,      'recepcionista'],
    ];
    for (const u of usuarios) {
        await conn.query(
            'INSERT IGNORE INTO usuarios (nombre, email, password, rol) VALUES (?,?,?,?)', u
        );
    }
    const [usRows] = await conn.query('SELECT id, rol FROM usuarios ORDER BY id ASC');
    const adminId = usRows.find(u => u.rol === 'admin').id;
    const estilistas = usRows.filter(u => u.rol === 'estilista').map(u => u.id);
    console.log('✔ usuarios');

    // --- CLIENTES ---
    const clientes = [
        ['Ana Torres',       '987123456', 'ana.torres@gmail.com'],
        ['Carmen Huanca',    '956234567', 'carmen.h@gmail.com'],
        ['Rosa Quispe',      '945345678', 'rosa.quispe@gmail.com'],
        ['Verónica Chávez',  '934456789', 'veronica.c@gmail.com'],
        ['Paola Medina',     '923567890', 'paola.medina@gmail.com'],
        ['Daniela Flores',   '912678901', 'dani.flores@gmail.com'],
        ['Milagros Ramos',   '901789012', 'mila.ramos@gmail.com'],
        ['Katia Vargas',     '998890123', 'katia.v@gmail.com'],
        ['Juana Paredes',    '975901234', 'juana.p@gmail.com'],
        ['Esperanza Niño',   '964012345', 'espe.nino@gmail.com'],
    ];
    for (const c of clientes) {
        await conn.query(
            'INSERT IGNORE INTO clientes (nombre, telefono, email) VALUES (?,?,?)', c
        );
    }
    const [clRows] = await conn.query('SELECT id FROM clientes ORDER BY id ASC');
    const clienteIds = clRows.map(r => r.id);
    console.log('✔ clientes');

    // --- SERVICIOS ---
    const servicios = [
        ['Corte de cabello mujer',   'Corte y peinado para dama',              35.00,  45],
        ['Corte de cabello hombre',  'Corte clásico o moderno para caballero', 20.00,  30],
        ['Tinte completo',           'Color completo con productos premium',   120.00, 120],
        ['Mechas / Balayage',        'Técnica de mechas o balayage',           150.00, 150],
        ['Tratamiento keratina',     'Alisado y nutrición con keratina',       200.00, 120],
        ['Manicure',                 'Limpieza, corte y esmaltado de uñas',     25.00,  45],
        ['Pedicure',                 'Tratamiento completo de pies',            30.00,  60],
        ['Depilación con cera',      'Depilación facial o corporal',            40.00,  45],
        ['Hidratación profunda',     'Mascarilla y tratamiento hidratante',     60.00,  60],
        ['Peinado para evento',      'Peinado especial para bodas o eventos',   80.00,  90],
    ];
    for (const s of servicios) {
        await conn.query(
            'INSERT IGNORE INTO servicios (nombre, descripcion, precio, duracion_minutos) VALUES (?,?,?,?)', s
        );
    }
    const [svRows] = await conn.query('SELECT id, precio FROM servicios ORDER BY id ASC');
    const servicioIds = svRows.map(r => r.id);
    console.log('✔ servicios');

    // --- PRODUCTOS ---
    const productos = [
        ['Shampoo Profesional 1L',        'Shampoo para cabello dañado',          45.00, 20],
        ['Acondicionador Profesional 1L',  'Hidratación intensa',                  42.00, 18],
        ['Tinte Rubio Cenizo N°8',         'Tinte permanente 60ml',                18.00, 30],
        ['Tinte Castaño Oscuro N°3',       'Tinte permanente 60ml',                18.00, 35],
        ['Tinte Rojo Intenso N°5',         'Tinte permanente 60ml',                18.00, 25],
        ['Mascarilla Keratina 500ml',      'Tratamiento reconstructor',             55.00, 15],
        ['Agua Oxigenada 20vol',           'Oxidante para tintes',                  12.00, 40],
        ['Cera Depilatoria Natural',       'Cera para depilación',                  22.00, 50],
        ['Esmalte Gel Rosa',               'Esmalte semipermanente',                 8.00, 60],
        ['Esmalte Gel Rojo',               'Esmalte semipermanente',                 8.00, 60],
        ['Aceite de Argán 100ml',          'Sérum finalizador',                     35.00, 22],
        ['Laca Fijador Fuerte',            'Spray fijador para peinados',           20.00, 30],
    ];
    for (const p of productos) {
        await conn.query(
            'INSERT IGNORE INTO productos (nombre, descripcion, precio, stock) VALUES (?,?,?,?)', p
        );
    }
    const [prRows] = await conn.query('SELECT id FROM productos ORDER BY id ASC');
    const productoIds = prRows.map(r => r.id);
    console.log('✔ productos');

    // --- PROVEEDORES ---
    const proveedores = [
        ['Distribuidora Belleza SAC',   '20501234567', '01-4445566', 'ventas@bellezasac.com',    'Jr. Lima 456, Lima'],
        ['Cosméticos del Norte EIRL',   '20609876543', '044-223344', 'info@cosmeticos.com',      'Av. Huancayo 789, Trujillo'],
        ['Beauty Supply Perú',          '20712345678', '01-6667788', 'pedidos@beautysupply.pe',  'Calle Los Olivos 321, Lima'],
    ];
    for (const p of proveedores) {
        await conn.query(
            'INSERT IGNORE INTO proveedores (nombre, ruc, telefono, email, direccion) VALUES (?,?,?,?,?)', p
        );
    }
    const [pvRows] = await conn.query('SELECT id FROM proveedores ORDER BY id ASC');
    const proveedorIds = pvRows.map(r => r.id);
    console.log('✔ proveedores');

    // --- CITAS (pasadas completadas, algunas canceladas, algunas futuras) ---
    const ahora = new Date();
    const fecha = (diasAtras, hora = '10:00:00') => {
        const d = new Date(ahora);
        d.setDate(d.getDate() - diasAtras);
        return d.toISOString().slice(0, 10) + ' ' + hora;
    };
    const fechaFutura = (diasAdelante, hora = '10:00:00') => {
        const d = new Date(ahora);
        d.setDate(d.getDate() + diasAdelante);
        return d.toISOString().slice(0, 10) + ' ' + hora;
    };

    const citasData = [
        // [cliente_id_idx, servicio_id_idx, estilista_idx, fecha, estado]
        [0, 0, 0, fecha(30, '09:00:00'), 'completada'],
        [0, 2, 0, fecha(25, '11:00:00'), 'completada'],
        [1, 0, 1, fecha(28, '09:30:00'), 'completada'],
        [1, 5, 1, fecha(14, '10:00:00'), 'completada'],
        [2, 3, 0, fecha(20, '14:00:00'), 'completada'],
        [2, 8, 1, fecha(10, '15:00:00'), 'completada'],
        [3, 1, 2, fecha(18, '09:00:00'), 'completada'],
        [3, 6, 2, fecha(5,  '11:00:00'), 'completada'],
        [4, 4, 0, fecha(15, '10:00:00'), 'completada'],
        [4, 9, 1, fecha(3,  '16:00:00'), 'completada'],
        [5, 0, 2, fecha(22, '08:30:00'), 'completada'],
        [5, 5, 0, fecha(8,  '10:30:00'), 'completada'],
        [6, 2, 1, fecha(12, '13:00:00'), 'completada'],
        [7, 7, 2, fecha(6,  '09:00:00'), 'completada'],
        [8, 1, 0, fecha(4,  '11:30:00'), 'completada'],
        [9, 3, 1, fecha(2,  '14:30:00'), 'completada'],
        [0, 5, 2, fecha(16, '10:00:00'), 'cancelada'],
        [2, 1, 0, fecha(9,  '09:00:00'), 'cancelada'],
        [4, 6, 1, fecha(1,  '15:00:00'), 'confirmada'],
        [6, 0, 2, fechaFutura(2, '10:00:00'), 'pendiente'],
        [7, 4, 0, fechaFutura(3, '11:00:00'), 'pendiente'],
        [8, 5, 1, fechaFutura(5, '09:30:00'), 'pendiente'],
        [9, 8, 2, fechaFutura(7, '14:00:00'), 'pendiente'],
    ];

    const citasInsertadas = [];
    for (const [ci, si, ei, fh, estado] of citasData) {
        const [r] = await conn.query(
            'INSERT INTO citas (cliente_id, servicio_id, usuario_id, fecha_hora, estado) VALUES (?,?,?,?,?)',
            [clienteIds[ci], servicioIds[si], estilistas[ei], fh, estado]
        );
        citasInsertadas.push({ id: r.insertId, estado, servicio_idx: si });
    }
    console.log('✔ citas');

    // --- VENTAS (solo para completadas) ---
    for (const cita of citasInsertadas.filter(c => c.estado === 'completada')) {
        const precio = svRows[cita.servicio_idx]?.precio || 50.00;
        await conn.query(
            'INSERT INTO ventas (cita_id, total, metodo_pago) VALUES (?,?,?)',
            [cita.id, precio, ['efectivo', 'tarjeta', 'transferencia'][Math.floor(Math.random() * 3)]]
        );
    }
    console.log('✔ ventas');

    // --- PAGOS (para completadas y confirmadas) ---
    for (const cita of citasInsertadas.filter(c => c.estado === 'completada' || c.estado === 'confirmada')) {
        const precio = svRows[cita.servicio_idx]?.precio || 50.00;
        await conn.query(
            'INSERT INTO pagos (cita_id, monto, metodo_pago) VALUES (?,?,?)',
            [cita.id, precio, ['efectivo', 'tarjeta', 'transferencia'][Math.floor(Math.random() * 3)]]
        );
    }
    console.log('✔ pagos');

    // --- GASTOS ---
    const gastos = [
        ['Compra de shampoo profesional',   'Reposición de stock mensual',  350.00, fecha(29).slice(0,10), 'insumos',       adminId],
        ['Pago de servicios básicos',       'Agua, luz e internet',         280.00, fecha(28).slice(0,10), 'servicios',     adminId],
        ['Nómina quincena - María',         'Pago estilista María García',  850.00, fecha(20).slice(0,10), 'nomina',        adminId],
        ['Nómina quincena - Sofía',         'Pago estilista Sofía López',   820.00, fecha(20).slice(0,10), 'nomina',        adminId],
        ['Mantenimiento secador Wella',     'Revisión y limpieza',           80.00, fecha(15).slice(0,10), 'mantenimiento', adminId],
        ['Compra de tintes y oxidantes',    'Pedido mensual de coloración',  420.00, fecha(12).slice(0,10), 'insumos',      adminId],
        ['Nómina quincena - María',         'Pago estilista María García',  850.00, fecha(5).slice(0,10),  'nomina',        adminId],
        ['Nómina quincena - Sofía',         'Pago estilista Sofía López',   820.00, fecha(5).slice(0,10),  'nomina',        adminId],
        ['Compra de materiales de limpieza','Desinfectantes y utensilios',   95.00, fecha(3).slice(0,10),  'otros',         adminId],
        ['Publicidad en redes sociales',    'Campaña mensual Facebook/Ig',  150.00, fecha(1).slice(0,10),  'otros',         adminId],
    ];
    for (const g of gastos) {
        await conn.query(
            'INSERT INTO gastos (concepto, descripcion, monto, fecha, categoria, usuario_id) VALUES (?,?,?,?,?,?)', g
        );
    }
    console.log('✔ gastos');

    // --- MANTENIMIENTO ---
    const mantenimientos = [
        ['Silla hidráulica 1',     'Revisión y ajuste de palanca hidráulica', fecha(60).slice(0,10), fecha(180).slice(0,10),  150.00, 'Completado'],
        ['Lavacabezas',            'Limpieza profunda y revisión de grifería', fecha(45).slice(0,10), fecha(135).slice(0,10), 80.00,  'Completado'],
        ['Secador Wella Pro',      'Cambio de carbones del motor',             fecha(15).slice(0,10), fechaFutura(75).slice(0,10), 60.00, 'Completado'],
        ['Plancha alisadora',      'Calibración de temperatura',               fecha(10).slice(0,10), fechaFutura(80).slice(0,10), 45.00, 'Completado'],
        ['Sistema eléctrico',      'Revisión de tablero e instalaciones',      fechaFutura(5).slice(0,10), fechaFutura(185).slice(0,10), 300.00, 'Pendiente'],
        ['Silla hidráulica 2',     'Mantenimiento preventivo programado',      fechaFutura(10).slice(0,10), fechaFutura(190).slice(0,10), 150.00, 'Pendiente'],
    ];
    for (const m of mantenimientos) {
        await conn.query(
            'INSERT INTO mantenimiento_fisico (equipo, descripcion, fecha_mantenimiento, proxima_fecha, costo, estado) VALUES (?,?,?,?,?,?)', m
        );
    }
    console.log('✔ mantenimiento_fisico');

    // --- STOCK inicial en almacén Principal ---
    for (const pid of productoIds) {
        await conn.query(
            'INSERT IGNORE INTO stock (producto_id, almacen_id, cantidad) VALUES (?,1,?)',
            [pid, Math.floor(Math.random() * 30) + 5]
        );
    }
    console.log('✔ stock');

    // --- COMPRAS ---
    const compras = [
        [proveedorIds[0], productoIds[0], 10, 38.00, fecha(25, '09:00:00'), adminId, 1, 'almacenado', fecha(24, '14:30:00')],
        [proveedorIds[0], productoIds[1], 10, 35.00, fecha(25, '09:00:00'), adminId, 1, 'almacenado', fecha(24, '14:45:00')],
        [proveedorIds[1], productoIds[2], 20, 14.00, fecha(18, '10:00:00'), adminId, 1, 'almacenado', fecha(17, '11:20:00')],
        [proveedorIds[1], productoIds[3], 20, 14.00, fecha(18, '10:00:00'), adminId, 1, 'almacenado', fecha(17, '11:35:00')],
        [proveedorIds[2], productoIds[5],  8, 48.00, fecha(12, '08:30:00'), adminId, 2, 'almacenado', fecha(11, '16:00:00')],
        [proveedorIds[2], productoIds[7], 15, 18.00, fecha(8,  '09:15:00'), adminId, 2, 'almacenado', fecha(7,  '10:50:00')],
        [proveedorIds[0], productoIds[6], 12,  9.00, fecha(5,  '11:00:00'), adminId, 1, 'almacenado', fecha(4,  '15:10:00')],
        [proveedorIds[1], productoIds[4], 15, 14.00, fechaFutura(1, '09:00:00'), adminId, 1, 'pendiente', null],
    ];
    for (const c of compras) {
        await conn.query(
            'INSERT INTO compras (proveedor_id, producto_id, cantidad, costo, fecha, usuario_id, almacen_destino_id, estado, fecha_almacenado) VALUES (?,?,?,?,?,?,?,?,?)', c
        );
    }
    console.log('✔ compras');

    // --- KARDEX (entradas por las compras almacenadas) ---
    const comprasAlmacenadas = compras.filter(c => c[7] === 'almacenado');
    for (const c of comprasAlmacenadas) {
        await conn.query(
            `INSERT INTO kardex (producto_id, almacen_id, tipo, cantidad, costo, referencia_tipo, usuario_id, notas)
             VALUES (?,?,?,?,?,?,?,?)`,
            [c[1], c[6], 'entrada', c[2], c[3], 'compra', c[5], 'Ingreso por compra']
        );
    }
    console.log('✔ kardex');

    // --- PLANES DE SUSCRIPCIÓN ---
    const planes = [
        ['Plan Básico',    'Incluye 4 cortes al mes',              120.00, 30, 4],
        ['Plan Premium',   'Cortes + 2 tratamientos al mes',       250.00, 30, 6],
        ['Plan VIP',       'Todos los servicios ilimitados',        450.00, 30, 99],
    ];
    for (const p of planes) {
        await conn.query(
            'INSERT IGNORE INTO suscripcion_planes (nombre, descripcion, precio, duracion_dias, servicios_incluidos) VALUES (?,?,?,?,?)', p
        );
    }
    console.log('✔ suscripcion_planes');

    await conn.end();
    console.log('\n✅ Datos de prueba insertados correctamente.');
    console.log('\nUsuarios creados:');
    console.log('  admin@salon.com     / admin123  (Administrador)');
    console.log('  maria@salon.com     / pass123   (Estilista)');
    console.log('  sofia@salon.com     / pass123   (Estilista)');
    console.log('  lucia@salon.com     / pass123   (Estilista)');
    console.log('  recepcion@salon.com / pass123   (Recepcionista)');
}

insertarDatosFake().catch(err => {
    console.error('Error insertando datos fake:', err.message);
    process.exit(1);
});
