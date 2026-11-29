# ReNu-Biome Staging Environment Configuration Guide
**Target Subdomain**: `https://staging.renu-biome.com`  
**Dev Environment Render URL**: `https://biome-app1-1.onrender.com`  
**Git Branch**: `dev`  
**Hosting Platform**: Render Cloud Web Service (`biome-app1-1`)  
**Database**: MongoDB Atlas (`cluster0.mui69mb.mongodb.net/renubiome`)  

---

## 1. Architecture Overview

In the staging architecture:
1. The **`dev` branch** is the dedicated staging branch (leaving `main` untouched for production and Apple App Store review).
2. The Node.js + Express backend service running on Render (`biome-app1-1`) serves **both**:
   - **The REST API**: `/api/*`, `/auth/*`, `/customer/*`, `/company/*`, `/deliveries`, `/health`
   - **The Single-Page PWA Web App**: Serves compiled assets directly from `mobile/dist/` with offline service workers and 1-tap install banners.
3. Any browser requests arriving at `https://biome-app1-1.onrender.com` are automatically **301 redirected** to `https://staging.renu-biome.com`.

---

## 2. Render Service Settings for `biome-app1-1`

Follow these steps in the [Render Dashboard](https://dashboard.render.com) for service **`biome-app1-1`**:

### Step 2.1: Verify Service Settings
1. Open your service: **`biome-app1-1`**.
2. Go to **Settings**:
   - **Branch**: Set to **`dev`** *(⚠️ Critical: Select `dev`, not `main`)*
   - **Build Command**:
     ```bash
     cd backend && npm install && npx prisma generate && npm run build
     ```
   - **Start Command**:
     ```bash
     cd backend && node dist/index.js
     ```
   - **Auto-Deploy**: Yes (or trigger via **Manual Deploy** ➔ **Deploy latest commit**)

---

## 3. Environment Variables for Staging

In your Render Service Dashboard, navigate to **Environment** ➔ **Add Environment Variable** and configure the following:

| Variable Name | Staging Value | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Optimized Node runtime |
| `APP_ENV` | `staging` | Identifies staging environment |
| `PORT` | `10000` | Port listened to by Render |
| `CUSTOM_DOMAIN` | `staging.renu-biome.com` | Target custom domain for 301 redirects |
| `REDIRECT_DOMAIN` | `staging.renu-biome.com` | Domain fallback for redirect middleware |
| `FRONTEND_URL` | `https://staging.renu-biome.com` | Base URL for transactional email links |
| `FRONTEND_PUBLIC_URL` | `https://staging.renu-biome.com` | Public origin URL |
| `DATABASE_URL` | `mongodb+srv://renustarteam_db_user:Q2Yz18X5Lt6xPWvR@cluster0.mui69mb.mongodb.net/renubiome?retryWrites=true&w=majority` | MongoDB Atlas database connection |
| `JWT_SECRET` | `renu-biome-staging-jwt-secret-2026!SecureKey` | Authentication token signing secret |
| `SMTP_HOST` | `smtp.gmail.com` | Transactional email host |
| `SMTP_PORT` | `465` | SSL SMTP port |
| `SMTP_SECURE` | `true` | Enforces SSL encryption |
| `SMTP_USER` | `Renustarteam@gmail.com` | Authenticated mailbox (dispatches as `support@renu-biome.com`) |
| `SMTP_PASS` | `kndg dwhl axfe zrvi` | Google Workspace 16-character App Password |
| `DISPATCH_EMAIL` | `support@renu-biome.com` | Operations dispatcher notification email |

---

## 4. Custom Domain & DNS Configuration

### Step 4.1: Add Custom Domain in Render
1. In the Render Dashboard for **`biome-app1-1`**, click **Settings**.
2. Scroll down to **Custom Domains**.
3. Click **Add Custom Domain**.
4. Enter: `staging.renu-biome.com`
5. Click **Save**.
6. Render will confirm the service target: `biome-app1-1.onrender.com`.

### Step 4.2: Add DNS CNAME Record (DNS Registrar)
In your DNS provider (Hostinger, Microsoft 365, Cloudflare, or GoDaddy), add the following CNAME record:

| Type | Name / Host | Target / Points To | TTL | Proxy Status (Cloudflare only) |
| :--- | :--- | :--- | :--- | :--- |
| **CNAME** | `staging` | `biome-app1-1.onrender.com` | `300` (or Auto) | DNS Only (Gray Cloud) |

> Render will automatically detect the DNS record and provision an SSL/TLS certificate via Let's Encrypt within 5–15 minutes.

---

## 5. MongoDB Atlas Firewall / Network Access

Render uses dynamic IP addresses that change across deployments. To allow Render staging instances to communicate with MongoDB Atlas:
1. Log in to [cloud.mongodb.com](https://cloud.mongodb.com).
2. Go to **Security** ➔ **Network Access**.
3. Click **+ Add IP Address**.
4. Click **Allow Access from Anywhere** (`0.0.0.0/0`).
5. Click **Confirm**.

---

## 6. Staging Data & Testing Verification

The `dev` branch contains the complete migrated working data:
- **Customer Database**:
  - **18 Accounts**: 17 real production accounts (`Account.csv`) + 1 Apple Review demo (`customer@renu.com` / `customer`)
  - **29 Farms / Ranches**: 26 real farms with varieties and acreage (`Farm__c.csv`) + Sierra Orchards ranches
  - **23 Recommendations**: Agronomic biological prescriptions (`Recommendation__c.csv`)
  - **48 Soil Analyses**: Comprehensive soil chemistry assays (`Soil_Analysis__c.csv`) with N, P, K, pH, and EC benchmarks
  - **90 Delivery Trips**: Real fleet deliveries (`Trip__c.csv`) with BOL IDs, drivers, and gallon quantities
- **Company Database**:
  - **24 State Licenses**: State agricultural distribution authority licenses
  - **1 Certification**: OMRI Organic Listing Certification (`mbw-21100`)
  - **89 Fleet Dispatches**: Complete fleet dispatch logs

### Verification Tests:
1. **Health Check**:
   ```bash
   curl -s https://staging.renu-biome.com/health
   # Expected response: {"status":"ok","timestamp":"..."}
   ```
2. **Redirect Check**:
   ```bash
   curl -I https://renu-biome-staging.onrender.com
   # Expected response: HTTP/1.1 301 Moved Permanently
   # Location: https://staging.renu-biome.com/
   ```
3. **Admin Verification**:
   - Log in at `https://staging.renu-biome.com` as Admin (`support@renu-biome.com` / `ReNuOffice_2026!Secure`).
   - Navigate to **More** ➔ **Customer Database** ➔ Verify the 5 tabs (**Account**, **Farm**, **Recommendation**, **Soil Analysis**, **Trip**).
   - Navigate to **Company Database** ➔ Verify the 3 tabs (**License**, **Certification**, **Trip**).
