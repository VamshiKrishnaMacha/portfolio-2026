<p align="center">
  <img src="assets/banner.svg" alt="Volatility and State-Space Modelling — MSc Financial Engineering portfolio" width="100%">
</p>

<p align="center">
  <img alt="Python" src="https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white">
  <img alt="NumPy" src="https://img.shields.io/badge/NumPy-Numerical%20Computing-013243?style=flat-square&logo=numpy">
  <img alt="Pandas" src="https://img.shields.io/badge/Pandas-Data%20Analysis-150458?style=flat-square&logo=pandas">
  <img alt="SciPy" src="https://img.shields.io/badge/SciPy-Statistics-0054A6?style=flat-square&logo=scipy">
  <img alt="Numba" src="https://img.shields.io/badge/Numba-JIT-00A3E0?style=flat-square">
  <img alt="Academic portfolio" src="https://img.shields.io/badge/MScFE-610-0F766E?style=flat-square">
</p>

<p align="center"><b>Financial econometrics · Bayesian computation · Quantitative risk modelling</b></p>
<p align="center"><a href="#research-objective">Research</a> · <a href="#workflow">Workflow</a> · <a href="#model-dynamics">Visuals</a> · <a href="#methodology">Methods</a> · <a href="#reproduce">Run locally</a> · <a href="#academic-context">Academic context</a></p>

---

## From problem to solution

<p align="center"><img src="assets/cinematic-storyboard.svg" width="100%" alt="Model the uncertainty behind returns. — visual explanation of the problem, mechanism and output"></p>

### The problem

Financial return variance is not necessarily constant. Volatility clustering, heavy tails and noisy observations make a static average an incomplete description of uncertainty.

### The solution

This independent MScFE 610 coursework-inspired demo combines ARCH-LM diagnostics, Gaussian and Student-t GARCH estimation, two Metropolis-Hastings chains, and a scalar Kalman filter. It uses synthetic data by default and reports uncertainty rather than trading profits.

### Understand the mechanism

| Stage | Implementation and interpretation |
|---|---|
| **Frequentist estimation** | Conditional variance, likelihood comparisons, AIC, persistence and shock half-life. |
| **Bayesian computation** | Two chains, posterior means, credible intervals and classical R-hat. |
| **State-space estimation** | Process/measurement variance, recursive updates and five-step observation variance. |
| **Validation** | Synthetic data and analytic illustrations; verify convergence, optimizer status and out-of-sample forecasting before applying to markets. |

<p align="center"><a href="analysis.py"><img alt="Python implementation" src="https://img.shields.io/badge/Python%20implementation-0f766e?style=for-the-badge"></a> <a href="test_analysis.py"><img alt="Unit tests" src="https://img.shields.io/badge/Unit%20tests-315ca8?style=for-the-badge"></a> <a href="#reproduce"><img alt="Reproduce" src="https://img.shields.io/badge/Reproduce-334155?style=for-the-badge"></a></p>

*Illustrative curves are mathematical examples, not market backtests or investment results. Restricted university materials remain excluded.*

---

## Research objective

Financial returns often exhibit volatility clustering, heavy tails and time-varying uncertainty. This project explores how conditional variance models and recursive state estimation can characterize those patterns through a reproducible Python workflow.

> **Academic context:** Portfolio adaptation inspired by MScFE 610 — Financial Econometrics, Module 5, in the MSc Financial Engineering program at WorldQuant University. Developed with AI assistance as an independent demonstration, not an official assignment or published university research.

| **04** | **02** | **8,000** | **05** |
| :---: | :---: | :---: | :---: |
| Modelling stages | MCMC chains | Post-burn-in draws | Forecast horizon |

*Counts describe the default configuration; forecast horizon is in observation steps.*

## Workflow

```mermaid
flowchart TD
    A["Synthetic returns or user CSV"] --> B["Percent returns"]
    B --> C["ARCH-LM and squared-return ACF"]
    B --> D["Normal and Student-t GARCH"]
    B --> E["Zero-mean GARCH MLE"]
    E --> F["Two Metropolis-Hastings chains"]
    F --> G["Posterior intervals and R-hat"]
    D --> H["AIC, persistence and half-life"]
    I["Synthetic local-level observations"] --> J["Kalman predict and update"]
    J --> K["Steady gain and 5-step forecast"]
    C --> L["JSON summary"]
    G --> L
    H --> L
    K --> L
    classDef input fill:#164e63,color:#fff,stroke:#67e8f9
    classDef model fill:#1e3a5f,color:#fff,stroke:#93c5fd
    classDef out fill:#115e59,color:#fff,stroke:#5eead4
    class A,I input
    class C,D,E,F,J model
    class L out
```

## Model dynamics

<p align="center"><img src="assets/model-dynamics.svg" alt="Analytically calculated GARCH shock decay and Kalman gain convergence charts" width="100%"></p>

These charts use specified illustrative parameter values, not fitted estimates or market results. The shock curves are computed from persistence raised to the horizon; the gain curves use the scalar Kalman variance recursion. They demonstrate two distinct mechanisms: volatility mean reversion and the changing weight given to noisy observations.

## Methodology

| Stage | Model | Main analytical outputs |
| --- | --- | --- |
| **01 — Detect** | Engle ARCH-LM, ARCH(1) | LM p-value, squared-return ACF, unconditional variance |
| **02 — Estimate** | Gaussian vs Student-t GARCH(1,1) | AIC, degrees of freedom, persistence, annualized volatility, half-life |
| **03 — Infer** | Bayesian GARCH, Metropolis-Hastings | Posterior means, 95% credible intervals, R-hat, acceptance rates |
| **04 — Filter** | Local-level state-space model | Filtered state, gain, prediction RMSE, forecast variance |

### 01 · ARCH — Detecting conditional heteroskedasticity

Squared returns are examined for dependence and the ARCH-LM test assesses evidence against constant conditional variance. A constant-mean ARCH(1) model is then fitted.

$$
h_t=\omega+\alpha\epsilon_{t-1}^{2}
$$

For stationary variance, the long-run level is $\omega/(1-\alpha)$.

### 02 · GARCH — Persistence and heavy tails

$$
h_t=\omega+\alpha\epsilon_{t-1}^{2}+\beta h_{t-1}
$$

| Diagnostic | Formula or interpretation |
| --- | --- |
| Persistence | $\alpha+\beta$ |
| Long-run variance | $\omega/(1-\alpha-\beta)$ |
| Shock half-life | $\log(0.5)/\log(\alpha+\beta)$ |
| Annualized volatility | $\sqrt{252\,\omega/(1-\alpha-\beta)}$ |
| Innovation distribution | Normal versus standardized Student-t |
| Model comparison | AIC and twice the log-likelihood improvement |

Variance and half-life expressions require stationary parameters (positive persistence below one). The Gaussian limit is a boundary case for the Student-t degrees of freedom; the likelihood improvement is reported descriptively.

### 03 · Bayesian GARCH — From point estimates to uncertainty

```mermaid
flowchart LR
    A["MLE initialization"] --> B["Gaussian proposal"]
    B --> C["Log posterior"]
    C --> D{"Accept?"}
    D -->|Yes| E["New state"]
    D -->|No| F["Retain state"]
    E --> G["Record draw"]
    F --> G
    G --> B
    G --> H["Discard burn-in"]
    H --> I["Posterior summaries"]
```

The Numba-compiled sampler uses a zero-mean Gaussian likelihood, a half-Normal prior on the intercept and a constrained prior on positive ARCH/GARCH coefficients. The default two chains each generate 6,000 draws, discarding 2,000 per chain. Classical R-hat compares within- and between-chain variability; acceptance rates are also reported. A near-one R-hat alone does not establish convergence.

### 04 · Kalman filter — Recursive state estimation

The local-level model separates latent state dynamics from noisy measurements.

$$
x_t=x_{t-1}+w_t,\qquad y_t=x_t+v_t
$$

$$
R_t=C_{t-1}+W,\quad K_t=\frac{R_t}{R_t+V}
$$

$$
m_t=m_{t-1}+K_t(y_t-m_{t-1}),\quad C_t=\frac{R_tV}{R_t+V}
$$

The five-step observation forecast variance is $C_T+5W+V$.

## Quantitative research evidence

| Analytical capability | Implementation evidence | Interpretation |
|---|---|---|
| Conditional heteroskedasticity | Engle ARCH-LM, squared-return autocorrelation, ARCH(1) | Diagnose dependence in conditional second moments |
| Heavy-tailed volatility estimation | Gaussian and Student-t GARCH(1,1), maximum likelihood, AIC | Compare parametric innovation distributions and persistence |
| Risk dynamics | Unconditional variance, annualized volatility, shock half-life | Characterize mean reversion under covariance stationarity |
| Bayesian computation | Two random-walk Metropolis-Hastings chains, log posterior, Numba JIT | Estimate parameter uncertainty and posterior credible intervals |
| Convergence diagnostics | Between/within-chain variance and classical Gelman-Rubin R-hat | Screen for mixing issues; does not guarantee convergence |
| State-space inference | Scalar local-level Kalman recursion and observation forecast variance | Update latent state estimates under process and measurement noise |

**Technical keywords:** Financial Econometrics · Quantitative Risk Modelling · Stochastic Processes · Conditional Volatility · Maximum Likelihood Estimation · Student-t Innovations · Time-Series Analysis · Bayesian Inference · Markov Chain Monte Carlo · Metropolis-Hastings · Posterior Credible Intervals · Gelman-Rubin Diagnostics · State-Space Models · Kalman Filtering · Numerical Optimization · Scientific Computing · Reproducible Research.

### Research extension plan — not implemented

- Walk-forward validation and out-of-sample variance forecast comparison using QLIKE or suitable loss functions.
- Posterior effective sample size and rank-normalized split R-hat, alongside trace plots and sensitivity analysis.
- Financial data provenance, trading-calendar alignment and residual diagnostic checks.

No market-return benchmark or investment strategy backtest is claimed. The existing simulation and tests are educational portfolio artifacts.

## Technical stack

| Layer | Tools |
| --- | --- |
| Numerical computation | NumPy, SciPy |
| Data processing | pandas |
| Econometric estimation | arch, statsmodels |
| Bayesian computation | Numba, custom Metropolis-Hastings |
| Quality checks | pytest |
| Output | Structured JSON, GitHub-native SVG and Mermaid documentation |

## Reproduce

Python 3.11+ recommended. From this project directory:

```bash
python -m pip install -r requirements.txt
python analysis.py
python -m pytest -q
```

To analyze independently sourced decimal daily returns:

```bash
python analysis.py --csv returns.csv --column return
```

The default simulation uses 2,700 synthetic percent returns and 500 synthetic local-level observations with seed 42. CSV returns are multiplied by 100 internally. The local-level demo remains synthetic even when a CSV is supplied.

```text
financial-econometrics-volatility/
├── assets/
│   ├── banner.svg
│   └── model-dynamics.svg
├── analysis.py
├── test_analysis.py
├── requirements.txt
├── .gitignore
└── README.md
```

## Validation and limitations

The repository includes tests for reproducibility, Kalman steady-state behavior, classical R-hat and stationarity constraints. No test pass status or numerical market performance is claimed without running the code. Synthetic results are illustrative and not investment advice. The Bayesian model uses a zero mean, whereas the frequentist comparisons estimate a constant mean. For production use, check optimizer convergence, trace plots, effective sample size, out-of-sample performance and sensitivity to priors.

## Academic context

**Vamshi Krishna Macha**  
MSc Financial Engineering · WorldQuant University  
MScFE 610 — Financial Econometrics · Module 5

This project documents concepts studied during the master's program. Restricted course datasets, grading materials, assessment questions and personal student identifiers are excluded. Verify university policies before sharing coursework.

[← Back to the MSc Financial Engineering portfolio](../README.md)
