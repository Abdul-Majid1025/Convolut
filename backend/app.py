from flask import Flask, jsonify
from flask_cors import CORS
import pandas as pd
from flask import request
from datetime import timedelta
import numpy as np
import os
from functools import lru_cache

app = Flask(__name__)
CORS(app) 

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

position_df = None
instrument_df = None
underlying_df = None
fx_df = None
generated_dates = []

@app.route("/upload_excel", methods=["POST"])
def upload_excel():
    global position_df, instrument_df, underlying_df, fx_df, generated_dates, instr_map, underlying_map

    if "file" not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    filepath = os.path.join(UPLOAD_FOLDER, file.filename)
    print("heree", filepath)
    file.save(filepath)

    try:
        position_df = pd.read_excel(filepath, sheet_name="POSITION")
        instrument_df = pd.read_excel(filepath, sheet_name="INSTRUMENT")
        underlying_df = pd.read_excel(filepath, sheet_name="UNDERLYING")
        fx_df = pd.read_excel(filepath, sheet_name="FX")

        position_df["REPORTING_DATE"] = excel_date_to_datetime(position_df["REPORTING_DATE"])
        instrument_df["REPORTING_DATE"] = excel_date_to_datetime(instrument_df["REPORTING_DATE"])
        underlying_df["REPORTING_DATE"] = excel_date_to_datetime(underlying_df["REPORTING_DATE"])
        fx_df["REPORTING_DATE"] = excel_date_to_datetime(fx_df["REPORTING_DATE"])

        original_dates = sorted(position_df["REPORTING_DATE"].unique())
        base_date = original_dates[0]
        n_reports = 12
        generated_dates = [base_date + timedelta(days=i) for i in range(n_reports)]

        def apply_noise(df, cols, seed=None):
            np.random.seed(seed)
            noisy_df = df.copy()
            for col in cols:
                if col in noisy_df.columns:
                    noisy_df[col] = noisy_df[col] * (1 + np.random.normal(0, 0.1, len(noisy_df)))
            return noisy_df

        positions_list, instruments_list, fx_list = [], [], []
        for i, new_date in enumerate(generated_dates):
            noisy_pos = apply_noise(position_df, ["NOMINAL"], seed=i)
            noisy_pos["NOMINAL"] = noisy_pos["NOMINAL"].round().astype(int)
            noisy_pos["REPORTING_DATE"] = new_date
            positions_list.append(noisy_pos)

            noisy_instr = apply_noise(instrument_df, ["PRICE"], seed=i)
            noisy_instr["REPORTING_DATE"] = new_date
            instruments_list.append(noisy_instr)

            noisy_fx = apply_noise(fx_df, ["RATE"], seed=i)
            noisy_fx["REPORTING_DATE"] = new_date
            fx_list.append(noisy_fx)

        position_df = pd.concat(positions_list, ignore_index=True)
        instrument_df = pd.concat(instruments_list, ignore_index=True)
        fx_df = pd.concat(fx_list, ignore_index=True)
        underlying_df = underlying_df.copy()

        instr_map = instrument_df.set_index(["INSTRUMENT_ID", "REPORTING_DATE"])[["PRICE", "CCY"]].to_dict(orient="index")

        underlying_map = {}
        for (instr_id, date), group in underlying_df.groupby(["INSTRUMENT_ID", "REPORTING_DATE"]):
            underlying_map[(instr_id, date)] = list(zip(group["UNDERLYING_ID"], group["WEIGHT"] / 100))

        return jsonify({"message": "File uploaded and synthetic data generated successfully"})

    except Exception as e:
        return jsonify({"error": str(e)}), 500

def excel_date_to_datetime(col):
    col_numeric = pd.to_numeric(col, errors='coerce')
    dt = pd.to_datetime(col_numeric, origin='1899-12-30', unit='D', errors='coerce')
    dt_filled = dt.fillna(pd.to_datetime(col, errors='coerce', format="%m/%d/%Y"))
    return dt_filled

def convert_to_eur(amount, ccy, fx_df):
    if ccy == "EUR":
        return amount
    fx_rate_row = fx_df[(fx_df["CCY1"] == "EUR") & (fx_df["CCY2"] == ccy)].sort_values(by="REPORTING_DATE", ascending=False).iloc[0]
    rate = fx_rate_row["RATE"]
    return amount / rate

# @lru_cache(maxsize=None)
def calculate_market_value(instr_id: str, nominal: float, date):
    key = (instr_id, date)
    
    if key in underlying_map:
        total = 0
        for underlying_id, weight in underlying_map[key]:
            total += calculate_market_value(underlying_id, nominal * weight, date)
        return total

    price_ccy = instr_map.get(key)
    if not price_ccy:
        return 0
    price, ccy = price_ccy["PRICE"], price_ccy["CCY"]
    return convert_to_eur(nominal * price, ccy, fx_df)

UPLOAD_FOLDER = "uploads"
FILENAME = "sample-dataset-portfolio.xlsx"

def clean_cols(df):
    df.columns = df.columns.str.strip().str.upper()
    return df

def check_duplicates(df, key_cols, label, checks):
    dupes = df[df.duplicated(subset=key_cols, keep=False)]
    title = f"Duplicate Primary Keys in {label}"
    if not dupes.empty:
        checks.append({
            "title": title,
            "status": "fail",
            "count": len(dupes),
            "rows": dupes.head(20).to_dict(orient="records")
        })
    else:
        checks.append({"title": title, "status": "pass"})

def check_missing(df, required_cols, label, checks):
    missing = df[df[required_cols].isnull().any(axis=1)]
    title = f"Missing Values in {label}"
    if not missing.empty:
        checks.append({
            "title": title,
            "status": "fail",
            "count": len(missing),
            "rows": missing.head(20).to_dict(orient="records")
        })
    else:
        checks.append({"title": title, "status": "pass"})

@app.route("/check_data_quality", methods=["GET"])
def check_data_quality():
    file_path = os.path.join(UPLOAD_FOLDER, FILENAME)
    if not os.path.exists(file_path):
        return jsonify({"error": f"File not found in /{UPLOAD_FOLDER}"}), 404

    try:
        sheets = pd.read_excel(file_path, sheet_name=None)
    except Exception as e:
        return jsonify({"error": f"Failed to read Excel file: {str(e)}"}), 500

    try:
        position = clean_cols(sheets["POSITION"])
        instrument = clean_cols(sheets["INSTRUMENT"])
        underlying = clean_cols(sheets["UNDERLYING"])
        fx = clean_cols(sheets["FX"])
    except KeyError as e:
        return jsonify({"error": f"Missing expected sheet: {e}"}), 400
    
    checks = []

    check_duplicates(instrument, ["REPORTING_DATE", "INSTRUMENT_ID"], "INSTRUMENT", checks)
    check_duplicates(position, ["REPORTING_DATE", "INSTRUMENT_ID", "PORTFOLIO_ID"], "POSITION", checks)
    check_duplicates(underlying, ["REPORTING_DATE", "INSTRUMENT_ID", "UNDERLYING_ID"], "UNDERLYING", checks)
    check_duplicates(fx, ["REPORTING_DATE", "CCY1", "CCY2"], "FX", checks)

    check_missing(instrument, ["REPORTING_DATE", "INSTRUMENT_ID", "NAME", "PRICE", "CCY"], "INSTRUMENT", checks)
    check_missing(position, ["REPORTING_DATE", "INSTRUMENT_ID", "PORTFOLIO_ID", "NOMINAL"], "POSITION", checks)
    check_missing(underlying, ["REPORTING_DATE", "INSTRUMENT_ID", "UNDERLYING_ID", "WEIGHT"], "UNDERLYING", checks)
    check_missing(fx, ["REPORTING_DATE", "CCY1", "CCY2", "RATE"], "FX", checks)

    instr_keys = instrument[["REPORTING_DATE", "INSTRUMENT_ID"]].drop_duplicates()

    def add_check(title, df):
        if not df.empty:
            checks.append({
                "title": title,
                "status": "fail",
                "count": len(df),
                "rows": df.head(20).to_dict(orient="records")
            })
        else:
            checks.append({"title": title, "status": "pass"})

    missing_instr_refs = position.merge(instr_keys, on=["REPORTING_DATE", "INSTRUMENT_ID"],
                                        how="left", indicator=True)
    add_check("Missing Instruments (POSITION→INSTRUMENT)",
              missing_instr_refs.loc[missing_instr_refs["_merge"] == "left_only"])

    missing_basket_instr = underlying.merge(instr_keys, on=["REPORTING_DATE", "INSTRUMENT_ID"],
                                            how="left", indicator=True)
    add_check("Missing Basket Instruments (UNDERLYING→INSTRUMENT)",
              missing_basket_instr.loc[missing_basket_instr["_merge"] == "left_only"])

    missing_underlying_refs = underlying.merge(
        instr_keys.rename(columns={"INSTRUMENT_ID": "UNDERLYING_ID"}),
        on=["REPORTING_DATE", "UNDERLYING_ID"], how="left", indicator=True
    )
    add_check("Missing Underlying Instruments (UNDERLYING→INSTRUMENT)",
              missing_underlying_refs.loc[missing_underlying_refs["_merge"] == "left_only"])

    dates_in_pos = set(position["REPORTING_DATE"].unique())
    dates_in_instr = set(instrument["REPORTING_DATE"].unique())
    missing_dates = dates_in_pos - dates_in_instr
    if missing_dates:
        checks.append({
            "title": "Reporting Dates Missing in INSTRUMENT",
            "status": "fail",
            "count": len(missing_dates),
            "missing_dates": list(missing_dates)
        })
    else:
        checks.append({"title": "Reporting Dates Missing in INSTRUMENT", "status": "pass"})

    overall_status = "pass" if all(c["status"] == "pass" for c in checks) else "fail"

    return jsonify({
        "overall_status": overall_status,
        "checks": checks
    })
    
@app.route("/positions_over_million", methods=["GET"])
def positions_over_million():
    result = []
    for _, row in position_df.iterrows():
        mv = calculate_market_value(row["INSTRUMENT_ID"], row["NOMINAL"], row["REPORTING_DATE"])
        if mv > 1000000:
            result.append({
                "REPORTING_DATE": row["REPORTING_DATE"].strftime("%Y-%m-%d"),
                "INSTRUMENT_ID": row["INSTRUMENT_ID"],
                "PORTFOLIO_ID": row["PORTFOLIO_ID"],
                "NOMINAL": row["NOMINAL"],
                "NOMINAL": int(row["NOMINAL"]),  
                "MARKET_VALUE_EUR": float(round(mv, 2)) 
            })
    return jsonify(result)

@app.route("/portfolio_returns", methods=["GET"])
def portfolio_returns():
    start_date = pd.to_datetime(request.args.get("start_date"))
    end_date = pd.to_datetime(request.args.get("end_date"))
    
    results = []
    portfolio_totals = {}

    for _, row in position_df.iterrows():
        pos_mv_start = calculate_market_value(row["INSTRUMENT_ID"], row["NOMINAL"], start_date)
        pos_mv_end = calculate_market_value(row["INSTRUMENT_ID"], row["NOMINAL"], end_date)
        pos_return = pos_mv_end - pos_mv_start
        results.append({
            "REPORTING_DATE_START": start_date.strftime("%Y-%m-%d"),
            "REPORTING_DATE_END": end_date.strftime("%Y-%m-%d"),
            "INSTRUMENT_ID": row["INSTRUMENT_ID"],
            "PORTFOLIO_ID": row["PORTFOLIO_ID"],
            "NOMINAL": int(row["NOMINAL"]),
            "MARKET_VALUE_START_EUR": float(round(pos_mv_start, 2)), 
            "MARKET_VALUE_END_EUR": float(round(pos_mv_end, 2)),
            "RETURN_EUR": float(round(pos_return, 2))
        })

        if row["PORTFOLIO_ID"] not in portfolio_totals:
            portfolio_totals[row["PORTFOLIO_ID"]] = 0
        portfolio_totals[row["PORTFOLIO_ID"]] += pos_return

    portfolio_summary = [
        {"PORTFOLIO_ID": pid, "RETURN_EUR": round(ret, 2)} for pid, ret in portfolio_totals.items()
    ]

    return jsonify({"position_returns": results, "portfolio_returns": portfolio_summary})

@app.route("/available_dates", methods=["GET"])
def available_dates():
    dates = [d.strftime("%Y-%m-%d") for d in generated_dates]
    return jsonify(dates)

if __name__ == "__main__":
    app.run(debug=True)
