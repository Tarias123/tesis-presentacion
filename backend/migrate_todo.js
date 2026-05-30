require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function runMigrations() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    console.log('Conectado a MySQL.\n');

    await conn.query(`CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME || 'salon_belleza_db'}`);
    await conn.query(`USE ${process.env.DB_NAME || 'salon_belleza_db'}`);
    console.log('Base de datos lista.\n');

    // --- TABLAS BASE ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS usuarios (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(100) NOT NULL,
            email VARCHAR(100) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            rol ENUM('admin','recepcionista','estilista') DEFAULT 'recepcionista',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ usuarios');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS clientes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(100) NOT NULL,
            telefono VARCHAR(20),
            email VARCHAR(100),
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ clientes');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS servicios (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(100) NOT NULL,
            descripcion TEXT,
            precio DECIMAL(10,2) NOT NULL,
            duracion_minutos INT NOT NULL,
            imagen_url VARCHAR(500) DEFAULT NULL,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ servicios');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS citas (
            id INT AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT NOT NULL,
            servicio_id INT NOT NULL,
            usuario_id INT NOT NULL,
            fecha_hora DATETIME NOT NULL,
            estado ENUM('pendiente','confirmada','completada','cancelada') DEFAULT 'pendiente',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
            FOREIGN KEY (servicio_id) REFERENCES servicios(id) ON DELETE CASCADE,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
        )
    `);
    console.log('✔ citas');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS ventas (
            id INT AUTO_INCREMENT PRIMARY KEY,
            cita_id INT NULL,
            total DECIMAL(10,2) NOT NULL,
            metodo_pago ENUM('efectivo','tarjeta','transferencia') DEFAULT 'efectivo',
            fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ ventas');

    // --- INVENTARIO ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS productos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(150) NOT NULL,
            descripcion TEXT,
            precio DECIMAL(10,2) NOT NULL,
            stock INT DEFAULT 0,
            imagen_url VARCHAR(500) NULL,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ productos');

    // --- GASTOS ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS gastos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            concepto VARCHAR(255) NOT NULL,
            descripcion TEXT,
            monto DECIMAL(10,2) NOT NULL,
            fecha DATE NOT NULL,
            categoria ENUM('servicios','insumos','nomina','mantenimiento','otros') DEFAULT 'otros',
            usuario_id INT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ gastos');

    // --- PAGOS ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS pagos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            cita_id INT NOT NULL,
            monto DECIMAL(10,2) NOT NULL,
            metodo_pago ENUM('efectivo','tarjeta','transferencia','suscripcion') DEFAULT 'efectivo',
            fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE CASCADE
        )
    `);
    console.log('✔ pagos');

    // --- BOLETAS ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS boletas (
            id INT AUTO_INCREMENT PRIMARY KEY,
            ticket_code VARCHAR(30) NOT NULL UNIQUE,
            cita_id INT,
            pago_id INT,
            cliente_nombre VARCHAR(150),
            estilista_nombre VARCHAR(150),
            servicio_nombre VARCHAR(150),
            monto_pagado DECIMAL(10,2),
            metodo_pago VARCHAR(50),
            total_abonado DECIMAL(10,2),
            total_servicio DECIMAL(10,2),
            estado_pago VARCHAR(20) DEFAULT 'pendiente',
            saldo_pendiente DECIMAL(10,2) DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ boletas');

    // --- GALERÍA ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS galeria_clientes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT NOT NULL,
            cita_id INT NULL,
            url_foto VARCHAR(255) NOT NULL,
            tipo ENUM('antes','despues','general') DEFAULT 'general',
            descripcion TEXT NULL,
            fecha_subida TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
            FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ galeria_clientes');

    const uploadDir = path.join(__dirname, 'uploads', 'evidencias');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    console.log('✔ directorio uploads/evidencias');

    // --- MANTENIMIENTO ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS mantenimiento_fisico (
            id INT AUTO_INCREMENT PRIMARY KEY,
            equipo VARCHAR(255) NOT NULL,
            descripcion TEXT,
            fecha_mantenimiento DATE NOT NULL,
            proxima_fecha DATE,
            costo DECIMAL(10,2) NOT NULL DEFAULT 0.00,
            estado ENUM('Pendiente','En Proceso','Completado') DEFAULT 'Pendiente',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ mantenimiento_fisico');

    // --- SUSCRIPCIONES ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS suscripcion_planes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            nombre VARCHAR(100) NOT NULL,
            descripcion TEXT,
            precio DECIMAL(10,2) NOT NULL,
            duracion_dias INT NOT NULL,
            servicios_incluidos INT DEFAULT 0,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);

    await conn.query(`
        CREATE TABLE IF NOT EXISTS cliente_suscripciones (
            id INT AUTO_INCREMENT PRIMARY KEY,
            cliente_id INT NOT NULL,
            plan_id INT NOT NULL,
            fecha_inicio DATE NOT NULL,
            fecha_fin DATE NOT NULL,
            estado ENUM('activa','vencida','cancelada') DEFAULT 'activa',
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE,
            FOREIGN KEY (plan_id) REFERENCES suscripcion_planes(id) ON DELETE CASCADE
        )
    `);
    console.log('✔ suscripcion_planes + cliente_suscripciones');

    // --- INSUMOS ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS insumos_activos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            producto_id INT NOT NULL,
            nombre_producto VARCHAR(255) NOT NULL,
            precio_unitario DECIMAL(10,2) NOT NULL,
            usos_totales INT NOT NULL DEFAULT 1,
            usos_restantes INT NOT NULL DEFAULT 1,
            fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
            estado ENUM('activo','agotado') DEFAULT 'activo',
            notas TEXT NULL,
            usuario_id INT NULL,
            FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE RESTRICT,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
        )
    `);

    await conn.query(`
        CREATE TABLE IF NOT EXISTS consumos_insumos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            insumo_id INT NOT NULL,
            cita_id INT NULL,
            fecha_consumo DATETIME DEFAULT CURRENT_TIMESTAMP,
            notas VARCHAR(255) NULL,
            estado ENUM('pendiente','confirmado','cancelado') NOT NULL DEFAULT 'confirmado',
            usuario_id INT NULL,
            FOREIGN KEY (insumo_id) REFERENCES insumos_activos(id) ON DELETE CASCADE,
            FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE SET NULL,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ insumos_activos + consumos_insumos');

    // --- PROVEEDORES / ALMACENES / STOCK / COMPRAS / KARDEX ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS proveedores (
            id INT PRIMARY KEY AUTO_INCREMENT,
            nombre VARCHAR(200) NOT NULL,
            ruc VARCHAR(20),
            telefono VARCHAR(20),
            email VARCHAR(100),
            direccion TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ proveedores');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS almacenes (
            id INT PRIMARY KEY AUTO_INCREMENT,
            nombre VARCHAR(100) NOT NULL,
            descripcion TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    await conn.query(`
        INSERT IGNORE INTO almacenes (id, nombre, descripcion) VALUES
        (1, 'Principal',  'Almacén principal — productos para venta'),
        (2, 'Consumos',   'Almacén de consumos — productos usados en servicios'),
        (3, 'Vencidos',   'Almacén de productos vencidos o en mal estado')
    `);
    console.log('✔ almacenes (3 predeterminados)');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS stock (
            id INT PRIMARY KEY AUTO_INCREMENT,
            producto_id INT NOT NULL,
            almacen_id INT NOT NULL,
            cantidad INT NOT NULL DEFAULT 0,
            UNIQUE KEY uq_prod_almacen (producto_id, almacen_id),
            FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
            FOREIGN KEY (almacen_id) REFERENCES almacenes(id) ON DELETE CASCADE
        )
    `);
    console.log('✔ stock');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS compras (
            id INT PRIMARY KEY AUTO_INCREMENT,
            proveedor_id INT,
            producto_id INT NOT NULL,
            cantidad INT NOT NULL,
            costo DECIMAL(10,2) NOT NULL,
            fecha DATETIME NOT NULL,
            usuario_id INT,
            almacen_destino_id INT,
            estado ENUM('pendiente','almacenado') DEFAULT 'pendiente',
            fecha_almacenado DATETIME NULL,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (producto_id) REFERENCES productos(id),
            FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE SET NULL,
            FOREIGN KEY (almacen_destino_id) REFERENCES almacenes(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ compras');

    await conn.query(`
        CREATE TABLE IF NOT EXISTS kardex (
            id INT PRIMARY KEY AUTO_INCREMENT,
            producto_id INT NOT NULL,
            almacen_id INT NOT NULL,
            tipo ENUM('entrada','salida') NOT NULL,
            cantidad INT NOT NULL,
            costo DECIMAL(10,2) DEFAULT 0,
            referencia_tipo ENUM('compra','venta','manual','traslado','venta_mostrador') NOT NULL,
            referencia_id INT,
            usuario_id INT,
            notas TEXT,
            fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (producto_id) REFERENCES productos(id),
            FOREIGN KEY (almacen_id) REFERENCES almacenes(id)
        )
    `);
    console.log('✔ kardex');

    // --- CONFIGURACIÓN ---

    await conn.query(`
        CREATE TABLE IF NOT EXISTS configuracion (
            id INT PRIMARY KEY DEFAULT 1,
            nombre_empresa VARCHAR(150) NOT NULL DEFAULT 'Salón de Belleza',
            logo_url VARCHAR(255),
            simbolo_moneda VARCHAR(10) NOT NULL DEFAULT 'S/.',
            telefono VARCHAR(50) DEFAULT '',
            direccion TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CHECK (id = 1)
        )
    `);
    const [confRows] = await conn.query('SELECT COUNT(*) AS c FROM configuracion WHERE id = 1');
    if (confRows[0].c === 0) {
        await conn.query(`
            INSERT INTO configuracion (id, nombre_empresa, simbolo_moneda, telefono, direccion)
            VALUES (1, 'Salón Beautifull', 'S/.', '987654321', 'Av. Principal 123, Lima')
        `);
    }
    console.log('✔ configuracion');

    // --- USUARIO ADMIN INICIAL ---

    const [userRows] = await conn.query('SELECT COUNT(*) AS c FROM usuarios');
    if (userRows[0].c === 0) {
        const bcrypt = require('bcryptjs');
        const hash = await bcrypt.hash('admin123', 10);
        await conn.query(
            `INSERT INTO usuarios (nombre, email, password, rol) VALUES ('Administrador', 'admin@salon.com', ?, 'admin')`,
            [hash]
        );
        console.log('✔ usuario admin creado (admin@salon.com / admin123)');
    }

    await conn.end();
    console.log('\n✅ Todas las migraciones completadas correctamente.');
}

runMigrations().catch(err => {
    console.error('Error en migración:', err.message);
    process.exit(1);
});
