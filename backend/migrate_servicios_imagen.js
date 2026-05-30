require('dotenv').config();
const mysql = require('mysql2/promise');

async function migrate() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_db'
    });

    console.log('Conectado. Agregando columna imagen_url a servicios...');

    // Verificar si la columna ya existe antes de agregarla
    const [cols] = await conn.query(`
        SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'servicios' AND COLUMN_NAME = 'imagen_url'
    `);
    if (cols.length === 0) {
        await conn.query(`ALTER TABLE servicios ADD COLUMN imagen_url VARCHAR(500) DEFAULT NULL`);
    } else {
        console.log('  (columna imagen_url ya existía, se omite)');
    }

    console.log('✔ Columna imagen_url agregada a servicios');
    await conn.end();
    console.log('✅ Migración completada.');
}

migrate().catch(err => {
    console.error('Error:', err.message);
    process.exit(1);
});
