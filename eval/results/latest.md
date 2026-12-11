# AI fill eval: 2026-12-11T18:06:52.322Z

Budget $1.50, spent $0.6252. Accuracy = correct / boxes where the key has a value. Invented = filled a box the key says stays blank (worse than missing). Fair = the same score leaving out boxes whose app label is wrong, missing or spurious (key entries marked labelBug): roughly what the model would get once the app's labels are fixed.

## Totals

| Variant | Forms | Accuracy | Wrong | Missed | Invented | Fair accuracy | Fair invented | Total cost | Cost per form | Avg seconds |
|---|---|---|---|---|---|---|---|---|---|---|
| haiku | 9 | 94% | 2 | 13 | 10 | 94% | 10 | $0.0164 | $0.0018 | 12.1 |
| sonnet | 9 | 97% | 1 | 5 | 2 | 97% | 2 | $0.2068 | $0.0230 | 8.2 |
| cascade | 9 | 96% | 2 | 7 | 2 | 96% | 2 | $0.2508 | $0.0279 | 21.7 |
| haiku-low | 9 | 91% | 4 | 17 | 11 | 91% | 10 | $0.0130 | $0.0014 | 8.3 |
| sonnet-low | 9 | 95% | 2 | 9 | 3 | 95% | 3 | $0.1547 | $0.0172 | 3.7 |

## Per case

| Case | Variant | Accuracy | Correct/keyed | Wrong | Missed | Invented | OK blank | Fair accuracy | Cost | Seconds | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ca-fl150-income-expense | haiku | 99% | 79/80 | 1 | 0 | 0 | 171 | 99% | $0.0048 | 30.3 |  |
| ca-mc040-change-address | haiku | 96% | 22/23 | 0 | 1 | 1 | 41 | 96% | $0.0015 | 9.7 |  |
| intake-mayo-registration | haiku | 97% | 31/32 | 0 | 1 | 1 | 36 | 97% | $0.0019 | 14.4 |  |
| irs-w4-married | haiku | 100% | 9/9 | 0 | 0 | 1 | 41 | 100% | $0.0016 | 12.1 |  |
| irs-w9-llc | haiku | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0008 | 6.3 |  |
| rental-modoc-ha | haiku | 89% | 42/47 | 1 | 4 | 5 | 239 | 89% | $0.0039 | 20.0 |  |
| smoke | haiku | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0002 | 1.3 |  |
| wi-fa4134v-mediation | haiku | 75% | 18/24 | 0 | 6 | 2 | 10 | 75% | $0.0011 | 8.7 |  |
| wi-fa4135v-abridgement | haiku | 90% | 9/10 | 0 | 1 | 0 | 0 | 90% | $0.0007 | 6.1 |  |
| ca-fl150-income-expense | sonnet | 98% | 78/80 | 1 | 1 | 1 | 170 | 98% | $0.0598 | 21.5 |  |
| ca-mc040-change-address | sonnet | 100% | 23/23 | 0 | 0 | 0 | 42 | 100% | $0.0167 | 4.7 |  |
| intake-mayo-registration | sonnet | 100% | 32/32 | 0 | 0 | 0 | 37 | 100% | $0.0192 | 5.5 |  |
| irs-w4-married | sonnet | 100% | 9/9 | 0 | 0 | 0 | 42 | 100% | $0.0101 | 2.6 |  |
| irs-w9-llc | sonnet | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0103 | 5.6 |  |
| rental-modoc-ha | sonnet | 96% | 45/47 | 0 | 2 | 1 | 243 | 96% | $0.0532 | 14.4 |  |
| smoke | sonnet | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0031 | 2.3 |  |
| wi-fa4134v-mediation | sonnet | 92% | 22/24 | 0 | 2 | 0 | 12 | 92% | $0.0232 | 12.0 |  |
| wi-fa4135v-abridgement | sonnet | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0112 | 5.4 |  |
| ca-fl150-income-expense | cascade | 98% | 78/80 | 1 | 1 | 0 | 171 | 98% | $0.0669 | 52.2 |  |
| ca-mc040-change-address | cascade | 100% | 23/23 | 0 | 0 | 0 | 42 | 100% | $0.0259 | 18.8 |  |
| intake-mayo-registration | cascade | 97% | 31/32 | 0 | 1 | 0 | 37 | 97% | $0.0288 | 23.6 |  |
| irs-w4-married | cascade | 100% | 9/9 | 0 | 0 | 0 | 42 | 100% | $0.0208 | 21.0 |  |
| irs-w9-llc | cascade | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0104 | 9.8 |  |
| rental-modoc-ha | cascade | 91% | 43/47 | 1 | 3 | 2 | 242 | 91% | $0.0585 | 35.2 |  |
| smoke | cascade | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0036 | 2.8 |  |
| wi-fa4134v-mediation | cascade | 92% | 22/24 | 0 | 2 | 0 | 12 | 92% | $0.0243 | 20.5 |  |
| wi-fa4135v-abridgement | cascade | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0116 | 11.6 |  |
| ca-fl150-income-expense | haiku-low | 96% | 77/80 | 1 | 2 | 3 | 168 | 96% | $0.0035 | 18.3 |  |
| ca-mc040-change-address | haiku-low | 96% | 22/23 | 0 | 1 | 0 | 42 | 96% | $0.0015 | 9.4 |  |
| intake-mayo-registration | haiku-low | 100% | 32/32 | 0 | 0 | 1 | 36 | 100% | $0.0016 | 11.4 |  |
| irs-w4-married | haiku-low | 100% | 9/9 | 0 | 0 | 2 | 40 | 100% | $0.0013 | 8.7 |  |
| irs-w9-llc | haiku-low | 80% | 4/5 | 0 | 1 | 2 | 16 | 80% | $0.0007 | 4.6 |  |
| rental-modoc-ha | haiku-low | 81% | 38/47 | 3 | 6 | 2 | 242 | 81% | $0.0026 | 9.3 |  |
| smoke | haiku-low | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0002 | 1.2 |  |
| wi-fa4134v-mediation | haiku-low | 75% | 18/24 | 0 | 6 | 1 | 11 | 75% | $0.0009 | 6.0 |  |
| wi-fa4135v-abridgement | haiku-low | 90% | 9/10 | 0 | 1 | 0 | 0 | 90% | $0.0007 | 5.9 |  |
| ca-fl150-income-expense | sonnet-low | 94% | 76/81 | 1 | 4 | 1 | 169 | 94% | $0.0410 | 8.1 |  |
| ca-mc040-change-address | sonnet-low | 100% | 23/23 | 0 | 0 | 0 | 42 | 100% | $0.0167 | 3.6 |  |
| intake-mayo-registration | sonnet-low | 100% | 32/32 | 0 | 0 | 0 | 37 | 100% | $0.0189 | 5.2 |  |
| irs-w4-married | sonnet-low | 100% | 9/9 | 0 | 0 | 0 | 42 | 100% | $0.0100 | 1.7 |  |
| irs-w9-llc | sonnet-low | 100% | 5/5 | 0 | 0 | 0 | 18 | 100% | $0.0067 | 1.6 |  |
| rental-modoc-ha | sonnet-low | 87% | 41/47 | 1 | 5 | 1 | 243 | 87% | $0.0399 | 5.3 |  |
| smoke | sonnet-low | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0031 | 1.5 |  |
| wi-fa4134v-mediation | sonnet-low | 100% | 24/24 | 0 | 0 | 1 | 11 | 100% | $0.0117 | 3.6 |  |
| wi-fa4135v-abridgement | sonnet-low | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0067 | 2.2 |  |

## Mistakes

- **ca-fl150-income-expense / haiku**
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
- **ca-mc040-change-address / haiku**
  - invented: `MC-040[0].Page1[0].List1[0].Lia[0].FillText2[0]` key "", got "Elena Marisol Vargas"
  - missed: `MC-040[0].Page1[0].List1[0].Lic[0].FillText4[0]` key "Elena Marisol Vargas", got (blank)
- **intake-mayo-registration / haiku**
  - missed: `Local ph` key "(507) 555-0110", got (blank)
  - invented: `Addcontact relation` key "", got "Brother"
- **irs-w4-married / haiku**
  - invented: `topmostSubform[0].Page3[0].f3_05[0]` key "", got "26"
- **rental-modoc-ha / haiku**
  - invented: `Copies of Drivers License All Drivers in Home` key "", got "Yes"
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - wrong: `Text251` key "417", got "(417) 555-0193"
  - invented: `3 I will be using the following sources of funds to pay for rent and other necessities 1` key "", got "Employment income from Prairie Ridge Example Logistics"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `3 I will be using the following sources of funds to pay for rent and other necessities 1_2` key "", got "Employment income from Prairie Ridge Example Logistics"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / haiku**
  - missed: `blank:p0:19@3699,5570,5421,163` key "Ryan Thomas Kowalski", got (blank)
  - missed: `blank:p0:20@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got (blank)
  - missed: `blank:p0:22@3699,6058,2698,163` key "Chippewa Falls", got (blank)
  - missed: `blank:p0:23@6868,6058,1147,163` key "WI", got (blank)
  - missed: `blank:p0:24@8331,6058,789,163` key "54729", got (blank)
  - missed: `blank:p0:25@3699,6251,2743,132` key "(715) 555-0193", got (blank)
  - invented: `blank:p0:28@4220,8461,4862,163` key "", got "Divorce"
  - invented: `blank:p1:8@7883,3319,1247,164` key "", got "None"
- **wi-fa4135v-abridgement / haiku**
  - missed: `blank:p0:3@4152,2915,1512,163` key "Eau Claire", got (blank)
- **ca-fl150-income-expense / sonnet**
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **rental-modoc-ha / sonnet**
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet**
  - missed: `blank:p1:1@2240,399,1438,132` key "Dana Marie Kowalski", got (blank)
  - missed: `blank:p1:2@2392,514,1285,132` key "Ryan Thomas Kowalski", got (blank)
- **ca-fl150-income-expense / cascade**
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
- **intake-mayo-registration / cascade**
  - missed: `Local ph` key "(507) 555-0110", got (blank)
- **rental-modoc-ha / cascade**
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - wrong: `Text251` key "417", got "(417) 555-0193"
  - invented: `3 I will be using the following sources of funds to pay for rent and other necessities 1` key "", got "Employment income from Prairie Ridge Example Logistics"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / cascade**
  - missed: `blank:p1:1@2240,399,1438,132` key "Dana Marie Kowalski", got (blank)
  - missed: `blank:p1:2@2392,514,1285,132` key "Ryan Thomas Kowalski", got (blank)
- **ca-fl150-income-expense / haiku-low**
  - invented: `FL-150[0].Page2[0].List6[0].Li1[0].FillText1[0]` key "", got "0.00"
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
  - invented: `FL-150[0].Page3[0].List12[0].L1[0].item12a_cb[0]` key false, got true
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].item12a_cb[1]` key true, got (blank)
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **ca-mc040-change-address / haiku-low**
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].CourtInfo[0].MailingAdd_ft[0]` key "3341 Power Inn Road", got (blank)
- **intake-mayo-registration / haiku-low**
  - invented: `Addcontact relation` key "", got "Brother"
- **irs-w4-married / haiku-low**
  - invented: `topmostSubform[0].Page3[0].f3_05[0]` key "", got "26"
  - invented: `blank:p2:1@588,5796,8824,164` key "", got "25.00"
- **irs-w9-llc / haiku-low**
  - missed: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]` key true, got (blank)
  - invented: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[5]` key false, got true
  - invented: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].f1_03[0]` key "", got "D"
- **rental-modoc-ha / haiku-low**
  - missed: `Name` key "Jamie Lee Sampleton", got (blank)
  - wrong: `Address 1` key "2200 Commerce Way", got "Prairie Ridge Example Logistics"
  - wrong: `Address 2` key "Joplin, MO 64801", got "2200 Commerce Way, Joplin, MO 64801"
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - wrong: `Text251` key "417", got "(417) 555-0193"
  - invented: `Monthly Gross` key "", got "3900.00" (app label bug: labelled 'Monthly Gross'; it is the 'Income source' line under Other Income (the PDF names the box after the caption to its right))
  - invented: `Person receiving income` key "", got "Jamie Sampleton"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / haiku-low**
  - missed: `blank:p0:19@3699,5570,5421,163` key "Ryan Thomas Kowalski", got (blank)
  - missed: `blank:p0:20@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got (blank)
  - missed: `blank:p0:22@3699,6058,2698,163` key "Chippewa Falls", got (blank)
  - missed: `blank:p0:23@6868,6058,1147,163` key "WI", got (blank)
  - missed: `blank:p0:24@8331,6058,789,163` key "54729", got (blank)
  - missed: `blank:p0:25@3699,6251,2743,132` key "(715) 555-0193", got (blank)
  - invented: `blank:p0:28@4220,8461,4862,163` key "", got "Divorce"
- **wi-fa4135v-abridgement / haiku-low**
  - missed: `blank:p0:3@4152,2915,1512,163` key "Eau Claire", got (blank)
- **ca-fl150-income-expense / sonnet-low**
  - missed: `FL-150[0].Page1[0].List3[0].Li3[0].TaxSt_cb[0]` key true, got (blank)
  - missed: `FL-150[0].Page1[0].FillText56[0]` key "Elena Marisol Vargas", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
  - missed: `FL-150[0].Page4[0].List17[0].L2[0].FillText1[0]` key "Blue Oak Health Plan", got (blank)
  - invented: `FL-150[0].Page4[0].List18[0].L2[0].FillText1[0]` key "", got "60.00"
- **rental-modoc-ha / sonnet-low**
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - wrong: `Text251` key "417", got "(417) 555-0193"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet-low**
  - invented: `blank:p0:4@6044,1275,647,163` key "", got "Kowalski"
