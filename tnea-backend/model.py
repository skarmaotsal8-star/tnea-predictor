import os
import glob
import re
import joblib
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import LabelEncoder

BASE_DIR = os.path.dirname(__file__)
bundle = joblib.load(os.path.join(BASE_DIR, "trained_model.pkl"))

rf_model = bundle["model"]
le_branch = bundle["le_branch"]
le_community = bundle["le_community"]
df_final = bundle["data"]


# ── District coordinates lookup (for frontend map) ──
DISTRICT_COORDS = {
    "Chennai": [13.0827, 80.2707], "Coimbatore": [11.0168, 76.9558],
    "Madurai": [9.9252, 78.1198], "Salem": [11.6643, 78.1460],
    "Tiruchirappalli": [10.7905, 78.7047], "Erode": [11.3410, 77.7172],
    "Vellore": [12.9165, 79.1325], "Tirunelveli": [8.7139, 77.7567],
    "Thoothukudi": [8.7642, 78.1348], "Namakkal": [11.2189, 78.1674],
}


def recommend_colleges(user_cutoff, user_community, user_branch_names, location=None):
    if user_branch_names:
        branch_codes = (
            df_final[df_final["Branch Name"].isin(user_branch_names)]
            ["Branch Code"].unique().tolist()
        )
    else:
        branch_codes = df_final["Branch Code"].unique().tolist()

    if not branch_codes:
        return [], "No matching branches found."

    try:
        comm_enc = le_community.transform([user_community])[0]
    except Exception:
        return [], "Invalid community."

    # Include District in output columns
    cols_needed = ['College Code', 'College Name', 'Branch Code', 'Branch Name', 'District']
    available = [c for c in cols_needed if c in df_final.columns]
    colleges = df_final[available].drop_duplicates()

    if location and location != "":
        colleges = colleges[colleges["District"] == location]

    results = []

    for code in branch_codes:
        try:
            branch_enc = le_branch.transform([code])[0]
        except Exception:
            continue

        temp = colleges[colleges["Branch Code"] == code].copy()
        if temp.empty:
            continue

        temp["Branch_Encoded"] = branch_enc
        temp["Community_Encoded"] = comm_enc

        preds = rf_model.predict(
            temp[['College Code', 'Branch_Encoded', 'Community_Encoded']]
        )
        temp["Predicted_Cutoff"] = preds

        def categorize(pred):
            diff = user_cutoff - pred
            if diff >= 3:
                return "SAFE"
            elif -5 <= diff < 3:
                return "AMBITIOUS"
            else:
                return "DREAM"

        temp["Category"] = temp["Predicted_Cutoff"].apply(categorize)
        results.append(temp)

    if not results:
        return [], "No colleges found."

    final_df = pd.concat(results).sort_values("Predicted_Cutoff", ascending=False)

    out_cols = ["College Name", "Branch Name", "Predicted_Cutoff", "Category"]
    if "District" in final_df.columns:
        out_cols.append("District")

    return final_df[out_cols].to_dict(orient="records"), None