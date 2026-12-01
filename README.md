# ServiceGuard

## AI Revenue-at-Risk Retention & Recovery Decision Platform for Automotive Dealerships

> **ServiceGuard is not just a churn predictor. It is a revenue-at-risk retention and recovery decision platform that helps dealerships decide who to save, with which action, and measure the revenue recovered.**

**Team:** Code Trinity  
**Hackathon Theme:** Data Analytics — Insights from Customer Data  
**Problem Statement:** Churn & Win-Back Predictor for Service Customers

---

## USP

> Most tools predict who might leave. ServiceGuard decides who to save, with which action, and measures the revenue it recovers.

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
  → Defection-Risk Scoring (ML risk engine)
  → Revenue-at-Risk Estimation (probability × forecast revenue)
  → Next-Best-Action Recommendation (highest expected value after cost)
  → Personalized Outreach (consent-aware, human-approved)
  → Recovery Tracking (booking + service completion)
  → Revenue-Recovery Measurement (attributed + incremental)
```

---

## Key Differentiators

| Feature | Generic Churn Tools | ServiceGuard |
|---|---|---|
| Output | "Who might leave" | Who to save + which action + revenue recovered |
| Revenue | Not shown | Probability-weighted exposure per customer |
| Actions | Generic reminder | Ranked interventions by expected value after cost |
| Targeting | All at-risk | Uplift-ready: Persuadables vs. Sure Things vs. Lost Causes |
| Proof | Clicks & opens | Booking + completed service + attributed revenue |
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
| Dealerships | 3 | Apex Motors Hyderabad, Warangal, Vijayawada |
| Users | 4 | Admin, Manager, Advisor, Analyst |
| Customers | 1,000 | With risk scores, revenue-at-risk, recommendations |
| Vehicles | 1,200 | Indian makes: Maruti, Hyundai, Tata, Mahindra, Toyota, etc. |
| ServiceOrders | 6,000 | 24-month history |
| Appointments | 3,000 | With no-show and cancellation flags |
| Campaigns | 20 | With performance metrics |
| CampaignResponses | 15,000 | Linked to customers and campaigns |
| Interventions | 1,000+ | Ranked recommendations per customer |
| ModelRuns | 1 | ROC-AUC, precision, recall, F1, confusion matrix |
| AuditLogs | Rolling | Every action logged |

---

## Risk Scoring Approach

**Method:** L2-regularized logistic regression, fitted in Node.js by batch gradient descent. The `Run Risk Model` action fits coefficients from labeled records, evaluates a deterministic customer-level holdout, persists the fitted artifact, then uses that artifact for scores and risk-driver explanations.

**Training labels:** Dormant/Churned are positive; Active/Recovered are negative; At Risk is excluded. Training requires at least 10 examples in each class. The holdout is stratified by label and split by customer ID so one customer's records cannot appear in both sets.

**Important limitation:** Seeded records and their statuses are synthetic. Metrics from them validate that the training pipeline runs; they do not establish real-world prediction quality. A production model requires representative, explicitly sourced dealership records and confirmed retention outcomes. The app does not connect to a DMS or import real dealer data yet. Existing records with unknown provenance are not used to train.

**Features:** Service recency and mileage, vehicle age, service visits, appointment misses, reminder response, warranty status, satisfaction, declined work, booking, consent, and related service-history signals.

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

Outcomes are deterministic (seeded from customerId) with a small controlled random element so repeated demos show realistic variation.

> **Recovery outcomes are simulated for prototype demonstration. A controlled dealer pilot is required to validate causal impact.**

---

## Responsible AI Safeguards

| Safeguard | Implementation |
|---|---|
| Marketing consent | Checked before every outreach recommendation |
| Opt-out suppression | Respected at model and UI layer |
| Human approval | Required before an outreach outcome can be simulated |
| Explainable risk | Feature contributions shown per customer |
| No sensitive attributes | Religion, caste, gender, health data not used |
| No discriminatory pricing | Offers based on segment behavior, not identity |
| Audit trail | Every action logged with actor, timestamp, before/after state |
| Data masking | Phone and email masked in UI |
| Clear disclaimers | Synthetic data, simulated recovery, illustrative ROI |

> **Human-in-the-loop. Consent-aware. Explainable. Audit-ready.**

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

# 2. Install root dependencies
npm install

# 3. Set up environment
cp .env.example server/.env
# Edit server/.env if needed (defaults work for local MongoDB)

# 4. Install all dependencies
cd server && npm install
cd ../client && npm install
cd ..

# 5. Seed the database (Demo size: 1000 customers)
cd server
npm run seed
cd ..

# 6. Start the app (backend + frontend concurrently)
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
# Demo (default) — 1,000 customers, fast for live demos
node seed/index.js --size=demo

# Small — 5,000 customers
node seed/index.js --size=small

# Medium — 10,000 customers
node seed/index.js --size=medium

# Large — 20,000 customers
node seed/index.js --size=large
```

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
| Campaigns | GET /campaigns, POST /campaigns, POST /:id/launch, GET /:id/performance |
| Risk Model | POST /model/run, GET /model/latest, GET /model/performance |
| Revenue | POST /revenue/calculate, GET /revenue/at-risk, GET /revenue/summary |
| Recovery | GET /recovery/summary, GET /recovery/control-vs-treatment |
| Analytics | GET /analytics/overview, GET /analytics/retention, GET /analytics/revenue |
| Interventions | GET /interventions, POST /interventions/generate, POST /interventions/:id/draft, POST /:id/approve, /:id/send, /:id/suppress |
| Data | POST /data/seed, POST /data/reset, GET /data/status |

Base URL: `/api/v1`

---

## Limitations (Prototype)

1. **Synthetic data:** All customer, vehicle, and service data is generated. Does not prove real-world predictive performance.
2. **Simulated recovery:** Campaign outcomes are simulated, not measured from real interventions.
3. **No causal uplift:** Uplift segments are hypotheses, not validated with treatment/control experiments.
4. **No LLM:** Outreach messages use deterministic templates (LLM available if API key provided).
5. **No DMS integration:** In production, data would come from the dealer's DMS, CRM, and appointment system.
6. **No production data integration:** The model can fit on labeled records in the database, but the included records are synthetic; real dealership data ingestion, outcome validation, calibration, and monitoring are still required.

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
