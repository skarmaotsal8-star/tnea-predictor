from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional

from model import recommend_colleges, df_final

app = FastAPI(title="TNEA College Recommendation API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class StudentInput(BaseModel):
    cutoff: float
    community: str
    branches: List[str]
    location: Optional[str] = None


@app.get("/")
def home():
    return {"message": "TNEA Backend is running successfully 🚀"}


@app.get("/options")
def get_options():
    return {
        "branches": sorted(df_final["Branch Name"].unique().tolist()),
        "communities": sorted(df_final["Community"].unique().tolist()),
        "locations": sorted(
            df_final["District"]
            .dropna()
            .replace("Unknown", None)
            .dropna()
            .unique()
            .tolist()
        )
    }


@app.get("/trend")
def get_trend(college: str, community: str):
    """
    Returns year-wise cutoff trend for a given college and community.
    Requires a 'Year' column in your dataset (from the CSV filenames or a column).
    """
    try:
        df = df_final[
            (df_final["College Name"] == college) &
            (df_final["Community"] == community)
        ]

        if df.empty or "Year" not in df.columns:
            return {"trend": []}

        trend = (
            df.groupby("Year")["Cutoff"]
            .mean()
            .reset_index()
            .rename(columns={"Year": "year", "Cutoff": "cutoff"})
            .sort_values("year")
            .to_dict(orient="records")
        )

        return {"trend": trend}

    except Exception as e:
        return {"trend": [], "error": str(e)}


@app.post("/recommend")
def recommend(data: StudentInput):
    results, error = recommend_colleges(
        data.cutoff,
        data.community,
        data.branches,
        data.location
    )

    if error:
        return {"error": error}

    dream = [r for r in results if r["Category"] == "DREAM"]
    ambitious = [r for r in results if r["Category"] == "AMBITIOUS"]
    safe = [r for r in results if r["Category"] == "SAFE"]

    return {
        "dream": dream,
        "ambitious": ambitious,
        "safe": safe
    }