require('dotenv').config();
const mysql = require('mysql2/promise');

async function migrate() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_db'
    });

    console.log('Conectado. Agregando campo estado a consumos_insumos...');

    try {
        await conn.query(`
            ALTER TABLE consumos_insumos
            ADD COLUMN estado ENUM('pendiente','confirmado','cancelado') NOT NULL DEFAULT 'confirmado'
            AFTER notas
        `);
        console.log('✔ Columna estado agregada');
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('✔ Columna estado ya existe, omitiendo');
        } else {
            throw err;
        }
    }

    // Marcar consumos existentes vinculados a citas canceladas como cancelado
    await conn.query(`
        UPDATE consumos_insumos ci
        JOIN citas c ON ci.cita_id = c.id
        SET ci.estado = 'cancelado'
        WHERE c.estado = 'cancelada' AND ci.estado = 'confirmado'
    `);
    console.log('✔ Consumos de citas canceladas marcados correctamente');

    await conn.end();
    console.log('\n✅ Migración completada.');
}

migrate().catch(err => {
    console.error('Error en migración:', err);
    process.exit(1);
});
