
# FX Dashboard — Exchange Rate Visualization

> Angular 17 frontend for FX Predictor — visualizes EUR exchange rate history and ML-based forecasts for MAD, USD, GBP, JPY.

**[Live Demo →](https://fx-dashboard-beta.vercel.app)**

---

## Overview

FX Dashboard is the frontend of the FX Predictor project. It connects to the [ai_predictor](https://github.com/Karimdebza/ai_predictor) Flask API and renders:

- Historical exchange rates (365 days)
- 5-day ML forecast with confidence interval
- Currency selector (MAD, USD, GBP, JPY)
- MAE score displayed as a reliability indicator

---

## Architecture

```
ai_predictor API (Flask on Render)
        ↓
   Angular service (HttpClient)
        ↓
   Chart.js — line chart + forecast overlay
        ↓
   Vercel (static deployment)
```

---

## Features

- **Multi-currency** — switch between MAD, USD, GBP, JPY with one click
- **Forecast overlay** — predicted values rendered as a dashed line with shaded confidence interval
- **MAE badge** — model reliability score displayed per currency
- **Responsive** — works on desktop and mobile

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Angular 17 |
| Charts | Chart.js |
| Language | TypeScript |
| HTTP | Angular HttpClient |
| Deployment | Vercel |

---

## Local setup

```bash
git clone https://github.com/Karimdebza/fx-dashboard.git
cd fx-dashboard
npm install
ng serve
```

App available at `http://localhost:4200`

> Make sure the [ai_predictor](https://github.com/Karimdebza/ai_predictor) backend is running or point to the live Render URL in your environment config.

---

## Related

- **Backend:** [ai_predictor](https://github.com/Karimdebza/ai_predictor) — Flask + Prophet ML API
- **Live API:** [ai-predictor-sskw.onrender.com](https://ai-predictor-sskw.onrender.com)

## 👨‍💻 Auteur

**Karim Debza** — Mastère Ingénierie Avancée du Logiciel (Bac+5)

[![GitHub](https://img.shields.io/badge/GitHub-Karimdebza-181717?logo=github)](https://github.com/Karimdebza)
