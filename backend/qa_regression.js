require('dotenv').config();
const http = require('http');
const fs   = require('fs');
const pool = require('./db');
const jwt  = require('jsonwebtoken');

// ── Helpers ──────────────────────────────────────────────────────
const BASE = 'http://localhost:5000';

const ADMIN_TOKEN = (() => {
    try { return jwt.sign({ id:1, rol:'admin' },     process.env.JWT_SECRET, { expiresIn:'1h' }); } catch(e){ return ''; }
})();
const EST_TOKEN = (() => {
    try { return jwt.sign({ id:3, rol:'estilista' }, process.env.JWT_SECRET, { expiresIn:'1h' }); } catch(e){ return ''; }
})();

function request(method, path, body, token) {
    return new Promise((resolve) => {
        const raw  = body ? JSON.stringify(body) : null;
        const opts = {
            hostname: 'localhost', port: 5000,
            path, method,
            headers: {
                'Content-Type': 'application/json',
                ...(raw  ? { 'Content-Length': Buffer.byteLength(raw) } : {}),
                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            }
        };
        const req = http.request(opts, res => {
            let d = '';
            res.on('data', c => d += c);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
                catch(e) { resolve({ status: res.statusCode, body: d }); }
            });
        });
        req.on('error', e => resolve({ status: 0, body: e.message }));
        if (raw) req.write(raw);
        req.end();
    });
}

function multipartRequest(path, filePath, fileName, token) {
    return new Promise((resolve) => {
        const boundary = '----QABoundary' + Date.now();
        const fileContent = fs.readFileSync(filePath);
        const head = Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="backupFile"; filename="${fileName}"\r\nContent-Type: application/octet-stream\r\n\r\n`
        );
        const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
        const body = Buffer.concat([head, fileContent, tail]);

        const opts = {
            hostname:'localhost', port:5000, path, method:'POST',
            headers: {
                'Content-Type': `multipart/form-data; boundary=${boundary}`,
                'Content-Length': body.length,
                'Authorization': `Bearer ${token}`
            }
        };
        const req = http.request(opts, res => {
            let d = '';
            res.on('data', c => d += c);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
                catch(e) { resolve({ status: res.statusCode, body: d }); }
            });
        });
        req.on('error', e => resolve({ status:0, body: e.message }));
        req.write(body);
        req.end();
    });
}

let passed = 0, failed = 0;
const results = [];

function check(id, desc, actual_status, expected_status, extra_check, extra_desc) {
    const statusOk = actual_status === expected_status;
    const extraOk  = extra_check === undefined ? true : extra_check;
    const ok = statusOk && extraOk;
    const symbol = ok ? '✅' : '❌';
    const msg = `${symbol} ${id} | ${desc} | HTTP ${actual_status} (esp ${expected_status})${extra_desc ? ' | ' + extra_desc : ''}`;
    results.push(msg);
    if (ok) passed++; else failed++;
    return ok;
}

// ── MAIN ─────────────────────────────────────────────────────────
async function main() {
    console.log('\n╔══════════════════════════════════════════════════════╗');
    console.log('║   REGRESIÓN COMPLETA — Sistema Salón de Belleza     ║');
    console.log('╚══════════════════════════════════════════════════════╝\n');

    // Leer IDs de test desde BD
    const [citas] = await pool.query('SELECT id,estado FROM citas WHERE fecha_hora >= "2027-01-01" ORDER BY id');
    const C1 = citas.find(c => c.estado === 'pendiente' && citas.indexOf(c) === 0)?.id;
    const C2 = citas.filter(c => c.estado === 'pendiente')[1]?.id;
    const C3 = citas.filter(c => c.estado === 'pendiente')[2]?.id;
    const C4 = citas.find(c => c.estado === 'cancelada')?.id;

    if (!C1 || !C2 || !C3 || !C4) {
        console.error('ERROR: Datos de prueba incompletos. Ejecuta qa_setup.js primero.');
        await pool.end(); process.exit(1);
    }
    console.log(`Citas de prueba: C1=${C1} C2=${C2} C3=${C3} C4=${C4}\n`);

    // ════════════════════════════════════════════
    // BLOQUE 1 — ESTADOS DE CITA (QA-001/002/005)
    // ════════════════════════════════════════════
    console.log('── BLOQUE 1: Estados de cita ──────────────────────────');

    // QA-002-A: Primera completada (debe ser exitosa)
    const r1a = await request('PATCH', `/api/citas/${C1}/estado`, { estado:'completada' }, ADMIN_TOKEN);
    check('QA-002-A', `Cita ${C1}: primera completada`, r1a.status, 200);

    // QA-002-B: Segunda completada (debe dar 400)
    const r1b = await request('PATCH', `/api/citas/${C1}/estado`, { estado:'completada' }, ADMIN_TOKEN);
    check('QA-002-B', `Cita ${C1}: segunda completada (ya completada)`, r1b.status, 400);

    // Verificar solo 1 venta creada para C1
    const [v1] = await pool.query('SELECT COUNT(*) as n FROM ventas WHERE cita_id=?', [C1]);
    check('QA-002-C', `Cita ${C1}: exactamente 1 venta en BD`, 200, 200, v1[0].n === 1, `ventas=${v1[0].n} (esp 1)`);

    // QA-001: Race condition — 2 completados simultáneos sobre C2
    const [rA, rB] = await Promise.all([
        request('PATCH', `/api/citas/${C2}/estado`, { estado:'completada' }, ADMIN_TOKEN),
        request('PATCH', `/api/citas/${C2}/estado`, { estado:'completada' }, ADMIN_TOKEN),
    ]);
    const ok200 = [rA.status, rB.status].filter(s => s === 200).length;
    const ok400 = [rA.status, rB.status].filter(s => s === 400).length;
    check('QA-001-A', `Cita ${C2}: race condition — exactamente 1 éxito`, 200, 200, ok200 === 1, `200s=${ok200} 400s=${ok400}`);

    const [v2] = await pool.query('SELECT COUNT(*) as n FROM ventas WHERE cita_id=?', [C2]);
    check('QA-001-B', `Cita ${C2}: race condition — exactamente 1 venta en BD`, 200, 200, v2[0].n === 1, `ventas=${v2[0].n} (esp 1)`);

    // QA-005: Completar C3 y luego intentar cancelarla
    await request('PATCH', `/api/citas/${C3}/estado`, { estado:'completada' }, ADMIN_TOKEN);
    const r3 = await request('PATCH', `/api/citas/${C3}/estado`, { estado:'cancelada' }, ADMIN_TOKEN);
    check('QA-005-A', `Cita ${C3}: cancelar cita completada`, r3.status, 400);

    const [c3row] = await pool.query('SELECT estado FROM citas WHERE id=?', [C3]);
    check('QA-005-B', `Cita ${C3}: estado sigue siendo "completada"`, 200, 200, c3row[0].estado === 'completada', `estado=${c3row[0].estado}`);

    // EDGE: Intentar completar cita cancelada (C4)
    const r4 = await request('PATCH', `/api/citas/${C4}/estado`, { estado:'completada' }, ADMIN_TOKEN);
    check('EDGE-01', `Cita ${C4}: completar cita cancelada`, r4.status, 400);

    // EDGE: Estado inventado
    const r5 = await request('PATCH', `/api/citas/${C1}/estado`, { estado:'fantasma' }, ADMIN_TOKEN);
    check('EDGE-02', `Cita ${C1}: estado inválido "fantasma"`, r5.status, 400);

    // EDGE: Cita inexistente
    const r6 = await request('PATCH', `/api/citas/99999/estado`, { estado:'completada' }, ADMIN_TOKEN);
    check('EDGE-03', 'Cita 99999: cita inexistente', r6.status, 404);

    // ════════════════════════════════════════════
    // BLOQUE 2 — KARDEX (QA-009/012)
    // ════════════════════════════════════════════
    console.log('\n── BLOQUE 2: Kardex ───────────────────────────────────');

    // Asegurar stock = 10 antes de los tests
    await pool.query('INSERT INTO stock (producto_id,almacen_id,cantidad) VALUES (1,1,10) ON DUPLICATE KEY UPDATE cantidad=10');

    // QA-012-A: cantidad = 0
    const k0 = await request('POST', '/api/kardex', { producto_id:1, almacen_id:1, tipo:'salida', cantidad:0 }, ADMIN_TOKEN);
    check('QA-012-A', 'Kardex: cantidad=0 (esperado 400)', k0.status, 400);

    // QA-012-B: cantidad negativa
    const kNeg = await request('POST', '/api/kardex', { producto_id:1, almacen_id:1, tipo:'salida', cantidad:-5 }, ADMIN_TOKEN);
    check('QA-012-B', 'Kardex: cantidad=-5 (esperado 400)', kNeg.status, 400);

    // QA-010: stock insuficiente
    const kInsuf = await request('POST', '/api/kardex', { producto_id:1, almacen_id:1, tipo:'salida', cantidad:9999 }, ADMIN_TOKEN);
    check('QA-010', 'Kardex: salida 9999 con stock=10 (esperado 400)', kInsuf.status, 400);

    // Verificar stock no fue alterado por las peticiones inválidas
    const [stockCheck] = await pool.query('SELECT cantidad FROM stock WHERE producto_id=1 AND almacen_id=1');
    check('QA-012-C', 'Kardex: stock intacto tras peticiones inválidas', 200, 200, stockCheck[0].cantidad === 10, `stock=${stockCheck[0].cantidad} (esp 10)`);

    // QA-009: Race condition — 2 salidas de 6 simultáneas (stock=10, solo 1 puede pasar)
    await pool.query('UPDATE stock SET cantidad=10 WHERE producto_id=1 AND almacen_id=1');
    const [kA, kB] = await Promise.all([
        request('POST', '/api/kardex', { producto_id:1, almacen_id:1, tipo:'salida', cantidad:6 }, ADMIN_TOKEN),
        request('POST', '/api/kardex', { producto_id:1, almacen_id:1, tipo:'salida', cantidad:6 }, ADMIN_TOKEN),
    ]);
    const k200 = [kA.status, kB.status].filter(s => s === 201).length;
    const k400 = [kA.status, kB.status].filter(s => s === 400).length;
    check('QA-009-A', 'Kardex race condition: exactamente 1 pasa', 200, 200, k200 === 1, `201s=${k200} 400s=${k400}`);

    const [stockFinal] = await pool.query('SELECT cantidad FROM stock WHERE producto_id=1 AND almacen_id=1');
    check('QA-009-B', 'Kardex race condition: stock final=4 (no negativo)', 200, 200, stockFinal[0].cantidad === 4, `stock=${stockFinal[0].cantidad} (esp 4)`);

    // ════════════════════════════════════════════
    // BLOQUE 3 — QA-035: duracion_minutos inválida
    // ════════════════════════════════════════════
    console.log('\n── BLOQUE 3: Duración de servicio ─────────────────────');

    // Servicio id=2 tiene duracion_minutos=0 (preparado en setup)
    const qa35 = await request('POST', '/api/citas', {
        cliente_id:1, servicio_id:2, usuario_id:3, fecha_hora:'2028-01-15T10:00:00'
    }, ADMIN_TOKEN);
    check('QA-035-A', 'Cita con servicio duracion=0 (esperado 400)', qa35.status, 400);

    // Verificar que cita con servicio válido SÍ se crea
    const qa35b = await request('POST', '/api/citas', {
        cliente_id:1, servicio_id:1, usuario_id:3, fecha_hora:'2028-02-20T10:00:00'
    }, ADMIN_TOKEN);
    check('QA-035-B', 'Cita con servicio duración válida (esperado 201)', qa35b.status, 201);

    // ════════════════════════════════════════════
    // BLOQUE 4 — DATABASE (QA-019/017 + roles)
    // ════════════════════════════════════════════
    console.log('\n── BLOQUE 4: Database endpoints ───────────────────────');

    // Role check: estilista no puede acceder a reset
    const dr1 = await request('POST', '/api/database/reset', { confirmacion:'CONFIRMAR' }, EST_TOKEN);
    check('ROLE-01', 'Reset: estilista bloqueado (esperado 403)', dr1.status, 403);

    // Role check: estilista no puede acceder a restore
    const tmpSql = require('os').tmpdir() + '/test_valid.sql';
    fs.writeFileSync(tmpSql, '-- SQL valido\nSELECT 1;');
    const dr2 = await multipartRequest('/api/database/restore', tmpSql, 'test.sql', EST_TOKEN);
    check('ROLE-02', 'Restore: estilista bloqueado (esperado 403)', dr2.status, 403);

    // Sin token
    const dr3 = await request('POST', '/api/database/reset', { confirmacion:'CONFIRMAR' }, null);
    check('ROLE-03', 'Reset sin token (esperado 401)', dr3.status, 401);

    // QA-019-A: Admin sin body (no debe crashear)
    const dr4 = await request('POST', '/api/database/reset', null, ADMIN_TOKEN);
    check('QA-019-A', 'Reset admin sin body: no crash (esperado 400)', dr4.status, 400);

    // QA-019-B: confirmacion incorrecta
    const dr5 = await request('POST', '/api/database/reset', { confirmacion:'si' }, ADMIN_TOKEN);
    check('QA-019-B', 'Reset admin confirmacion incorrecta (esperado 400)', dr5.status, 400);

    // QA-019-C: confirmacion en minúsculas
    const dr6 = await request('POST', '/api/database/reset', { confirmacion:'confirmar' }, ADMIN_TOKEN);
    check('QA-019-C', 'Reset admin "confirmar" minúsculas (esperado 400)', dr6.status, 400);

    // QA-017-A: archivo con extensión incorrecta
    const tmpTxt = require('os').tmpdir() + '/test.txt';
    fs.writeFileSync(tmpTxt, 'esto no es sql');
    const dr7 = await multipartRequest('/api/database/restore', tmpTxt, 'archivo.txt', ADMIN_TOKEN);
    check('QA-017-A', 'Restore: archivo .txt rechazado (esperado 400)', dr7.status, 400);

    // QA-017-B: archivo SQL vacío
    const tmpEmpty = require('os').tmpdir() + '/vacio.sql';
    fs.writeFileSync(tmpEmpty, '');
    const dr8 = await multipartRequest('/api/database/restore', tmpEmpty, 'vacio.sql', ADMIN_TOKEN);
    check('QA-017-B', 'Restore: SQL vacío rechazado (esperado 400)', dr8.status, 400);

    // QA-017-C: DROP DATABASE
    const tmpDrop = require('os').tmpdir() + '/malicioso.sql';
    fs.writeFileSync(tmpDrop, 'DROP DATABASE salon_belleza_db;');
    const dr9 = await multipartRequest('/api/database/restore', tmpDrop, 'malicioso.sql', ADMIN_TOKEN);
    check('QA-017-C', 'Restore: DROP DATABASE bloqueado (esperado 400)', dr9.status, 400);

    // QA-017-D: DROP SCHEMA
    const tmpDrop2 = require('os').tmpdir() + '/malicioso2.sql';
    fs.writeFileSync(tmpDrop2, 'DROP SCHEMA salon_belleza_db;');
    const dr10 = await multipartRequest('/api/database/restore', tmpDrop2, 'malicioso2.sql', ADMIN_TOKEN);
    check('QA-017-D', 'Restore: DROP SCHEMA bloqueado (esperado 400)', dr10.status, 400);

    // ════════════════════════════════════════════
    // REPORTE FINAL
    // ════════════════════════════════════════════
    console.log('\n╔══════════════════════════════════════════════════════╗');
    console.log('║                  RESULTADOS                         ║');
    console.log('╚══════════════════════════════════════════════════════╝\n');
    results.forEach(r => console.log(r));
    console.log(`\n${'─'.repeat(54)}`);
    console.log(`TOTAL: ${passed + failed} tests | ✅ PASARON: ${passed} | ❌ FALLARON: ${failed}`);
    if (failed === 0) {
        console.log('\n🎉 TODOS LOS TESTS PASAN — Regresión completa exitosa.');
    } else {
        console.log('\n🚨 HAY FALLOS — Revisar los tests marcados con ❌');
    }

    await pool.end();
}

main().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
