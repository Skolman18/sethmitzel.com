#!/usr/bin/env python3
"""
Float reference implementation of the mortgage engine.

Simulates the decompiled vl()/Sl() from plan §1.4 EXACTLY as the live app
does it: the loop runs in FLOAT dollars (Python float == IEEE-754 double,
same as JS), and money is converted to integer cents ONLY at the output
boundary (round half away from zero). This is the convention the UI stub
uses and the one the real engine follows, so displayed totals reproduce
the plan §1.5 golden values exactly.

Also measures the rounding seams this convention creates:
- sum of independently-rounded monthly rows vs round(float total)
  (the exact payment $2,177.0573 rounds UP to $2,177.06 in every row,
  so the row sum exceeds the true total by ~$0.98 on a 30-yr loan)
- per-row payment vs principal + interest (each field rounded
  independently, so a row can be off by 1 cent)
"""
import math

CENT = 100


def rhu_cents(dollars: float) -> int:
    """Round float dollars to integer cents, half away from zero."""
    return int(math.floor(abs(dollars) * CENT + 0.5)) * (1 if dollars >= 0 else -1)


def monthly_payment_cents(principal_cents: int, annual_rate_pct, n_payments: int) -> int:
    """Integer-cent payment (output boundary): round(Sl() in dollars)."""
    principal = principal_cents / CENT
    r = max(0.0, float(annual_rate_pct)) / 1200.0
    if r == 0:
        pay = principal / n_payments
    else:
        pay = principal * r / (1.0 - (1.0 + r) ** (-n_payments))
    return rhu_cents(pay)


def _sl(principal_dollars: float, rate_pct: float, n: int) -> float:
    r = max(0.0, rate_pct) / 1200.0
    if r == 0:
        return principal_dollars / n
    return principal_dollars * r / (1.0 - (1.0 + r) ** (-n))


def build_schedule(principal_cents, annual_rate_pct, term_years,
                   tax_annual_cents=0, insurance_annual_cents=0,
                   pmi_monthly_cents=0, home_price_cents=None,
                   extra_annual_cents=0, arm=None,
                   start_year=2026, start_month=12):
    """vl() in float dollars. Returns float internals + cent-rounded outputs."""
    principal = principal_cents / CENT
    home_price = (home_price_cents if home_price_cents is not None
                  else principal_cents) / CENT
    tax = tax_annual_cents / CENT
    insurance = insurance_annual_cents / CENT
    pmi = pmi_monthly_cents / CENT
    extra_annual = extra_annual_cents / CENT
    months = term_years * 12
    rate = max(0.0, float(annual_rate_pct))
    initial_rate = arm["initial_rate_pct"] if arm else rate
    rate = max(0.0, float(initial_rate))
    payment = _sl(principal, rate, months)
    escrow = (tax + insurance) / 12.0
    balance = principal
    monthly_f = []  # float rows
    m = 0
    while balance > 0.005 and m < months:
        m += 1
        begin = balance
        if arm and m > arm["fixed_years"] * 12 and \
                (m - arm["fixed_years"] * 12 - 1) % arm["adjust_every_months"] == 0:
            rate = min(max(rate + arm["change_pp"], 0.0), arm["lifetime_cap_pct"])
            payment = _sl(balance, rate, months - m + 1)
        interest = balance * (rate / 1200.0)
        scheduled = min(balance + interest, payment)
        principal_part = max(0.0, scheduled - interest)
        balance -= principal_part
        extra = 0.0
        if extra_annual > 0 and m % 12 == 0 and balance > 0:
            extra = min(balance, extra_annual)
            balance -= extra
        pmi_m = pmi if begin > home_price * 0.8 else 0.0
        y, mo = start_year, start_month + (m - 1)
        y += (mo - 1) // 12
        mo = (mo - 1) % 12 + 1
        monthly_f.append({"n": m, "dateISO": f"{y:04d}-{mo:02d}-01",
                          "payment": scheduled, "principal": principal_part,
                          "interest": interest, "extra": extra,
                          "pmi": pmi_m, "escrow": escrow, "balance": balance})
    payoff_months = m
    py, pm = start_year, start_month + payoff_months
    py += (pm - 1) // 12
    pm = (pm - 1) % 12 + 1
    names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
             "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    tot_pi_f = sum(r["payment"] for r in monthly_f)
    tot_int_f = sum(r["interest"] for r in monthly_f)
    tot_prin_f = sum(r["principal"] + r["extra"] for r in monthly_f)
    tot_housing_f = sum(r["pmi"] + r["escrow"] for r in monthly_f)
    tot_paid_f = tot_pi_f + sum(r["extra"] for r in monthly_f) + tot_housing_f
    # cent-rounded rows (independent rounding at the output boundary)
    monthly_c = [{**r,
                  "paymentCents": rhu_cents(r["payment"]),
                  "principalCents": rhu_cents(r["principal"]),
                  "interestCents": rhu_cents(r["interest"]),
                  "extraCents": rhu_cents(r["extra"]),
                  "pmiCents": rhu_cents(r["pmi"]),
                  "escrowCents": rhu_cents(r["escrow"]),
                  "balanceCents": rhu_cents(r["balance"])}
                 for r in monthly_f]
    return {
        "monthlyPaymentCents": monthly_payment_cents(principal_cents, initial_rate, months),
        "escrowMonthlyCents": rhu_cents(escrow),
        "payoffMonths": payoff_months,
        "payoffDateISO": f"{py:04d}-{pm:02d}-01",
        "payoffDateLabel": f"{names[pm-1]} {py}",
        # top-level totals: round(float total) — these are the §1.5 goldens
        "totalPICents": rhu_cents(tot_pi_f),
        "totalInterestCents": rhu_cents(tot_int_f),
        "totalPrincipalCents": rhu_cents(tot_prin_f),
        "totalHousingCents": rhu_cents(tot_housing_f),
        "totalPaidCents": rhu_cents(tot_paid_f),
        # seams: sum of independently-rounded rows vs round(float total)
        "seam_pi_cents": sum(r["paymentCents"] for r in monthly_c) - rhu_cents(tot_pi_f),
        "seam_int_cents": sum(r["interestCents"] for r in monthly_c) - rhu_cents(tot_int_f),
        "seam_prin_cents": sum(r["principalCents"] + r["extraCents"] for r in monthly_c) - rhu_cents(tot_prin_f),
        "monthly": monthly_c,
        "monthly_f": monthly_f,
    }


def fmt(cents: int) -> str:
    return f"${cents / 100:,.2f}"


def show(name, s):
    print(f"--- {name} ---")
    print(f"  monthly P&I      : {fmt(s['monthlyPaymentCents'])}")
    print(f"  escrow / mo      : {fmt(s['escrowMonthlyCents'])}")
    print(f"  payoff           : {s['payoffMonths']} mo, {s['payoffDateLabel']} ({s['payoffDateISO']})")
    print(f"  total P&I paid   : {fmt(s['totalPICents'])}")
    print(f"  total interest   : {fmt(s['totalInterestCents'])}")
    print(f"  total principal  : {fmt(s['totalPrincipalCents'])}")
    print(f"  total housing    : {fmt(s['totalHousingCents'])}")
    print(f"  total paid       : {fmt(s['totalPaidCents'])}")
    print(f"  seams (row sum - total): P&I {s['seam_pi_cents']}c, interest {s['seam_int_cents']}c, principal {s['seam_prin_cents']}c")
    print(f"  final balance    : {s['monthly'][-1]['balanceCents']} cents; rows {len(s['monthly'])}")


if __name__ == "__main__":
    a = build_schedule(34_000_000, 6.625, 30, 510_000, 180_000, 0, 42_500_000, 0)
    show("(a) defaults 30yr", a)
    r = a["monthly"]
    for n in (1, 12, 60, 120, 360):
        row = r[n - 1]
        print(f"  month {n}: {row['dateISO']} pay {row['paymentCents']} prin {row['principalCents']} "
              f"int {row['interestCents']} extra {row['extraCents']} bal {row['balanceCents']}")
    print(f"  max |pay-(prin+int)| per row: {max(abs(x['paymentCents'] - x['principalCents'] - x['interestCents']) for x in r)}c")
    print(f"  year1: prin {sum(x['principalCents'] for x in r[:12])} int {sum(x['interestCents'] for x in r[:12])}")
    b = build_schedule(34_000_000, 6.625, 15, 510_000, 180_000, 0, 42_500_000, 0)
    show("(b) 15yr", b)
    c = build_schedule(38_250_000, 6.625, 30, 510_000, 180_000, 11_200, 42_500_000, 0)
    show("(c) 10% down + PMI $112", c)
    print(f"  PMI months: {sum(1 for x in c['monthly'] if x['pmiCents'] > 0)}, total PMI {fmt(sum(x['pmiCents'] for x in c['monthly']))}")
    d = build_schedule(34_000_000, 6.625, 30, 510_000, 180_000, 0, 42_500_000, 100_000)
    show("(d) extra $1,000/yr", d)
    print(f"  interest saved: {fmt(a['totalInterestCents'] - d['totalInterestCents'])}; extra total {fmt(sum(x['extraCents'] for x in d['monthly']))}")
    arm = {"initial_rate_pct": 5.875, "fixed_years": 5,
           "adjust_every_months": 12, "change_pp": 0.25, "lifetime_cap_pct": 11.875}
    e = build_schedule(34_000_000, 5.875, 30, 510_000, 180_000, 0, 42_500_000, 0, arm=arm)
    show("(e) ARM", e)
    for n in (1, 60, 61, 72, 73, 336, 337, 360):
        print(f"  month {n}: pay {e['monthly'][n-1]['paymentCents']} bal {e['monthly'][n-1]['balanceCents']}")
    f0 = build_schedule(42_500_000, 6.625, 30, 510_000, 180_000, 0, 42_500_000, 0)
    show("(f1) $0 down", f0)
    fz = build_schedule(34_000_000, 0, 30, 510_000, 180_000, 0, 42_500_000, 0)
    show("(f2) 0% rate", fz)
    print(f"  final payment: {fz['monthly'][-1]['paymentCents']} cents")
    ft = build_schedule(100_000, 6.625, 30, 0, 0, 0, 100_000, 0)
    show("(f3) tiny loan $1,000", ft)
    fh = build_schedule(500_000_000, 6.625, 30, 0, 0, 0, 500_000_000, 0)
    show("(f4) huge loan $5,000,000", fh)
    print("--- payment-only ---")
    for p, rr, n in [(34_000_000, 6.625, 360), (34_000_000, 6.625, 180),
                     (38_250_000, 6.625, 360), (34_000_000, 0, 360),
                     (100_000, 6.625, 360), (500_000_000, 6.625, 360),
                     (34_000_000, 5.875, 360)]:
        print(f"  P={fmt(p)} r={rr}% n={n} -> {fmt(monthly_payment_cents(p, rr, n))}")
    # refinance / affordability / payoff-target goldens (integer-cent formulas)
    print("--- refinance golden ---")
    cur_pay, rem = 217_706, 360
    new_pay = monthly_payment_cents(34_000_000, 5.5, 360)
    print(f"  new payment {fmt(new_pay)} savings {fmt(cur_pay - new_pay)}")
    print(f"  total int remain {fmt(cur_pay * rem - 34_000_000)} new {fmt(new_pay * 360 - 34_000_000)}")
    print(f"  interest saved {fmt((cur_pay * rem - 34_000_000) - (new_pay * 360 - 34_000_000))}")
    print(f"  break-even {math.ceil(500_000 / (cur_pay - new_pay))} mo; total costs {fmt(new_pay * 360 - 34_000_000 + 500_000)}")
    print("--- affordability golden ---")
    gross_mo = 10_700_000 / 12
    front = rhu_cents(min(gross_mo * 0.28, gross_mo * 0.36 - 53_700) / 100)
    print(f"  max housing {fmt(front)}")
    print("--- payoff-target golden ---")
    _r = 6.625 / 1200.0
    exact_tgt = 340_000.0 * _r / (1.0 - (1.0 + _r) ** (-240)) * 100
    tgt = monthly_payment_cents(34_000_000, 6.625, 240)
    print(f"  target payment {fmt(tgt)} (exact {exact_tgt:.2f}c)")
    print(f"  extra/mo (ceil of exact diff) {fmt(math.ceil(exact_tgt - 217_706))}")
    print("--- equity golden (3% appreciation) ---")
    for k, bal_c in ((1, rhu_cents(a["monthly_f"][12]["balance"])),
                     (5, rhu_cents(a["monthly_f"][60]["balance"])),
                     (10, rhu_cents(a["monthly_f"][120]["balance"])),
                     (30, 0)):
        hv = rhu_cents(425_000 * (1.03 ** k))
        print(f"  k={k}: value {fmt(hv)} balance {fmt(bal_c)} equity {fmt(hv - bal_c)} "
              f"principal reduction {fmt(34_000_000 - bal_c)} appreciation {fmt(hv - 42_500_000)}")
