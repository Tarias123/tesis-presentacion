const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Obtener gastos (con filtro opcional por rango de fecha)
router.get('/', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const params = [];
        let where = '';

        if (startDate && endDate) {
            where = 'WHERE DATE(g.fecha) BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }

        const query = `
            SELECT g.*, u.nombre as usuario_nombre
            FROM gastos g
            LEFT JOIN usuarios u ON g.usuario_id = u.id
            ${where}
            ORDER BY g.fecha DESC, g.creado_en DESC
        `;
        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Crear un gasto
router.post('/', async (req, res) => {
    const { concepto, descripcion, monto, fecha, categoria, usuario_id } = req.body;
    // QA-030: validar concepto y monto
    if (!concepto || !concepto.trim()) return res.status(400).json({ error: 'El concepto del gasto es obligatorio.' });
    if (!monto || isNaN(parseFloat(monto)) || parseFloat(monto) <= 0) return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    try {
        const [result] = await pool.query(
            'INSERT INTO gastos (concepto, descripcion, monto, fecha, categoria, usuario_id) VALUES (?, ?, ?, ?, ?, ?)',
            [concepto, descripcion, monto, fecha, categoria, usuario_id]
        );
        res.status(201).json({
            id: result.insertId, concepto, descripcion, monto, fecha, categoria, usuario_id
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Actualizar un gasto
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { concepto, descripcion, monto, fecha, categoria } = req.body;
    if (!concepto || !concepto.trim()) return res.status(400).json({ error: 'El concepto del gasto es obligatorio.' });
    if (!monto || isNaN(parseFloat(monto)) || parseFloat(monto) <= 0) return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    try {
        const [result] = await pool.query(
            'UPDATE gastos SET concepto = ?, descripcion = ?, monto = ?, fecha = ?, categoria = ? WHERE id = ?',
            [concepto, descripcion, monto, fecha, categoria, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        res.json({ message: 'Gasto actualizado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Eliminar un gasto
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await pool.query('DELETE FROM gastos WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        res.json({ message: 'Gasto eliminado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
