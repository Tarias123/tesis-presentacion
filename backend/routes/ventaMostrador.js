const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Ampliar ENUM referencia_tipo del kardex para incluir 'venta_mostrador'
pool.query(`
    ALTER TABLE kardex
    MODIFY COLUMN referencia_tipo
    ENUM('compra','venta','manual','traslado','venta_mostrador') NOT NULL
`)
.then(() => console.log('[kardex] ENUM referencia_tipo actualizado.'))
.catch(() => {}); // silencioso si ya está actualizado o tabla no existe aún

// Crear tabla si no existe al arrancar el módulo (sin FK para máxima compatibilidad)
pool.query(`
    CREATE TABLE IF NOT EXISTS ventas_mostrador (
        id              INT AUTO_INCREMENT PRIMARY KEY,
        producto_id     INT NOT NULL,
        almacen_id      INT NOT NULL DEFAULT 1,
        cantidad        INT NOT NULL,
        precio_unitario DECIMAL(10,2) NOT NULL,
        total           DECIMAL(10,2) NOT NULL,
        metodo_pago     ENUM('efectivo','tarjeta','transferencia') NOT NULL DEFAULT 'efectivo',
        cliente_id      INT NULL,
        usuario_id      INT NULL,
        notas           TEXT NULL,
        fecha           TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
`)
.then(() => console.log('[ventas_mostrador] Tabla lista.'))
.catch(err => console.error('[ventas_mostrador] Error creando tabla:', err.message));

// GET todas las ventas mostrador (con filtro opcional por fecha)
router.get('/', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let where = '';
        const params = [];

        if (startDate && endDate) {
            where = 'WHERE DATE(vm.fecha) BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }

        const [rows] = await pool.query(`
            SELECT
                vm.id, vm.cantidad, vm.precio_unitario, vm.total,
                vm.metodo_pago, vm.notas, vm.fecha,
                p.nombre    AS producto_nombre,
                p.imagen_url,
                a.nombre    AS almacen_nombre,
                cl.nombre   AS cliente_nombre,
                u.nombre    AS usuario_nombre
            FROM ventas_mostrador vm
            JOIN  productos p   ON p.id   = vm.producto_id
            JOIN  almacenes a   ON a.id   = vm.almacen_id
            LEFT JOIN clientes  cl ON cl.id = vm.cliente_id
            LEFT JOIN usuarios  u  ON u.id  = vm.usuario_id
            ${where}
            ORDER BY vm.fecha DESC
            LIMIT 500
        `, params);

        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST nueva venta mostrador
router.post('/', async (req, res) => {
    const {
        producto_id, almacen_id, cantidad,
        precio_unitario, metodo_pago,
        cliente_id, usuario_id, notas
    } = req.body;

    if (!producto_id || !almacen_id || !cantidad || !precio_unitario || !metodo_pago) {
        return res.status(400).json({
            error: 'producto_id, almacen_id, cantidad, precio_unitario y metodo_pago son requeridos.'
        });
    }
    const cantInt = parseInt(cantidad);
    if (isNaN(cantInt) || cantInt <= 0) {
        return res.status(400).json({ error: 'La cantidad debe ser un número mayor a 0.' });
    }
    const precioFloat = parseFloat(precio_unitario);
    if (isNaN(precioFloat) || precioFloat <= 0) {
        return res.status(400).json({ error: 'El precio unitario debe ser mayor a 0.' });
    }

    const total = parseFloat((precioFloat * cantInt).toFixed(2));
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        // Verificar stock disponible con lock (evitar race conditions)
        const [[stockRow]] = await conn.query(
            'SELECT cantidad FROM stock WHERE producto_id = ? AND almacen_id = ? FOR UPDATE',
            [producto_id, almacen_id]
        );
        const disponible = stockRow ? parseInt(stockRow.cantidad) : 0;
        if (disponible < cantInt) {
            await conn.rollback();
            return res.status(400).json({
                error: `Stock insuficiente en ese almacén. Disponible: ${disponible}`
            });
        }

        // Reducir stock en la tabla stock (fuente de verdad)
        await conn.query(
            'UPDATE stock SET cantidad = cantidad - ? WHERE producto_id = ? AND almacen_id = ?',
            [cantInt, producto_id, almacen_id]
        );

        // Mantener productos.stock sincronizado (columna legacy — suma de todos los almacenes)
        await conn.query(
            'UPDATE productos SET stock = GREATEST(0, stock - ?) WHERE id = ?',
            [cantInt, producto_id]
        );

        // Registrar venta
        const [result] = await conn.query(`
            INSERT INTO ventas_mostrador
                (producto_id, almacen_id, cantidad, precio_unitario, total, metodo_pago, cliente_id, usuario_id, notas)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            producto_id, almacen_id, cantInt, precioFloat, total,
            metodo_pago, cliente_id || null, usuario_id || null, notas || null
        ]);

        const ventaId = result.insertId;

        // Registrar salida en kardex (referencia_tipo = 'venta_mostrador')
        await conn.query(`
            INSERT INTO kardex
                (producto_id, almacen_id, tipo, cantidad, costo, referencia_tipo, referencia_id, usuario_id, notas)
            VALUES (?, ?, 'salida', ?, ?, 'venta_mostrador', ?, ?, ?)
        `, [
            producto_id, almacen_id, cantInt, precioFloat,
            ventaId, usuario_id || null, notas || `Venta mostrador #${ventaId}`
        ]);

        await conn.commit();
        res.status(201).json({ id: ventaId, total, message: 'Venta registrada correctamente.' });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

module.exports = router;
