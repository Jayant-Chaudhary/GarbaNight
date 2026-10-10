import os
from generate_passes import generate_ticket

def test_single_pass():
    input_pdf = "garba night pass.pdf"
    name = "Test Name"
    code = "2025IMG-999"
    
    print(f"Generating test pass for {name} ({code})...")
    generate_ticket(
        input_pdf=input_pdf,
        name=name,
        code=code,
        third_field="894ac5cf-e959-4224-91b2-f69150448c8f",
        shorthand_code="X9B2",
        output_dir="gen"
    )
    print("✅ Test pass generated at gen/2025IMG-999.pdf")
    print("✅ The overlay is also available as overlay.pdf in the root directory")

if __name__ == "__main__":
    test_single_pass()
