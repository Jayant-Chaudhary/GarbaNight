import pandas as pd

# Load CSV files
tosend_df = pd.read_csv("tosend.csv")
sent_df = pd.read_csv("sent.csv")

# Keep rows in tosend_df that are NOT in sent_df
merged_df = pd.merge(tosend_df, sent_df, how='outer', indicator=True)
tosend_cleaned = merged_df[merged_df['_merge'] == 'left_only'].drop(columns=['_merge'])

# Save cleaned tosend.csv
tosend_cleaned.to_csv("tosend.csv", index=False)

print(f"✅ Updated tosend.csv, removed {len(tosend_df) - len(tosend_cleaned)} common rows.")
