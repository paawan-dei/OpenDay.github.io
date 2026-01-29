/**
 * AgriPulse Simulation Engine
 * Core logic for soil health transformations and seasonal evolution.
 */

const SimulationEngine = {
    // Baseline state (immutable reference after save)
    baseline: null,

    // Current simulated state
    current: null,

    // Parameters for SQI calculation
    sqiWeights: {
        oc: 0.30,
        ph: 0.25,
        ec: 0.15,
        nutrients: 0.30
    },

    // Amendment Rules (Impact per unit - t/ha for organic, kg/ha for chemical)
    amendmentImpacts: {
        compost: { oc: 0.05, ph: -0.01, p: 2, k: 5, ec: 0.01, ca: 5, s: 1 },
        urea: { ec: 0.05, ph: -0.05, nutrition: { n_increase: 10 } }, // Simplified N as EC impact
        dap: { p: 5, ph: -0.03, ec: 0.04 },
        ssp: { p: 3, s: 2, ca: 3, ec: 0.02 },
        mop: { k: 4, ec: 0.06 },
        gypsum: { ca: 10, ec: -0.05, ph: 0.01 },
        lime: { ph: 0.1, ca: 8 }
    },

    // Initialize with values
    init(values) {
        this.baseline = { ...values };
        this.current = { ...values };
    },

    // Apply simulation over N cycles
    simulate(amendment, quantity, frequency, cycles) {
        let results = [];
        let state = { ...this.current };

        for (let i = 1; i <= cycles; i++) {
            // 1. Apply Amendment
            if (frequency === 'once' && i === 1) {
                state = this.applyAmendment(state, amendment, quantity);
            } else if (frequency === 'seasonal') {
                state = this.applyAmendment(state, amendment, quantity);
            } else if (frequency === 'annual' && i % 2 === 1) { // Assuming 2 seasons per year
                state = this.applyAmendment(state, amendment, quantity);
            }

            // 2. Apply Seasonal Evolution (Natural Decay/Buffering)
            state = this.evolveSeasonally(state);

            // 3. Round values for sanity
            state = this.constrainValues(state);

            results.push({ season: i, ...state });
        }

        this.current = state;
        return results;
    },

    applyAmendment(state, type, qty) {
        const impact = this.amendmentImpacts[type];
        if (!impact) return state;

        let newState = { ...state };

        if (impact.oc) newState.oc += impact.oc * qty;
        if (impact.ph) newState.ph += impact.ph * qty;
        if (impact.p) newState.p += impact.p * qty;
        if (impact.k) newState.k += impact.k * qty;
        if (impact.ec) newState.ec += impact.ec * qty;
        if (impact.ca) newState.ca += impact.ca * qty;
        if (impact.s) newState.s += impact.s * qty;

        return newState;
    },

    evolveSeasonally(state) {
        let newState = { ...state };

        // Organic Matter Mineralization (Natural decay)
        newState.oc *= 0.98;

        // Nutrient Leaching/Fixation
        newState.p *= 0.95;
        newState.k *= 0.97;
        newState.s *= 0.94;

        // pH Buffering (Gradual return to 7.0)
        if (newState.ph > 7.0) newState.ph -= 0.02;
        else if (newState.ph < 7.0) newState.ph += 0.02;

        // EC accumulation/dilution (simplified)
        newState.ec *= 0.99;

        return newState;
    },

    constrainValues(state) {
        return {
            ph: Math.max(3, Math.min(10, state.ph)),
            ec: Math.max(0.01, state.ec),
            oc: Math.max(0.01, state.oc),
            p: Math.max(0, state.p),
            k: Math.max(0, state.k),
            s: Math.max(0, state.s),
            ca: Math.max(0, state.ca)
        };
    },

    calculateSQI(state) {
        // Scoring logic (0-100)

        // OC (30%) - Ideal > 1.0
        let ocScore = Math.min(100, (state.oc / 1.5) * 100);

        // pH (25%) - Ideal 6.5 - 7.5
        let phDiff = Math.abs(state.ph - 7.0);
        let phScore = Math.max(0, 100 - (phDiff * 25));

        // EC (15%) - Ideal < 0.8 dS/m
        let ecScore = state.ec < 0.8 ? 100 : Math.max(0, 100 - (state.ec - 0.8) * 50);

        // Nutrients (30%) - Average of P and K
        let pScore = Math.min(100, (state.p / 60) * 100);
        let kScore = Math.min(100, (state.k / 250) * 100);
        let nutrScore = (pScore + kScore) / 2;

        const totalSQI = (ocScore * this.sqiWeights.oc) +
            (phScore * this.sqiWeights.ph) +
            (ecScore * this.sqiWeights.ec) +
            (nutrScore * this.sqiWeights.nutrients);

        return Math.round(totalSQI);
    },

    getSQILabel(score) {
        if (score > 80) return { label: 'Excellent', color: '#2ea043' };
        if (score > 60) return { label: 'Good', color: '#8bc34a' };
        if (score > 40) return { label: 'Moderate', color: '#fbc02d' };
        return { label: 'Poor', color: '#f44336' };
    },

    predictCropSuitability(state) {
        let suitable = [];
        let warnings = [];

        // Simple Rule Table
        const crops = [
            { name: 'Wheat (Cereal)', minPh: 6.0, maxPh: 7.5, maxEc: 2.0, minOc: 0.5 },
            { name: 'Rice (Cereal)', minPh: 5.5, maxPh: 7.0, maxEc: 3.0, minOc: 0.6 },
            { name: 'Moong (Pulse)', minPh: 6.5, maxPh: 7.5, maxEc: 1.0, minOc: 0.4 },
            { name: 'Mustard (Oilseed)', minPh: 6.0, maxPh: 7.5, maxEc: 1.5, minOc: 0.5 },
            { name: 'Potato (Vegetable)', minPh: 5.0, maxPh: 6.5, maxEc: 1.2, minOc: 0.7 }
        ];

        crops.forEach(crop => {
            let reasons = [];
            if (state.ph < crop.minPh || state.ph > crop.maxPh) reasons.push("pH out of range");
            if (state.ec > crop.maxEc) reasons.push("Salinity too high");
            if (state.oc < crop.minOc) reasons.push("Low Organic Carbon");

            if (reasons.length === 0) {
                suitable.push(crop.name);
            } else {
                warnings.push(`${crop.name}: Unsuitable due to ${reasons.join(", ")}`);
            }
        });

        return { suitable, warnings };
    }
};
