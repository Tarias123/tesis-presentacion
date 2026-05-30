const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// GET todos los almacenes con resumen de stock
router.get('/', async (req, res) => {
    try {
        const [almacenes] = await pool.query(`
            SELECT a.id, a.nombre, a.descripcion,
                   COUNT(DISTINCT s.producto_id) AS total_productos,
                   COALESCE(SUM(s.cantidad), 0) AS total_unidades
            FROM almacenes a
            LEFT JOIN stock s ON s.almacen_id = a.id
            GROUP BY a.id, a.nombre, a.descripcion
            ORDER BY a.id ASC
        `);
        res.json(almacenes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET stock detallado de un almacén específico
router.get('/:id/stock', async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await pool.query(`
            SELECT s.producto_id, s.cantidad,
                   p.nombre AS producto_nombre, p.precio, p.imagen_url
            FROM stock s
            JOIN productos p ON p.id = s.producto_id
            WHERE s.almacen_id = ?
            ORDER BY p.nombre ASC
        `, [id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /almacenes — crear nuevo almacén
router.post('/', async (req, res) => {
    const { nombre, descripcion } = req.body;
    if (!nombre || !nombre.trim()) {
        return res.status(400).json({ error: 'El nombre del almacén es obligatorio.' });
    }
    try {
        const [result] = await pool.query(
            'INSERT INTO almacenes (nombre, descripcion) VALUES (?, ?)',
            [nombre.trim(), descripcion || null]
        );
        res.status(201).json({ id: result.insertId, nombre: nombre.trim(), message: 'Almacén creado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PATCH /almacenes/:id — actualizar nombre/descripción de un almacén
router.patch('/:id', async (req, res) => {
    const { id } = req.params;
    const { nombre, descripcion } = req.body;
    if (!nombre || !nombre.trim()) {
        return res.status(400).json({ error: 'El nombre del almacén es obligatorio.' });
    }
    try {
        const [result] = await pool.query(
            'UPDATE almacenes SET nombre = ?, descripcion = ? WHERE id = ?',
            [nombre.trim(), descripcion || null, id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Almacén no encontrado.' });
        res.json({ message: 'Almacén actualizado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /almacenes/:id — eliminar almacén (solo si no tiene stock)
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [[stockCheck]] = await pool.query(
            'SELECT COALESCE(SUM(cantidad), 0) AS total FROM stock WHERE almacen_id = ?', [id]
        );
        if (parseInt(stockCheck.total) > 0) {
            return res.status(400).json({ error: 'No se puede eliminar un almacén que tiene stock. Traslada los productos primero.' });
        }
        const [result] = await pool.query('DELETE FROM almacenes WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Almacén no encontrado.' });
        res.json({ message: 'Almacén eliminado correctamente.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /almacenes/traslado — mover stock entre almacenes
router.post('/traslado', async (req, res) => {
    const { producto_id, origen_id, destino_id, cantidad, usuario_id } = req.body;
    if (!producto_id || !origen_id || !destino_id || !cantidad) {
        return res.status(400).json({ error: 'producto_id, origen_id, destino_id y cantidad son requeridos.' });
    }
    if (parseInt(origen_id) === parseInt(destino_id)) {
        return res.status(400).json({ error: 'El almacén de origen y destino no pueden ser el mismo.' });
    }
    const cant = parseInt(cantidad);
    if (cant <= 0 || isNaN(cant)) {
        return res.status(400).json({ error: 'La cantidad debe ser mayor a 0.' });
    }
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        // Verificar stock en origen con lock
        const [[stockOrigen]] = await conn.query(
            'SELECT cantidad FROM stock WHERE producto_id=? AND almacen_id=? FOR UPDATE',
            [producto_id, origen_id]
        );
        const disponible = stockOrigen ? parseInt(stockOrigen.cantidad) : 0;
        if (disponible < cant) {
            await conn.rollback();
            return res.status(400).json({ error: `Stock insuficiente en almacén de origen. Disponible: ${disponible}` });
        }
        // Restar del origen
        await conn.query(
            'UPDATE stock SET cantidad = cantidad - ? WHERE producto_id=? AND almacen_id=?',
            [cant, producto_id, origen_id]
        );
        // Sumar al destino
        await conn.query(
            'INSERT INTO stock (producto_id, almacen_id, cantidad) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
            [producto_id, destino_id, cant, cant]
        );
        // Registrar en kardex
        await conn.query(
            'INSERT INTO kardex (producto_id, almacen_id, tipo, cantidad, referencia_tipo, usuario_id, notas) VALUES (?, ?, "salida", ?, "traslado", ?, ?)',
            [producto_id, origen_id, cant, usuario_id || null, `Traslado al almacén ${destino_id}`]
        );
        await conn.query(
            'INSERT INTO kardex (producto_id, almacen_id, tipo, cantidad, referencia_tipo, usuario_id, notas) VALUES (?, ?, "entrada", ?, "traslado", ?, ?)',
            [producto_id, destino_id, cant, usuario_id || null, `Traslado desde almacén ${origen_id}`]
        );
        await conn.commit();
        res.json({ message: `Traslado exitoso: ${cant} unidades movidas.` });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

module.exports = router;
