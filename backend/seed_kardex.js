require('dotenv').config();
const mysql = require('mysql2/promise');

async function seed() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_db'
    });

    console.log('Conectado. Insertando datos de prueba...\n');

    // 1. Proveedores de prueba
    await conn.query(`
        INSERT IGNORE INTO proveedores (id, nombre, ruc, telefono, email, direccion) VALUES
        (1, 'Distribuidora Belleza SAC',  '20512345678', '01-234-5678', 'ventas@bellezasac.com',  'Av. Arequipa 1200, Lima'),
        (2, 'Cosméticos del Norte EIRL',  '20698765432', '944 111 222',  'pedidos@cosmenorte.pe',  'Jr. Cajamarca 450, Trujillo'),
        (3, 'Importadora Beauty Pro',     '20311223344', '955 333 444',  'info@beautypro.com.pe',  'Calle Los Álamos 88, Miraflores')
    `);
    console.log('✔ 3 proveedores insertados');

    // 2. Compras de prueba (usando productos reales: 1=Shampoo, 2=Maquillaje mujer, 3=esmalte rojo)
    const hoy = new Date().toISOString().split('T')[0];
    const ayer = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const hace3 = new Date(Date.now() - 3 * 86400000).toISOString().split('T')[0];

    const [c1] = await conn.query(`
        INSERT INTO compras (proveedor_id, producto_id, cantidad, costo, fecha, usuario_id, estado)
        VALUES (1, 1, 20, 8.50, ?, 1, 'almacenado')
    `, [hace3]);
    const [c2] = await conn.query(`
        INSERT INTO compras (proveedor_id, producto_id, cantidad, costo, fecha, usuario_id, estado)
        VALUES (2, 2, 10, 25.00, ?, 1, 'almacenado')
    `, [ayer]);
    const [c3] = await conn.query(`
        INSERT INTO compras (proveedor_id, producto_id, cantidad, costo, fecha, usuario_id, estado)
        VALUES (1, 3, 30, 4.50, ?, 1, 'almacenado')
    `, [ayer]);
    const [c4] = await conn.query(`
        INSERT INTO compras (proveedor_id, producto_id, cantidad, costo, fecha, usuario_id, estado)
        VALUES (3, 2, 5, 22.00, ?, 1, 'pendiente')
    `, [hoy]);
    console.log('✔ 4 compras insertadas (3 almacenadas + 1 pendiente)');

    // 3. Stock — actualizar/insertar en almacenes
    // Compra 1: Shampoo → Principal (20 uds)
    await conn.query(`INSERT INTO stock (producto_id, almacen_id, cantidad) VALUES (1, 1, 20) ON DUPLICATE KEY UPDATE cantidad = cantidad + 20`);
    // Compra 2: Maquillaje → Consumos (10 uds)
    await conn.query(`INSERT INTO stock (producto_id, almacen_id, cantidad) VALUES (2, 2, 10) ON DUPLICATE KEY UPDATE cantidad = cantidad + 10`);
    // Compra 3: Esmalte → Principal (30 uds)
    await conn.query(`INSERT INTO stock (producto_id, almacen_id, cantidad) VALUES (3, 1, 30) ON DUPLICATE KEY UPDATE cantidad = cantidad + 30`);
    console.log('✔ Stock actualizado en almacenes');

    // 4. Kardex — entradas de compras
    await conn.query(`
        INSERT INTO kardex (producto_id, almacen_id, tipo, cantidad, costo, referencia_tipo, referencia_id, usuario_id, notas, fecha)
        VALUES
        (1, 1, 'entrada', 20, 8.50,  'compra', ?, 1, 'Compra inicial de Shampoo',         DATE_SUB(NOW(), INTERVAL 3 DAY)),
        (2, 2, 'entrada', 10, 25.00, 'compra', ?, 1, 'Maquillaje para servicios',          DATE_SUB(NOW(), INTERVAL 2 DAY)),
        (3, 1, 'entrada', 30, 4.50,  'compra', ?, 1, 'Restock de esmalte rojo',            DATE_SUB(NOW(), INTERVAL 2 DAY))
    `, [c1.insertId, c2.insertId, c3.insertId]);

    // 4b. Salidas manuales (simulando ventas/uso)
    await conn.query(`
        INSERT INTO kardex (producto_id, almacen_id, tipo, cantidad, costo, referencia_tipo, usuario_id, notas, fecha)
        VALUES
        (1, 1, 'salida', 3,  8.50,  'venta',   1, 'Venta mostrador',                     DATE_SUB(NOW(), INTERVAL 1 DAY)),
        (3, 1, 'salida', 5,  4.50,  'venta',   1, 'Venta 5 esmaltes',                    DATE_SUB(NOW(), INTERVAL 1 DAY)),
        (2, 2, 'salida', 2,  25.00, 'manual',  1, 'Consumo en servicio de maquillaje',    NOW())
    `);

    // Actualizar stock con las salidas
    await conn.query(`UPDATE stock SET cantidad = cantidad - 3 WHERE producto_id = 1 AND almacen_id = 1`);
    await conn.query(`UPDATE stock SET cantidad = cantidad - 5 WHERE producto_id = 3 AND almacen_id = 1`);
    await conn.query(`UPDATE stock SET cantidad = cantidad - 2 WHERE producto_id = 2 AND almacen_id = 2`);
    console.log('✔ 6 movimientos en kardex (3 entradas + 3 salidas)');

    await conn.end();
    console.log('\n✅ Datos de prueba listos. ¡Ya puedes ver el Kardex y Almacenes!\n');
}

seed().catch(err => {
    console.error('Error en seed:', err);
    process.exit(1);
});
