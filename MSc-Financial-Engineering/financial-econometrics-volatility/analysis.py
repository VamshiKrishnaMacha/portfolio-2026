"""Reproducible volatility and state-space portfolio demonstration."""
import argparse
import json
import numpy as np
import pandas as pd
from arch import arch_model
from statsmodels.stats.diagnostic import het_arch
from scipy.stats import kurtosis
from numba import njit


def simulate(seed=42, n=2700):
    rng = np.random.default_rng(seed)
    r = np.zeros(n)
    variance = 1.0
    for t in range(n):
        if t:
            variance = 0.04 + 0.08 * r[t-1]**2 + 0.88 * variance
        r[t] = np.sqrt(variance) * rng.standard_t(7) * np.sqrt(5/7)
    V, W = 1.2, 0.2
    states = np.cumsum(rng.normal(0, np.sqrt(W), 500))
    y = states + rng.normal(0, np.sqrt(V), 500)
    return r, y, V, W


def fit_volatility(r):
    centered = r**2 - np.mean(r**2)
    acf = float(centered[1:] @ centered[:-1] / (centered @ centered))
    a = arch_model(r, vol="ARCH", p=1, mean="Constant",
                   dist="Normal", rescale=False).fit(disp="off")
    n = arch_model(r, p=1, q=1, mean="Constant",
                   dist="Normal", rescale=False).fit(disp="off")
    t = arch_model(r, p=1, q=1, mean="Constant",
                   dist="StudentsT", rescale=False).fit(disp="off")
    alpha = float(a.params["alpha[1]"])
    persistence = float(t.params["alpha[1]"] + t.params["beta[1]"])
    stationary = 0 < persistence < 1
    return {
        "arch_lm_pvalue": float(het_arch(r, nlags=5)[1]),
        "squared_return_acf1": acf,
        "sample_excess_kurtosis": float(kurtosis(r)),
        "arch_alpha": alpha,
        "arch_unconditional_variance": float(a.params["omega"] / (1-alpha)) if alpha < 1 else None,
        "normal_aic": float(n.aic),
        "student_t_aic": float(t.aic),
        "student_t_df": float(t.params["nu"]),
        "likelihood_improvement_twice": float(2*(t.loglikelihood-n.loglikelihood)),
        "persistence": persistence,
        "annualized_volatility_percent": float(np.sqrt(252*t.params["omega"]/(1-persistence))) if stationary else None,
        "shock_half_life_days": float(np.log(0.5)/np.log(persistence)) if stationary else None,
        "shock_remaining_day5": persistence**5,
    }


@njit
def log_posterior(theta, r):
    omega, alpha, beta = theta
    if min(omega, alpha, beta) <= 0 or alpha + beta >= 0.999:
        return -np.inf
    variance = np.mean(r*r)
    lp = -0.5*(omega/10)**2
    for i in range(len(r)):
        if i:
            variance = omega + alpha*r[i-1]**2 + beta*variance
        lp -= 0.5*(np.log(2*np.pi*variance)+r[i]**2/variance)
    return lp


@njit
def mh_chain(r, initial, scale, steps, seed):
    np.random.seed(seed)
    draws = np.empty((steps, 3))
    current = initial.copy()
    lp = log_posterior(current, r)
    accepted = 0
    for i in range(steps):
        candidate = current + np.random.normal(0, 1, 3)*scale
        new_lp = log_posterior(candidate, r)
        if np.log(np.random.uniform()) < new_lp-lp:
            current = candidate
            lp = new_lp
            accepted += 1
        draws[i] = current
    return draws, accepted/steps


def classical_rhat(chains):
    chains = np.asarray(chains)
    n = chains.shape[1]
    between = n*np.var(chains.mean(axis=1), axis=0, ddof=1)
    within = chains.var(axis=1, ddof=1).mean(axis=0)
    return np.sqrt(((n-1)*within/n + between/n)/within)


def bayesian_garch(r, steps=6000, burn=2000):
    mle = arch_model(r, p=1, q=1, mean="Zero", dist="Normal",
                     rescale=False).fit(disp="off").params
    initial = np.maximum(np.array([mle["omega"], mle["alpha[1]"], mle["beta[1]"]]), 1e-6)
    if initial[1:].sum() >= 0.998:
        initial[1:] *= 0.995 / initial[1:].sum()
    second = initial * np.array([1.2, 1.05, 0.95])
    if second[1:].sum() >= 0.998:
        second[1:] *= 0.995 / second[1:].sum()
    scale = np.array([initial[0]*0.1, 0.01, 0.01])
    a, ar1 = mh_chain(r, initial, scale, steps, 42)
    b, ar2 = mh_chain(r, second, scale, steps, 43)
    chains = np.stack([a[burn:], b[burn:]])
    draws = chains.reshape(-1, 3)
    return {"parameter_order": ["omega", "alpha", "beta"],
            "posterior_mean": draws.mean(axis=0).tolist(),
            "credible_interval_95": np.percentile(draws, [2.5,97.5], axis=0).T.tolist(),
            "rhat": classical_rhat(chains).tolist(),
            "acceptance_rates": [ar1, ar2]}


def kalman(y, V, W, m=0., C=1e6):
    errors = []
    ll = 0.
    for observation in y:
        R = C + W
        Q = R + V
        e = observation - m
        K = R/Q
        m += K*e
        C = R*V/Q
        ll -= 0.5*(np.log(2*np.pi*Q)+e*e/Q)
        errors.append(e)
    predicted = (W + np.sqrt(W*W+4*V*W))/2
    return {"state_mean": float(m), "filter_variance": float(C),
            "gain": float(K), "steady_gain": float(predicted/(predicted+V)),
            "log_likelihood": float(ll), "prediction_rmse": float(np.sqrt(np.mean(np.square(errors)))),
            "forecast_variance_5": float(C+5*W+V)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv")
    parser.add_argument("--column", default="return")
    args = parser.parse_args()
    r, y, V, W = simulate()
    if args.csv:
        r = pd.read_csv(args.csv)[args.column].dropna().to_numpy(dtype=float)*100
    if len(r) < 50 or not np.isfinite(r).all() or np.var(r) <= 0:
        raise ValueError("Provide at least 50 finite, nonconstant returns.")
    result = {"return_data": "user CSV" if args.csv else "synthetic",
              "volatility": fit_volatility(r), "bayesian": bayesian_garch(r),
              "kalman": kalman(y,V,W)}
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
