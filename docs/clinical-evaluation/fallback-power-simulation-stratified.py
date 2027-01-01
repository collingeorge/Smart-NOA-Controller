"""Stratified fallback power simulation for section 9.2 of the Smart-NOA clinical evaluation proposal (version 1.4).

Same zero-inflated log-normal TWA65 model as fallback-power-simulation.py, with six equal sites and an optional
site effect on the log scale (SD 0.5). Compares the unstratified two-sided Mann-Whitney test with the van Elteren
stratified rank-sum test (weights 1/(n_k+1), tie-corrected variance) at alpha 0.05, 768 per arm, 2,000 replicates
per cell, plus a type I error check under the null. Run 17 December 2026 with NumPy and SciPy. Reformatted for the
repository's style check on 1 January 2027; the calculation and its output are unchanged.
"""
import numpy as np
from scipy.stats import mannwhitneyu, norm, rankdata

rng = np.random.default_rng(20261217)
sigma = 1.901
mu = np.log(0.14)
S = 6


def draw(n, p0, shift, ez, site_eff):
    site = np.arange(n) % S
    z = rng.random(n) < (p0 + ez)
    x = np.exp(rng.normal(mu + shift + site_eff[site], sigma, n))
    x[z] = 0.0
    return x, site


def van_elteren(x1, s1, x0, s0):
    # stratified Wilcoxon rank-sum with van Elteren weights 1/(n_k+1)
    T = 0.0
    V = 0.0
    for k in range(S):
        a = x1[s1 == k]
        b = x0[s0 == k]
        n1 = len(a)
        n0 = len(b)
        n = n1 + n0
        if n1 == 0 or n0 == 0:
            continue
        r = rankdata(np.concatenate([a, b]))
        w = 1.0 / (n + 1)
        R1 = r[:n1].sum()
        E = n1 * (n + 1) / 2
        # tie-corrected variance
        _, cnt = np.unique(np.concatenate([a, b]), return_counts=True)
        tie = (cnt**3 - cnt).sum()
        var = n1 * n0 / 12 * ((n + 1) - tie / (n * (n - 1)))
        T += w * (R1 - E)
        V += w * w * var
    z = T / np.sqrt(V)
    return 2 * norm.sf(abs(z))


def run(n, p0, ez, site_sd, nsim=2000):
    hits_mw = hits_ve = 0
    for _ in range(nsim):
        se = rng.normal(0, site_sd, S)
        c, sc = draw(n, p0, 0.0, 0.0, se)
        t, st = draw(n, p0, np.log(0.7), ez, se)
        hits_mw += mannwhitneyu(t, c, alternative='two-sided').pvalue < 0.05
        hits_ve += van_elteren(t, st, c, sc) < 0.05
    return hits_mw / nsim, hits_ve / nsim


print("n/arm p0 extra_zero site_sd power_MW power_vanElteren")
for p0, ez in ((0.0, 0.0), (0.2, 0.0), (0.2, 0.05)):
    for site_sd in (0.0, 0.5):
        mw, ve = run(768, p0, ez, site_sd)
        print(768, p0, ez, site_sd, round(mw, 3), round(ve, 3), flush=True)
# type I error check under null, 20% zeros, site_sd 0.5
hits_mw = hits_ve = 0
for _ in range(2000):
    se = rng.normal(0, 0.5, S)
    c, sc = draw(768, 0.2, 0.0, 0.0, se)
    t, st = draw(768, 0.2, 0.0, 0.0, se)
    hits_mw += mannwhitneyu(t, c, alternative='two-sided').pvalue < 0.05
    hits_ve += van_elteren(t, st, c, sc) < 0.05
print("null 0.2 zeros site_sd 0.5: typeI MW", hits_mw / 2000, "VE", hits_ve / 2000)
