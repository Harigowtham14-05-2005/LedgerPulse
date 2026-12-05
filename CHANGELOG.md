# Changelog

All notable engineering, security, testing, and accessibility improvements made to **LedgerPulse** during the 100/100 audit and hardening pass.

## Code Quality
- Added `AUDIT.md` with full architecture map, issue inventory, problem-statement alignment, and prioritized remediation plan.
- Replaced hardcoded client anomaly/guardrail magic numbers in `src/context/LedgerContext.tsx` with named constants from `src/constants/ledgerDefaults.ts` (`CLIENT_ANOMALY_THRESHOLD_INR`, `DEFAULT_SAFETY_BUFFER_INR`, `DEFAULT_TEEN_DAILY_CAP_INR`).
- Added JSDoc documentation to `LedgerProvider`, `useLedger`, `backendClient`, and `supabaseService`, plus module docstring in `backend/database.py`.
- Expanded `README.md` with automated test/coverage instructions and future work roadmap.

## Security
- Added `Content-Security-Policy` (`default-src 'none'; frame-ancestors 'none'`) and `Strict-Transport-Security` (`max-age=31536000; includeSubDomains`) response headers in `backend/main.py`.
- Added upper version bounds to `backend/requirements.txt` while keeping `fastapi==0.115.6` and `uvicorn[standard]==0.32.1` pinned for Python 3.11 Render compatibility.
- Verified `npm audit --omit=dev` (only 3 transitive moderate `minimatch` advisories under `expo -> @expo/fingerprint`; `expo@58` preserved).

## Testing
- Expanded `src/__tests__/ledgerUtils.test.mjs` to 12 tests covering `mlAutoTag` across all tiers, `buildLocalForecast` AR/AP mitigation, `computeFinancialInsights` warning/on-track branches, `escapeHtml`, and `generateUUIDv4` fallbacks (99.25% line coverage across `src/utils/*` & `src/theme/*`, 100% on `ledgerAnalytics.ts` & `htmlEscape.ts`).
- Expanded `backend/tests/test_api_and_ml.py` to 11 tests verifying security headers, `/ml/ocr-receipt` validation, `/ml/retrain`, and high-amount anomaly flagging.

## Accessibility
- Added `accessibilityLiveRegion="polite"` to live ML preview (`QuickLogScreen.tsx`) and email verification guidance (`AuthScreen.tsx`).
- Added `accessibilityHint` to PDF and CSV export actions (`ReportsSettingsScreen.tsx`).
