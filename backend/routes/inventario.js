const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');
const { upload, cloudinary } = require('../config/cloudinary');

router.use(authMiddleware);

// Obtener todos los productos
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT p.id, p.nombre, p.descripcion, p.precio, p.imagen_url, p.creado_en,
                   COALESCE(SUM(s.cantidad), 0) AS stock
            FROM productos p
            LEFT JOIN stock s ON s.producto_id = p.id
            GROUP BY p.id, p.nombre, p.descripcion, p.precio, p.imagen_url, p.creado_en
            ORDER BY p.nombre ASC
        `);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Crear producto (con imagen opcional)
router.post('/', (req, res) => {
    upload.single('imagen')(req, res, async (err) => {
        if (err) {
            console.error('Error Cloudinary upload:', err);
            return res.status(500).json({ error: err.message || 'Error al subir imagen' });
        }
        const { nombre, descripcion, precio, stock } = req.body;
        // QA-025
        if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
        const imagen_url = req.file ? req.file.path : null;
        const stockInicial = parseInt(stock, 10) || 0;
        try {
            const [result] = await pool.query(
                'INSERT INTO productos (nombre, descripcion, precio, stock, imagen_url) VALUES (?, ?, ?, ?, ?)',
                [nombre, descripcion, precio, stockInicial, imagen_url]
            );
            const productoId = result.insertId;
            // Sincronizar con la tabla stock (almacén Principal = 1)
            if (stockInicial > 0) {
                await pool.query(
                    'INSERT INTO stock (producto_id, almacen_id, cantidad) VALUES (?, 1, ?) ON DUPLICATE KEY UPDATE cantidad = cantidad + ?',
                    [productoId, stockInicial, stockInicial]
                );
            }
            res.status(201).json({ id: productoId, nombre, descripcion, precio, stock: stockInicial, imagen_url });
        } catch (dbErr) {
            console.error('Error DB:', dbErr);
            res.status(500).json({ error: dbErr.message });
        }
    });
});

// Actualizar producto (con imagen opcional)
router.put('/:id', (req, res) => {
    upload.single('imagen')(req, res, async (err) => {
        if (err) {
            console.error('Error Cloudinary upload:', err);
            return res.status(500).json({ error: err.message || 'Error al subir imagen' });
        }
        const { id } = req.params;
        const { nombre, descripcion, precio } = req.body;
        // QA-025
        if (!nombre || !nombre.trim()) return res.status(400).json({ error: 'El nombre del producto es obligatorio.' });
        let imagen_url = req.body.imagen_url_actual || null;
        if (req.file) imagen_url = req.file.path;

        try {
            const [result] = await pool.query(
                'UPDATE productos SET nombre = ?, descripcion = ?, precio = ?, imagen_url = ? WHERE id = ?',
                [nombre, descripcion, precio, imagen_url, id]
            );
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Producto no encontrado' });
            }
            res.json({ message: 'Producto actualizado correctamente', imagen_url });
        } catch (dbErr) {
            console.error('Error DB:', dbErr);
            res.status(500).json({ error: dbErr.message });
        }
    });
});

// PATCH /:id — actualizar solo el precio de venta (usado desde Almacenes)
router.patch('/:id', async (req, res) => {
    const { id } = req.params;
    const { precio } = req.body;
    if (precio === undefined || precio === null || isNaN(parseFloat(precio)) || parseFloat(precio) <= 0) {
        return res.status(400).json({ error: 'El precio debe ser un número mayor a 0.' });
    }
    try {
        const [result] = await pool.query('UPDATE productos SET precio = ? WHERE id = ?', [parseFloat(precio), id]);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Producto no encontrado' });
        res.json({ message: 'Precio actualizado correctamente', precio: parseFloat(precio) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Eliminar producto
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        // QA-038: verificar si el producto tiene stock antes de eliminar
        const [[stockCheck]] = await pool.query(
            'SELECT COALESCE(SUM(cantidad), 0) AS total FROM stock WHERE producto_id = ?', [id]
        );
        if (parseInt(stockCheck.total) > 0) {
            return res.status(400).json({
                error: `No se puede eliminar: el producto tiene ${stockCheck.total} unidades en stock. Retira el stock primero.`
            });
        }
        const [result] = await pool.query('DELETE FROM productos WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.json({ message: 'Producto eliminado correctamente' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
