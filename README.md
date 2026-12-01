# ServiceGuard

## AI Revenue-at-Risk Retention & Recovery Decision Platform for Automotive Dealerships

> **ServiceGuard is not just a churn predictor. It is a revenue-at-risk decision-support prototype that helps dealership teams prioritize customers, compare retention actions, and review simulated recovery outcomes.**

**Team:** Code Trinity  
**Hackathon Theme:** Data Analytics — Insights from Customer Data  
**Problem Statement:** Churn & Win-Back Predictor for Service Customers

## Hackathon Submission at a Glance

**One-line pitch:** ServiceGuard helps dealership service teams identify customers at risk of not returning, estimate probability-weighted revenue exposure, compare cost-aware retention actions, enforce consent and approval safeguards, and review simulated recovery outcomes.

**Prototype status:** A working MERN-stack decision-support prototype using generated dealership data. Outreach and recovery outcomes are simulated; no real messages are sent.

### What is implemented

- React + Vite frontend, Express REST API, MongoDB persistence, and JWT role-based access.
- Logistic-regression risk scoring, revenue-at-risk estimation, and cost-aware action recommendations.
- Customer review, consent/eligibility checks, advisor drafts, manager approval, campaign preflight, and audit history.
- Campaign and recovery reporting, model transparency, and treatment-versus-holdout views for simulated outcomes.

### What is not implemented or claimed

- No live dealership DMS/CRM/appointment integration or validated production data-import pipeline.
- No WhatsApp, SMS, or email provider; campaign runs do not contact customers.
- Recovery outcomes, campaign performance, and ROI are simulated or assumption-based.
- Campaign launch now uses randomized treatment/holdout allocation, but simulated outcomes and attribution-window metadata do not establish causal impact.
- Synthetic service-return labels and chronological holdout metrics do not demonstrate real-world model accuracy.
- Production deployment requires verified dealership data, event-time integration, consent/legal and privacy review, model monitoring, and a controlled pilot.

### What the prototype demonstrates

| Claim | Status |
|---|---|
| An end-to-end retention decision workflow can be demonstrated | Implemented with generated data |
| Risk can be translated into probability-weighted revenue exposure | Implemented as a prototype calculation |
| Retention actions can be compared by expected value after cost | Implemented using prototype assumptions |
| Consent, opt-out, eligibility, and human-approval checks can gate simulated outreach | Implemented |
| The model's reported performance represents real dealership performance | Not established |
| Campaign impact or incremental recovery is causally proven | Not established |
| Real customer messages are delivered | Not implemented |
| A live DMS/CRM integration exists | Not implemented |

### Quick start: run the local demo

**Prerequisites:** Node.js 18+ and a local MongoDB instance. Use a dedicated demo database, not production or a database containing records you need.

From the repository root in PowerShell:

```powershell
npm run install:all
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Check that MONGODB_URI in .env points to your local demo database.
npm run seed
npm run dev
```

`npm run seed` creates the default demo dataset and evaluation accounts. If it finds existing customers, it skips instead of replacing them. Do not use `--force` unless the configured database is disposable; a forced seed clears and recreates operational sample records.

Open **http://localhost:5173**. Sign in with the Service Manager evaluation account:

```text
Email: manager@serviceguard.ai
Password: Demo@123
```

### Recommended five-minute demo route

1. **Overview** — introduce the service-retention problem and the customer queue.
2. **View Customers** — open the seeded high-risk demo customer and explain the risk drivers.
3. **Customer 360** — show revenue-at-risk, action comparison, consent/eligibility checks, and human approval.
4. **Campaign Studio** — review the audience and exclusions, then run a campaign simulation.
5. **Recovery Analytics** — show funnel and holdout reporting; explicitly state that outcomes are simulated.
6. **Model & Data** — close with model transparency, safeguards, and prototype limitations.

Use the **Decision Scenarios** page only as an optional illustrative calculator; its example inputs are not live customer records. A one-minute recording can follow the same route: customer risk and recommendation (0:00–0:25), approval and campaign preflight (0:25–0:40), recovery and model limitations (0:40–1:00). Keep the simulation disclosure visible or state it aloud.

### Submission-form summary

> ServiceGuard is a MERN-stack decision-support prototype for automotive dealership service retention. It identifies customers at risk of not returning, estimates probability-weighted revenue exposure, ranks cost-aware retention actions, applies consent and human-approval safeguards, and tracks simulated outreach outcomes. It uses generated dealership data and does not send real messages or connect to a live DMS/CRM. Real-world model performance and causal impact have not been established.

---

## USP

> Most tools predict who might leave. ServiceGuard helps teams decide who to prioritize, compare retention actions, and review simulated recovery outcomes.

---

## Problem Statement

Service revenue is leaking from automotive dealerships quietly:

- Only **54%** of vehicle owners ≤ 2 years old returned to the selling dealer for service in 2025 (down from 72% in 2023) *(Cox Automotive Fixed Ops & Ownership Study)*
- Dealerships handled **12% fewer** service visits in 2025 than in 2018 *(Cox Automotive 2025 Service Industry Study)*
- Only **23%** of customers have a first service appointment scheduled at vehicle delivery *(Cox Automotive)*
- **74%** of customers who return for service are likely to repurchase — vs. only **44%** who don't *(Cox Automotive)*
- U.S. franchised dealers generated **$164.6 billion** in service and parts revenue in 2025 *(NADA 2025 Annual Financial Profile)*
- Service and parts gross profit was **37.6%** of service and parts sales *(NADA 2025)*
- Dealers wrote more than **276 million** repair orders in 2025 *(NADA 2025)*

**The pain:** CRM shows past visits, not future risk. Generic reminders go to everyone. There is no proof that recovery interventions actually work.

---

## Product Workflow

```
Customer & Vehicle Data
  → Defection-Risk Scoring (90-day missed-service-return target; chronological holdout)
  → Revenue-at-Risk Estimation (probability × forecast revenue)
  → Next-Best-Action Recommendation (assumed recovery probability × revenue − cost)
  → Consent Checks and Human Approval
  → Simulated Outreach Outcomes (no messages sent)
  → Recovery Attribution and Holdout Comparison (not causal proof)
```

---

## Key Differentiators

| Feature | Generic Churn Tools | ServiceGuard |
|---|---|---|
| Output | "Who might leave" | Who to prioritize + which action to consider |
| Revenue | Not shown | Probability-weighted exposure per customer |
| Actions | Generic reminder | Ranked interventions by expected value after cost |
| Targeting | All at-risk | Rule-based retention hypotheses; uplift is not validated |
| Proof | Clicks & opens | Simulated bookings, service outcomes, and revenue attribution |
| Responsibility | None | Consent-aware, opt-out enforced, human-in-the-loop, audit trail |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    React (Vite)                      │
│  Login │ Overview │ Retention │ Customer360          │
│  Campaigns │ Recovery │ Model & Data │ Settings      │
└───────────────────┬─────────────────────────────────┘
                    │ /api/v1 (REST)
┌───────────────────▼─────────────────────────────────┐
│               Express.js API Server                  │
│  Auth │ Customers │ Campaigns │ Analytics            │
│  Model │ Recovery │ Interventions │ Data             │
└───────────────────┬─────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────┐
│          AI / Decision Engines (Node.js)             │
│  Risk Engine │ Revenue Engine │ Recommendation       │
│  Outreach Engine │ Recovery Simulator                │
└───────────────────┬─────────────────────────────────┘
                    │ Mongoose ODM
┌───────────────────▼─────────────────────────────────┐
│                   MongoDB                            │
│  Users │ Dealerships │ Customers │ Vehicles          │
│  ServiceOrders │ Appointments │ Campaigns            │
│  Interventions │ AuditLogs │ ModelRuns               │
└─────────────────────────────────────────────────────┘
```

---

## Data Model

| Collection | Records (Demo) | Description |
|---|---|---|
| Dealerships | Varies | Generated dealership records |
| Users | Varies | Evaluation accounts and any locally created accounts |
| Customers | Varies | Generated customer profiles, scores, and recommendations |
| Vehicles | Varies | Generated vehicle records |
| ServiceOrders | Varies | Generated service history |
| Appointments | Varies | Generated booking, cancellation, and no-show records |
| Campaigns | Varies | Generated campaigns and locally simulated campaigns |
| CampaignResponses | Varies | Generated and locally simulated response records |
| Interventions | Varies | Generated recommendations and simulated actions |
| ModelRuns | Varies | Runs created by evaluating the risk model |
| AuditLogs | Varies | Recorded system and user actions |

Dataset counts depend on the selected seed size and activity during the demo. Check the in-app **Settings → Dataset Status** page for current counts; do not treat them as fixed submission claims.

---

## Risk Scoring Approach

**Method:** L2-regularized logistic regression, fitted in Node.js by batch gradient descent. The `Run Risk Model` action builds customer snapshots as of an estimated service due date, fits coefficients, evaluates a later chronological holdout, persists the fitted artifact, then uses it for scores and risk-driver explanations.

**Training outcome:** From each anchor service through 90 days after the estimated due date, positive means no subsequent completed service and negative means a completed service in that interval. The due interval is the median of up to three prior observed service gaps, or 180 days when no prior gap exists. Only mature snapshots are eligible, and one latest mature snapshot per customer is retained. The model requires at least 10 examples of each outcome in the training period and at least 2 of each in the later holdout. Snapshots exclude future service orders, satisfaction ratings, and lifetime spend.

**Important limitation:** Seeded records and outcomes are synthetic. Metrics from them exercise the training and evaluation pipeline; they do not establish real-world prediction quality. A production model requires representative dealership service histories, a validated due-date policy, and confirmed outcome timestamps. The app does not connect to a DMS or import real dealer data yet. Records with unknown provenance are not used to train.

**Features:** Historical snapshots use service recency, vehicle age, service visits, warranty state, recorded satisfaction and declined-work signals, purchase tenure, service interval, lifetime service spend, and vehicle segment. Mileage-since-service, appointment, campaign, and consent signals are excluded from this trained artifact because the app does not preserve their historical as-of values. Revenue-at-risk capture is not calculated from the holdout because recoverable revenue is not an observed outcome.

**Risk bands:** Low ≤ 39%, Medium 40–69%, High ≥ 70%. These are operational bands over the model score, not calibrated business probabilities.

**Explainability:** Per-customer feature contributions are derived from the fitted coefficients and ranked by absolute impact in Customer 360.

---

## Revenue-at-Risk Formula

```
Expected Revenue at Risk = P(defection) × Forecast 12-month Service Revenue
```

**Forecast revenue** is based on:
- Vehicle segment (Economy / Mid / Premium / Luxury)
- Vehicle age and mileage
- Service history and average revenue
- Upcoming service type

> **Probability-weighted exposure, not confirmed loss.**

---

## Next-Best-Action Formula

```
Expected Value After Cost = (Incremental Recovery Probability × Recoverable Revenue) − Offer Cost
```

**Intervention types evaluated per customer:**
| Intervention | Offer Cost (₹) |
|---|---|
| Standard reminder | 50 |
| WhatsApp reminder | 80 |
| Service discount | 1,500 |
| Pickup & delivery | 800 |
| Express service slot | 200 |
| Courtesy vehicle | 1,200 |
| Advisor call | 900 |
| Loyalty points | 600 |

Segment-channel affinity rules:
- Price-sensitive → Service discount
- Convenience seekers → Pickup & delivery
- Premium customers → Pickup & delivery, Courtesy vehicle, Advisor call
- WhatsApp users → WhatsApp reminder

---

## Recovery Simulation Logic

The recovery simulator uses customer risk score, segment, channel preference, and intervention type to simulate:
- Message delivery
- Customer response
- Appointment booking
- Service completion
- Revenue attribution

Outcomes are generated for demonstration and are not observed customer behavior. Deterministic assignment and configured attribution windows are not randomized treatment allocation or event-time attribution.

> **Recovery outcomes and ROI are illustrative only. Do not interpret them as realized revenue or causal impact; a governed pilot with verified events and randomized assignment is required.**

---

## Responsible AI Safeguards

| Safeguard | Current scope |
|---|---|
| Consent and opt-out checks | Prototype workflow checks stored consent and suppression fields; data source and legal basis still require dealership verification. |
| Human review | Role-gated approval is implemented for simulated actions; no message is sent. |
| Risk explanations | Feature contributions are shown from the current scoring artifact; stability and suitability need validation. |
| Sensitive attributes | The scoring feature set does not intentionally include race, religion, caste, gender, or health attributes; this is not a fairness audit. |
| Audit events | Selected model and outreach workflow actions are logged; this is not a certified or immutable compliance audit system. |
| Data masking | Demo contact fields are masked; production privacy and access controls still require review. |
| Disclosures | The app labels sample data, simulated outcomes, and unvalidated model metrics. |

> These prototype controls do not establish legal compliance, fairness, security certification, or production readiness.

---

## Role Permissions & Outreach Review

| Role | Main capabilities | Restricted actions |
|---|---|---|
| Advisor | Review customer recommendations and prepare outreach drafts in Customer 360 or the Retention workspace. Submitted drafts are saved to the intervention record for later review. | Cannot approve or suppress outreach, record simulated outcomes, create campaigns, or change settings. |
| Service Manager | Review and approve or suppress outreach, record simulated outcomes, run campaigns and the risk model, and update supported offer-cost and consent settings. | Cannot manage users, change the risk threshold, or seed/reset sample data. |
| Retention Analyst | Review model, recovery, and data-quality information; run the risk model; view settings, data status, audit history, and the data dictionary. | Cannot approve/suppress outreach, access customer profiles, create campaigns, or change operational settings. |
| Admin | Manage users and supported settings; access operational, campaign, analytics, model, and governance pages; approve/suppress outreach and record simulated outcomes. | Sample-data controls are disabled in production. |

### Outreach decision flow

1. An Advisor edits a channel-specific message and selects **Save Draft for Approval**. The message, channel, preparer, and submission time are stored on the intervention, and the submission is audited.
2. A Service Manager or Admin opens the same intervention, reviews the saved message, and approves it. Approval records the reviewer and time.
3. Only a Service Manager or Admin can record a simulated outcome after approval. Consent, opt-out, manual suppression, an upcoming booking, and negative-response risk are checked before an outcome is recorded.

These are simulation controls: ServiceGuard does not send WhatsApp, SMS, or email messages and is not connected to a dealership messaging provider. Approval and simulation actions are recorded in the audit log; a simulation is not evidence that a customer was contacted or that an intervention caused recovery.

---

## Uplift-Ready Targeting

> The MVP uses hypothesis-driven segments and rule-based action ranking. Validated uplift modeling requires treatment and control data and will be established during a dealer pilot.

| Segment | Meaning | Action |
|---|---|---|
| Persuadable | Outreach can change behavior | Prioritize with best-fit offer |
| Sure thing | Likely to return anyway | Low-cost reminder only |
| Lost cause | Unlikely to respond | Limit spend; low-cost nudge only |
| Negative-response risk | Outreach may backfire | Suppress or carefully test |

---

## How to Run

### Prerequisites

- Node.js 18+
- MongoDB running locally on port 27017 (or update `MONGODB_URI` in `.env`)

### Setup

```bash
# 1. Clone the repo
git clone <repo-url>
cd ServiceGuard

# 2. Install root, server, and client dependencies
npm run install:all

# 3. Create a root .env only if one does not already exist
# PowerShell: if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# macOS/Linux: test -f .env || cp .env.example .env
# Configure MONGODB_URI for a dedicated local demo database.

# 4. Seed sample data (skips if customers already exist)
npm run seed

# 5. Start API and frontend together
npm run dev
```

**Frontend:** http://localhost:5173  
**Backend API:** http://localhost:5000  
**Health check:** http://localhost:5000/api/health

The application does not create records automatically at startup. In a non-production
environment, run `cd server && npm run seed` to load sample records and evaluation accounts.
Sample-data generation and reset are disabled when `NODE_ENV=production`.

### Production account setup

Configure `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` before starting
the API. Public self-registration is disabled; only an authenticated administrator can create
additional accounts through the registration API. To create the first administrator, provide
`BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 16
characters), and `BOOTSTRAP_ADMIN_DEALERSHIP_ID` through the deployment's secret manager, then
run `cd server && npm run bootstrap:admin`. The bootstrap command refuses to run when an
administrator already exists and does not print the password.
After signing in, administrators can create and review staff accounts under **Settings → User
Access**. A password is set at account creation and is not included in the user list.

### Dataset Size Options

```bash
# Demo (default) — recommended for live demos
node seed/index.js --size=demo

# Larger sample sizes for local evaluation
node seed/index.js --size=small
node seed/index.js --size=medium
node seed/index.js --size=large
```

These are generated sample datasets, and record counts vary by size. The seed command skips an already-populated customer database unless `--force` is provided; forced seeding replaces the sample operational records in the configured database.

---

## Local Evaluation Accounts

The sample seeder creates these accounts only in non-production environments. They are not
available for production login.

| Role | Email | Password |
|---|---|---|
| Admin | admin@serviceguard.ai | Demo@123 |
| Service Manager | manager@serviceguard.ai | Demo@123 |
| Advisor | advisor@serviceguard.ai | Demo@123 |
| Analyst | analyst@serviceguard.ai | Demo@123 |

Public account registration is disabled. An authenticated administrator creates additional
accounts; production's first administrator is provisioned with the one-time bootstrap command
described above.

---

## Optional Pitch Calculator (3 Minutes)

### 1. Login (30 sec)
- Open http://localhost:5173 and select the Service Manager demo account.
- Open **Overview** first and follow the **Start here** cards to explore the live prototype workflow. The `/demo` pitch calculator is optional; its fixed example values do not come from the customer records.

### 2. Explain the decision (60 sec)
- Introduce the illustrative Priya scenario: 78% risk and ₹18,400 forecast annual service revenue.
- Explain revenue at risk as probability-weighted exposure: 78% × ₹18,400 = ₹14,352, not confirmed lost revenue.
- Select actions and compare expected value after cost. The default Pickup & Delivery example is (22% assumed incremental recovery probability × ₹18,400) − ₹600 = ₹3,448.
- State clearly that the scenario inputs and uplift assumptions are illustrative, not pilot results.

### 3. Show how impact would be measured (45 sec)
- Run the default what-if: 150 customers per group, 10% control completion vs. 20% treatment completion, and ₹8,000 per completed service.
- The calculator shows 15 hypothetical incremental completions and ₹1.2 lakh gross incremental service revenue before offer and operating costs.
- Emphasize that the calculator performs arithmetic on assumptions; it does not predict or prove causal impact.

### 4. Open the full prototype (45 sec)
- Use **Open retention workspace** to show the synthetic-customer queue and other working screens.
- If demonstrating Approve & Send or a campaign launch, explain that outcomes are simulated and no real customer is contacted.
- Close with the pilot plan: anonymized dealer data, a treatment/control evaluation, and validated outcomes before production deployment.

---

## Demo Scenarios (One-Click)

### Scenario 1: High-Risk Overdue Customer
- **Customer:** Priya Sharma
- **Vehicle:** Maruti Swift VXi
- **Dealership:** Apex Motors Hyderabad
- **Risk:** 78% → High
- **Revenue at risk:** ₹14,352
- **Recommended action:** Pickup & Delivery via WhatsApp
- **Why:** 2 reminders ignored, no booking, responds to convenience

### Scenario 2: First-Time Buyer
- **Customer:** Rahul Verma
- **Vehicle:** Hyundai Creta
- **Dealership:** Apex Motors Hyderabad
- **Risk:** Medium (26%)
- **Recommended action:** WhatsApp First-Service Reminder
- **Why:** Prevents early defection before first service

### Scenario 3: No-Show Recovery
- **Customer:** Anita Rao
- **Vehicle:** Toyota Innova
- **Dealership:** Apex Motors Warangal
- **Risk:** High (82%)
- **Recommended action:** Express-Service Rescheduling via SMS
- **Why:** Missed appointment 3 days ago, high no-show risk

---

## API Endpoints

| Group | Endpoints |
|---|---|
| Auth | POST /login, administrator-only POST /register, GET /me, POST /logout |
| Customers | GET /customers, GET /customers/:id/360, GET /customers/:id/risk, GET /customers/:id/recommendations |
| Campaigns | GET /campaigns, GET /campaigns/preview, POST /campaigns, POST /:id/launch, GET /:id/performance, GET /:id/responses |
| Risk Model | POST /model/run, GET /model/latest, GET /model/performance |
| Revenue | POST /revenue/calculate, GET /revenue/at-risk, GET /revenue/summary |
| Recovery | GET /recovery/summary, GET /recovery/control-vs-treatment |
| Analytics | GET /analytics/overview, GET /analytics/retention, GET /analytics/revenue |
| Interventions | GET /interventions, POST /interventions/generate, POST /interventions/:id/draft, POST /:id/approve, /:id/send, /:id/suppress |
| Data | Admin-only POST /data/seed and /data/reset; authorized GET /data/status and /data/dictionary |

Base URL: `/api/v1`

---

## Limitations (Prototype)

1. **Synthetic data:** The included customer, vehicle, and service history is generated. The temporal service-return target exercises the training pipeline but does not prove real-world predictive performance.
2. **Simulated recovery:** Campaign outcomes are simulated, not measured from real interventions.
3. **No causal uplift:** Uplift segments are hypotheses, not validated with treatment/control experiments.
4. **No LLM:** Outreach messages use deterministic templates (LLM available if API key provided).
5. **No DMS integration:** In production, data would come from the dealer's DMS, CRM, and appointment system.
6. **No production data integration:** The model derives labels from service-order dates, but the included records are synthetic; authorized dealership data ingestion, validation of the estimated service-due policy, probability calibration, and monitoring are still required.

---

## Production Roadmap

| Phase | Milestone |
|---|---|
| 1 — Prototype | Sample data, risk model, dashboard (this prototype) |
| 2 — Pilot | Anonymized dealer data, controlled evaluation, DMS integration |
| 3 — Deploy | Real outreach workflow, advisor tasks, appointment system integration |
| 4 — Scale | Multi-dealer, validated uplift, real-time scoring, A/B testing framework |

## Future Integrations

- DMS (CDK Global, Reynolds & Reynolds, DealerSocket)
- CRM (Salesforce Automotive, Elead)
- Appointment systems (Xtime, myKaarma)
- WhatsApp Business API
- SMS gateways (Twilio, Exotel)
- Email platforms (SendGrid)
- OpenAI / Anthropic for LLM-generated outreach

---

## References

- Cox Automotive 2025 Service Industry Study
- Cox Automotive Fixed Ops & Ownership Study (2023 → 2025)
- NADA 2025 Annual Financial Profile of America's New-Car and New-Truck Dealers
- McKinsey "The future of dealer fixed operations" (2022)

---

## Disclaimer

> **Industry benchmark:** Real published statistics from Cox Automotive and NADA sources.  
> **Prototype metric:** Simulated result from synthetic data generated for demonstration purposes.  
> **Illustrative ROI:** Modeled scenario based on assumed recovery probabilities, not measured results from a real pilot.
