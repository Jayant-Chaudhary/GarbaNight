import os
import pandas as pd
from dotenv import load_dotenv
from supabase import create_client, Client
import glob

# Load environment variables from .env file
load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY")
TABLE_NAME = os.environ.get("SUPABASE_TABLE_NAME", "attendees")
INPUT_CSV = "garba-tickets-data.csv"
OUTPUT_CSV = "tosend.csv"

def sync_data():
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("❌ Error: SUPABASE_URL and SUPABASE_KEY must be set in .env file.")
        return

    print("🔌 Connecting to Supabase...")
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)

    print(f"📖 Reading data from {INPUT_CSV}...")
    df = pd.read_csv(INPUT_CSV)
    
    # Clean column names (strip whitespace and lowercase)
    df.columns = df.columns.str.strip().str.lower()
    
    # Convert dataframe to list of dictionaries for insertion
    records = df.to_dict('records')
    
    print(f"⬆️ Uploading {len(records)} records to table '{TABLE_NAME}'...")
    try:
        # Insert records into Supabase. 
        # This assumes your table has an auto-generating 'id' column.
        response = supabase.table(TABLE_NAME).insert(records).execute()
        
        inserted_data = response.data
        if not inserted_data:
            print("⚠️ No data returned from Supabase. Make sure your table has an auto-incrementing/UUID 'id' column and policies allow returning data.")
            return
            
        print("✅ Data successfully uploaded!")
        
        # Create a new dataframe with the returned data (which includes the new IDs)
        result_df = pd.DataFrame(inserted_data)
        
        # Save to the file that the next scripts will use
        result_df.to_csv(OUTPUT_CSV, index=False)
        print(f"💾 Saved updated data with IDs to {OUTPUT_CSV}")
        
    except Exception as e:
        print(f"❌ Failed to upload data: {e}")

def upload_passes_to_storage(bucket_name="passes", folder_name="generated"):
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("❌ Error: SUPABASE_URL and SUPABASE_KEY must be set in .env file.")
        return

    print("🔌 Connecting to Supabase Storage...")
    supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)
    
    pdf_files = glob.glob("gen/*.pdf")
    if not pdf_files:
        print("⚠️ No PDF files found in 'gen/' directory. Generate passes first.")
        return

    print(f"⬆️ Uploading {len(pdf_files)} PDFs to bucket '{bucket_name}'...")
    
    for file_path in pdf_files:
        file_name = os.path.basename(file_path)
        destination_path = f"{folder_name}/{file_name}"
        
        try:
            with open(file_path, 'rb') as f:
                # Use upsert=True to overwrite if already exists
                res = supabase.storage.from_(bucket_name).upload(destination_path, f, {"upsert": "true", "content-type": "application/pdf"})
                print(f"✅ Uploaded {file_name}")
        except Exception as e:
            print(f"❌ Failed to upload {file_name}: {e}")
            
    print("🎉 All passes processed for upload.")

if __name__ == "__main__":
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "--upload-passes":
        upload_passes_to_storage()
    else:
        sync_data()

