import numpy as np
from analysis import simulate, kalman, classical_rhat, log_posterior

def test_simulation_reproducible():
    a = simulate(seed=42)
    b = simulate(seed=42)
    assert np.array_equal(a[0], b[0])
    assert np.array_equal(a[1], b[1])

def test_kalman_steady_state():
    _, y, V, W = simulate()
    out = kalman(y, V, W)
    assert np.isclose(out["gain"], out["steady_gain"])
    assert np.isclose(out["forecast_variance_5"], out["filter_variance"]+5*W+V)
    assert kalman(y, 2*V, W)["filter_variance"] > out["filter_variance"]

def test_rhat():
    rng = np.random.default_rng(123)
    chains = rng.normal(size=(2, 2000, 3))
    assert np.allclose(classical_rhat(chains), 1, atol=.01)

def test_stationarity_constraint():
    r, *_ = simulate()
    assert np.isfinite(log_posterior(np.array([.04,.08,.88]), r))
    assert log_posterior(np.array([.04,.2,.9]), r) == -np.inf
