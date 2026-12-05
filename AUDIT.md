# LedgerPulse — Comprehensive Engineering Audit

## 1. Architecture Map

- **Entry Points**:
  - Mobile/Web: `index.ts` → `App.tsx` (`SafeAreaProvider` → `LedgerProvider` → `AppNavigator`)
  - Backend API: `backend/main.py` (FastAPI + `uvicorn`)
  - ML Trainer: `backend/train_models.py` → `backend/models/{categorizer.joblib, anomaly_detector.joblib, metrics.json}`
- **Folders**:
  - `src/components/`: `AutoCaptureModals.tsx`, `ForecastChart.tsx`, `StatusHeader.tsx`, `TierSwitcher.tsx`
  - `src/constants/`: `ledgerDefaults.ts`
  - `src/context/`: `LedgerContext.tsx`
  - `src/navigation/`: `AppNavigator.tsx`
  - `src/screens/`: 14 screens (`Welcome`, `Auth`, `WorkspaceSetup`, `HomeDashboard`, `QuickLog`, `FamilyGate`, `MsmeCashFlow`, `Forecast`, `AiGuard`, `MlPipeline`, `OfflineSync`, `BudgetsGoals`, `ReportsSettings`, `Profile`)
  - `src/services/`: `backendClient.ts`, `smsAutoCapture.ts`, `sqliteOutbox.ts`, `sqliteOutbox.web.ts`, `supabaseClient.ts`
  - `src/utils/`: `htmlEscape.ts`, `ledgerAnalytics.ts`, `smsParser.ts`, `upiParser.ts`
  - `src/__tests__/`: `ledgerUtils.test.mjs`
  - `backend/`: `main.py`, `database.py`, `ml_engine.py`, `receipt_ocr.py`, `train_models.py`, `vision_ocr.swift`, `schema.sql`, `tests/test_api_and_ml.py`
- **Data Flow**:
  `Mobile UI` ↔ `LedgerContext` ↔ `expo-sqlite` (offline outbox/cache) ↔ `FastAPI + scikit-learn` (`backendClient.ts`) ↔ `Supabase Auth + PostgreSQL + Realtime` (`supabaseClient.ts`).

---

## 2. Issues Found

| File | Line | Category | Severity | Fix Plan |
| :--- | :--- | :--- | :--- | :--- |
| `package.json` | 35 | Code Quality | Medium | Configure ESLint (`eslint.config.mjs`) or real lint + Prettier format check |
| `src/context/LedgerContext.tsx` | 210 | Code Quality | Low | Import `DEFAULT_SAFETY_BUFFER_INR`, `DEFAULT_TEEN_DAILY_CAP_INR`, `CLIENT_ANOMALY_THRESHOLD_INR` from `ledgerDefaults.ts`; add JSDoc |
| `src/services/backendClient.ts` | 26 | Code Quality | Low | Add JSDoc docstrings on `backendClient` methods |
| `src/services/supabaseClient.ts` | 66 | Code Quality | Low | Add JSDoc docstrings on `supabaseService` methods |
| `backend/database.py` | 183 | Code Quality | Low | Replace `print(...)` with `logging.warning(...)` and add module/function docstrings |
| `backend/main.py` | 62 | Security | Medium | Add `Content-Security-Policy` header to security middleware |
| `backend/requirements.txt` | 3-7 | Security | Low | Pin tested dependency versions (`scikit-learn`, `numpy`, `pydantic`, `httpx`, `python-dotenv`) |
| `src/utils/ledgerAnalytics.ts` | 25, 222 | Testing | Medium | Add unit tests for `computeFinancialInsights` warning/on-track branches & `buildLocalForecast` credit deferral to reach 95%+ line coverage |
| `backend/tests/test_api_and_ml.py` | 1 | Testing | Low | Add tests for `POST /ml/ocr-receipt` validation (`422`) and `GET /ml/metrics` + `POST /transactions` anomaly flagging |
| `src/screens/QuickLogScreen.tsx` | 360 | Accessibility | Medium | Add `accessibilityLiveRegion="polite"` on live ML Auto-Tag & IsolationForest preview box |
| `src/screens/AuthScreen.tsx` | 145 | Accessibility | Low | Add `accessibilityLiveRegion="polite"` on verification instructions & `accessibilityHint` on buttons |
| `src/screens/ReportsSettingsScreen.tsx` | 190 | Accessibility | Low | Add `accessibilityHint` on PDF/CSV export buttons and `accessibilityRole="switch"` on switches |

---

## 3. Gaps Against Problem Statement

- **None**: Problem Statement Alignment already scores **100/100** (Personal, Family, MSME unified ledger, ML categorization, anomaly detection, 30-day cash-flow forecasting, offline SQLite outbox, budgets, savings goals, personalized insights, and auto-capture).

---

## 4. Prioritized Fix Order

1. **Phase 2 — Code Quality**: Constants consolidation, `logging` instead of `print`, JSDoc/docstrings, ESLint/Prettier check, README Future Work section.
2. **Phase 3 — Security**: Add `Content-Security-Policy` header, pin `backend/requirements.txt`, run `npm audit`.
3. **Phase 4 — Testing**: Expand frontend & backend unit/integration tests to achieve **95%+** line coverage.
4. **Phase 5 — Accessibility**: Add `accessibilityLiveRegion="polite"` (`aria-live`) and `accessibilityHint` on dynamic regions/buttons.
5. **Phase 6 — Final Verification**: Run `tsc --noEmit`, tests with coverage, `npm audit`, `expo export --platform web`, write `CHANGELOG.md`, and push.
