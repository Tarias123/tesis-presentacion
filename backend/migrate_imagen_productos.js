require('dotenv').config();
const pool = require('./db');

async function migrate() {
    try {
        try {
            await pool.query('ALTER TABLE productos ADD COLUMN imagen_url VARCHAR(500) NULL');
            console.log('Columna imagen_url agregada a productos.');
        } catch (err) {
            if (err.code === 'ER_DUP_FIELDNAME') {
                console.log('La columna imagen_url ya existe, omitiendo.');
            } else throw err;
        }
        console.log('Migracion completada.');
    } catch (error) {
        console.error('Error en migracion:', error.message);
    } finally {
        process.exit(0);
    }
}

migrate();
