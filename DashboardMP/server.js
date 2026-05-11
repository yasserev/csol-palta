const express = require('express');
const sql = require('mssql');
const cors = require('cors');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.static('public'));

// Configuración de la conexión a SQL Server
const dbConfig = {
    user: 'userbi',
    password: 'biuser.2024',
    server: '172.17.0.57',
    database: 'BDCamposol_PRD',
    options: {
        encrypt: false, // false si no se requiere conexión encriptada estricta (muy común en redes locales)
        trustServerCertificate: true // Confiar en el certificado auto firmado del servidor
    }
};

app.get('/api/data', async (req, res) => {
    try {
        // Conectar a la base de datos
        await sql.connect(dbConfig);
        
        // Ejecutar el procedimiento almacenado
        const result = await sql.query(`EXEC [dbo].[uspPS_RptBI_TrazabilidadMP] @prmintTipoCultivo = 1, @prmdatDesde = '2026-05-01', @prmdatHasta = '2030-12-31'`);
        
        // Retornar los resultados como JSON
        res.json(result.recordset);
    } catch (err) {
        console.error('Error al obtener datos de SQL Server:', err);
        res.status(500).json({ error: 'Error interno del servidor al consultar base de datos.' });
    }
});

app.listen(port, () => {
    console.log(`=== Dashboard Servidor Iniciado ===`);
    console.log(`URL local: http://localhost:${port}`);
    console.log(`Esperando conexiones...`);
});
