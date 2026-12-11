# AI fill eval: 2026-12-11T16:20:46.563Z

Budget $3.00, spent $0.5395. Accuracy = correct / boxes where the key has a value. Invented = filled a box the key says stays blank (worse than missing). Fair = the same score leaving out boxes whose app label is wrong, missing or spurious (key entries marked labelBug): roughly what the model would get once the app's labels are fixed.

## Totals

| Variant | Forms | Accuracy | Wrong | Missed | Invented | Fair accuracy | Fair invented | Total cost | Cost per form | Avg seconds |
|---|---|---|---|---|---|---|---|---|---|---|
| haiku | 9 | 77% | 4 | 50 | 17 | 82% | 13 | $0.0171 | $0.0019 | 12.9 |
| sonnet | 9 | 91% | 5 | 17 | 11 | 94% | 7 | $0.2498 | $0.0278 | 11.0 |
| cascade | 9 | 75% | 9 | 51 | 16 | 81% | 11 | $0.1164 | $0.0129 | 19.2 |
| haiku-low | 9 | 70% | 1 | 69 | 15 | 73% | 11 | $0.0134 | $0.0015 | 8.9 |
| sonnet-low | 9 | 81% | 2 | 43 | 11 | 85% | 9 | $0.1599 | $0.0178 | 3.7 |

## Per case

| Case | Variant | Accuracy | Correct/keyed | Wrong | Missed | Invented | OK blank | Fair accuracy | Cost | Seconds | Note |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ca-fl150-income-expense | haiku | 64% | 51/80 | 0 | 29 | 0 | 173 | 64% | $0.0045 | 24.4 |  |
| ca-mc040-change-address | haiku | 100% | 23/23 | 0 | 0 | 0 | 44 | 100% | $0.0016 | 9.4 |  |
| intake-mayo-registration | haiku | 94% | 30/32 | 1 | 1 | 0 | 41 | 100% | $0.0021 | 17.8 |  |
| irs-w4-married | haiku | 33% | 3/9 | 3 | 3 | 4 | 43 | 50% | $0.0023 | 19.9 |  |
| irs-w9-llc | haiku | 100% | 5/5 | 0 | 0 | 0 | 21 | 100% | $0.0010 | 8.0 |  |
| rental-modoc-ha | haiku | 75% | 39/52 | 0 | 13 | 12 | 227 | 87% | $0.0034 | 18.1 |  |
| smoke | haiku | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0001 | 1.0 |  |
| wi-fa4134v-mediation | haiku | 87% | 20/23 | 0 | 3 | 1 | 11 | 95% | $0.0012 | 11.0 |  |
| wi-fa4135v-abridgement | haiku | 90% | 9/10 | 0 | 1 | 0 | 0 | 90% | $0.0008 | 6.6 |  |
| ca-fl150-income-expense | sonnet | 98% | 79/81 | 1 | 1 | 1 | 171 | 98% | $0.0923 | 36.9 |  |
| ca-mc040-change-address | sonnet | 100% | 23/23 | 0 | 0 | 0 | 44 | 100% | $0.0249 | 8.2 |  |
| intake-mayo-registration | sonnet | 100% | 32/32 | 0 | 0 | 0 | 41 | 100% | $0.0276 | 11.3 |  |
| irs-w4-married | sonnet | 67% | 6/9 | 1 | 2 | 3 | 44 | 100% | $0.0263 | 13.8 |  |
| irs-w9-llc | sonnet | 100% | 5/5 | 0 | 0 | 0 | 21 | 100% | $0.0106 | 4.9 |  |
| rental-modoc-ha | sonnet | 67% | 35/52 | 3 | 14 | 5 | 234 | 78% | $0.0364 | 6.7 |  |
| smoke | sonnet | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0028 | 2.3 |  |
| wi-fa4134v-mediation | sonnet | 100% | 23/23 | 0 | 0 | 2 | 10 | 100% | $0.0227 | 12.5 |  |
| wi-fa4135v-abridgement | sonnet | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0063 | 2.2 |  |
| ca-fl150-income-expense | cascade | 64% | 51/80 | 0 | 29 | 0 | 173 | 64% | $0.0128 | 27.6 |  |
| ca-mc040-change-address | cascade | 100% | 23/23 | 0 | 0 | 0 | 44 | 100% | $0.0066 | 11.6 |  |
| intake-mayo-registration | cascade | 84% | 27/32 | 3 | 2 | 1 | 40 | 100% | $0.0272 | 33.6 |  |
| irs-w4-married | cascade | 33% | 3/9 | 3 | 3 | 3 | 44 | 50% | $0.0160 | 28.6 |  |
| irs-w9-llc | cascade | 100% | 5/5 | 0 | 0 | 0 | 21 | 100% | $0.0091 | 13.0 |  |
| rental-modoc-ha | cascade | 67% | 35/52 | 3 | 14 | 11 | 228 | 78% | $0.0221 | 27.2 |  |
| smoke | cascade | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0026 | 3.4 |  |
| wi-fa4134v-mediation | cascade | 87% | 20/23 | 0 | 3 | 1 | 11 | 95% | $0.0144 | 18.5 |  |
| wi-fa4135v-abridgement | cascade | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0055 | 9.3 |  |
| ca-fl150-income-expense | haiku-low | 48% | 38/80 | 0 | 42 | 0 | 173 | 48% | $0.0035 | 14.4 |  |
| ca-mc040-change-address | haiku-low | 87% | 20/23 | 0 | 3 | 0 | 44 | 87% | $0.0013 | 6.8 |  |
| intake-mayo-registration | haiku-low | 100% | 32/32 | 0 | 0 | 0 | 41 | 100% | $0.0016 | 13.0 |  |
| irs-w4-married | haiku-low | 44% | 4/9 | 1 | 4 | 2 | 45 | 50% | $0.0011 | 7.5 |  |
| irs-w9-llc | haiku-low | 80% | 4/5 | 0 | 1 | 1 | 20 | 80% | $0.0009 | 6.2 |  |
| rental-modoc-ha | haiku-low | 69% | 36/52 | 0 | 16 | 10 | 229 | 80% | $0.0029 | 14.3 |  |
| smoke | haiku-low | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0001 | 0.8 |  |
| wi-fa4134v-mediation | haiku-low | 87% | 20/23 | 0 | 3 | 2 | 10 | 95% | $0.0012 | 10.9 |  |
| wi-fa4135v-abridgement | haiku-low | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0007 | 5.7 |  |
| ca-fl150-income-expense | sonnet-low | 77% | 62/81 | 1 | 18 | 3 | 169 | 77% | $0.0516 | 7.1 |  |
| ca-mc040-change-address | sonnet-low | 100% | 23/23 | 0 | 0 | 0 | 44 | 100% | $0.0178 | 3.5 |  |
| intake-mayo-registration | sonnet-low | 100% | 32/32 | 0 | 0 | 0 | 41 | 100% | $0.0178 | 4.6 |  |
| irs-w4-married | sonnet-low | 11% | 1/9 | 1 | 7 | 4 | 43 | 0% | $0.0106 | 2.7 |  |
| irs-w9-llc | sonnet-low | 100% | 5/5 | 0 | 0 | 0 | 21 | 100% | $0.0073 | 1.4 |  |
| rental-modoc-ha | sonnet-low | 67% | 35/52 | 0 | 17 | 2 | 237 | 78% | $0.0344 | 4.6 |  |
| smoke | sonnet-low | 100% | 3/3 | 0 | 0 | 0 | 1 | 100% | $0.0028 | 1.5 |  |
| wi-fa4134v-mediation | sonnet-low | 96% | 22/23 | 0 | 1 | 2 | 10 | 95% | $0.0112 | 4.7 |  |
| wi-fa4135v-abridgement | sonnet-low | 100% | 10/10 | 0 | 0 | 0 | 0 | 100% | $0.0063 | 3.0 |  |

## Mistakes

- **ca-fl150-income-expense / haiku**
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].FillText1[0]` key "9126.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].TextField7[0]` key "9000.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].FillText1[0]` key "877.50", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].TextField8[0]` key "585.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L1[0].FillText1[0]` key "95.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L2[0].FillText1[0]` key "468.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L3[0].FillText1[0]` key "412.00", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L1[0].FillText1[0]` key "4200", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].FillText1[0]` key "Sofia Vargas", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L3[0].EXPN[0]` key "18", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li2[0].EXPN[0]` key "60", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li3[0].EXPN[0]` key "650", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li4[0].EXPN[0]` key "700", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li5[0].EXPN[0]` key "150", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li6[0].EXPN[0]` key "180", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li7[0].EXPN[0]` key "95", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li8[0].EXPN[0]` key "40", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li9[0].EXPN[0]` key "120", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li11[0].EXPN[0]` key "100", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li12[0].EXPN[0]` key "350", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li16[0].EXPN[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField1[0]` key "Golden State Credit Union", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField2[0]` key "Car loan (2019 Honda CR-V)", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText1[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText2[0]` key "6000", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].DateField1[0]` key "11/15/2026", got (blank)
  - missed: `FL-150[0].Page4[0].List18[0].L1[0].FillText1[0]` key "650", got (blank)
- **intake-mayo-registration / haiku**
  - missed: `Occup` key "Accounts Payable Specialist", got (blank) (app label bug: labelled 'Work Phone' (label belongs to the box before))
  - wrong: `Emplo Stat` key "Full-time", got "Accounts Payable Specialist" (app label bug: labelled 'Occupation' (label belongs to the box before))
- **irs-w4-married / haiku**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank) (app label bug: labelled 'Step 1:'; it is the first name and middle initial box)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J." (app label bug: labelled 'First name and middle initial'; it is the last name box)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield" (app label bug: labelled 'Last name'; it is the Social Security number box)
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false (app label bug: labelled 'Single'; it is Married filing jointly)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true (app label bug: labelled 'Married filing jointly'; it is Head of household)
  - missed: `topmostSubform[0].Page1[0].c1_2[0]` key true, got (blank) (app label bug: no label ('Box 9 on page 1'); it is the Step 2(c) two-jobs box)
  - wrong: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got "4000.00"
  - wrong: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got "4000.00" (app label bug: no label ('Box 12 on page 1'); it is the Step 3 total)
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc."
  - invented: `topmostSubform[0].Page1[0].f1_13[0]` key "", got "2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / haiku**
  - missed: `1` key "3900.00", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `undefined_5` key "0193", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Text251` key "417", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Monthly Gross` key "", got "3900.00" (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Person receiving income` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - invented: `CityStateZip` key "", got "Joplin, MO 64801"
  - invented: `Full Time` key "", got "X"
  - invented: `Company Name` key "", got "Prairie Ridge Example Logistics"
  - invented: `Telephone_2` key "", got "(417) 555-0190"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - invented: `Text262` key "", got "03/15/2021 to present"
  - invented: `Text265` key "", got "Accounts Payable Specialist"
  - invented: `Text266` key "", got "3900.00"
  - invented: `Text267` key "", got "month"
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / haiku**
  - missed: `blank:p0:3@2367,1016,3434,163` key "Eau Claire", got (blank)
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412" (app label bug: spurious box: the app made it from the caption's bottom rule under 'Case No.')
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank) (app label bug: no label ('Blank 12 on page 1'); it is the City line)
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank) (app label bug: no label ('Blank 23 on page 1'); it is the City line)
- **wi-fa4135v-abridgement / haiku**
  - missed: `blank:p0:3@4152,2915,1512,163` key "Eau Claire", got (blank)
- **ca-fl150-income-expense / sonnet**
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
  - invented: `FL-150[0].Page3[0].List13[0].Li19[0].EXPNother[0]` key "", got "4923.00" (app label bug: 13s 'expenses paid by others' is labelled only '$', and the 13r TOTAL box above it is read-only so the app hides it: this box looks like the total)
- **irs-w4-married / sonnet**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank) (app label bug: labelled 'Step 1:'; it is the first name and middle initial box)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J." (app label bug: labelled 'First name and middle initial'; it is the last name box)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield" (app label bug: labelled 'Last name'; it is the Social Security number box)
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got (blank) (app label bug: labelled 'Single'; it is Married filing jointly)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true (app label bug: labelled 'Married filing jointly'; it is Head of household)
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / sonnet**
  - missed: `1` key "3900.00", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - wrong: `Name_2` key "Cedar Point Example Rentals LLC", got "Marcus D. Sampleton"
  - wrong: `Phone` key "(918) 555-0175", got "(918) 555-0182"
  - wrong: `Address_2` key "77 Main St, Miami, OK 74354", got "1290 Elm Hollow Dr, Grove, OK 74344"
  - missed: `To` key "07/2022", got (blank)
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `undefined_5` key "0193", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Text251` key "417", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - invented: `CityStateZip` key "", got "Joplin, MO 64801"
  - invented: `Company Name` key "", got "Prairie Ridge Example Logistics"
  - invented: `Telephone_2` key "", got "(417) 555-0190"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet**
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412" (app label bug: spurious box: the app made it from the caption's bottom rule under 'Case No.')
  - invented: `blank:p0:29@4220,8461,4862,163` key "", got "Divorce"
- **ca-fl150-income-expense / cascade**
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].FillText1[0]` key "9126.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].TextField7[0]` key "9000.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].FillText1[0]` key "877.50", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].TextField8[0]` key "585.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L1[0].FillText1[0]` key "95.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L2[0].FillText1[0]` key "468.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L3[0].FillText1[0]` key "412.00", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L1[0].FillText1[0]` key "4200", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].FillText1[0]` key "Sofia Vargas", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L3[0].EXPN[0]` key "18", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li2[0].EXPN[0]` key "60", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li3[0].EXPN[0]` key "650", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li4[0].EXPN[0]` key "700", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li5[0].EXPN[0]` key "150", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li6[0].EXPN[0]` key "180", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li7[0].EXPN[0]` key "95", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li8[0].EXPN[0]` key "40", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li9[0].EXPN[0]` key "120", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li11[0].EXPN[0]` key "100", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li12[0].EXPN[0]` key "350", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li16[0].EXPN[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField1[0]` key "Golden State Credit Union", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField2[0]` key "Car loan (2019 Honda CR-V)", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText1[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText2[0]` key "6000", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].DateField1[0]` key "11/15/2026", got (blank)
  - missed: `FL-150[0].Page4[0].List18[0].L1[0].FillText1[0]` key "650", got (blank)
- **intake-mayo-registration / cascade**
  - wrong: `Occup` key "Accounts Payable Specialist", got "(417) 555-0196" (app label bug: labelled 'Work Phone' (label belongs to the box before))
  - wrong: `Emplo Stat` key "Full-time", got "Accounts Payable Specialist" (app label bug: labelled 'Occupation' (label belongs to the box before))
  - missed: `Spou, Emerg relation to pat` key "Brother", got (blank) (app label bug: labelled '(mm-dd-yyyy)' (label belongs to the box before))
  - missed: `Prim ins co name` key "Heartland Example Health Plan", got (blank) (app label bug: labelled '(mm-dd-yyyy)' (label belongs to the box before))
  - wrong: `Prim group no` key "77120-EX", got "Heartland Example Health Plan" (app label bug: labelled 'Insurance Company Name' (label belongs to the box before))
  - invented: `blank:p0:2@5329,2438,2247,164` key "", got "Single" (app label bug: spurious box: a stray rule line inside the table)
- **irs-w4-married / cascade**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank) (app label bug: labelled 'Step 1:'; it is the first name and middle initial box)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J." (app label bug: labelled 'First name and middle initial'; it is the last name box)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield" (app label bug: labelled 'Last name'; it is the Social Security number box)
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false (app label bug: labelled 'Single'; it is Married filing jointly)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true (app label bug: labelled 'Married filing jointly'; it is Head of household)
  - missed: `topmostSubform[0].Page1[0].c1_2[0]` key true, got (blank) (app label bug: no label ('Box 9 on page 1'); it is the Step 2(c) two-jobs box)
  - wrong: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got "4000"
  - wrong: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got "4000" (app label bug: no label ('Box 12 on page 1'); it is the Step 3 total)
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / cascade**
  - missed: `1` key "3900.00", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Renting` key "X", got (blank)
  - wrong: `Name_2` key "Cedar Point Example Rentals LLC", got "Jamie Lee Sampleton"
  - wrong: `Phone` key "(918) 555-0175", got "(918) 555-0147"
  - wrong: `Address_2` key "77 Main St, Miami, OK 74354", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `undefined_5` key "0193", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Text251` key "417", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Monthly Gross` key "", got "3900.00" (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Person receiving income` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - invented: `CityStateZip` key "", got "Joplin, MO 64801"
  - invented: `Full Time` key "", got "Full Time"
  - invented: `Company Name` key "", got "Prairie Ridge Example Logistics"
  - invented: `Telephone_2` key "", got "(417) 555-0196"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - invented: `Text262` key "", got "03/15/2021 to Present"
  - invented: `Text265` key "", got "Accounts Payable Specialist"
  - invented: `Text266` key "", got "3900.00 per month"
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / cascade**
  - missed: `blank:p0:3@2367,1016,3434,163` key "Eau Claire", got (blank)
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412" (app label bug: spurious box: the app made it from the caption's bottom rule under 'Case No.')
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank) (app label bug: no label ('Blank 12 on page 1'); it is the City line)
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank) (app label bug: no label ('Blank 23 on page 1'); it is the City line)
- **ca-fl150-income-expense / haiku-low**
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyName_ft[0]` key "Elena Marisol Vargas", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyStreet_ft[0]` key "4180 Cedar Glen Way, Apt 12B", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyCity_ft[0]` key "Sacramento", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyState_ft[0]` key "CA", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyZip_ft[0]` key "95823", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].Phone_ft[0]` key "(916) 555-0187", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].Email_ft[0]` key "elena.vargas@example.com", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].FillText1[0]` key "9126.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li1[0].TextField7[0]` key "9000.00", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].FillText1[0]` key "877.50", got (blank)
  - missed: `FL-150[0].Page2[0].List5[0].Li2[0].TextField8[0]` key "585.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L1[0].FillText1[0]` key "95.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L2[0].FillText1[0]` key "468.00", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L3[0].FillText1[0]` key "412.00", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L1[0].FillText1[0]` key "4200", got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].FillText1[0]` key "Sofia Vargas", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].TextField1[0]` key "7", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].TextField2[0]` key "Daughter", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].TextField3[0]` key "0", got (blank)
  - missed: `FL-150[0].Page3[0].List12[0].L1[0].item12a_cb[1]` key true, got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].MonthEx_cb[1]` key true, got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L1[0].CBChoice1_cb[0]` key true, got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L3[0].EXPN[0]` key "18", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li2[0].EXPN[0]` key "60", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li3[0].EXPN[0]` key "650", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li4[0].EXPN[0]` key "700", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li5[0].EXPN[0]` key "150", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li6[0].EXPN[0]` key "180", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li7[0].EXPN[0]` key "95", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li8[0].EXPN[0]` key "40", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li9[0].EXPN[0]` key "120", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li11[0].EXPN[0]` key "100", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li12[0].EXPN[0]` key "350", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li16[0].EXPN[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField1[0]` key "Golden State Credit Union", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].TextField2[0]` key "Car loan (2019 Honda CR-V)", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText1[0]` key "310", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].FillText2[0]` key "6000", got (blank)
  - missed: `FL-150[0].Page3[0].List14[0].L1[0].DateField1[0]` key "11/15/2026", got (blank)
  - missed: `FL-150[0].Page4[0].List18[0].L1[0].FillText1[0]` key "650", got (blank)
- **ca-mc040-change-address / haiku-low**
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].Department[0].Dept[0]` key "124", got (blank)
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].CourtInfo[0].MailingAdd_ft[0]` key "3341 Power Inn Road", got (blank)
  - missed: `MC-040[0].Page1[0].sign[0].printname[0]` key "Elena Marisol Vargas", got (blank)
- **irs-w4-married / haiku-low**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank) (app label bug: labelled 'Step 1:'; it is the first name and middle initial box)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J." (app label bug: labelled 'First name and middle initial'; it is the last name box)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield" (app label bug: labelled 'Last name'; it is the Social Security number box)
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false (app label bug: labelled 'Single'; it is Married filing jointly)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true (app label bug: labelled 'Married filing jointly'; it is Head of household)
  - missed: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got (blank)
  - missed: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got (blank) (app label bug: no label ('Box 12 on page 1'); it is the Step 3 total)
- **irs-w9-llc / haiku-low**
  - missed: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]` key true, got (blank)
  - invented: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[5]` key false, got true
- **rental-modoc-ha / haiku-low**
  - missed: `1` key "3900.00", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Name_2` key "Cedar Point Example Rentals LLC", got (blank)
  - missed: `Phone` key "(918) 555-0175", got (blank)
  - missed: `Address_2` key "77 Main St, Miami, OK 74354", got (blank)
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `undefined_5` key "0193", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Text251` key "417", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Monthly Gross` key "", got "3900.00" (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Person receiving income` key "", got "Jamie L. Sampleton"
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Full Time` key "", got "X"
  - invented: `Company Name` key "", got "Prairie Ridge Example Logistics"
  - invented: `Telephone_2` key "", got "(417) 555-0196"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - invented: `Text262` key "", got "03/15/2021"
  - invented: `Text265` key "", got "Accounts Payable Specialist"
  - invented: `Text269` key "", got "3900.00"
  - invented: `Text270` key "", got "month"
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / haiku-low**
  - missed: `blank:p0:3@2367,1016,3434,163` key "Eau Claire", got (blank)
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412" (app label bug: spurious box: the app made it from the caption's bottom rule under 'Case No.')
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank) (app label bug: no label ('Blank 12 on page 1'); it is the City line)
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank) (app label bug: no label ('Blank 23 on page 1'); it is the City line)
  - invented: `blank:p0:29@4220,8461,4862,163` key "", got "Divorce"
- **ca-fl150-income-expense / sonnet-low**
  - missed: `FL-150[0].Page1[0].List3[0].Li3[0].TaxSt_cb[0]` key true, got (blank)
  - missed: `FL-150[0].Page1[0].FillText56[0]` key "Elena Marisol Vargas", got (blank)
  - missed: `FL-150[0].Page2[0].List10[0].L3[0].FillText1[0]` key "412.00", got (blank)
  - invented: `FL-150[0].Page2[0].List10[0].L4[0].FillText1[0]` key "", got "412.00"
  - invented: `FL-150[0].Page2[0].List11[0].L2[0].FillText1[0]` key "", got "15000.00"
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got (blank)
  - invented: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L2[0].EXPN[0]` key "", got "18.00"
  - wrong: `FL-150[0].Page3[0].List13[0].Li1[0].List[0].L3[0].EXPN[0]` key "18", got "60.00"
  - missed: `FL-150[0].Page3[0].List13[0].Li2[0].EXPN[0]` key "60", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li3[0].EXPN[0]` key "650", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li4[0].EXPN[0]` key "700", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li5[0].EXPN[0]` key "150", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li6[0].EXPN[0]` key "180", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li7[0].EXPN[0]` key "95", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li8[0].EXPN[0]` key "40", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li9[0].EXPN[0]` key "120", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li11[0].EXPN[0]` key "100", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li12[0].EXPN[0]` key "350", got (blank)
  - missed: `FL-150[0].Page3[0].List13[0].Li16[0].EXPN[0]` key "310", got (blank)
  - missed: `FL-150[0].Page4[0].List17[0].L2[0].FillText1[0]` key "Blue Oak Health Plan", got (blank)
  - missed: `FL-150[0].Page4[0].List18[0].L1[0].FillText1[0]` key "650", got (blank)
- **irs-w4-married / sonnet-low**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank) (app label bug: labelled 'Step 1:'; it is the first name and middle initial box)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J." (app label bug: labelled 'First name and middle initial'; it is the last name box)
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_03[0]` key "1590 Cedar Bluff Drive", got (blank) (app label bug: labelled 'Enter'; it is the address box)
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_04[0]` key "Dayton, OH 45419", got (blank) (app label bug: labelled 'Information'; it is the city, state and ZIP box)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield" (app label bug: labelled 'Last name'; it is the Social Security number box)
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got (blank) (app label bug: labelled 'Single'; it is Married filing jointly)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true (app label bug: labelled 'Married filing jointly'; it is Head of household)
  - missed: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got (blank)
  - missed: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got (blank) (app label bug: no label ('Box 12 on page 1'); it is the Step 3 total)
  - missed: `topmostSubform[0].Page1[0].f1_11[0]` key "25", got (blank)
  - invented: `topmostSubform[0].Page1[0].c1_3[0]` key false, got true
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / sonnet-low**
  - missed: `1` key "3900.00", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Name_2` key "Cedar Point Example Rentals LLC", got (blank)
  - missed: `Phone` key "(918) 555-0175", got (blank)
  - missed: `Address_2` key "77 Main St, Miami, OK 74354", got (blank)
  - missed: `To` key "07/2022", got (blank)
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `undefined_5` key "0193", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Text251` key "417", got (blank) (app label bug: page 6 reference phone parts are labelled 'Phone (' / 'undefined')
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank) (app label bug: page 7 income boxes are misnamed in the PDF: '1' = monthly gross, 'Monthly Gross 1' = employee name, '2' = employer, 'Monthly Gross 2' = how long; the app shows those names as labels)
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet-low**
  - invented: `blank:p0:4@6044,1275,647,163` key "", got "Dana Marie Kowalski and Ryan Thomas Kowalski"
  - missed: `blank:p0:21@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got (blank)
  - invented: `blank:p0:22@3699,5894,5421,163` key "", got "3150 Cedar Bluff Rd"
