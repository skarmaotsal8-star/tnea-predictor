import os
import glob
import re
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder

BASE_DIR = os.path.dirname(__file__)
files = glob.glob(os.path.join(BASE_DIR, "dataset", "tnea*.csv"))

districts = [
    "Ariyalur","Chengalpattu","Chennai","Coimbatore","Cuddalore",
    "Dharmapuri","Dindigul","Erode","Kallakurichi","Kanchipuram",
    "Karur","Krishnagiri","Madurai","Mayiladuthurai","Nagapattinam",
    "Namakkal","Nilgiris","Perambalur","Pudukkottai","Ramanathapuram",
    "Ranipet","Salem","Sivaganga","Tenkasi","Thanjavur",
    "Theni","Thoothukudi","Tiruchirappalli","Tirunelveli","Tirupattur",
    "Tiruppur","Tiruvallur","Tiruvannamalai","Tiruvarur",
    "Vellore","Viluppuram","Virudhunagar","Kanniyakumari"
]

aliases = {
    "trichy": "Tiruchirappalli",
    "madras": "Chennai",
    "coimbatore": "Coimbatore",
    "cbe": "Coimbatore",
}

le_branch = LabelEncoder()
le_community = LabelEncoder()


def extract_district(college_name):
    name = str(college_name).lower()
    for key, val in aliases.items():
        if key in name:
            return val
    for d in districts:
        if d.lower() in name:
            return d
    return "Unknown"


def extract_year_from_filename(filepath):
    """Try to extract a 4-digit year from the CSV filename, e.g. tnea_2022.csv → 2022"""
    match = re.search(r'(20\d{2})', os.path.basename(filepath))
    return int(match.group(1)) if match else None


def train_and_save_model():
    if not files:
        print("No dataset files found!")
        return

    dfs = []
    for f in files:
        df = pd.read_csv(f)
        year = extract_year_from_filename(f)
        if year:
            df["Year"] = year
        dfs.append(df)

    df = pd.concat(dfs, ignore_index=True)

    cutoff_cols = ['OC', 'BC', 'BCM', 'MBC', 'SC', 'SCA', 'ST']
    df = df.drop(columns=['MBCDNC', 'MBCV'], errors='ignore')

    for col in cutoff_cols:
        df[col] = pd.to_numeric(df[col], errors='coerce')

    id_vars = ['College Code', 'College Name', 'Branch Code', 'Branch Name']
    if 'Year' in df.columns:
        id_vars.append('Year')

    df_melted = df.melt(
        id_vars=id_vars,
        value_vars=cutoff_cols,
        var_name='Community',
        value_name='Cutoff'
    ).dropna()

    df_melted["District"] = df_melted["College Name"].apply(extract_district)

    df_melted["College Code"] = pd.to_numeric(df_melted["College Code"], errors="coerce")
    df_melted = df_melted.dropna(subset=["College Code"])

    df_melted['Branch_Encoded'] = le_branch.fit_transform(df_melted['Branch Code'])
    df_melted['Community_Encoded'] = le_community.fit_transform(df_melted['Community'])

    X = df_melted[['College Code', 'Branch_Encoded', 'Community_Encoded']]
    y = df_melted['Cutoff']

    model = RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1)
    model.fit(X, y)

    joblib.dump({
        "model": model,
        "le_branch": le_branch,
        "le_community": le_community,
        "data": df_melted
    }, os.path.join(BASE_DIR, "trained_model.pkl"))

    print(f"✅ Model trained on {len(df_melted)} records and saved successfully.")
    if 'Year' in df_melted.columns:
        years = sorted(df_melted['Year'].unique())
        print(f"   Years found: {years}")


if __name__ == "__main__":
    train_and_save_model()