"""Builds downloads/foreign-shares-fastds-checker.xlsx, the Excel version of the share checks in fastds/.

The rules, limits, rates, examples and text come from data/*.js, and the formulas follow the same decision order as
classifyAsset, classifyIncome and incomeGap in assets/js/fastds-logic.js. Change both together: tests/workbook.test.js
compares the saved results of the example rows with the page's own logic.

This repository is public. The workbook must contain only the made-up examples from data/shares-2026.js.

Requires: Node, pip install openpyxl, and LibreOffice (soffice), which works out the formulas once so that phones and file
previews show numbers. Run: python3 scripts/build_shares_workbook.py
"""
import json
import shutil
import subprocess
import tempfile
from datetime import date
from pathlib import Path

from openpyxl import Workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "downloads" / "foreign-shares-fastds-checker.xlsx"


def read_data():
    """The data files are classic browser scripts, so let Node run them and hand back the values."""
    files = [str(ROOT / "data" / f) for f in ("shares-2026.js", "sources.js", "fastds-2026.js")]
    code = ("global.window = global; process.argv.slice(1).forEach(f => require(f));"
            "console.log(JSON.stringify([window.SHARE_CHECKER, window.TAX_SOURCES, window.FASTDS_RULES]))")
    out = subprocess.run(["node", "-e", code, *files], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


SHARES, source_list, RULES = read_data()
SOURCES = {s["id"]: s for s in source_list}
EX = SHARES["examples"]

# Choices, keyed as in fastds-logic.js.
TYPES = {"rsu": "RSU vest", "espp": "ESPP purchase", "reinvested": "Reinvested dividends", "shares": "Other listed shares"}
STATUS = {"held": "Still held", "soldAfter": "Sold after 31 Mar 2026", "soldBefore": "Sold before 31 Mar 2026"}
FUNDING = {"taxed": "Already taxed in India", "nonresident": "Earned while non-resident", "untaxed": "Never taxed in India", "mixed": "Partly untaxed, or not sure"}
FA = {"all": "Yes, every year", "some": "Only some years", "none": "Never", "notsure": "Not sure"}
YESNO = {"yes": "Yes", "no": "No"}
INCOME = {"dividend": "Dividend", "interest": "Interest", "capgain": "Gain on sale", "perquisite": "Untaxed share benefit (salary)", "other": "Other foreign income"}
YEARS = {y: y for y in ["2025-26", "2024-25", "2023-24", "2022-23", "earlier"]}
OFFERED = {"no": "No", "part": "Only part, or after foreign tax", "full": "Yes, full amount"}
FORM67 = {"yes": "Yes", "no": "No", "na": "No foreign tax"}
BASIS = {"valuation": "31 March 2026 rate", "own": "Rate on each row"}
CURRENCIES = {k: k for k in RULES["currencies"]}

FONT = "Arial"
INK, GREEN = "1F2937", "0B6E4F"
fill = lambda c: PatternFill("solid", fgColor=c)
HEAD, INPUT, CALC, WARN = fill(GREEN), fill("FFF7D6"), fill("E7F3EE"), fill("FDE8D7")
line = Side(style="thin", color="D5D9DE")
BOX = Border(left=line, right=line, top=line, bottom=line)
TOP = Alignment(wrap_text=True, vertical="top")
# Indian digit grouping: 1,00,000 and 1,00,00,000.
RUPEES = '[>=10000000]"₹"##\\,##\\,##\\,##0;[>=100000]"₹"##\\,##\\,##0;"₹"##,##0'
LAST = 64          # last input row of both registers
FIRST = 5

wb = Workbook()


def put(ws, ref, value, bold=False, colour=INK, size=10, paint=None, fmt=None, border=True):
    c = ws[ref]
    c.value = value
    c.font = Font(name=FONT, size=size, bold=bold, color=colour)
    c.alignment = TOP
    if paint:
        c.fill = paint
    if fmt:
        c.number_format = fmt
    if border:
        c.border = BOX
    return c


def sheet(name, heading, sub, widths, tab=GREEN):
    ws = wb.create_sheet(name)
    ws.sheet_view.showGridLines = False
    ws.sheet_properties.tabColor = tab
    put(ws, "A1", heading, bold=True, colour=GREEN, size=14, border=False).alignment = Alignment(vertical="center")
    put(ws, "A2", sub, colour="5B6370", size=9, border=False).alignment = Alignment(vertical="center")
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.page_setup.orientation = "landscape"
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    return ws


def header(ws, row, names, height=45):
    for i, n in enumerate(names, 1):
        c = put(ws, f"{get_column_letter(i)}{row}", n, bold=True, colour="FFFFFF", paint=HEAD)
        c.alignment = Alignment(wrap_text=True, vertical="center")
    ws.row_dimensions[row].height = height
    ws.print_title_rows = f"{row}:{row}"


def rows(ws, start, data, widths):
    """Text table. Row heights are set because LibreOffice and Excel do not always fit wrapped text."""
    for r, values in enumerate(data, start):
        for i, v in enumerate(values, 1):
            put(ws, f"{get_column_letter(i)}{r}", v)
        lines = max(sum(-(-max(len(part), 1) // max(int(w * 1.05), 1)) for part in str(v or "").split("\n")) for v, w in zip(values, widths))
        ws.row_dimensions[r].height = 13.5 * lines + 4
    return start + len(data)


def cite(refs):
    """'id:Q1,Q2 id2' -> readable names with pinpoints, marking sources nobody has confirmed."""
    if not refs:
        return "No source found"
    out = []
    for ref in refs.split():
        key, _, pin = ref.partition(":")
        s = SOURCES[key]
        out.append((s["short"] + " " + pin.replace("_", " ").replace(",", ", ")).strip() + ("" if s["verified"] else " (unverified)"))
    return "; ".join(out)


# ---------- Lists (dropdown choices; formulas point here instead of repeating the wording) ----------
LISTS = [("Type of lot", TYPES), ("Status", STATUS), ("Bought with money that was", FUNDING), ("In Schedule FA?", FA), ("Yes or no", YESNO),
         ("Type of income", INCOME), ("Financial year", YEARS), ("Shown in return?", OFFERED), ("Form 67", FORM67), ("Income rate", BASIS), ("Currency", CURRENCIES)]
CELL, RANGE = {}, {}
for col, (title, options) in enumerate(LISTS, 1):
    letter = get_column_letter(col)
    for r, key in enumerate(options, 5):
        CELL[(title, key)] = f"Lists!${letter}${r}"
    RANGE[title] = f"Lists!${letter}$5:${letter}${4 + len(options)}"


def choice(title, key):
    return CELL[(title, key)]


def dropdown(ws, title, cells):
    dv = DataValidation(type="list", formula1=RANGE[title], allow_blank=True)
    dv.error, dv.errorTitle, dv.showErrorMessage = "Pick a choice from the list.", "Not in the list", True
    ws.add_data_validation(dv)
    dv.add(cells)


# ---------- Read Me ----------
w = [24, 112]
ws = sheet("Read Me", "Foreign shares and FAST-DS 2026: Excel checker", "Generic tool with made-up examples. Not tax advice: confirm with a chartered accountant before you file.", w)
wb.remove(wb["Sheet"])
rows(ws, 4, [
    ("What this does", "For RSU, ESPP and other listed foreign shares: works out, lot by lot, whether you need nothing, a revised return or the scheme, and what the scheme would cost."),
    ("Last date", "Form 1 must be filed by 31 December 2026. Values are taken as on 31 March 2026."),
    ("Step 1: Share price", "Choose the currency and enter the highest and lowest price on 31 March 2026."),
    ("Step 2: Lots", "One row for each vest or purchase. If you sold part of a lot, use two rows: the shares you kept and the shares you sold."),
    ("Step 3: Income", "One row for each year and type of foreign income, such as dividends, with what your return showed."),
    ("Step 4: Summary", "The amounts, the Form 1 options to tick, and what to fix outside the scheme."),
    ("The examples", "Rows named EX and IX are invented, and they count in the Summary so you can see how it works. Before you enter your own shares, clear the yellow cells of those rows or set Include to No."),
    ("Colours", "Yellow cells are for you to fill in. Green cells are formulas: do not type in them."),
    ("What it does not cover", "Bank accounts, property, cash in a share plan, unlisted shares and other assets. The web tool covers those, reads your past ITR files and explains each rule."),
    ("Web tool", "https://apjha.github.io/ind-IT-fastds/fastds/"),
    ("Privacy", "This file has no macros and no links to outside data. Once you add your own figures, keep your copy private."),
], w)
for r in range(4, 15):
    ws[f"A{r}"].font = Font(name=FONT, size=10, bold=True, color=INK)
ws["B13"].hyperlink = ws["B13"].value

# ---------- Share price ----------
w = [58, 22, 84]
P = sheet("Share price", "Step 1: share price and scheme limits", "Use one copy of this file for each currency or company.", w)
header(P, 4, ["What", "Value", "Note"], 24)
price = EX["price"]
params = [
    ("Company (your own label)", EX["company"], "Invented name.", "in", None),
    ("Price currency", price["currency"], "The currency the exchange quotes.", "in", None),
    ("Highest price on 31 March 2026", price["high"], "If there was no trading that day, use the last trading day before it. " + cite("notification-114-2026:Rule_3(1) fastds-faq-cbdt:Q24,Q25"), "in", "#,##0.00##"),
    ("Lowest price on 31 March 2026", price["low"], "Same day as the highest price.", "in", "#,##0.00##"),
    ("Average price", '=IF(OR(B7="",B8=""),0,(B7+B8)/2)', "", "calc", "#,##0.00##"),
    ("Your own rupee rate for one unit (optional)", None, "Leave blank to use the rate in the table below. Needed if you choose OTHER.", "in", "0.0000####"),
    ("Rupee rate used", f'=IF(N(B10)>0,B10,N(VLOOKUP(B6,$A$22:$B${21 + len(RULES["currencies"])},2,FALSE)))', "RBI reference rate of 30 March 2026, because none was published on 31 March. " + cite("fastds-faq-supplementary:Q55 rbi-reference-rates"), "calc", "0.0000####"),
    ("Convert unreported income at", BASIS["valuation"], "No clear rule was found. Ask your CA and use one method for every row.", "in", None),
    ("Category A rate", RULES["categoryA"]["effectiveRate"], "30% tax plus an equal additional amount. " + cite("fastds-faq-cbdt:Q17"), "fixed", "0%"),
    ("Category A limit", RULES["categoryA"]["limitInr"], "Income and assets together. " + cite("fastds-faq-cbdt:Q15"), "fixed", RUPEES),
    ("Category B fee", RULES["categoryB"]["flatFeeInr"], "Once, for all assets and all years. " + cite("fastds-faq-supplementary:Q82,Q83"), "fixed", RUPEES),
    ("Category B limit", RULES["categoryB"]["limitInr"], cite("fastds-faq-cbdt:Q16"), "fixed", RUPEES),
    ("₹20 lakh relief limit", RULES["smallMovableAssetsInr"], "Whether this covers shares is not settled. " + cite("bma-section-43 fastds-faq-supplementary:Q67 fastds-helpdesk-20-lakh"), "fixed", RUPEES),
]
rows(P, 5, [(a, None, c) for a, _, c, _, _ in params], w)
for r, (_, value, _, kind, fmt) in enumerate(params, 5):
    put(P, f"B{r}", value, paint={"in": INPUT, "calc": CALC, "fixed": None}[kind], fmt=fmt)
dropdown(P, "Currency", "B6")
dropdown(P, "Income rate", "B12")
AVG, RATE, BASIS_CELL = "'Share price'!$B$9", "'Share price'!$B$11", "'Share price'!$B$12"
RATE_A, LIMIT_A, FEE_B, LIMIT_B, SMALL = (f"'Share price'!$B${r}" for r in range(13, 18))
put(P, "A20", "Rupee rates for 31 March 2026", bold=True, border=False)
header(P, 21, ["Currency", "Rupees for one unit", "As published"], 24)
for r, (code, c) in enumerate(RULES["currencies"].items(), 22):
    put(P, f"A{r}", code)
    put(P, f"B{r}", c["rate"], fmt="0.0000####")
    put(P, f"C{r}", c["label"] + (": " + c["published"] if c["published"] else ". Enter your own rate above."))

# ---------- Lots ----------
L = sheet("Lots", "Step 2: your shares, one row for each vest or purchase", "Prices and costs per share are in the currency chosen in Share price. EX rows are made-up examples.",
          [30, 9, 20, 13, 10, 11, 11, 13, 20, 13, 11, 22, 16, 15, 14, 14, 14, 14, 14, 10, 9, 52, 52])
header(L, 4, ["Label", "Include?", "Type", "Date acquired", "Shares", "Cost per share", "₹ for one unit that day", "Cost in ₹, if you know it", "Status on 31 Mar 2026",
              "Date sold", "Sale price per share", "Bought with money that was", "In Schedule FA of past returns?", "Is AY 2026-27 the only return it is missing from? (blank = work it out)",
              "Your own value in ₹ (optional)", "Cost (₹)", "Market or sale value (₹)", "Higher of the two (₹)", "Value used (₹)", "Route", "Form 1 option", "What it means", "Note"], 78)
YES, NO = choice("Yes or no", "yes"), choice("Yes or no", "no")


def lot_row(r, x):
    x = x or {}
    day = lambda k: date.fromisoformat(x[k]) if x.get(k) else None
    inputs = [x.get("label"), "Yes" if x else None, TYPES.get(x.get("type")), day("acquired"), x.get("qty"), x.get("costPerShare"), x.get("costRate"), x.get("costInr"),
              STATUS.get(x.get("status")), day("sold"), x.get("salePerShare"), FUNDING.get(x.get("funding")), FA.get(x.get("inScheduleFA")), YESNO.get(x.get("onlyLatestReturn")), None]
    formats = {4: "dd-mmm-yyyy", 10: "dd-mmm-yyyy", 5: "#,##0.####", 6: "#,##0.00##", 7: "0.00##", 8: RUPEES, 11: "#,##0.00##", 15: RUPEES}
    for i, v in enumerate(inputs, 1):
        put(L, f"{get_column_letter(i)}{r}", v, paint=INPUT, fmt=formats.get(i))
    sold = choice("Status", "soldBefore")
    route = (f'=IF(B{r}<>{YES},"",IF(OR(L{r}="",M{r}=""),"?",'
             f'IF(OR(L{r}={choice("Bought with money that was", "untaxed")},L{r}={choice("Bought with money that was", "mixed")}),"A",'
             f'IF(M{r}={choice("In Schedule FA?", "all")},"None",'
             f'IF(AND(D{r}<>"",YEAR(D{r})>=2026),"None",'
             f'IF(OR(N{r}={YES},AND(N{r}="",YEAR(D{r})=2025)),"Revise","B"))))))')
    meaning = (f'=IF(T{r}="","",IF(T{r}="?","Answer columns L and M.",IF(T{r}="A","Category A: bought with untaxed money. 60% of the value.",'
               f'IF(T{r}="B","Category B: missing from Schedule FA. Covered by the one ₹1 lakh fee.",'
               f'IF(T{r}="Revise","Revise the AY 2026-27 return by 31 Mar 2027 and add it to Schedule FA.",'
               f'IF(M{r}={choice("In Schedule FA?", "all")},"Nothing to declare: already reported every year.","Nothing missing yet: first due in the AY 2027-28 return."))))))')
    calc = [f"=IF(N(H{r})>0,H{r},N(E{r})*N(F{r})*N(G{r}))",
            f"=N(E{r})*IF(I{r}={sold},N(K{r}),{AVG})*{RATE}",
            f"=MAX(P{r},Q{r})",
            f'=IF(O{r}<>"",O{r},R{r})',
            route,
            f'=IF(T{r}="A",1,IF(T{r}="B",IF(L{r}={choice("Bought with money that was", "nonresident")},3,4),""))',
            meaning]
    for i, v in enumerate(calc, 16):
        put(L, f"{get_column_letter(i)}{r}", v, paint=CALC, fmt=RUPEES if i < 20 else None)
    put(L, f"W{r}", x.get("note"), paint=INPUT)


for r in range(FIRST, LAST + 1):
    n = r - FIRST
    lot_row(r, EX["lots"][n] if n < len(EX["lots"]) else None)
    if n < len(EX["lots"]):
        L.row_dimensions[r].height = 31
for title, col in [("Yes or no", "B"), ("Type of lot", "C"), ("Status", "I"), ("Bought with money that was", "L"), ("In Schedule FA?", "M"), ("Yes or no", "N")]:
    dropdown(L, title, f"{col}{FIRST}:{col}{LAST}")
L.freeze_panes = "B5"

# ---------- Unreported income ----------
I = sheet("Income", "Step 3: foreign income and what your return showed", "Amounts before foreign tax, in the currency chosen in Share price. IX rows are made-up examples.",
          [12, 9, 24, 11, 13, 13, 22, 14, 15, 12, 14, 14, 14, 15, 10, 9, 56, 40, 46])
header(I, 4, ["Label", "Include?", "Type", "Financial year", "Amount before foreign tax", "₹ for one unit, as in your return", "Shown in your return?", "Amount shown (₹), if only part",
              "Used to buy shares listed in Lots (₹)", "Tax withheld abroad", "Form 67 filed for that tax?", "Amount before foreign tax (₹)", "Not reported (₹)",
              "Value for the scheme (₹)", "Route", "Form 1 option", "What it means", "Foreign tax credit", "Note"], 65)


def income_row(r, x):
    x = x or {}
    inputs = [x.get("label"), "Yes" if x else None, INCOME.get(x.get("type")), x.get("fy"), x.get("amountFx"), x.get("rate"), OFFERED.get(x.get("offered")),
              x.get("offeredInr"), x.get("investedInr"), x.get("withheld"), FORM67.get(x.get("form67"))]
    formats = {5: "#,##0.00", 6: "0.00##", 8: RUPEES, 9: RUPEES, 10: "#,##0.00"}
    for i, v in enumerate(inputs, 1):
        put(I, f"{get_column_letter(i)}{r}", v, paint=INPUT, fmt=formats.get(i))
    full, part = choice("Shown in return?", "full"), choice("Shown in return?", "part")
    own = f"IF(N(F{r})>0,F{r},{RATE})"
    gap = f"L{r}-IF(G{r}={full},L{r},IF(G{r}={part},N(H{r}),0))-N(I{r})"
    calc = [f"=N(E{r})*{own}",
            f"=IF({gap}<0.5,0,{gap})",
            f"=IF({own}=0,0,M{r}/{own}*IF(OR({BASIS_CELL}={choice('Income rate', 'own')},{RATE}=0),{own},{RATE}))",
            f'=IF(B{r}<>{YES},"",IF(OR(C{r}="",D{r}=""),"?",IF(M{r}=0,"None",IF(D{r}={choice("Financial year", "2025-26")},"Revise",'
            f'IF(C{r}={choice("Type of income", "perquisite")},"CA","A")))))',
            f'=IF(O{r}="A",2,"")',
            f'=IF(O{r}="","",IF(O{r}="?","Choose the type and the financial year.",IF(O{r}="A","Category A: 60% of the value. Ask a CA if an updated return (ITR-U) costs less.",'
            f'IF(O{r}="Revise","Revise the AY 2026-27 return by 31 Mar 2027 and pay normal tax. Not in the scheme amount.",'
            f'IF(O{r}="CA","May be Indian salary, not foreign income. Take it to a CA. Not in the scheme amount.",'
            f'IF(AND(N(I{r})>0,G{r}<>{full}),"Nothing left here: counted through the shares it bought.","Nothing missing."))))))',
            f'=IF(AND(B{r}={YES},N(J{r})>0,K{r}={choice("Form 67", "no")}),"Form 67 not filed: credit for this tax is at risk.","")']
    for i, v in enumerate(calc, 12):
        put(I, f"{get_column_letter(i)}{r}", v, paint=CALC, fmt=RUPEES if i < 15 else None)
    put(I, f"S{r}", x.get("note"), paint=INPUT)


for r in range(FIRST, LAST + 1):
    n = r - FIRST
    income_row(r, EX["incomes"][n] if n < len(EX["incomes"]) else None)
    if n < len(EX["incomes"]):
        I.row_dimensions[r].height = 31
for title, col in [("Yes or no", "B"), ("Type of income", "C"), ("Financial year", "D"), ("Shown in return?", "G"), ("Form 67", "K")]:
    dropdown(I, title, f"{col}{FIRST}:{col}{LAST}")
I.freeze_panes = "B5"
for sh, col in ((L, "T"), (I, "O")):
    area = f"{col}{FIRST}:{col}{LAST}"
    for text, colour in (("A", "F8C9B8"), ("B", "CFE3F7"), ("Revise", "FBE7A8"), ("CA", "FBE7A8"), ("?", "FDE8D7")):
        sh.conditional_formatting.add(area, FormulaRule(formula=[f'${col}{FIRST}="{text}"'], fill=fill(colour)))

for sh in (L, I):
    sh.sheet_view.showZeros = False   # keeps the unused rows clean

# ---------- Summary ----------
w = [62, 24, 84]
S = sheet("Summary", "Step 4: what you may need to file and pay", "Every figure here is a formula. Orange rows are not settled: get your CA's view in writing.", w)
header(S, 4, ["What", "Result", "How it is worked out"], 24)
rng = lambda sh, col: f"{sh}!${col}${FIRST}:${col}${LAST}"
summary = [
    ("Shares bought with untaxed money", f'=SUMIFS({rng("Lots", "S")},{rng("Lots", "T")},"A")', "Lots with route A.", "money"),
    ("Unreported foreign income", f'=SUMIFS({rng("Income", "N")},{rng("Income", "O")},"A")', "Income rows with route A.", "money"),
    ("Category A total", "=B5+B6", "Must be ₹1 crore or less.", "money"),
    ("Category A within the limit?", f'=IF(B7=0,"Nothing in Category A",IF(B7<={LIMIT_A},"Yes","No: the scheme is not available for these"))', cite("fastds-faq-cbdt:Q15"), "text"),
    ("Category A payment", f"=IF(B7<={LIMIT_A},B7*{RATE_A},0)", "60% of the total.", "money"),
    ("Category B total", f'=SUMIFS({rng("Lots", "S")},{rng("Lots", "T")},"B")', "Lots with route B. Must be ₹5 crore or less.", "money"),
    ("Category B within the limit?", f'=IF(COUNTIF({rng("Lots", "T")},"B")=0,"Nothing in Category B",IF(B10<={LIMIT_B},"Yes","No: the scheme is not available for these"))', cite("fastds-faq-cbdt:Q16"), "text"),
    ("Category B fee", f'=IF(AND(COUNTIF({rng("Lots", "T")},"B")>0,B10<={LIMIT_B}),{FEE_B},0)', "₹1 lakh once, whatever the number of lots or years.", "money"),
    ("Estimated amount under FAST-DS", "=B9+B12", "Category A payment plus the Category B fee.", "total"),
    ("Category B fee if the ₹20 lakh relief covers shares", f"=IF(B10<={SMALL},0,B12)", "UNVERIFIED. CBDT has confirmed the relief only for bank accounts, and it is reported to be tested for each year, not only on 31 March 2026.", "warn"),
    ("Estimated amount if that relief applies", "=B9+B14", "UNVERIFIED. Do not rely on this without your CA's written view.", "warn"),
    ("Form 1 Part B: tick these options", f'=IF(B18="No","None",MID(IF(COUNTIF({rng("Lots", "U")},1)>0,", 1","")&IF(COUNTIF({rng("Income", "P")},2)>0,", 2","")&IF(COUNTIF({rng("Lots", "U")},3)>0,", 3","")&IF(COUNTIF({rng("Lots", "U")},4)>0,", 4",""),3,20))', "1 untaxed asset, 2 untaxed income, 3 asset from income earned while non-resident, 4 asset from taxed income.", "text"),
    ("Items to fix with a revised AY 2026-27 return", f'=COUNTIF({rng("Lots", "T")},"Revise")+COUNTIF({rng("Income", "O")},"Revise")', "By 31 March 2027. After 31 December 2026 there is a fee of ₹1,000 or ₹5,000. " + cite("fastds-faq-supplementary:Q68 ita-1961-section-234i"), "text"),
    ("Form 1 needed?", f'=IF(COUNTIF({rng("Lots", "T")},"A")+COUNTIF({rng("Lots", "T")},"B")+COUNTIF({rng("Income", "O")},"A")>0,"Yes, by 31 December 2026","No")', "From what is entered here. Other foreign assets count too.", "text"),
    ("Income rows to take to a CA", f'=COUNTIF({rng("Income", "O")},"CA")', "Share benefits your employer did not tax.", "text"),
    ("Income rows with foreign tax credit at risk", f'=COUNTIF({rng("Income", "R")},"Form 67*")', cite("ita-rule-128:sub-rules_(8)-(9)"), "text"),
    ("Rows still missing an answer", f'=COUNTIF({rng("Lots", "T")},"~?")+COUNTIF({rng("Income", "O")},"~?")', "Rows with ? in the Route column are not counted yet.", "text"),
    ("Price or rate missing?", f'=IF({RATE}=0,"Enter a rupee rate in Share price",IF({AVG}=0,"Enter the prices in Share price","No"))', "Without them, shares are valued at cost.", "text"),
    ("Made-up example rows still counted", f'=COUNTIFS({rng("Lots", "A")},"EX-*",{rng("Lots", "B")},{YES})+COUNTIFS({rng("Income", "A")},"IX-*",{rng("Income", "B")},{YES})', "Clear these rows, or set Include to No, before you rely on the amounts.", "warn"),
]
rows(S, 5, [(a, None, c) for a, _, c, _ in summary], w)
for r, (_, f, _, kind) in enumerate(summary, 5):
    c = put(S, f"B{r}", f, paint=WARN if kind == "warn" else CALC, fmt=RUPEES if kind in ("money", "total") or r in (14, 15) else None, bold=kind == "total")
    c.alignment = Alignment(horizontal="right", vertical="top", wrap_text=True)
    if kind == "warn":
        S[f"A{r}"].fill = S[f"C{r}"].fill = WARN
    if kind == "total":
        S[f"A{r}"].font = Font(name=FONT, size=10, bold=True, color=INK)
S.row_dimensions[8].height = S.row_dimensions[11].height = 31
put(S, "A26", "After you file", bold=True, border=False)
header(S, 27, ["Step", "When", "What happens"], 24)
rows(S, 28, [
    ("Form 1: your declaration", "By 31 December 2026", "Filed on the e-filing portal. You can file again until Form 2 is issued."),
    ("Form 2: the order", "Within one month after the month you filed", "The department states the amount to pay."),
    ("Payment", "Within two months after the month Form 2 arrives", "Up to two more months with 1% interest a month. After that the declaration is void."),
    ("Form 3: your payment details", "After paying", "You report the challan."),
    ("Form 4: the certificate", "Within one month after the month of Form 3", cite("fastds-faq-cbdt:Q41,Q42,Q43,Q44 notification-114-2026:Rule_7")),
], w)

# ---------- Reference sheets ----------
GREY = "9AA3AD"
w = [38, 40, 52, 30, 26, 52]
ws = sheet("Situations", "Common share situations", "For someone resident in India in the year of the vest, purchase or income, unless the row says otherwise.", w, GREY)
header(ws, 4, ["What happened", "What you filed", "What it means", "Route", "You pay", "Source"], 24)
rows(ws, 5, [(s["event"], s["filed"], s["outcome"], s["route"], s["pay"], cite(s["sources"])) for s in SHARES["situations"]], w)
ws.freeze_panes = "A5"

w = [28, 100, 60]
ws = sheet("Key rules", "Key rules", "Sources marked (unverified) have not been confirmed from an official publication.", w, GREY)
header(ws, 4, ["Topic", "Rule", "Source"], 24)
end = rows(ws, 5, [(x["topic"], x["rule"], cite(x["sources"])) for x in SHARES["rules"]], w)
put(ws, f"A{end + 1}", "Questions to take to your CA", bold=True, border=False)
rows(ws, end + 2, [(f"{i}.", q, "") for i, q in enumerate(SHARES["questions"], 1)], w)

w = [48, 84, 52]
ws = sheet("Where to find figures", "Where to find each figure", "Broker and share plan websites use different names for the same report.", w, GREY)
header(ws, 4, ["What you need", "Where to find it", "Where it goes"], 24)
rows(ws, 5, [(x["need"], x["where"], x["use"]) for x in SHARES["figures"]], w)

w = [70, 36, 14, 90]
ws = sheet("Sources", "Sources", "Links open in your browser.", w, GREY)
header(ws, 4, ["Source", "Publisher", "Checked", "Link"], 24)
used = [s for s in SOURCES.values() if s["id"] not in ("finance-act-2026-ch4", "efiling-portal", "itr2-validation-rules-2026-27", "ais-foreign-assets", "bma-20-lakh-start-date", "bma-section-42")]
rows(ws, 5, [(s["title"], s["publisher"], s.get("checkedOn") if s["verified"] else "unverified", s["url"]) for s in used], w)
for r in range(5, 5 + len(used)):
    ws[f"D{r}"].hyperlink = ws[f"D{r}"].value

ws = sheet("Lists", "Choices used by the dropdowns", "Do not change this sheet: the formulas read it.", [28] * len(LISTS), GREY)
header(ws, 4, [t for t, _ in LISTS], 24)
for col, (_, options) in enumerate(LISTS, 1):
    for r, label in enumerate(options.values(), 5):
        put(ws, f"{get_column_letter(col)}{r}", label)

wb.properties.creator = "ind-IT-fastds"
wb.properties.title = "Foreign shares and FAST-DS 2026 checker"

# LibreOffice opens the file, works out every formula and saves it with the results.
with tempfile.TemporaryDirectory() as tmp:
    raw = Path(tmp) / "raw" / OUT.name
    raw.parent.mkdir()
    wb.save(raw)
    subprocess.run(["soffice", f"-env:UserInstallation=file://{tmp}/profile", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML",
                    "--outdir", tmp, str(raw)], check=True, capture_output=True)
    OUT.parent.mkdir(exist_ok=True)
    shutil.copy(Path(tmp) / OUT.name, OUT)
print("Saved", OUT.relative_to(ROOT))
