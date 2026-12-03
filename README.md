# ServiceGuard

### Find service customers at risk. Choose a thoughtful next step. Learn from the outcome.

ServiceGuard is a dealership service-retention decision-support prototype. It helps service teams review customers who may miss their next service, understand the reasons behind a risk score, compare possible retention actions, and manage follow-up through human review.

> **Prototype, not a live dealership system:** The included data is generated for demonstration. There is no live DMS/CRM connection or messaging provider. Campaign and recovery outcomes are simulated; model metrics and estimates are not validated on real dealership data.

**Team:** Code Trinity | **Challenge:** Churn & Win-Back Predictor for Service Customers

---

## Why it matters

Dealerships need to identify customers who may not return for scheduled servicing before the relationship is lost. Broad, generic reminders do not help a team decide who needs attention first, which kind of action to consider, or whether the effort is worthwhile.

ServiceGuard brings those decisions into one review workflow: **identify risk → understand exposure → compare actions → apply safeguards → review outcomes.**

## What you can explore

- **Role-based workspaces** for dealership admins, service managers, advisors, and retention analysts.
- **Customer prioritization** with explainable risk scores, service history, and estimated revenue exposure.
- **Trigger Moments** that group customers by estimated service timing, flag recent signals, and suggest actions for human review.
- **Customer 360** for reviewing a customer's vehicle, service history, risk drivers, consent status, and possible actions.
- **Action comparison** that ranks retention options by estimated value after cost.
- **Campaign workflow** with audience review, exclusions, treatment/holdout assignment, and simulated reporting.
- **Human approval and audit history** for operational decisions; the application does not send messages.
- **Model and data transparency** for training approach, evaluation, data quality, and current limitations.

## How the risk model works

The prototype trains an **L2-regularized logistic regression model** in Node.js using historical service snapshots. Its target is whether a customer has no completed service return within the defined 90-day follow-up window after an estimated due date. Evaluation uses a later chronological holdout rather than randomly mixing past and future records.

The model is intended to help identify customers who may miss a future service return. Risk scores are used to prioritize human review and estimate probability-weighted revenue exposure; they are not proof that a customer will churn or that an offer will work.

**Important:** Current seeded data and labels are synthetic. A chronological holdout tests the evaluation process, but synthetic results do not establish real-world model accuracy or calibration. The estimated service interval and due date also need validation against dealership policy and verified data.

## A short demo path

1. Sign in as a **Service Manager** and open **Overview**.
2. Open **Trigger Moments** to see estimated service windows and the prioritized review queue.
3. Open a customer in **Customer 360** to review risk drivers, consent, and action options.
4. Review the campaign workflow and approval safeguards. Do not describe the simulation as a message being sent.
5. Finish at **Recovery Analytics** and **Model & Data** to explain what is simulated and what has not been validated.

The **Decision Scenarios** page is an illustrative calculator; its example inputs are not live customer data.

## Run locally

### Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB URI for a disposable demo database

### Windows PowerShell

```powershell
npm run install:all
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env and confirm MONGODB_URI points to a demo database.
npm run seed
npm run dev
```

Open **http://localhost:5173**. The API runs at **http://localhost:5000**; health check: **http://localhost:5000/api/health**.

### macOS / Linux

```bash
npm run install:all
cp .env.example .env   # only if .env does not already exist
# Edit .env and confirm MONGODB_URI points to a demo database.
npm run seed
npm run dev
```

The seed command creates generated demo records and local evaluation accounts. It skips an already-populated customer database unless forced. **Do not use `--force` with a database containing records you need.** Never use the published demo credentials or generated sample data in a production deployment.

| Role | Local demo email | Password |
|---|---|---|
| Admin | `admin@serviceguard.ai` | `Demo@123` |
| Service Manager | `manager@serviceguard.ai` | `Demo@123` |
| Advisor | `advisor@serviceguard.ai` | `Demo@123` |
| Retention Analyst | `analyst@serviceguard.ai` | `Demo@123` |

## Technology

- **Frontend:** React 18, Vite, Tailwind CSS, Recharts
- **Backend:** Node.js, Express, Mongoose
- **Database:** MongoDB
- **Authentication:** JWT with role-based access controls
- **Model:** Logistic regression trained and evaluated by the Node.js backend

```mermaid
flowchart LR
	A[Generated dealership data] --> B[React application]
	B --> C[Express REST API]
	C --> D[Risk and recommendation services]
	D --> E[MongoDB]
	C --> E
```

## Project checks

From the repository root:

```powershell
node --test server/test/*.test.js
npm run build --prefix client
```

## Current limitations and next validation steps

- **Data:** No validated dealership data import or live DMS/CRM/appointment integration is connected.
- **Messaging:** No WhatsApp, SMS, or email provider is connected; drafts and campaign flows do not dispatch messages.
- **Outcomes:** Campaign performance, recoveries, and ROI are simulated or assumption-based. Holdout assignment and attribution metadata alone do not prove causal impact.
- **Model:** Synthetic labels and metrics do not demonstrate real-world accuracy. Representative historical service data, validated event times, and monitoring are needed.
- **Service timing:** Due windows use observed service spacing where available and a 180-day fallback; mileage alerts use a generic interval, not an OEM-specific schedule.
- **Deployment:** Real use requires verified data provenance, consent and legal review, secure event-time integration, model and data monitoring, and a controlled pilot.

These limitations are deliberate boundaries of the current prototype, not integrations or results the application claims to have.
