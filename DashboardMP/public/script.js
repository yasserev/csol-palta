document.addEventListener('DOMContentLoaded', () => {
    // Configurar la fecha actual en la UI
    const now = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateStrUI = now.toLocaleDateString('es-PE', options);
    document.getElementById('today-date-label').innerText = dateStrUI.charAt(0).toUpperCase() + dateStrUI.slice(1);

    fetchData();
    
    // Actualizar datos cada 5 minutos (300000 ms)
    setInterval(fetchData, 300000);
});

async function fetchData() {
    const loader = document.getElementById('chart-loader');
    loader.style.display = 'block';
    loader.innerText = 'Actualizando datos...';

    try {
        const response = await fetch('/api/data');
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        processData(data);
        loader.style.display = 'none';
    } catch (error) {
        console.error('Error al obtener datos:', error);
        document.getElementById('today-kilos').innerText = 'Err';
        loader.innerText = 'Error de conexión';
        loader.style.color = '#ef4444'; // Color rojo
    }
}

function processData(data) {
    const now = new Date();
    // Ajustar a la zona horaria local asumiendo que la BD devuelve la fecha local
    const todayString = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    let todayKilos = 0;
    const historyMap = {};

    data.forEach(row => {
        if (!row.InicioTraslado || !row.PesoNetoPlanta) return;
        
        // Extraer solo la parte de la fecha (YYYY-MM-DD)
        const dateStrRaw = row.InicioTraslado.toString();
        let dateStr = '';

        // Manejar diferentes formatos de fecha que puede devolver mssql
        const dateObj = new Date(row.InicioTraslado);
        if(!isNaN(dateObj)) {
            dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
        } else if (dateStrRaw.length >= 10) {
            // Fallback por si viene como string
            dateStr = dateStrRaw.substring(0, 10);
        } else {
            return;
        }

        // Convertir de Kilos a Toneladas
        const kilos = (parseFloat(row.PesoNetoPlanta) || 0) / 1000;

        // Sumar para hoy
        if (dateStr === todayString) {
            todayKilos += kilos;
        }

        // Agrupar histórico por fecha
        if (historyMap[dateStr]) {
            historyMap[dateStr] += kilos;
        } else {
            historyMap[dateStr] = kilos;
        }
    });

    // Actualizar KPI de hoy con animación de contador
    animateValue("today-kilos", 0, todayKilos, 1500);

    // Preparar datos para el gráfico
    // Ordenar fechas cronológicamente
    const sortedDates = Object.keys(historyMap).sort();
    
    // Formatear fechas para el eje X (ej: "12 May")
    const labels = sortedDates.map(date => {
        const d = new Date(date + 'T00:00:00'); // Evitar timezone issues
        return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
    });
    
    const chartData = sortedDates.map(date => historyMap[date]);

    renderChart(labels, chartData);
}

// Función para animar el contador numérico
function animateValue(id, start, end, duration) {
    if (start === end) return;
    const obj = document.getElementById(id);
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        // Easing easeOutQuart
        const easeProgress = 1 - Math.pow(1 - progress, 4);
        const currentVal = progress * (end - start) + start;
        
        obj.innerHTML = currentVal.toLocaleString('es-PE', { maximumFractionDigits: 2 });
        
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = end.toLocaleString('es-PE', { maximumFractionDigits: 2 });
        }
    };
    window.requestAnimationFrame(step);
}

let historyChartInstance = null;

function renderChart(labels, data) {
    const ctx = document.getElementById('historyChart').getContext('2d');

    if (historyChartInstance) {
        historyChartInstance.destroy();
    }

    // Registrar el plugin de datalabels
    if (typeof ChartDataLabels !== 'undefined') {
        Chart.register(ChartDataLabels);
    }

    // Gradiente para el área bajo la curva (tema claro)
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, 'rgba(2, 132, 199, 0.2)');
    gradient.addColorStop(1, 'rgba(2, 132, 199, 0.0)');

    // Configuración global de Chart.js
    Chart.defaults.color = '#475569';
    Chart.defaults.font.family = "'Inter', sans-serif";

    historyChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Toneladas Ingresadas',
                data: data,
                borderColor: '#0284c7',
                backgroundColor: gradient,
                borderWidth: 3,
                pointBackgroundColor: '#ffffff',
                pointBorderColor: '#0284c7',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
                fill: true,
                tension: 0.4 // Curva suave
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                datalabels: {
                    align: 'top',
                    anchor: 'end',
                    color: '#0f172a',
                    font: {
                        weight: 'bold',
                        size: 11
                    },
                    formatter: function(value) {
                        return value.toLocaleString('es-PE', { maximumFractionDigits: 1 });
                    }
                },
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#f8fafc',
                    bodyColor: '#059669',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    titleFont: { size: 14, weight: 'bold' },
                    bodyFont: { size: 16, weight: 'bold' },
                    callbacks: {
                        label: function(context) {
                            return context.parsed.y.toLocaleString('es-PE', { maximumFractionDigits: 2 }) + ' TN';
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)',
                        drawBorder: false
                    },
                    ticks: {
                        maxRotation: 45,
                        minRotation: 45,
                        font: { size: 11 }
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)',
                        drawBorder: false
                    },
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value.toLocaleString('es-PE');
                        },
                        font: { size: 11 }
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index',
            },
            animation: {
                duration: 1500,
                easing: 'easeOutQuart'
            }
        }
    });
}
