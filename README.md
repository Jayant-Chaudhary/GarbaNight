# Garba Night 2026 - Entry Pass & Scanner System

This repository contains the complete workflow for generating personalized entry passes, sending them via email, and verifying them at the venue using a custom QR scanner app.

---

## 🚀 How to Send Emails (Step-by-Step)

Follow these steps exactly in order to process new attendees, generate their passes, and send out the emails. 

### Step 1: Activate the Virtual Environment
Before running any Python scripts, you must activate the virtual environment so that all the installed dependencies (like Pandas, Supabase, Google API, etc.) are available.
```bash
source .venv/bin/activate
```
*(Note: Keep the virtual environment active for all the following steps. Your terminal prompt should show `(.venv)` at the beginning).*

### Step 2: Prepare the Data
Whenever you add new people to your main CSV file (`data/garba-tickets-data.csv`), run the preparation script. 
This script will:
1. Upload the new attendees to your Supabase database.
2. Retrieve their unique Supabase IDs.
3. Compare against `data/sent.csv` to ensure we don't email people twice.
4. Save the finalized list of people to email into `data/tosend.csv`.

```bash
python prepare_data.py
```

### Step 3: Generate the PDF Passes
Now that we have the list of people to email (`data/tosend.csv`), we need to generate their actual PDF tickets. 
This script reads the CSV, generates a unique QR code (storing only their Supabase ID for security), overlays their Name and Roll Number onto the `overlay.pdf`, and saves their final personalized PDF into the `gen/` folder.

```bash
python generate_passes.py
```

### Step 4: Send the Emails
The final step is to dispatch the emails. 
This script will read `data/tosend.csv`, grab the custom `email.html` template, inject the participant's `{{Name}}` and `{{Roll No}}`, attach their specific PDF from the `gen/` folder, and send it out via your authenticated Gmail account.

```bash
python send_attachments.py
```
*Successfully sent emails will be logged into `data/sent.csv`, and any failures will be logged into `data/failed.csv`.*

---

## 📱 Hosting & Running the Scanner App

The scanner app is completely decoupled and is built to be hosted seamlessly on **Vercel**. 

1. Push this repository to GitHub.
2. Import the `scanner-app` folder into a new Vercel project.
3. Add your Environment Variables in the Vercel dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `SUPABASE_TABLE_NAME`
4. Deploy! Vercel will automatically host the static frontend UI and convert `server.js` into a serverless backend API.

The app uses an entirely custom, offline QR scanning engine designed to perfectly match the Garba Night aesthetics!
