# Volatility and State-Space Modelling

**Vamshi Krishna Macha — MSc Financial Engineering, WorldQuant University**

Portfolio adaptation of concepts studied in MScFE 610 Financial Econometrics, Module 5. This is an independent, AI-assisted demonstration, not an official university submission or a reproduction of its assessment.

## Methods
- Engle ARCH-LM test and squared-return autocorrelation; ARCH(1) estimation.
- GARCH(1,1) with Gaussian and standardized Student-t innovations; AIC, likelihood improvement, persistence, annualized volatility and shock half-life.
- Bayesian zero-mean Gaussian GARCH using random-walk Metropolis-Hastings, two chains, posterior intervals and classical R-hat.
- Scalar local-level Kalman filtering, steady-state gain and multi-step forecast variance.

## Reproduce
Python 3.11+ recommended.
```bash
python -m pip install -r requirements.txt
python analysis.py
python -m pytest -q
```
By default the demonstration simulates equity-like percent returns and a local-level state-space series with a fixed seed. Optionally run `python analysis.py --csv returns.csv --column return` with your own decimal daily returns (multiply by 100 internally).

The output is a JSON summary. Synthetic results are illustrative, not empirical market findings or investment advice. The classical R-hat is a limited diagnostic; check mixing and effective sample size before relying on posterior inference. The Bayesian model uses zero mean, whereas the frequentist model estimates a constant mean; the two are not exactly identical specifications. The likelihood improvement is descriptive; the Gaussian limit is a boundary case for Student-t degrees of freedom.

No course datasets, student IDs, assessment questions, or grading code are included. Verify university policies before sharing coursework.
