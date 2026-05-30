require('dotenv').config();
const pool = require('./db');

async function fix() {
    try {
        await pool.query(`ALTER TABLE ventas MODIFY metodo_pago VARCHAR(200)`);
        console.log('✅ Columna ventas.metodo_pago ampliada a VARCHAR(200)');
        await pool.query(`ALTER TABLE pagos MODIFY metodo_pago VARCHAR(50)`);
        console.log('✅ Columna pagos.metodo_pago verificada');
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        process.exit(0);
    }
}

fix();
