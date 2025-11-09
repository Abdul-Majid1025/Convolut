from flask import Flask, jsonify
from flask_cors import CORS
import pandas as pd
from flask import request
from datetime import timedelta
import numpy as np
import xlsxwriter
import os

app = Flask(__name__)
CORS(app) 

# Load Excel sheets
xlsx_file = "sample-dataset-portfolio.xlsx"  # replace with your file path
position_df = pd.read_excel(xlsx_file, sheet_name="POSITION")
instrument_df = pd.read_excel(xlsx_file, sheet_name="INSTRUMENT")
underlying_df = pd.read_excel(xlsx_file, sheet_name="UNDERLYING")
fx_df = pd.read_excel(xlsx_file, sheet_name="FX")

def excel_date_to_datetime(col):
    # Try converting to numeric (float), coercing errors
    col_numeric = pd.to_numeric(col, errors='coerce')
    # Convert numeric Excel serials to datetime
    dt = pd.to_datetime(col_numeric, origin='1899-12-30', unit='D', errors='coerce')
    # For any remaining NaT, try parsing as string
    dt_filled = dt.fillna(pd.to_datetime(col, errors='coerce', format="%m/%d/%Y"))
    return dt_filled

# Apply to your sheets
position_df["REPORTING_DATE"] = excel_date_to_datetime(position_df["REPORTING_DATE"])
instrument_df["REPORTING_DATE"] = excel_date_to_datetime(instrument_df["REPORTING_DATE"])
underlying_df["REPORTING_DATE"] = excel_date_to_datetime(underlying_df["REPORTING_DATE"])
fx_df["REPORTING_DATE"] = excel_date_to_datetime(fx_df["REPORTING_DATE"])


# --- Generate 12 synthetic reporting dates with ±10% Gaussian noise ---
original_dates = sorted(position_df["REPORTING_DATE"].unique())
base_date = original_dates[0]  # take first original date as base
n_reports = 12
generated_dates = [base_date + timedelta(days=i) for i in range(n_reports)]

def apply_noise(df, cols, seed=None):
    np.random.seed(seed)
    noisy_df = df.copy()
    for col in cols:
        if col in noisy_df.columns:
            noisy_df[col] = noisy_df[col] * (1 + np.random.normal(0, 0.1, len(noisy_df)))
    return noisy_df

# --- Generate new POSITION, INSTRUMENT, FX data for all reporting dates ---
positions_list = []
instruments_list = []
fx_list = []

for i, new_date in enumerate(generated_dates):
    # POSITION: apply noise to NOMINAL and keep int
    noisy_pos = apply_noise(position_df, ["NOMINAL"], seed=i)
    noisy_pos["NOMINAL"] = noisy_pos["NOMINAL"].round().astype(int)
    noisy_pos["REPORTING_DATE"] = new_date
    positions_list.append(noisy_pos)

    # INSTRUMENT: apply noise to PRICE
    noisy_instr = apply_noise(instrument_df, ["PRICE"], seed=i)
    noisy_instr["REPORTING_DATE"] = new_date
    instruments_list.append(noisy_instr)

    # FX: apply noise to RATE
    noisy_fx = apply_noise(fx_df, ["RATE"], seed=i)
    noisy_fx["REPORTING_DATE"] = new_date
    fx_list.append(noisy_fx)

# Concatenate all
position_df = pd.concat(positions_list, ignore_index=True)
instrument_df = pd.concat(instruments_list, ignore_index=True)
fx_df = pd.concat(fx_list, ignore_index=True)
underlying_df = underlying_df.copy()  # UNDERLYING stays unchanged

def convert_to_eur(amount, ccy, fx_df):
    if ccy == "EUR":
        return amount
    fx_rate_row = fx_df[(fx_df["CCY1"] == "EUR") & (fx_df["CCY2"] == ccy)].sort_values(by="REPORTING_DATE", ascending=False).iloc[0]
    rate = fx_rate_row["RATE"]
    return amount / rate

# Recursive function to calculate market value
def calculate_market_value(instr_id, nominal, date):
    print(f"Calculating MV for {instr_id} on {date.date() } with nominal {nominal}")
    print(instrument_df)
    instr = instrument_df[(instrument_df["INSTRUMENT_ID"] == instr_id) & (instrument_df["REPORTING_DATE"] == date)]
    print(f"Instrument data: {instr}")
    if instr.empty:
        return 0
    instr = instr.iloc[0]
    price = instr["PRICE"]
    ccy = instr["CCY"]
    underlying = underlying_df[(underlying_df["INSTRUMENT_ID"] == instr_id) & (underlying_df["REPORTING_DATE"] == date)]
    if not underlying.empty:
        total_value = 0
        for _, row in underlying.iterrows():
            weight = row["WEIGHT"] / 100
            total_value += calculate_market_value(row["UNDERLYING_ID"], nominal * weight, date)
        return total_value
    
    market_value = nominal * price
    return convert_to_eur(market_value, ccy, fx_df)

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
        # Append position-level return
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

        # Sum portfolio-level return
        if row["PORTFOLIO_ID"] not in portfolio_totals:
            portfolio_totals[row["PORTFOLIO_ID"]] = 0
        portfolio_totals[row["PORTFOLIO_ID"]] += pos_return

    # Portfolio-level summary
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
