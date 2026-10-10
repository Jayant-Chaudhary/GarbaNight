import os
import pandas as pd
from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
TABLE_NAME = os.environ.get("SUPABASE_TABLE_NAME", "attendees")
INPUT_CSV = "data/garba-tickets-data.csv"
OUTPUT_CSV = "data/tosend.csv"
SENT_CSV = "data/sent.csv"

def prepare_data():
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("❌ Error: SUPABASE_URL and SUPABASE_KEY must be set in .env file.")
        return

    print("🔌 Connecting to Supabase...")
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

    print(f"📖 Reading data from {INPUT_CSV}...")
    df = pd.read_csv(INPUT_CSV)
    df.columns = df.columns.str.strip().str.lower()
    
    # Filter out already sent emails BEFORE inserting to Supabase
    if os.path.exists(SENT_CSV):
        sent_df = pd.read_csv(SENT_CSV)
        if not sent_df.empty and 'email' in sent_df.columns:
            initial_count = len(df)
            df = df[~df['email'].isin(sent_df['email'])]
            removed_count = initial_count - len(df)
            print(f"🧹 Filtered out {removed_count} already sent records.")
            
    if df.empty:
        print("✅ No new records to upload. Everything is up to date!")
        pd.DataFrame().to_csv(OUTPUT_CSV, index=False)
        return

    import random, string
    
    # Fetch existing shorthand codes to ensure uniqueness
    existing_codes = set()
    try:
        existing_response = supabase.table(TABLE_NAME).select("shorthand_code").execute()
        if existing_response.data:
            existing_codes = {r["shorthand_code"] for r in existing_response.data if r.get("shorthand_code")}
    except Exception as e:
        print("⚠️ Could not fetch existing shorthand codes. Ensure 'shorthand_code' column is created in Supabase.")
        
    def generate_unique_code():
        while True:
            code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=4))
            if code not in existing_codes:
                existing_codes.add(code)
                return code

    df["shorthand_code"] = [generate_unique_code() for _ in range(len(df))]

    records = df.to_dict('records')
    
    print(f"⬆️ Uploading {len(records)} records to table '{TABLE_NAME}'...")
    try:
        response = supabase.table(TABLE_NAME).insert(records).execute()
        inserted_data = response.data
        if not inserted_data:
            print("⚠️ No data returned from Supabase.")
            return
            
        print("✅ Data successfully uploaded!")
        tosend_df = pd.DataFrame(inserted_data)
        
        tosend_df.to_csv(OUTPUT_CSV, index=False)
        print(f"💾 Saved {len(tosend_df)} new records to {OUTPUT_CSV}")
        
    except Exception as e:
        print(f"❌ Failed to prepare data: {e}")

if __name__ == "__main__":
    prepare_data()
