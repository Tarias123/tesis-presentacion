const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const { upload } = require('../config/cloudinary');

router.use(authMiddleware);

// Obtener servicios
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM servicios ORDER BY nombre ASC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Crear servicio (con imagen opcional)
router.post('/', (req, res) => {
    upload.single('imagen')(req, res, async (err) => {
        if (err) return res.status(500).json({ error: err.message || 'Error al subir imagen' });
        const { nombre, descripcion, precio, duracion_minutos } = req.body;
        // QA-025 + QA-028
        if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
        if (!precio || isNaN(parseFloat(precio)) || parseFloat(precio) <= 0) return res.status(400).json({ error: 'El precio debe ser mayor a 0.' });
        if (!duracion_minutos || isNaN(parseInt(duracion_minutos)) || parseInt(duracion_minutos) <= 0) return res.status(400).json({ error: 'La duración debe ser un número de minutos mayor a 0.' });
        const imagen_url = req.file ? req.file.path : null;
        try {
            const [result] = await pool.query(
                'INSERT INTO servicios (nombre, descripcion, precio, duracion_minutos, imagen_url) VALUES (?, ?, ?, ?, ?)',
                [nombre, descripcion, precio, duracion_minutos, imagen_url]
            );
            res.status(201).json({ id: result.insertId, nombre, descripcion, precio, duracion_minutos, imagen_url });
        } catch (dbErr) {
            res.status(500).json({ error: dbErr.message });
        }
    });
});

// Actualizar servicio (con imagen opcional)
router.put('/:id', (req, res) => {
    upload.single('imagen')(req, res, async (err) => {
        if (err) return res.status(500).json({ error: err.message || 'Error al subir imagen' });
        const { id } = req.params;
        const { nombre, descripcion, precio, duracion_minutos } = req.body;
        // QA-025 + QA-028
        if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
        if (!precio || isNaN(parseFloat(precio)) || parseFloat(precio) <= 0) return res.status(400).json({ error: 'El precio debe ser mayor a 0.' });
        if (!duracion_minutos || isNaN(parseInt(duracion_minutos)) || parseInt(duracion_minutos) <= 0) return res.status(400).json({ error: 'La duración debe ser un número de minutos mayor a 0.' });
        let imagen_url = req.body.imagen_url_actual || null;
        if (req.file) imagen_url = req.file.path;
        try {
            const [result] = await pool.query(
                'UPDATE servicios SET nombre = ?, descripcion = ?, precio = ?, duracion_minutos = ?, imagen_url = ? WHERE id = ?',
                [nombre, descripcion, precio, duracion_minutos, imagen_url, id]
            );
            if (result.affectedRows === 0) return res.status(404).json({ error: 'Servicio no encontrado' });
            res.json({ message: 'Servicio actualizado correctamente', imagen_url });
        } catch (dbErr) {
            res.status(500).json({ error: dbErr.message });
        }
    });
});

// Eliminar servicio
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await pool.query('DELETE FROM servicios WHERE id = ?', [id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Servicio no encontrado' });
        res.json({ message: 'Servicio eliminado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
