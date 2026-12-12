# Holdings file format

The holdings page (`holdings/`) can save and open a small JSON file with a list of holdings. Any tool can produce
one, for example a script that converts a broker's export, or an assistant using a read-only broker connector.
The page never fetches anything; you open the file yourself.

Keep these files private. They hold your positions (no name or PAN, but still personal). This public repository
ignores `*.json` outside `tests/fixtures/` so they are not committed by accident.

```json
{
  "format": "ind-it-holdings",
  "version": 1,
  "source": { "kind": "nsdl-cas", "label": "NSDL CAS", "asOn": "30-Nov-2026" },
  "accounts": [
    { "id": "a1", "name": "Sample Broking Ltd", "depository": "CDSL", "ref": "…5678", "statementValue": 48000 }
  ],
  "holdings": [
    { "accountId": "a1", "isin": "INE000A01011", "name": "Alpha Industries Ltd", "assetClass": "equity",
      "units": 50, "price": 500, "value": 25000, "cost": null, "gain": null, "folio": null }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `source.kind` | `nsdl-cas`, `cdsl-cas`, `cas`, `broker` or `manual` (free text is accepted) |
| `source.label` | Shown on the page. A file with the same label and `asOn` as one already open replaces it, so nothing is counted twice |
| `source.asOn` | Date the values relate to, as printed in the source |
| `accounts[].ref` | Last four characters of the client or folio number, only to tell accounts apart. Never put full account numbers here |
| `accounts[].statementValue` | The account total printed by the source, used to check the rows add up (optional) |
| `holdings[].assetClass` | `equity`, `mutual_fund`, `bond`, `government`, `preference`, `aif` or `other` |
| `units`, `price`, `value` | Quantity, price per unit and market value in rupees, as on `asOn` |
| `cost`, `gain` | Total purchase cost and unrealised gain, if the source gives them (CAS gives them for mutual fund folios) |

## Broker connectors

If you use an assistant with a broker connector (for example a Zerodha Kite or Groww MCP server), use it
**read-only**: ask it for holdings and write them out in this format. Do not let it place, modify or cancel orders.
`source.kind` should be `broker` and `source.label` the broker's name, so the page shows it as a separate source
next to your CAS. If the same demat account appears in both the CAS and a broker file, remove one of them on the
page to avoid counting it twice.
