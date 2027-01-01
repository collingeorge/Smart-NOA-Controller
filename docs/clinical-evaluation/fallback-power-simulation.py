"""Fallback power simulation for section 9.2 of the Smart-NOA clinical evaluation proposal (version 1.3).

Zero-inflated log-normal TWA65 in two arms; two-sided Mann-Whitney test at alpha 0.05, unstratified.
Positive values: log-normal with sigma 1.901 and control median 0.14 mmHg; intervention arm has a 30%
lower geometric mean among positive values and, in the second block of rows, a zero fraction 5 points
higher. Output: power and the mean probabilistic index per cell. Run 17 December 2026 with NumPy and SciPy.
Reformatted for the repository's style check on 1 January 2027; the calculation and its output are unchanged.
"""
import numpy as np
from scipy.stats import mannwhitneyu

rng = np.random.default_rng(20261217)
sigma = 1.901
mu = np.log(0.14)


def draw(n, p0, shift_log, extra_zero):
    z = rng.random(n) < (p0 + extra_zero)
    x = np.exp(rng.normal(mu + shift_log, sigma, n))
    x[z] = 0.0
    return x


def power(n, p0, extra_zero, nsim=2000, alpha=0.05):
    hits = 0
    pi = []
    for _ in range(nsim):
        c = draw(n, p0, 0.0, 0.0)
        t = draw(n, p0, np.log(0.7), extra_zero)
        u = mannwhitneyu(t, c, alternative='two-sided')
        hits += u.pvalue < alpha
        pi.append(1 - u.statistic / (n * n))
    return hits / nsim, float(np.mean(pi))


print("n/arm p0 extra_zero power PI")
for n in (768, 1000):
    for p0 in (0.0, 0.10, 0.20, 0.30):
        for ez in (0.0, 0.05):
            pw, pi = power(n, p0, ez)
            print(n, p0, ez, round(pw, 3), round(pi, 3), flush=True)
