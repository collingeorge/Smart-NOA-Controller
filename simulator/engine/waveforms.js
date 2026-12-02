// Monitoring waveforms for the airway module (capnogram, pulse-oximetry plethysmograph). Pure; no DOM.
// EDUCATIONAL SIMULATION — illustrative traces generated from the model state; not a medical device.
//
// Capnogram shape (teaching labels): inspiratory baseline at 0; expiratory upstroke; alveolar plateau rising to
// end-tidal CO2; inspiratory downstroke. Obstruction slows the upstroke and slopes the plateau ("shark fin").
// No CO2 returning (oesophageal tube, disconnection, apnoea) gives a flat line at 0.

/**
 * One breath of capnogram samples.
 * @param {object} o { etco2 (mmHg or null), rr (/min), ieRatio, obstructive: bool, present: bool, n: samples }
 * @returns {{ t: number[], co2: number[], phases: string[] }}
 */
export function capnogram({ etco2, rr = 12, ieRatio = 0.5, obstructive = false, present = true, n = 80 } = {}) {
  const T = 60 / Math.max(1, rr); const ti = T * ieRatio / (1 + ieRatio); const te = T - ti;
  const top = present && Number.isFinite(etco2) ? Math.max(0, etco2) : 0;
  const out = { t: [], co2: [], phases: [] };
  for (let i = 0; i < n; i++) {
    const t = (i / n) * T; let c = 0; let ph = 'inspiration';
    if (top > 0 && t > ti) {
      const x = (t - ti) / te; // 0..1 through expiration
      const rise = obstructive ? 0.35 : 0.08; // fraction of expiration spent on the upstroke
      if (x < rise) { ph = 'expiratory upstroke'; c = top * (obstructive ? 0.7 : 0.9) * (x / rise); }
      else { ph = 'alveolar plateau'; const y = (x - rise) / (1 - rise); c = top * ((obstructive ? 0.7 : 0.9) + (obstructive ? 0.3 : 0.1) * y); }
    }
    out.t.push(+t.toFixed(3)); out.co2.push(+c.toFixed(1)); out.phases.push(ph);
  }
  return out;
}

/** A flat capnogram (no CO2 returning). */
export function flatCapnogram(seconds = 5, n = 50) { return { t: Array.from({ length: n }, (_, i) => +((i / n) * seconds).toFixed(3)), co2: Array(n).fill(0), phases: Array(n).fill('no CO2') }; }

/**
 * Pulse-oximetry plethysmograph over `seconds` (amplitude 0..1 scaled by perfusion; illustrative pulse shape with a
 * dicrotic notch). Returns samples and the SpO2/HR the display shows next to it.
 */
export function plethysmograph({ hr = 70, spo2 = 98, perfusion = 1, seconds = 5, sampleRate = 25 } = {}) {
  const n = Math.round(seconds * sampleRate); const period = 60 / Math.max(20, hr); const amp = Math.max(0.05, Math.min(1, perfusion));
  const out = { t: [], value: [], spo2, hr };
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate; const ph = (t % period) / period;
    const systolic = Math.exp(-((ph - 0.18) ** 2) / 0.006);
    const dicrotic = 0.35 * Math.exp(-((ph - 0.45) ** 2) / 0.004);
    out.t.push(+t.toFixed(3)); out.value.push(+(amp * (systolic + dicrotic)).toFixed(3));
  }
  return out;
}
