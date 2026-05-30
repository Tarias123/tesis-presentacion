require('dotenv').config();
const mysql = require('mysql2/promise');

async function migrate() {
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'salon_db'
    });

    console.log('Conectado. Ejecutando migración kardex...\n');

    // 1. Proveedores
    await conn.query(`
        CREATE TABLE IF NOT EXISTS proveedores (
            id INT PRIMARY KEY AUTO_INCREMENT,
            nombre VARCHAR(200) NOT NULL,
            ruc VARCHAR(20),
            telefono VARCHAR(20),
            email VARCHAR(100),
            direccion TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    console.log('✔ Tabla proveedores');

    // 2. Almacenes
    await conn.query(`
        CREATE TABLE IF NOT EXISTS almacenes (
            id INT PRIMARY KEY AUTO_INCREMENT,
            nombre VARCHAR(100) NOT NULL,
            descripcion TEXT,
            creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
    // Insertar los 3 almacenes fijos solo si no existen
    await conn.query(`
        INSERT IGNORE INTO almacenes (id, nombre, descripcion) VALUES
        (1, 'Principal',  'Almacén principal — productos para venta'),
        (2, 'Consumos',   'Almacén de consumos — productos usados en servicios'),
        (3, 'Vencidos',   'Almacén de productos vencidos o en mal estado')
    `);
    console.log('✔ Tabla almacenes + 3 almacenes fijos');

    // 3. Stock por almacén
    await conn.query(`
        CREATE TABLE IF NOT EXISTS stock (
            id INT PRIMARY KEY AUTO_INCREMENT,
            producto_id INT NOT NULL,
            almacen_id  INT NOT NULL,
            cantidad    INT NOT NULL DEFAULT 0,
            UNIQUE KEY uq_prod_almacen (producto_id, almacen_id),
            FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
            FOREIGN KEY (almacen_id)  REFERENCES almacenes(id) ON DELETE CASCADE
        )
    `);
    // Migrar el stock actual al almacén Principal
    await conn.query(`
        INSERT IGNORE INTO stock (producto_id, almacen_id, cantidad)
        SELECT id, 1, COALESCE(stock, 0) FROM productos
    `);
    console.log('✔ Tabla stock — stock actual migrado a Almacén Principal');

    // 4. Compras
    await conn.query(`
        CREATE TABLE IF NOT EXISTS compras (
            id                INT PRIMARY KEY AUTO_INCREMENT,
            proveedor_id      INT,
            producto_id       INT NOT NULL,
            cantidad          INT NOT NULL,
            costo             DECIMAL(10,2) NOT NULL,
            fecha             DATE NOT NULL,
            usuario_id        INT,
            almacen_destino_id INT,
            estado            ENUM('pendiente','almacenado') DEFAULT 'pendiente',
            creado_en         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (producto_id)        REFERENCES productos(id),
            FOREIGN KEY (proveedor_id)       REFERENCES proveedores(id) ON DELETE SET NULL,
            FOREIGN KEY (almacen_destino_id) REFERENCES almacenes(id) ON DELETE SET NULL
        )
    `);
    console.log('✔ Tabla compras');

    // 5. Kardex
    await conn.query(`
        CREATE TABLE IF NOT EXISTS kardex (
            id               INT PRIMARY KEY AUTO_INCREMENT,
            producto_id      INT NOT NULL,
            almacen_id       INT NOT NULL,
            tipo             ENUM('entrada','salida') NOT NULL,
            cantidad         INT NOT NULL,
            costo            DECIMAL(10,2) DEFAULT 0,
            referencia_tipo  ENUM('compra','venta','manual','traslado','venta_mostrador') NOT NULL,
            referencia_id    INT,
            usuario_id       INT,
            notas            TEXT,
            fecha            DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (producto_id) REFERENCES productos(id),
            FOREIGN KEY (almacen_id)  REFERENCES almacenes(id)
        )
    `);
    console.log('✔ Tabla kardex');

    await conn.end();
    console.log('\n✅ Migración completada. Corre: node migrate_kardex.js');
}

migrate().catch(err => {
    console.error('Error en migración:', err);
    process.exit(1);
});
