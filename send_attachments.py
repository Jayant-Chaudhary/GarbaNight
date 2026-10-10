import base64
import os
import traceback
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

import pandas as pd
from dotenv import load_dotenv
from tqdm import tqdm

from gmail_auth import gmail_authenticate

load_dotenv()

# === CONFIG ===
CSV_FILE = "data/tosend.csv"
HTML_FILE = "email.html"
SUBJECT = "Your Garba Night Pass"
SENT_FILE = "data/sent.csv"
FAILED_FILE = "data/failed.csv"
GENERATED_DIR = "gen"  # Where generate_passes.py saves the PDFs

# === LOAD CSV ===
df = pd.read_csv(CSV_FILE)
df.columns = df.columns.str.strip()
print("Columns found:", df.columns.tolist())

# === READ HTML TEMPLATE ===
with open(HTML_FILE, "r", encoding="utf-8") as f:
    html_template = f.read()

# === INIT SENT AND FAILED FILES ===
if not os.path.exists(SENT_FILE):
    pd.DataFrame(columns=df.columns).to_csv(SENT_FILE, index=False)
if not os.path.exists(FAILED_FILE):
    pd.DataFrame(columns=df.columns).to_csv(FAILED_FILE, index=False)


def create_personalized_html(template, name, roll):
    return template.replace("{{Name}}", name).replace("{{Roll No}}", roll)


def create_message_with_attachment(sender, to, subject, html_body, pdf_path):
    msg = MIMEMultipart()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject

    # Attach the HTML body
    msg.attach(MIMEText(html_body, "html"))

    # Attach the PDF
    with open(pdf_path, "rb") as f:
        part = MIMEApplication(f.read(), Name=os.path.basename(pdf_path))
    part['Content-Disposition'] = f'attachment; filename="{os.path.basename(pdf_path)}"'
    msg.attach(part)

    raw_b64 = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    return {"raw": raw_b64}


def send_message(service, user_id, message_body, idx):
    try:
        sent_message = service.users().messages().send(userId=user_id, body=message_body).execute()
        print(f"✅ Sent message ID: {sent_message['id']}")
        return True
    except Exception as e:
        print(f"❌ Failed to send message for index {idx}: {e}")
        traceback.print_exc()
        return False


if __name__ == "__main__":
    try:
        service = gmail_authenticate()
        sender = "me"

        for idx in tqdm(df.index.tolist(), desc="Sending Emails", unit="mail"):
            row = df.loc[idx]
            name = str(row["name"] if "name" in row else row["Name"]).strip()
            recipient = row["email"] if "email" in row else row["Email"]
            roll = str(row["roll"] if "roll" in row else row["Roll"]).strip()
            record_id = str(row["id"] if "id" in row else row.get("Id", "")).strip()

            if not record_id or record_id.lower() == "nan":
                print(f"\n⚠️ No id for {name}, skipping.")
                pd.DataFrame([row]).to_csv(FAILED_FILE, mode="a", header=False, index=False)
                continue

            pdf_filename = f"{roll}.pdf"
            pdf_path = os.path.join(GENERATED_DIR, pdf_filename)

            if not os.path.exists(pdf_path):
                print(f"\n⚠️ PDF {pdf_path} not found for {name}. Please generate it first.")
                pd.DataFrame([row]).to_csv(FAILED_FILE, mode="a", header=False, index=False)
                continue

            personalized_html = create_personalized_html(html_template, name, roll)
            msg_body = create_message_with_attachment(sender, recipient, SUBJECT, personalized_html, pdf_path)

            if send_message(service, "me", msg_body, idx):
                pd.DataFrame([row]).to_csv(SENT_FILE, mode="a", header=False, index=False)
            else:
                pd.DataFrame([row]).to_csv(FAILED_FILE, mode="a", header=False, index=False)

    except Exception as e:
        print(f"\n❌ Fatal error: {e}")
        traceback.print_exc()
