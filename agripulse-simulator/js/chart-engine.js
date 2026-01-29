/**
 * AgriPulse Chart Engine
 * Lightweight SVG charting for offline use.
 */

const ChartEngine = {
    renderLineChart(containerId, data, options = {}) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const width = container.clientWidth || 600;
        const height = container.clientHeight || 300;
        const padding = 40;

        const points = data.map(d => d.value);
        const maxVal = Math.max(...points, 1.0) * 1.2;
        const minVal = Math.min(...points, 0) * 0.8;
        const range = maxVal - minVal;

        const xScale = (width - padding * 2) / (data.length - 1 || 1);
        const yScale = (height - padding * 2) / range;

        let pathData = "";
        let labels = "";
        let circles = "";

        data.forEach((d, i) => {
            const x = padding + i * xScale;
            const y = height - padding - (d.value - minVal) * yScale;

            if (i === 0) pathData += `M ${x} ${y}`;
            else pathData += ` L ${x} ${y}`;

            circles += `<circle cx="${x}" cy="${y}" r="4" fill="#2ea043" />`;
            labels += `<text x="${x}" y="${height - 10}" fill="#8b949e" font-size="10" text-anchor="middle">S${d.season}</text>`;
        });

        const svg = `
            <svg width="100%" height="100%" viewBox="0 0 ${width} ${height}">
                <!-- Grid Lines -->
                <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="#30363d" />
                <line x1="${padding}" y1="${padding}" x2="${padding}" y2="${height - padding}" stroke="#30363d" />
                
                <!-- Path -->
                <path d="${pathData}" fill="none" stroke="#2ea043" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" class="chart-path" />
                
                ${circles}
                ${labels}
                
                <!-- Title -->
                <text x="${width / 2}" y="${padding / 2}" fill="#c9d1d9" font-size="12" text-anchor="middle">${options.title || 'Nutrient Trend'}</text>
            </svg>
        `;

        container.innerHTML = svg;
    }
};
