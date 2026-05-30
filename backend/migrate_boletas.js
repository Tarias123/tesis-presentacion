const pool = require('./db');

async function migrateBoletas() {
    try {
        console.log('Creando tabla de boletas...');
        await pool.query(`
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
        console.log('Tabla boletas creada exitosamente.');
        process.exit(0);
    } catch (error) {
        console.error('Error al crear la tabla de boletas:', error);
        process.exit(1);
    }
}

migrateBoletas();
