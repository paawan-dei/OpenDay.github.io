/**
 * AgriPulse Soil Image Intelligence
 * Rule-based visual interpretation of soil images.
 */

const ImageIntelligence = {
    async analyze(canvas) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        let totalR = 0, totalG = 0, totalB = 0;
        let brightnessSum = 0;
        let luminanceArr = [];

        // Sample every 4th pixel for speed
        for (let i = 0; i < data.length; i += 16) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            totalR += r;
            totalG += g;
            totalB += b;

            const brightness = (r + g + b) / 3;
            brightnessSum += brightness;
            luminanceArr.push(brightness);
        }

        const pixelCount = luminanceArr.length;
        const avgR = totalR / pixelCount;
        const avgG = totalG / pixelCount;
        const avgB = totalB / pixelCount;
        const avgBrightness = brightnessSum / pixelCount;

        // Texture estimation via Variance (Simplified)
        let variance = 0;
        luminanceArr.forEach(l => {
            variance += Math.pow(l - avgBrightness, 2);
        });
        const textureMetric = Math.sqrt(variance / pixelCount);

        return this.interpret(avgR, avgG, avgB, avgBrightness, textureMetric);
    },

    interpret(r, g, b, brightness, texture) {
        let estimates = {};
        let insights = [];

        // 1. Organic Carbon Estimation (Darkness rule)
        // Lower brightness usually means higher OC in mineral soils
        if (brightness < 60) {
            estimates.oc = { value: 1.2, label: 'High (>1.0%)', confidence: 'Medium' };
            insights.push("Dark soil color suggests higher organic matter content.");
        } else if (brightness < 120) {
            estimates.oc = { value: 0.7, label: 'Medium (0.5-1.0%)', confidence: 'Medium' };
            insights.push("Brownish soil color indicates moderate organic carbon.");
        } else {
            estimates.oc = { value: 0.3, label: 'Low (<0.5%)', confidence: 'High' };
            insights.push("Light color suggests low organic matter content.");
        }

        // 2. Texture Class (Variance/Texture metric)
        // Higher variance often indicates granular/stony surface
        if (texture > 40) {
            estimates.texture = { value: 'Sandy/Granular', confidence: 'Low' };
            insights.push("Visual surface roughness indicates sandy or granular texture.");
        } else if (texture > 20) {
            estimates.texture = { value: 'Loamy', confidence: 'Medium' };
            insights.push("Visual texture indicates loamy soil, suitable for wide crop range.");
        } else {
            estimates.texture = { value: 'Clayey/Compact', confidence: 'Low' };
            insights.push("Smooth surface suggests higher clay content or compaction.");
        }

        // 3. pH tendency (Hue-based heuristic)
        // Reddish soils often more acidic, Greyish/White often alkaline
        const redRatio = r / ((g + b) / 2 || 1);
        if (redRatio > 1.3) {
            estimates.ph = { value: 5.8, label: 'Acidic tendency', confidence: 'Low' };
            insights.push("Reddish tint may indicate iron oxides and acidic conditions.");
        } else if (r > 180 && g > 180 && b > 180) {
            estimates.ph = { value: 8.2, label: 'Alkaline tendency', confidence: 'Medium' };
            insights.push("High reflectivity/whitish surface may indicate salt crusts or alkalinity.");
        } else {
            estimates.ph = { value: 7.0, label: 'Neutral tendency', confidence: 'Medium' };
            insights.push("Grey/Brown balance suggests neutral pH conditions.");
        }

        // 4. EC Risk (Brightness + Hue)
        if (brightness > 200) {
            estimates.ec = { value: 1.5, label: 'Moderate/High Risk', confidence: 'Low' };
            insights.push("Light color and possible crusting indicate salinity risk.");
        } else {
            estimates.ec = { value: 0.4, label: 'Low Risk', confidence: 'Medium' };
        }

        return { estimates, insights };
    }
};
