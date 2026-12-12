# AI fill eval: 2026-12-12T07:00:08.152Z (service prompt with instructions and excerpts rules)

Service prompt after adding the `<instructions>` and `<excerpts>` rules, with no instructions or excerpts sent (checks the new rules do not hurt a plain fill). Budget $0.40 hard cap, spent $0.2483. The run's worst-case budget check skipped irs-w4-married, irs-w9-llc and smoke, so this covers 7 of the 9 cases. Compare with service-2026-12-11.md.

## Totals (7 cases run)

| Variant | Forms | Accuracy | Wrong | Missed | Invented | Total cost |
|---|---|---|---|---|---|---|
| service | 7 | 98% (217/221) | 1 | 3 | 2 | $0.2483 |

Same 7 cases on 2026-12-11 (older keys): 98%, 0 wrong, 5 missed, 1 invented.

## Per case

| Case | Accuracy | Correct/keyed | Wrong | Missed | Invented | Cost | Seconds |
|---|---|---|---|---|---|---|---|
| ca-fl150-income-expense | 99% | 80/81 | 1 | 0 | 1 | $0.0758 | 28.2 |
| rental-modoc-ha | 98% | 46/47 | 0 | 1 | 0 | $0.0721 | 21.7 |
| wi-fa4134v-mediation | 92% | 22/24 | 0 | 2 | 1 | $0.0260 | 12.3 |
| ca-mc040-change-address | 100% | 27/27 | 0 | 0 | 0 | $0.0324 | 12.4 |
| intake-mayo-registration | 100% | 32/32 | 0 | 0 | 0 | $0.0275 | 8.7 |
| wi-fa4135v-abridgement | 100% | 10/10 | 0 | 0 | 0 | $0.0146 | 6.1 |
| irs-w4-married | skipped (budget) | | | | | | |
| irs-w9-llc | skipped (budget) | | | | | | |
| smoke | skipped (budget) | | | | | | |

## Mistakes

- **ca-fl150-income-expense**
  - wrong: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyFor_ft[0]` key "Self-represented", got "Self-represented (Petitioner)"
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **rental-modoc-ha**
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation** (same three as 2026-12-11)
  - invented: `blank:p0:28@4220,8461,4862,163` key "", got "Divorce"
  - missed: `blank:p1:1@2240,399,1438,132` key "Dana Marie Kowalski", got (blank)
  - missed: `blank:p1:2@2392,514,1285,132` key "Ryan Thomas Kowalski", got (blank)
