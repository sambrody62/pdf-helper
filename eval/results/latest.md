# AI fill eval: 2026-12-11T18:47:12.002Z

Budget $1.00, spent $0.2248. Accuracy = correct / boxes where the key has a value. Invented = filled a box the key says stays blank (worse than missing). Fair = the same score leaving out boxes whose app label is wrong, missing or spurious (key entries marked labelBug): roughly what the model would get once the app's labels are fixed.

## Totals

| Variant | Forms | Accuracy | Wrong | Missed | Invented | Fair accuracy | Fair invented | Total cost | Cost per form | Avg seconds |
|---|---|---|---|---|---|---|---|---|---|---|
| haiku | 9 | 94% | 0 | 14 | 4 | 94% | 4 | $0.0149 | $0.0017 | 10.5 |
| sonnet | 9 | 98% | 0 | 4 | 3 | 98% | 3 | $0.2099 | $0.0233 | 8.0 |

## Per case

| Case | Variant | Accuracy | Correct/keyed | Wrong | Missed | Invented | OK blank | Fair accuracy | Cost | Seconds | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ca-fl150-income-expense | haiku | 94% | 76/81 | 0 | 5 | 1 | 167 | 94% | $0.0038 | 22.1 |  |
| ca-mc040-change-address | haiku | 100% | 23/23 | 0 | 0 | 0 | 40 | 100% | $0.0015 | 9.3 |  |
| intake-mayo-registration | haiku | 100% | 32/32 | 0 | 0 | 0 | 37 | 100% | $0.0019 | 14.4 |  |
| irs-w4-married | haiku | 100% | 9/9 | 0 | 0 | 1 | 40 | 100% | $0.0016 | 12.3 |  |
| irs-w9-llc | haiku | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0007 | 5.2 |  |
| rental-modoc-ha | haiku | 83% | 39/47 | 0 | 8 | 0 | 242 | 83% | $0.0031 | 14.2 |  |
| smoke | haiku | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0002 | 1.4 |  |
| wi-fa4134v-mediation | haiku | 96% | 23/24 | 0 | 1 | 2 | 10 | 96% | $0.0014 | 10.3 |  |
| wi-fa4135v-abridgement | haiku | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0007 | 5.3 |  |
| ca-fl150-income-expense | sonnet | 100% | 80/80 | 0 | 0 | 1 | 168 | 100% | $0.0596 | 21.9 |  |
| ca-mc040-change-address | sonnet | 100% | 23/23 | 0 | 0 | 0 | 40 | 100% | $0.0247 | 9.6 |  |
| intake-mayo-registration | sonnet | 100% | 32/32 | 0 | 0 | 0 | 37 | 100% | $0.0191 | 4.8 |  |
| irs-w4-married | sonnet | 100% | 9/9 | 0 | 0 | 0 | 41 | 100% | $0.0101 | 2.8 |  |
| irs-w9-llc | sonnet | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0112 | 4.6 |  |
| rental-modoc-ha | sonnet | 96% | 45/47 | 0 | 2 | 0 | 242 | 96% | $0.0537 | 14.0 |  |
| smoke | sonnet | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0031 | 2.0 |  |
| wi-fa4134v-mediation | sonnet | 92% | 22/24 | 0 | 2 | 2 | 10 | 92% | $0.0181 | 8.3 |  |
| wi-fa4135v-abridgement | sonnet | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0103 | 4.3 |  |

## Mistakes

- **ca-fl150-income-expense / haiku**
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField1[0]` key "Golden State Credit Union", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField2[0]` key "Car loan (2019 Honda CR-V)", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText1[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText2[0]` key "6000", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].DateField1[0]` key "11/15/2026", got (blank)
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **irs-w4-married / haiku**
  - invented: `topmostSubform[0].Page3[0].f3_05[0]` key "", got "26"
- **rental-modoc-ha / haiku**
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / haiku**
  - invented: `blank:p0:16@7137,4144,1983,163` key "", got "Ryan Thomas Kowalski"
  - invented: `blank:p0:28@4220,8461,4862,163` key "", got "Divorce"
  - missed: `blank:p1:2@2392,514,1285,132` key "Ryan Thomas Kowalski", got (blank)
- **ca-fl150-income-expense / sonnet**
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **rental-modoc-ha / sonnet**
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet**
  - invented: `blank:p0:4@6044,1275,647,163` key "", got "Dana Marie Kowalski and Ryan Thomas Kowalski"
  - invented: `blank:p0:28@4220,8461,4862,163` key "", got "Divorce"
  - missed: `blank:p1:1@2240,399,1438,132` key "Dana Marie Kowalski", got (blank)
  - missed: `blank:p1:2@2392,514,1285,132` key "Ryan Thomas Kowalski", got (blank)
