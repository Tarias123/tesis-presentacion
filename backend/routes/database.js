const express = require('express');
const router = express.Router();
const databaseController = require('../controllers/databaseController');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file upload (temporarily stored in uploads/)
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, `restore_${Date.now()}${path.extname(file.originalname)}`);
    }
});

// QA-017: solo aceptar archivos con extensión .sql
const fileFilter = (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() !== '.sql') {
        return cb(new Error('Solo se permiten archivos con extensión .sql'), false);
    }
    cb(null, true);
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 50 * 1024 * 1024 } }); // máx 50MB

router.get('/backup', databaseController.backupDatabase);

// Manejo de error de multer (extensión inválida)
router.post('/restore', (req, res, next) => {
    upload.single('backupFile')(req, res, (err) => {
        if (err) return res.status(400).json({ error: err.message });
        next();
    });
}, databaseController.restoreDatabase);

router.post('/reset', databaseController.resetDatabase);

module.exports = router;
