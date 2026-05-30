const express = require('express');
const router = express.Router();
const pool = require('../db');

// Añadir columna tipo si no existe (migración en caliente)
pool.query(`
    ALTER TABLE boletas ADD COLUMN IF NOT EXISTS
    tipo ENUM('servicio','producto') NOT NULL DEFAULT 'servicio'
`)
.then(() => console.log('[boletas] Columna tipo asegurada.'))
.catch(() => {}); // silencioso si ya existe o la DB no lo soporta

// GET /boletas - solo boletas completadas (pagadas)
router.get('/', async (req, res) => {
    try {
        const { startDate, endDate, orden } = req.query;
        let query = "SELECT * FROM boletas WHERE estado_pago = 'completada'";
        const params = [];

        if (startDate && endDate) {
            query += ' AND DATE(creado_en) BETWEEN ? AND ?';
            params.push(startDate, endDate);
        }

        query += orden === 'antiguo'
            ? ' ORDER BY creado_en ASC'
            : ' ORDER BY creado_en DESC';

        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /boletas - guardar nueva boleta
router.post('/', async (req, res) => {
    const {
        ticket_code, cita_id, pago_id,
        cliente_nombre, estilista_nombre, servicio_nombre,
        monto_pagado, total_abonado, total_servicio,
        estado_pago, saldo_pendiente, metodo_pago, tipo
    } = req.body;

    try {
        const [result] = await pool.query(
            `INSERT INTO boletas
             (ticket_code, cita_id, pago_id, cliente_nombre, estilista_nombre, servicio_nombre,
              monto_pagado, total_abonado, total_servicio, estado_pago, saldo_pendiente, metodo_pago, tipo)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ticket_code, cita_id, pago_id,
                cliente_nombre, estilista_nombre, servicio_nombre,
                monto_pagado, total_abonado, total_servicio,
                estado_pago, saldo_pendiente, metodo_pago || null,
                tipo === 'producto' ? 'producto' : 'servicio'
            ]
        );
        res.status(201).json({ id: result.insertId, ticket_code });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(200).json({ message: 'Boleta ya registrada', ticket_code });
        }
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
