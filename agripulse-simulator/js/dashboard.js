/**
 * AgriPulse Dashboard Controller
 * Handles UI logic and orchestration.
 */

const presets = {
    dayalbagh: { ph: 7.8, ec: 0.35, oc: 0.75, p: 55, k: 100, s: 150, ca: 650 },
    global: { ph: 6.8, ec: 0.5, oc: 1.0, p: 40, k: 200, s: 15, ca: 600 }
};

let currentSimulationResults = null;
let videoStream = null;

function showModule(modId) {
    document.querySelectorAll('.module').forEach(m => m.style.display = 'none');
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    document.getElementById('mod-' + modId).style.display = 'block';
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        if (item.textContent.toLowerCase().includes(modId.replace('-', ' '))) {
            item.classList.add('active');
        }
    });

    // Specific module init
    if (modId === 'dashboard' && currentSimulationResults) {
        updateDashboardVisuals();
    }
}

function loadPreset() {
    const val = document.getElementById('preset-select').value;
    if (val !== 'none') {
        const data = presets[val];
        document.getElementById('base-ph').value = data.ph;
        document.getElementById('base-ec').value = data.ec;
        document.getElementById('base-oc').value = data.oc;
        document.getElementById('base-p').value = data.p;
        document.getElementById('base-k').value = data.k;
        document.getElementById('base-s').value = data.s;
        document.getElementById('base-ca').value = data.ca;
    }
}

function saveBaseline() {
    const values = {
        ph: parseFloat(document.getElementById('base-ph').value),
        ec: parseFloat(document.getElementById('base-ec').value),
        oc: parseFloat(document.getElementById('base-oc').value),
        p: parseFloat(document.getElementById('base-p').value),
        k: parseFloat(document.getElementById('base-k').value),
        s: parseFloat(document.getElementById('base-s').value),
        ca: parseFloat(document.getElementById('base-ca').value)
    };

    SimulationEngine.init(values);
    alert("Baseline Soil State Saved!");
    showModule('simulator');
}

function runSimulation() {
    if (!SimulationEngine.baseline) {
        alert("Please save baseline soil state first!");
        showModule('initialize');
        return;
    }

    const type = document.getElementById('amendment-type').value;
    const qty = parseFloat(document.getElementById('amendment-qty').value);
    const freq = document.getElementById('amendment-freq').value;
    const cycles = parseInt(document.getElementById('sim-cycles').value);

    currentSimulationResults = SimulationEngine.simulate(type, qty, freq, cycles);

    updateDashboardVisuals();
    showModule('dashboard');
}

function updateDashboardVisuals() {
    if (!currentSimulationResults) return;

    const lastResult = currentSimulationResults[currentSimulationResults.length - 1];
    const sqi = SimulationEngine.calculateSQI(lastResult);
    const sqiInfo = SimulationEngine.getSQILabel(sqi);

    // Update SQI Meter
    const meter = document.getElementById('sqi-meter');
    meter.innerText = sqi;
    meter.style.color = sqiInfo.color;
    document.getElementById('sqi-label').innerText = sqiInfo.label;

    // Update Comparison Table
    const baseline = SimulationEngine.baseline;
    const tbody = document.getElementById('comparison-table-body');
    tbody.innerHTML = '';

    const params = [
        { key: 'oc', label: 'Organic Carbon', unit: '%' },
        { key: 'ph', label: 'pH', unit: '' },
        { key: 'ec', label: 'EC', unit: 'dS/m' },
        { key: 'p', label: 'Available P', unit: 'kg/ha' },
        { key: 'k', label: 'Available K', unit: 'kg/ha' }
    ];

    params.forEach(p => {
        const baseVal = baseline[p.key];
        const simVal = lastResult[p.key];
        const delta = simVal - baseVal;
        const color = delta > 0 ? '#4caf50' : (delta < 0 ? '#f44336' : '#c9d1d9');

        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--border);">
                <td style="padding: 10px;">${p.label}</td>
                <td style="padding: 10px;">${baseVal.toFixed(2)} ${p.unit}</td>
                <td style="padding: 10px;">${simVal.toFixed(2)} ${p.unit}</td>
                <td style="padding: 10px; color: ${color}">${delta > 0 ? '+' : ''}${delta.toFixed(2)}</td>
            </tr>
        `;
    });

    // Update Chart
    const chartData = currentSimulationResults.map(r => ({ season: r.season, value: r.oc }));
    ChartEngine.renderLineChart('trajectory-chart', chartData, { title: 'OC Trajectory (%)' });

    // Update Insights
    generateAIInsights(baseline, lastResult);
    // Update Suitability
    updateSuitability(lastResult);
}

function generateAIInsights(base, last) {
    const ocDiff = ((last.oc - base.oc) / base.oc * 100).toFixed(1);
    const sqiBase = SimulationEngine.calculateSQI(base);
    const sqiLast = SimulationEngine.calculateSQI(last);
    const labelBase = SimulationEngine.getSQILabel(sqiBase).label;
    const labelLast = SimulationEngine.getSQILabel(sqiLast).label;

    let text = `Organic Carbon improved by ${ocDiff}% over the simulation period. `;
    text += `Soil health index shifted from ${labelBase} (${sqiBase}) to ${labelLast} (${sqiLast}). `;

    if (last.ec > 1.2) text += `Warning: Repeated application risks soil salinization. `;
    if (last.ph < 6.0) text += `Warning: Acidification detected; consider lime application. `;

    document.getElementById('ai-insights-text').innerText = text;
}

function updateSuitability(state) {
    const results = SimulationEngine.predictCropSuitability(state);
    const container = document.getElementById('suitability-result');

    let html = `
        <div class="result-card">
            <h3 style="color: var(--primary)">Highly Suitable Crops</h3>
            <ul style="margin-top: 1rem; list-style: '✅ '; padding-left: 1.5rem;">
                ${results.suitable.map(c => `<li style="margin-bottom: 0.5rem">${c}</li>`).join('')}
            </ul>
        </div>
        <div class="result-card">
            <h3 style="color: var(--accent)">Constraints/Warnings</h3>
            <ul style="margin-top: 1rem; list-style: '⚠️ '; padding-left: 1.5rem;">
                ${results.warnings.map(w => `<li style="margin-bottom: 0.5rem">${w}</li>`).join('')}
            </ul>
        </div>
    `;
    container.innerHTML = html;
}

// Image Intelligence UI Logic
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        const video = document.getElementById('camera-preview');
        video.srcObject = stream;
        videoStream = stream;
    } catch (err) {
        alert("Camera access denied or not available.");
    }
}

function triggerUpload() {
    document.getElementById('image-upload').click();
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.getElementById('image-canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                document.getElementById('camera-preview').style.display = 'none';
                analyzeSoilImage(canvas);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }
}

async function captureAndAnalyze() {
    const video = document.getElementById('camera-preview');
    const canvas = document.getElementById('image-canvas');
    if (videoStream) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        analyzeSoilImage(canvas);
        // Stop stream
        videoStream.getTracks().forEach(track => track.stop());
    } else {
        alert("Please start camera or upload an image first.");
    }
}

async function analyzeSoilImage(canvas) {
    const results = await ImageIntelligence.analyze(canvas);

    const list = document.getElementById('estimated-params-list');
    list.innerHTML = '';

    for (const [key, data] of Object.entries(results.estimates)) {
        list.innerHTML += `
            <li style="margin-bottom: 1rem; border-bottom: 1px solid var(--border); padding-bottom: 0.5rem;">
                <div style="font-weight: bold; color: var(--text-dim); font-size: 0.8rem;">${key.toUpperCase()}</div>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span>${data.label || data.value}</span>
                    <span style="font-size: 0.7rem; background: var(--border); padding: 2px 6px; border-radius: 4px;">Conf: ${data.confidence}</span>
                </div>
            </li>
        `;
    }

    document.getElementById('image-narrative').innerText = results.insights.join(' ');
    document.getElementById('image-results').style.display = 'grid';

    // Auto-populate baseline (Hidden benefit)
    if (confirm("Would you like to auto-populate baseline parameters with these estimates?")) {
        document.getElementById('base-oc').value = results.estimates.oc.value;
        document.getElementById('base-ph').value = results.estimates.ph.value;
        document.getElementById('base-ec').value = results.estimates.ec.value;
        showModule('initialize');
    }
}

function runComparison() {
    // Mocking Scenario A (Organic) vs B (Chemical)
    if (!SimulationEngine.baseline) {
        alert("Save baseline first!");
        return;
    }

    const baselineValues = { ...SimulationEngine.baseline };

    // Scenario A: Compost 10t/ha seasonal for 4 seasons
    SimulationEngine.init(baselineValues);
    const resA = SimulationEngine.simulate('compost', 10, 'seasonal', 4);
    const sqiA = SimulationEngine.calculateSQI(resA[resA.length - 1]);

    // Scenario B: Urea 150kg/ha seasonal for 4 seasons
    SimulationEngine.init(baselineValues);
    const resB = SimulationEngine.simulate('urea', 150, 'seasonal', 4);
    const sqiB = SimulationEngine.calculateSQI(resB[resB.length - 1]);

    document.getElementById('comparison-a-summary').innerHTML = `
        <div style="font-size: 2rem; color: #4caf50;">SQI: ${sqiA}</div>
        <p>Final OC: ${resA[resA.length - 1].oc.toFixed(2)}%</p>
    `;

    document.getElementById('comparison-b-summary').innerHTML = `
        <div style="font-size: 2rem; color: #f44336;">SQI: ${sqiB}</div>
        <p>Final EC: ${resB[resB.length - 1].ec.toFixed(2)} dS/m</p>
    `;

    // Reset engine to original state
    SimulationEngine.init(baselineValues);
}

function exportPDF() {
    alert("In a real environment, this would use jsPDF or similar to generate a formal report. For this demo, please use your browser's Print to PDF (Ctrl+P).");
    window.print();
}
