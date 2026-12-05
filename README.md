<div align="center">

<!-- Animated Local SVG Header -->
<img src="./assets/banner-header.svg" alt="LedgerPulse Banner" width="100%" />

<!-- Animated Typing Tagline -->
<a href="https://github.com/Harigowtham14-05-2005/LedgerPulse">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=18&duration=3000&pause=1000&color=34D399&center=true&vCenter=true&width=720&lines=3-Tier+Unified+Ledger+%E2%80%A2+Personal+%7C+Family+%7C+MSME;Real-Time+3-Model+scikit-learn+ML+Pipeline;Offline-First+SQLite+Outbox+%2B+Supabase+Realtime;UPI+QR+%E2%80%A2+Bank+SMS+Parser+%E2%80%A2+Free+Local+Receipt+OCR" alt="Typing SVG" />
</a>

<br />

<!-- Tech Stack Badges -->
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=0B132B)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-3%20ML%20Models-F7931E?style=for-the-badge&logo=scikitlearn&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Auth%20%26%20PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=0B132B)
![SQLite](https://img.shields.io/badge/SQLite-Offline%20Outbox-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

</div>

---

## ✨ Overview

**LedgerPulse** (`PS-FIN-01`) is an intelligent, offline-first financial management ecosystem that unifies **Personal expenses**, **Family teen allowances**, and **MSME / Kirana shop cash flow** into a single immutable double-entry ledger

It eliminates fragmented money tracking by combining:
- **Zero-effort transaction capture** (Camera UPI QR, Bank SMS parser, Android SMS bridge, Free Local Receipt OCR)
- **A live 3-Model `scikit-learn` ML pipeline** (NLP Categorization, Isolation Forest Anomaly Detection, Polynomial Ridge 30-Day Forecasting)
- **Resilient offline-first sync** (`expo-sqlite` UUIDv4 outbox → FastAPI → Supabase PostgreSQL + Realtime with per-user Row Level Security)

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph Mobile["📱 Mobile App (Expo / React Native + TypeScript)"]
        UI["14 Screens: Personal, Family Gate, MSME Khata, Budgets/Goals, ML Pipeline, Profile"]
        Auto["⚡ Auto-Capture: UPI QR Camera | Bank SMS Parser | Receipt Photo | Android SMS"]
        Ctx["LedgerContext: Live Credit/Debit Totals, Insights & Supabase Realtime"]
        LocalDB["💾 expo-sqlite: local_transactions, outbox_queue, budgets, goals, auth_session"]
        UI --> Ctx
        Auto --> UI
        Ctx <--> LocalDB
    end

    subgraph Backend["🧠 FastAPI + scikit-learn ML Backend (Python)"]
        API["FastAPI REST API (backend/main.py)"]
        ML1["ML #1: FeatureUnion TF-IDF + LogisticRegression (categorizer.joblib)"]
        ML2["ML #2: IsolationForest + Z-Score + 5-Min SHA-256 (anomaly_detector.joblib)"]
        ML3["ML #3: PolynomialFeatures(3) + Ridge Regression (30-Day Forecast)"]
        OCR["📷 Free Local Receipt OCR (Apple Vision / Ollama Vision)"]
        API --> ML1
        API --> ML2
        API --> ML3
        API --> OCR
    end

    subgraph Cloud["☁️ Supabase Cloud (Auth + PostgreSQL + Realtime)"]
        Auth["🔐 Supabase Auth (Email Verification Gate + Persistent Session)"]
        PG["🗄️ PostgreSQL with Per-User RLS (user_profiles, ledger_transactions, teen_approval_requests, anomaly_alerts, budgets, savings_goals)"]
        RT["⚡ Supabase Realtime (postgres_changes)"]
    end

    Ctx -- "POST /transactions, /ml/*, /ingest/sms, /sync/outbox" --> API
    API -- "REST / Service Role Key (SQLite fallback)" --> PG
    Ctx -- "Direct Auth & User-Scoped Fallback (@supabase/supabase-js)" --> Auth
    Ctx <--> PG
    RT -- "Instant Balance & Ledger Updates" --> Ctx
```

---

## 🚀 Key Capabilities

| Module | What It Does |
| :--- | :--- |
| 🔀 **3-Tier Unified Ledger** | Switch seamlessly between **Personal**, **Family**, and **MSME** with live `Net Balance = Credit - Debit` calculations. |
| ⚡ **4 Automatic Capture Modes** | **Scan UPI QR** (`expo-camera`), **Paste SMS** (`Rs.`/`INR`/`₹` parser), **Bill Photo OCR** (free local Apple Vision / Ollama), and **Auto SMS** (Android `READ_SMS`). |
| 🧠 **3-Model ML Pipeline** | Trained on `ledger_training_dataset.csv` (`FeatureUnion TF-IDF + LogisticRegression`, `IsolationForest + Z-Score`, `Polynomial Ridge Regression`) with a **Live ML Inspector** screen. |
| 🛡️ **AI Guard** | Blocks 5-minute duplicate bills via `SHA-256` hashing and flags statistical spending anomalies for 1-tap review. |
| 📴 **Offline SQLite Outbox** | Queues entries locally with **UUIDv4 idempotency keys** during network outages and reconciles cleanly when online. |
| 👨‍👩‍👦 **Family Teen Spend Gate** | Parent-controlled daily spending caps, live spend progress bar, and real-time **Approve / Deny** requests. |
| 🏪 **MSME Cash Flow & Forecast** | Tracks Daily Sales, Stock Restock, Receivables (AR), Payables (AP), and 30-day shortage alerts with a **5-Day Supplier Deferral** simulator. |
| 🎯 **Budgets, Goals & Insights** | Monthly category budget bars, savings goal tracking with contributions, real-time personalized insights, and **native CSV share**. |
| 🔐 **User Auth & Isolation** | Supabase Auth with email verification gate, persistent login across reloads, editable **User Profile**, and per-user RLS (`auth.uid() = user_id`). |

---

## 🤖 3-Model Machine Learning Pipeline

All models are trained via [`backend/train_models.py`](backend/train_models.py) on [`backend/data/ledger_training_dataset.csv`](backend/data/ledger_training_dataset.csv) (87 labeled Indian Personal, Family & MSME transactions across 10 categories):

1. **ML #1 — NLP Auto-Categorizer (`categorizer.joblib`)**
   - `FeatureUnion` of word n-grams `(1, 2)` + char_wb n-grams `(3, 5)` (`TfidfVectorizer`) + `LogisticRegression` (`66.7%` stratified 80/20 validation accuracy).
   - Returns predicted category, confidence %, matched TF-IDF tokens, and top-3 class probabilities on `POST /ml/autotag`.
2. **ML #2 — Anomaly Detector (`anomaly_detector.joblib`)**
   - `IsolationForest(contamination=0.05)` + Z-Score trained on `[amount, hour_of_day]` (`100.0%` outlier recall on dataset), dynamically blended with live ledger expenses.
3. **ML #3 — 30-Day Cash-Flow Forecaster (`GET /forecast/30d`)**
   - `PolynomialFeatures(degree=3)` + `Ridge(alpha=50.0)` anchored to live Supabase income, expenses, and `Credit (AR/AP)` payables, returning `R²`, daily burn rate, and crunch-day projections.

---

<details>
<summary><b>📁 Project Structure (Click to Expand)</b></summary>

```text
LedgerPulse/
├── App.tsx                          # SafeAreaProvider + LedgerProvider + AppNavigator
├── app.json                         # Expo config, camera/photos/SMS permissions & plugins
├── package.json                     # Expo SDK 58 dependencies
├── backend/
│   ├── main.py                      # FastAPI server & REST endpoints
│   ├── database.py                  # Supabase REST client with local SQLite fallback
│   ├── ml_engine.py                 # 3-model ML inference engine
│   ├── train_models.py              # Dataset trainer -> saves .joblib bundles & metrics.json
│   ├── receipt_ocr.py               # Free local Apple Vision / Ollama Receipt OCR
│   ├── vision_ocr.swift             # Native macOS Vision OCR helper
│   ├── schema.sql                   # PostgreSQL / Supabase schema & RLS
│   ├── requirements.txt             # Python dependencies
│   ├── data/ledger_training_dataset.csv
│   └── models/{categorizer.joblib, anomaly_detector.joblib, metrics.json}
└── src/
    ├── components/{ForecastChart.tsx, StatusHeader.tsx, TierSwitcher.tsx}
    ├── context/LedgerContext.tsx
    ├── navigation/AppNavigator.tsx
    ├── screens/
    │   ├── WelcomeScreen.tsx
    │   ├── AuthScreen.tsx
    │   ├── WorkspaceSetupScreen.tsx
    │   ├── HomeDashboardScreen.tsx
    │   ├── QuickLogScreen.tsx
    │   ├── FamilyGateScreen.tsx
    │   ├── MsmeCashFlowScreen.tsx
    │   ├── ForecastScreen.tsx
    │   ├── AiGuardScreen.tsx
    │   ├── MlPipelineScreen.tsx
    │   ├── OfflineSyncScreen.tsx
    │   ├── BudgetsGoalsScreen.tsx
    │   ├── ReportsSettingsScreen.tsx
    │   └── ProfileScreen.tsx
    ├── services/{backendClient.ts, smsAutoCapture.ts, sqliteOutbox.ts, supabaseClient.ts}
    ├── theme/theme.ts
    ├── types/ledger.ts
    └── utils/{smsParser.ts, upiParser.ts}
```

</details>

<details>
<summary><b>🗄️ Database Schema & FastAPI Endpoints (Click to Expand)</b></summary>

### Supabase PostgreSQL Tables (`backend/schema.sql`)
- `user_profiles` — User identity, business name, starting mode & guardrail thresholds
- `ledger_transactions` — Immutable double-entry ledger (`uuid` idempotency, `user_id`, `tier`, `type`, `merchant`, `category`, `ml_confidence`, `amount`, `payment_method`)
- `teen_approval_requests` — Family spend gate requests (`pending`, `approved`, `denied`)
- `anomaly_alerts` — Duplicate-hash blocks and Isolation Forest anomaly alerts
- `budgets` — Monthly category spending caps per tier
- `savings_goals` — User savings goals (`target_amount`, `saved_amount`)

### FastAPI Endpoints (`backend/main.py`)
| Method & Endpoint | Purpose |
| :--- | :--- |
| `GET /health` | Service health & active database (`supabase` / `sqlite`) |
| `POST /ml/autotag` | ML #1 category, matched TF-IDF tokens & top-3 probabilities |
| `POST /ml/anomaly-check` | ML #2 Isolation Forest decision score & Z-score |
| `GET /ml/metrics` & `POST /ml/retrain` | View dataset metrics or retrain `.joblib` models |
| `POST /ml/ocr-receipt` | Free local Apple Vision / Ollama Receipt OCR + ML autotag |
| `POST /ingest/sms` | Parses Indian bank/UPI SMS, runs ML #1 & #2 |
| `GET /transactions` & `POST /transactions` | User-scoped transaction CRUD with duplicate guard |
| `GET /transactions/summary` | Live total credit, total debit & net balance |
| `POST /sync/outbox` | Idempotent batch sync of offline SQLite outbox |
| `GET /forecast/30d` | ML #3 Polynomial Ridge 30-day cash-flow forecast |

</details>

---

## 🛠️ Setup & Running Locally

### 1. Configure Environment Variables
- **Root `.env`** (see `.env.example`):
  ```env
  EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
  EXPO_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
  # Optional for physical devices on LAN:
  # EXPO_PUBLIC_API_URL=http://192.168.x.x:8000
  ```
- **`backend/.env`** (see `backend/.env.example`):
  ```env
  SUPABASE_URL=https://your-project-ref.supabase.co
  SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
  ```

### 2. Start the FastAPI + ML Backend
```bash
cd backend
./.venv/bin/python train_models.py   # Optional: retrain .joblib models
./.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Start the Expo Mobile App
```bash
npm install
npx tsc --noEmit
npx expo start -c
```

### 4. Run Automated Tests & Coverage
```bash
make test
make coverage
```

### 5. Future Work
- **RBI Account Aggregator (AA) Feeds**: Real-time bank & UPI statement sync via licensed AA FIP/FIU consent.
- **Cross-Device Family Groups**: Invite-code based multi-device parent/teen sync over Supabase Realtime.
- **GST-Ready MSME Invoicing**: Automated GSTR summary export for Kirana & small-business accounts.

---

<div align="center">
  <img src="./assets/banner-footer.svg" alt="LedgerPulse Footer" width="100%" />
</div>
