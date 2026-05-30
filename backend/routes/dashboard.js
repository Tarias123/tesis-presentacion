const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/authMiddleware');

router.use(authMiddleware);

router.get('/stats', async (req, res) => {
    try {
        const now = new Date();
        const year  = parseInt(req.query.year)  || now.getFullYear();
        const month = parseInt(req.query.month) || (now.getMonth() + 1);

        const prevYear  = month === 1 ? year - 1 : year;
        const prevMonth = month === 1 ? 12 : month - 1;

        // QA-013: Promise.allSettled para que un fallo parcial no rompa todo el dashboard
        const resultados = await Promise.allSettled([

            // 1. Ingresos: mes seleccionado vs mes anterior (servicios + productos)
            pool.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN YEAR(fecha) = ? AND MONTH(fecha) = ?
                        THEN total ELSE 0 END), 0) AS mes_actual,
                    COALESCE(SUM(CASE WHEN YEAR(fecha) = ? AND MONTH(fecha) = ?
                        THEN total ELSE 0 END), 0) AS mes_anterior
                FROM (
                    SELECT total, fecha FROM ventas
                    UNION ALL
                    SELECT total, fecha FROM ventas_mostrador
                ) AS todas_ventas
            `, [year, month, prevYear, prevMonth]),

            // 2. Clientes: total hasta el mes seleccionado + nuevos ese mes
            pool.query(`
                SELECT
                    COUNT(CASE WHEN YEAR(creado_en) < ? OR (YEAR(creado_en) = ? AND MONTH(creado_en) <= ?)
                        THEN 1 END) AS total,
                    COUNT(CASE WHEN YEAR(creado_en) = ? AND MONTH(creado_en) = ?
                        THEN 1 END) AS nuevos_mes
                FROM clientes
            `, [year, year, month, year, month]),

            // 3. Citas del mes seleccionado
            pool.query(`
                SELECT
                    COUNT(CASE WHEN YEAR(fecha_hora) = ? AND MONTH(fecha_hora) = ?
                        THEN 1 END) AS total_mes,
                    COUNT(CASE WHEN YEAR(fecha_hora) = ? AND MONTH(fecha_hora) = ? AND estado = 'completada'
                        THEN 1 END) AS completadas_mes,
                    COUNT(CASE WHEN YEAR(fecha_hora) = ? AND MONTH(fecha_hora) = ? AND estado = 'cancelada'
                        THEN 1 END) AS canceladas_mes
                FROM citas
            `, [year, month, year, month, year, month]),

            // 4. Crecimiento: 4 semanas del mes seleccionado
            pool.query(`
                SELECT
                    CASE
                        WHEN DAY(fecha_hora) <= 7  THEN 1
                        WHEN DAY(fecha_hora) <= 14 THEN 2
                        WHEN DAY(fecha_hora) <= 21 THEN 3
                        ELSE 4
                    END AS semana,
                    COUNT(*) AS citas,
                    COUNT(DISTINCT cliente_id) AS clientes
                FROM citas
                WHERE YEAR(fecha_hora) = ? AND MONTH(fecha_hora) = ?
                GROUP BY semana
                ORDER BY semana
            `, [year, month]),

            // 5. Tráfico por día de la semana (mes seleccionado)
            pool.query(`
                SELECT
                    DAYOFWEEK(c.fecha_hora) AS dia_num,
                    COUNT(DISTINCT CASE
                        WHEN DATE(primera.primera_cita) = DATE(c.fecha_hora)
                        THEN c.cliente_id END) AS nuevos,
                    COUNT(DISTINCT CASE
                        WHEN DATE(primera.primera_cita) < DATE(c.fecha_hora)
                        THEN c.cliente_id END) AS recurrentes
                FROM citas c
                JOIN (
                    SELECT cliente_id, MIN(fecha_hora) AS primera_cita
                    FROM citas GROUP BY cliente_id
                ) primera ON c.cliente_id = primera.cliente_id
                WHERE YEAR(c.fecha_hora) = ? AND MONTH(c.fecha_hora) = ?
                GROUP BY dia_num
                ORDER BY dia_num
            `, [year, month]),

            // 6. Gastos: total del mes + desglose semanal
            pool.query(`
                SELECT
                    COALESCE(SUM(monto), 0) AS total_mes,
                    COALESCE(SUM(CASE WHEN DAY(fecha) <= 7  THEN monto ELSE 0 END), 0) AS semana1,
                    COALESCE(SUM(CASE WHEN DAY(fecha) BETWEEN 8  AND 14 THEN monto ELSE 0 END), 0) AS semana2,
                    COALESCE(SUM(CASE WHEN DAY(fecha) BETWEEN 15 AND 21 THEN monto ELSE 0 END), 0) AS semana3,
                    COALESCE(SUM(CASE WHEN DAY(fecha) > 21 THEN monto ELSE 0 END), 0) AS semana4
                FROM gastos
                WHERE YEAR(fecha) = ? AND MONTH(fecha) = ?
            `, [year, month]),

            // 8. Ingresos semanales del mes (servicios + productos)
            pool.query(`
                SELECT
                    COALESCE(SUM(CASE WHEN DAY(fecha) <= 7  THEN total ELSE 0 END), 0) AS semana1,
                    COALESCE(SUM(CASE WHEN DAY(fecha) BETWEEN 8  AND 14 THEN total ELSE 0 END), 0) AS semana2,
                    COALESCE(SUM(CASE WHEN DAY(fecha) BETWEEN 15 AND 21 THEN total ELSE 0 END), 0) AS semana3,
                    COALESCE(SUM(CASE WHEN DAY(fecha) > 21 THEN total ELSE 0 END), 0) AS semana4
                FROM (
                    SELECT total, fecha FROM ventas
                    UNION ALL
                    SELECT total, fecha FROM ventas_mostrador
                ) AS todas_ventas
                WHERE YEAR(fecha) = ? AND MONTH(fecha) = ?
            `, [year, month]),

            // 9. Ingresos diarios del mes seleccionado (servicios + productos)
            pool.query(`
                SELECT DAY(fecha) AS dia, COALESCE(SUM(total), 0) AS total
                FROM (
                    SELECT total, fecha FROM ventas
                    UNION ALL
                    SELECT total, fecha FROM ventas_mostrador
                ) AS todas_ventas
                WHERE YEAR(fecha) = ? AND MONTH(fecha) = ?
                GROUP BY DAY(fecha)
                ORDER BY dia
            `, [year, month]),

            // 10. Desglose: servicios vs productos (mes seleccionado)
            pool.query(`
                SELECT
                    COALESCE((SELECT SUM(total) FROM ventas
                        WHERE YEAR(fecha) = ? AND MONTH(fecha) = ?), 0) AS servicios,
                    COALESCE((SELECT SUM(total) FROM ventas_mostrador
                        WHERE YEAR(fecha) = ? AND MONTH(fecha) = ?), 0) AS productos
            `, [year, month, year, month]),
        ]);

        // Extraer resultados con fallback seguro para cada query
        const safe = (index, fallback) => {
            const r = resultados[index];
            if (r.status === 'fulfilled') return r.value[0];
            console.warn(`Dashboard query ${index} falló:`, r.reason?.message);
            return fallback;
        };

        const ingresosRows          = safe(0, [{ mes_actual: 0, mes_anterior: 0 }]);
        const clientesRows          = safe(1, [{ total: 0, nuevos_mes: 0 }]);
        const citasRows             = safe(2, [{ total_mes: 0, completadas_mes: 0, canceladas_mes: 0 }]);
        const crecimientoRows       = safe(3, []);
        const traficoRows           = safe(4, []);
        const gastosRows            = safe(5, [{ total_mes: 0, semana1: 0, semana2: 0, semana3: 0, semana4: 0 }]);
        const ingresosSemanalesRows = safe(6, [{ semana1: 0, semana2: 0, semana3: 0, semana4: 0 }]);
        const ingresosDiariosRows   = safe(7, []);
        const desgloseRows          = safe(8, [{ servicios: 0, productos: 0 }]);

        const ing  = ingresosRows[0]        || { mes_actual: 0, mes_anterior: 0 };
        const des  = desgloseRows[0]        || { servicios: 0, productos: 0 };
        const cli  = clientesRows[0]        || { total: 0, nuevos_mes: 0 };
        const cit  = citasRows[0]           || { total_mes: 0, completadas_mes: 0, canceladas_mes: 0 };
        const gast = gastosRows[0]          || { total_mes: 0, semana1: 0, semana2: 0, semana3: 0, semana4: 0 };
        const ingS = ingresosSemanalesRows[0] || { semana1: 0, semana2: 0, semana3: 0, semana4: 0 };

        // Crecimiento semanal normalizado a S1-S4
        const crecimientoSemanal = [1, 2, 3, 4].map(n => ({
            semana:   `S${n}`,
            citas:    parseInt(crecimientoRows.find(r => parseInt(r.semana) === n)?.citas)    || 0,
            clientes: parseInt(crecimientoRows.find(r => parseInt(r.semana) === n)?.clientes) || 0,
        }));

        // Tráfico L-S normalizado
        const diasMap = { 2: 'L', 3: 'M', 4: 'X', 5: 'J', 6: 'V', 7: 'S' };
        const traficoSemanal = [2, 3, 4, 5, 6, 7].map(dNum => {
            const found = traficoRows.find(r => r.dia_num === dNum);
            return {
                dia:         diasMap[dNum],
                nuevos:      parseInt(found?.nuevos)      || 0,
                recurrentes: parseInt(found?.recurrentes) || 0,
            };
        });

        // Comparativa ingresos vs gastos por semana
        const ingresosVsGastos = ['S1', 'S2', 'S3', 'S4'].map((label, i) => ({
            semana:   label,
            ingresos: parseFloat(ingS[`semana${i + 1}`]) || 0,
            gastos:   parseFloat(gast[`semana${i + 1}`]) || 0,
        }));

        res.json({
            year,
            month,
            ingresos: {
                mes_actual:   parseFloat(ing.mes_actual)   || 0,
                mes_anterior: parseFloat(ing.mes_anterior) || 0,
                servicios:    parseFloat(des.servicios)    || 0,
                productos:    parseFloat(des.productos)    || 0,
            },
            clientes: {
                total:      parseInt(cli.total)      || 0,
                nuevos_mes: parseInt(cli.nuevos_mes) || 0,
            },
            citas: {
                total_mes:       parseInt(cit.total_mes)       || 0,
                completadas_mes: parseInt(cit.completadas_mes) || 0,
                canceladas_mes:  parseInt(cit.canceladas_mes)  || 0,
            },
            gastos: {
                total_mes: parseFloat(gast.total_mes) || 0,
            },
            crecimientoSemanal,
            traficoSemanal,
            ingresosVsGastos,
            ingresosDiarios: ingresosDiariosRows,
        });

    } catch (err) {
        console.error('Error en dashboard:', err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
