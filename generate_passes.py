import os
import pandas as pd
from tqdm import tqdm
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase import pdfmetrics
from PyPDF2 import PdfReader, PdfWriter
import qrcode
from reportlab.lib.utils import ImageReader


def generate_ticket(
    input_pdf,
    name,
    code,
    third_field="HSDVCI7277BI",  # Default hash value
    shorthand_code="TEST",
    output_dir="gen"
):
    os.makedirs(output_dir, exist_ok=True)

    # Register font
    pdfmetrics.registerFont(TTFont('CantoraOne', 'fonts/CantoraOne-Regular.ttf'))
    c = canvas.Canvas("overlay.pdf", pagesize=letter)
    c.setFont("CantoraOne", 16)
    # Default to black or dark color for text (adjust as needed)
    c.setFillColorRGB(0, 0, 0)

    # Draw name and code (Left aligned at x=395)
    c.drawString(395, 138, str(name).upper().strip())
    
    c.setFont("CantoraOne", 14)
    c.drawString(400, 115, str(code).upper().strip())

    # Generate QR Code using the Supabase ID
    qr_data = f"{third_field}"
    qr = qrcode.QRCode(
        version=1,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=1
    )
    qr.add_data(qr_data)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="black", back_color="white")

    # Save QR code image temporarily
    qr_path = "temp_qr.png"
    qr_img.save(qr_path)
    qr_img_reader = ImageReader(qr_path)

    # Calculate top-left corner from center and size
    cx, cy = 256, 107
    qr_size = 90
    qr_x = cx - qr_size / 2
    qr_y = cy - qr_size / 2

    # Draw QR code at given position and size
    c.drawImage(qr_img_reader, qr_x, qr_y, width=qr_size, height=qr_size)

    # Shorthand ID for search recovery
    c.setFont("CantoraOne", 12)
    c.setFillColorRGB(0, 0, 0)
    c.drawCentredString(256, 45, f"ID: {shorthand_code}")

    c.save()

    # Merge overlay onto original PDF
    original = PdfReader(input_pdf)
    overlay = PdfReader("overlay.pdf")
    writer = PdfWriter()

    for i in range(len(original.pages)):
        page = original.pages[i]
        if i < len(overlay.pages):
            page.merge_page(overlay.pages[i])
        writer.add_page(page)

    output_pdf = os.path.join(output_dir, f"{code}.pdf")
    with open(output_pdf, "wb") as f:
        writer.write(f)

    # Cleanup temporary QR file
    if os.path.exists(qr_path):
        os.remove(qr_path)


def batch_generate(csv_file, input_pdf):
    try:
        df = pd.read_csv(csv_file)
    except pd.errors.EmptyDataError:
        print("✅ No new records to generate passes for.")
        return
    df.columns = df.columns.str.strip().str.lower()

    if not {"name", "roll", "id"}.issubset(df.columns):
        raise ValueError("❌ CSV must have 'Name', 'Roll', and 'Id' columns. Make sure you ran sync_to_supabase.py first!")

    for _, row in tqdm(df.iterrows(), total=len(df), desc="Generating Tickets"):
        name = str(row["name"]).strip()
        code = str(row["roll"]).strip()
        record_id = str(row["id"]).strip()
        sh_code = str(row["shorthand_code"]).strip() if "shorthand_code" in row else record_id[:4].upper()

        if not code or code.lower() == "nan":
            continue

        # Format the ID as a verification URL. Update the domain later to your actual scanner app domain.
        verification_url = f"{record_id}"

        # Adjust coordinates below based on where you want the QR and text to appear
        generate_ticket(input_pdf, name, code, third_field=verification_url, shorthand_code=sh_code)


if __name__ == "__main__":
    # Use the new garba night pass pdf
    batch_generate("data/tosend.csv", "garba night pass.pdf")

