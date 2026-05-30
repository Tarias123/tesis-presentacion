require('dotenv').config();
const mysql = require('mysql2/promise');

async function migrate() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_db'
    });

    console.log('Conectado. Creando tablas de insumos...');

    // Tabla de insumos activos (productos abiertos para uso en citas)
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
    console.log('✔ Tabla insumos_activos creada');

    // Tabla de consumos (cada uso de un insumo activo)
    await conn.query(`
        CREATE TABLE IF NOT EXISTS consumos_insumos (
            id INT AUTO_INCREMENT PRIMARY KEY,
            insumo_id INT NOT NULL,
            cita_id INT NULL,
            fecha_consumo DATETIME DEFAULT CURRENT_TIMESTAMP,
            notas VARCHAR(255) NULL,
            usuario_id INT NULL,
            FOREIGN KEY (insumo_id) REFERENCES insumos_activos(id) ON DELETE CASCADE,
            FOREIGN KEY (cita_id) REFERENCES citas(id) ON DELETE SET NULL,
            FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ Tabla consumos_insumos creada');

    await conn.end();
    console.log('\n✅ Migración completada.');
}

migrate().catch(err => {
    console.error('Error en migración:', err);
    process.exit(1);
});
