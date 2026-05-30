const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

// Obtener todos los clientes (con filtro opcional por fecha de registro)
router.get('/', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const params = [];
        let where = '';
        if (startDate && endDate) {
            where = 'WHERE DATE(cl.creado_en) BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }
        const query = `
            SELECT cl.*,
                   COUNT(c.id)          AS total_visitas,
                   MAX(c.fecha_hora)    AS ultima_cita
            FROM clientes cl
            LEFT JOIN citas c ON c.cliente_id = cl.id AND c.estado = 'completada'
            ${where}
            GROUP BY cl.id
            ORDER BY cl.creado_en DESC
        `;
        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Crear cliente
router.post('/', async (req, res) => {
    const { nombre, telefono, email } = req.body;
    // QA-025
    if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del cliente es obligatorio.' });
    try {
        const [result] = await pool.query('INSERT INTO clientes (nombre, telefono, email) VALUES (?, ?, ?)', [nombre, telefono, email]);
        res.status(201).json({ id: result.insertId, nombre, telefono, email });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});
// Actualizar cliente
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { nombre, telefono, email } = req.body;
    // QA-025
    if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del cliente es obligatorio.' });
    try {
        const [result] = await pool.query(
            'UPDATE clientes SET nombre = ?, telefono = ?, email = ? WHERE id = ?',
            [nombre, telefono, email, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json({ message: 'Cliente actualizado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Historial de citas de un cliente
router.get('/:id/historial', async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await pool.query(`
            SELECT c.id, c.fecha_hora, c.estado,
                   COALESCE(s.nombre, 'Servicio eliminado') AS servicio_nombre,
                   COALESCE(u.nombre, 'Usuario eliminado') AS estilista_nombre
            FROM citas c
            LEFT JOIN servicios s ON c.servicio_id = s.id
            LEFT JOIN usuarios u ON c.usuario_id = u.id
            WHERE c.cliente_id = ?
            ORDER BY c.fecha_hora DESC
        `, [id]);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Eliminar cliente
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        // QA-037: verificar si el cliente tiene citas antes de eliminar
        const [[citasCheck]] = await pool.query(
            'SELECT COUNT(*) AS total FROM citas WHERE cliente_id = ?', [id]
        );
        if (parseInt(citasCheck.total) > 0) {
            return res.status(400).json({
                error: `No se puede eliminar: el cliente tiene ${citasCheck.total} cita(s) registrada(s). Elimina las citas primero o considera desactivar el cliente.`
            });
        }
        const [result] = await pool.query('DELETE FROM clientes WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }
        res.json({ message: 'Cliente eliminado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
