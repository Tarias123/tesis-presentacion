require('dotenv').config();
const pool = require('./db');
const bcrypt = require('bcryptjs');

async function main() {
    const hash = await bcrypt.hash('test123', 10);

    await pool.query('INSERT IGNORE INTO usuarios (id,nombre,email,password,rol) VALUES (3,"Maria Garcia","maria@salon.com",?,"estilista")', [hash]);
    await pool.query('UPDATE servicios SET duracion_minutos=30, precio=20 WHERE id=1');
    await pool.query('INSERT INTO servicios (id,nombre,precio,duracion_minutos) VALUES (2,"Servicio Sin Duracion",15,0) ON DUPLICATE KEY UPDATE duracion_minutos=0');
    await pool.query('INSERT IGNORE INTO almacenes (id,nombre) VALUES (1,"Principal"),(2,"Consumos"),(3,"Vencidos")');
    await pool.query('INSERT IGNORE INTO productos (id,nombre,precio,stock) VALUES (1,"Shampoo",15,50)');
    await pool.query('INSERT INTO stock (producto_id,almacen_id,cantidad) VALUES (1,1,10) ON DUPLICATE KEY UPDATE cantidad=10');

    const [oldCitas] = await pool.query('SELECT id FROM citas WHERE fecha_hora >= "2027-01-01"');
    if (oldCitas.length > 0) {
        const ids = oldCitas.map(c => c.id);
        await pool.query('DELETE FROM ventas WHERE cita_id IN (?)', [ids]);
        await pool.query('DELETE FROM citas WHERE id IN (?)', [ids]);
    }

    const [c1] = await pool.query('INSERT INTO citas (cliente_id,servicio_id,usuario_id,fecha_hora,estado) VALUES (1,1,3,"2027-06-10 10:00:00","pendiente")');
    const [c2] = await pool.query('INSERT INTO citas (cliente_id,servicio_id,usuario_id,fecha_hora,estado) VALUES (1,1,3,"2027-06-11 10:00:00","pendiente")');
    const [c3] = await pool.query('INSERT INTO citas (cliente_id,servicio_id,usuario_id,fecha_hora,estado) VALUES (1,1,3,"2027-06-12 10:00:00","pendiente")');
    const [c4] = await pool.query('INSERT INTO citas (cliente_id,servicio_id,usuario_id,fecha_hora,estado) VALUES (1,1,3,"2027-06-13 10:00:00","cancelada")');
    const [v]  = await pool.query('SELECT COUNT(*) as n FROM ventas');

    console.log(JSON.stringify({ C1: c1.insertId, C2: c2.insertId, C3: c3.insertId, C4: c4.insertId, ventas_antes: v[0].n }));
    await pool.end();
}
main().catch(e => { console.error('SETUP_ERROR:' + e.message); process.exit(1); });
