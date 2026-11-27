# ServiceGuard - Role Responsibilities Guide

## 🎯 Quick Overview

ServiceGuard has **4 distinct user roles**. Each role has a specific job and sees only the features they need.

---

## 1. 🚀 SERVICE MANAGER

**Login:** manager@serviceguard.ai / Demo@123

**Job Title:** "Retention Operations Manager"

### What They Do:
- **Find at-risk customers** who might not return for service
- **Send personalized recovery offers** (Free Pickup, Discount, Free Service Check, etc.)
- **Track which offers work** (booking success, revenue recovery)
- **Manage daily outreach** via WhatsApp, SMS, or Email

### Main Tasks:
1. **Check Dashboard** → See how many customers are at risk TODAY
2. **View Customers** → Browse at-risk customer queue, sorted by urgency
3. **Click on Customer** → See their profile:
   - Why they're at risk (last service was 6 months ago? High mileage?)
   - Best offer to send them (system recommends)
   - Revenue they're worth to dealership
4. **Draft Message** → Edit the outreach message template
5. **Send Campaign** → Approve and send
6. **Check Recovery Dashboard** → See who booked, revenue recovered

### Features Access:
✅ Can see: Overview, View Customers, Customer Profiles, Campaign Studio, Recovery Results
❌ Cannot see: Model & Data, Settings, Audit Logs, User Management

### Key Metrics They Care About:
- How many customers at risk?
- How many will I recover this week?
- Which offer has best ROI?
- Total revenue recovered from my outreach?

### Example Workflow:
```
Manager Login
	↓
Dashboard: "20 high-risk customers need attention today"
	↓
Click "View Customers" → See list of at-risk vehicle owners
	↓
Click on "Raj Kumar, Toyota Fortuner, Last service: 6 months ago"
	↓
System says: "Risk: HIGH. Recommend: Free Pickup & Drop. Expected recovery: ₹45,000"
	↓
Manager edits message: "Hi Raj! Your Fortuner is due for service. 
						 We offer FREE pickup & drop this month. Book now!"
	↓
Manager clicks "Send via WhatsApp"
	↓
Next day: System shows "Raj responded YES and booked appointment"
	↓
Recovery Dashboard: "+₹45,000 recovered from this outreach"
```

---

## 2. 👤 ADVISOR

**Login:** advisor@serviceguard.ai / Demo@123

**Job Title:** "Customer Service Advisor / Retention Specialist"

### What They Do:
- **Help customers** who call in asking about service
- **View customer profiles** to see their history
- **Recommend services** based on their vehicle needs
- **Book appointments** for customers
- **Answer questions** about service packages

### Main Tasks:
1. **Check Dashboard** → See "Help a Customer" quick prompt
2. **Search Customer** → Enter customer name or phone number
3. **View Profile** → See:
   - Vehicle details (Maruti Swift, 2019, 45,000 km)
   - Service history (When did they last visit? What was serviced?)
   - Service recommendations (What they need next)
   - Contact info (Phone, Email, Address)
4. **Help Them Book** → Schedule their next appointment
5. **Answer Questions** → "What's the warranty check cost?" etc.

### Features Access:
✅ Can see: Overview, Search Customers, Customer Profiles (read-only)
❌ Cannot see: Campaign Studio, Recovery Dashboard, Model & Data, Settings

### Key Metrics They Care About:
- Can I answer customer questions?
- When did this customer last visit?
- What service do they need?
- Can I help them book an appointment?

### Example Workflow:
```
Advisor receives call from customer: 
"Hi, I want to get my car serviced"
	↓
Advisor searches customer by phone number
	↓
System shows: "Priya Sharma, Honda City, Last service: 3 months ago"
	↓
Advisor sees recommendation: "Next service due in 3 months (now). 
							  Recommend: Regular 40,000 km service"
	↓
Advisor tells customer: "Hi Priya! Your Honda is due for 40,000 km service. 
						 We have slots available Tuesday at 10 AM?"
	↓
Customer: "Yes, book it!"
	↓
Advisor books appointment in system
	↓
System sends automatic reminder to customer
```

---

## 3. 📊 ANALYST

**Login:** analyst@serviceguard.ai / Demo@123

**Job Title:** "Business Intelligence / Data Analyst"

### What They Do:
- **Analyze customer behavior** patterns
- **Measure campaign ROI** - which offers work best?
- **Evaluate risk model** - how accurate is our prediction?
- **Track business metrics** - revenue trends, recovery rates
- **Generate reports** for management

### Main Tasks:
1. **Check Dashboard** → See data metrics:
   - Total customers analyzed
   - At-risk segment size
   - Revenue exposure
   - Recovery success
2. **View Analytics** → See campaign results:
   - Which offers have highest success rate?
   - WhatsApp vs SMS vs Email - which gets responses?
   - Average revenue recovered per campaign
3. **Explore Data** → Look at customer patterns:
   - Which vehicle brands are most at-risk?
   - How does location affect churn?
   - Age vs retention correlation
4. **Check Model Performance** → Evaluate risk model:
   - Prediction accuracy
   - Feature importance (what factors matter most?)
   - Compare different risk segments
5. **View Audit Logs** → Track system activity

### Features Access:
✅ Can see: Overview, Analytics, Model & Data, Audit Logs
❌ Cannot see: View Customers (limited), Campaign Studio, Create Campaigns, Settings

### Key Metrics They Care About:
- What's the ROI per campaign type?
- Which customer segments respond best?
- How accurate is our risk model?
- What's the trend in recovery rate?
- Which channel (WhatsApp/SMS/Email) works best?

### Example Workflow:
```
Analyst logs in
	↓
Dashboard: "1000 customers, 20 at immediate risk, ₹50L revenue at risk"
	↓
Click "Analytics" → See campaign results:
  - WhatsApp campaigns: 35% response rate, ₹12L recovered
  - Email campaigns: 8% response rate, ₹2L recovered
  - SMS campaigns: 18% response rate, ₹5L recovered
	↓
Insight: "WhatsApp is 4x more effective than Email"
	↓
Click "Model & Data" → Check risk model accuracy:
  - 23% of predicted-high-risk actually recovered (true positives)
  - 5% of predicted-low-risk still recovered (false negatives)
  - Model accuracy: 87%
	↓
Generate Report: "Campaign Effectiveness Q4 2024"
	↓
Send to management with insights:
  - Focus on WhatsApp for next quarter
  - Increase budget for high-risk segment
  - Improve model to catch false negatives
```

---

## 4. 🛡️ ADMIN

**Login:** admin@serviceguard.ai / Demo@123

**Job Title:** "System Administrator"

### What They Do:
- **Manage users** across all dealerships
- **Configure system settings** (offer costs, rules, integrations)
- **Monitor system health** (API status, database, backups)
- **Oversee all dealerships** - see aggregate metrics
- **Manage audit logs** - compliance and security

### Main Tasks:
1. **Check Dashboard** → See system overview:
   - 3 dealerships managed
   - 1000 total customers
   - 4 active users
   - 0 system alerts
2. **Manage Users** → Handle team:
   - Add/remove users
   - Assign roles (Manager, Advisor, Analyst)
   - Reset passwords
   - View user activity logs
3. **System Config** → Configure rules:
   - Offer costs (How much to spend per contact?)
   - Recovery assumptions (How many % will respond?)
   - LLM integration (Use AI for message generation?)
   - Data retention (How long to keep old data?)
   - Outreach channels (Enable WhatsApp, SMS, etc?)
4. **View Dealerships** → See all locations:
   - Performance metrics per dealership
   - Compare recovery rates
   - Allocate resources
5. **Analytics & Reports** → Platform-wide insights:
   - Total revenue at risk across ALL dealerships
   - Recovery rates by location
   - User performance metrics
6. **Audit Logs** → Compliance & Security:
   - Who logged in when?
   - Who sent what campaigns?
   - Data changes for compliance

### Features Access:
✅ Can see: EVERYTHING (all pages, all features)
❌ Cannot see: Nothing - full access

### Key Metrics They Care About:
- Are all dealerships running smoothly?
- Total revenue at risk across network?
- Are users using the system correctly?
- System health - is API running? Database OK?
- Compliance - audit trail

### Example Workflow:
```
Admin logs in
	↓
Dashboard: "3 dealerships, 1000 customers, 4 users"
	↓
Notice: "Dealership B is showing 0 at-risk customers (unusual)"
	↓
Click "View All Locations" → Check Dealership B
	↓
Insight: "Manager B hasn't logged in for 2 days"
	↓
Click "Manage Users" → Find Manager B
	↓
Click "Reset Password" → Send new password
	↓
Message Manager B: "Your account password has been reset. Please log in and update it."
	↓
Click "System Config" → Check settings:
  - Offer cost per contact: ₹45 (good)
  - Expected response rate: 25% (reasonable)
  - LLM enabled: YES (for message generation)
	↓
Click "Audit Logs" → Check yesterday's activity:
  - Manager A sent 5 campaigns
  - Advisor C helped 23 customers
  - Analyst B generated 2 reports
	↓
Report to leadership:
  "System is running healthy. All dealerships active. 
   Network recovered ₹15L this week."
```

---

## 📋 Role Comparison Table

| Feature | Manager | Advisor | Analyst | Admin |
|---------|---------|---------|---------|-------|
| **Overview Dashboard** | ✅ (at-risk focused) | ✅ (support focused) | ✅ (data focused) | ✅ (system health) |
| **View Customers** | ✅ | ✅ (search only) | ❌ | ✅ |
| **Customer Profile** | ✅ (full) | ✅ (read-only) | ❌ | ✅ |
| **Send Campaigns** | ✅ | ❌ | ❌ | ❌ |
| **Campaign Studio** | ✅ | ❌ | ❌ | ❌ |
| **Recovery Dashboard** | ✅ | ❌ | ✅ | ✅ |
| **Analytics** | ❌ | ❌ | ✅ | ✅ |
| **Model & Data** | ❌ | ❌ | ✅ | ✅ |
| **Manage Users** | ❌ | ❌ | ❌ | ✅ |
| **System Settings** | ❌ | ❌ | ❌ | ✅ |
| **Audit Logs** | ❌ | ❌ | ❌ (limited) | ✅ |
| **View All Dealerships** | ❌ (own only) | ❌ (own only) | ❌ (own only) | ✅ |

---

## 🎬 Demo Script (2-3 Minutes)

### Show Judges This:

**1. Login as SERVICE MANAGER (1 min)**
```
"This is a retention manager. Their job is to find at-risk customers 
and send recovery offers."
→ Show Dashboard: 20 high-risk customers
→ Click "View Customers" 
→ Click on one customer
→ Show: Why at risk, recommended offer, expected revenue
→ "Approve" and "Send via WhatsApp"
```

**2. Check Recovery (30 sec)**
```
→ Click "Recovery Dashboard"
→ Show: "Customer responded YES and booked appointment"
→ Show: Revenue recovered from this outreach
```

**3. Login as ADVISOR (30 sec)**
```
"This is a customer service advisor. When a customer calls, 
they search their profile and help book appointments."
→ Show limited menu (only Overview, Search Customers)
→ Show: Cannot see Campaigns or Settings
```

**4. Login as ANALYST (30 sec)**
```
"This is our analyst. They measure ROI and find patterns."
→ Show Analytics: "WhatsApp is 4x more effective than Email"
→ Show Model Performance: "Risk prediction accuracy: 87%"
→ Show: Cannot create campaigns
```

**5. Login as ADMIN (30 sec)**
```
"Admin oversees everything. Manages users, settings, compliance."
→ Show: All dealerships, all users, audit logs
→ Show: Can see everything others can't
```

---

## 💼 Team Assignments for Hackathon

| Role | Developer Task | Focus Area |
|------|---|---|
| **🚀 Service Manager** | Build outreach workflow | Campaign creation, message drafting, approval flow |
| | | Customer queue sorting and filtering |
| | | Real-time recovery tracking |
| **👤 Advisor** | Build search & lookup | Customer search by name/phone/vehicle |
| | | Service history timeline |
| | | Appointment booking calendar |
| **📊 Analyst** | Build insights & reports | Campaign performance dashboards |
| | | Risk model accuracy metrics |
| | | ROI analysis per intervention type |
| **🛡️ Admin** | Build governance | User management and role assignment |
| | | System configuration interface |
| | | Audit logging and compliance |

---

## ✨ Key Principles

1. **Each role sees only what they need** → Reduced confusion, faster workflows
2. **Each role can't do what they shouldn't** → Security, compliance
3. **All roles feed the same data** → Central system of record
4. **Each role measures success differently:**
   - Manager: Revenue recovered this week?
   - Advisor: Happy customers, correct bookings?
   - Analyst: Which strategies work best?
   - Admin: Is system running smoothly?

---

## 🚀 Future Enhancements

- **Manager:** Bulk action on customers, scheduled campaigns, A/B testing
- **Advisor:** Integration with real CRM, phone dialer, email templates
- **Analyst:** ML model training, predictive analytics, custom reports
- **Admin:** Multi-dealership pricing, white-labeling, API key management

---

**Questions?** Let me know! 🎯
