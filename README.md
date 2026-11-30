# Aurora Arena — Local PoC (FE + BE, No AWS / No External AI / No Google Auth)

A self-contained proof of concept using **Angular 19 + Angular Material 3** (Frontend), **NestJS 11** (Backend), and browser **`localStorage`** as the persistent database.

## Quick Start

### 1. Start the NestJS Backend (`http://localhost:3000`)
```powershell
cd c:\Develop\Aurora\poc\backend
npm run start:dev
```

### 2. Start the Angular Material Frontend (`http://localhost:4200`)
```powershell
cd c:\Develop\Aurora\poc\frontend
npm start
```

Open `http://localhost:4200` — it opens directly on **The Pressure Room**.

## Testing The Pressure Room
1. Pick any open-ended interview question (default: *JWT authentication & refresh token revocation*).
2. Click/hold **Hold to Speak** (Web Speech API in Chrome/Edge) or click **Keyboard Only** / use the quick sample buttons (`Sample Partial Answer`, `Sample Strong Answer`, `Test Prompt Injection`).
3. Click **Evaluate Answer (POST SSE)** to stream live rubric evaluation from NestJS (`POST /api/pressure-room/evaluate`), inspect matched/missed rubric keywords, and click **Answer Follow-Up (Round 2)**.
4. Toggle **X-Ray** in the top toolbar to see live correlation IDs, SSE TTFT, and OWASP LLM Guardrail alerts.
5. Check **Dashboard** to see your updated Readiness Score persisted in `localStorage`.
