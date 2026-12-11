# AI fill eval: 2026-12-11T16:20:46.563Z

Budget $3.00, spent $0.5395. Accuracy = correct / boxes where the key has a value. Invented = filled a box the key says stays blank (worse than missing).

## Totals

| Variant | Forms | Accuracy | Wrong | Missed | Invented | Total cost | Cost per form | Avg seconds |
|---|---|---|---|---|---|---|---|---|
| haiku | 9 | 72% | 9 | 57 | 27 | $0.0171 | $0.0019 | 12.9 |
| sonnet | 9 | 86% | 10 | 23 | 17 | $0.2498 | $0.0278 | 11.0 |
| cascade | 9 | 68% | 17 | 58 | 22 | $0.1164 | $0.0129 | 19.2 |
| haiku-low | 9 | 64% | 9 | 76 | 21 | $0.0134 | $0.0015 | 8.9 |
| sonnet-low | 9 | 77% | 6 | 49 | 17 | $0.1599 | $0.0178 | 3.7 |

## Per case

| Case | Variant | Accuracy | Correct/keyed | Wrong | Missed | Invented | OK blank | Cost | Seconds | Note |
|---|---|---|---|---|---|---|---|---|---|---|
| ca-fl150-income-expense | haiku | 63% | 51/81 | 0 | 30 | 0 | 172 | $0.0045 | 24.4 |  |
| ca-mc040-change-address | haiku | 82% | 23/28 | 0 | 5 | 0 | 39 | $0.0016 | 9.4 |  |
| intake-mayo-registration | haiku | 94% | 30/32 | 1 | 1 | 0 | 41 | $0.0021 | 17.8 |  |
| irs-w4-married | haiku | 33% | 3/9 | 3 | 3 | 6 | 41 | $0.0023 | 19.9 |  |
| irs-w9-llc | haiku | 100% | 5/5 | 0 | 0 | 0 | 21 | $0.0010 | 8.0 |  |
| rental-modoc-ha | haiku | 60% | 28/47 | 5 | 14 | 18 | 226 | $0.0034 | 18.1 |  |
| smoke | haiku | 100% | 3/3 | 0 | 0 | 0 | 1 | $0.0001 | 1.0 |  |
| wi-fa4134v-mediation | haiku | 87% | 20/23 | 0 | 3 | 3 | 9 | $0.0012 | 11.0 |  |
| wi-fa4135v-abridgement | haiku | 90% | 9/10 | 0 | 1 | 0 | 0 | $0.0008 | 6.6 |  |
| ca-fl150-income-expense | sonnet | 96% | 78/81 | 2 | 1 | 1 | 171 | $0.0923 | 36.9 |  |
| ca-mc040-change-address | sonnet | 82% | 23/28 | 0 | 5 | 0 | 39 | $0.0249 | 8.2 |  |
| intake-mayo-registration | sonnet | 100% | 32/32 | 0 | 0 | 0 | 41 | $0.0276 | 11.3 |  |
| irs-w4-married | sonnet | 67% | 6/9 | 1 | 2 | 3 | 44 | $0.0263 | 13.8 |  |
| irs-w9-llc | sonnet | 100% | 5/5 | 0 | 0 | 0 | 21 | $0.0106 | 4.9 |  |
| rental-modoc-ha | sonnet | 53% | 25/47 | 7 | 15 | 11 | 233 | $0.0364 | 6.7 |  |
| smoke | sonnet | 100% | 3/3 | 0 | 0 | 0 | 1 | $0.0028 | 2.3 |  |
| wi-fa4134v-mediation | sonnet | 100% | 23/23 | 0 | 0 | 2 | 10 | $0.0227 | 12.5 |  |
| wi-fa4135v-abridgement | sonnet | 100% | 10/10 | 0 | 0 | 0 | 0 | $0.0063 | 2.2 |  |
| ca-fl150-income-expense | cascade | 63% | 51/81 | 0 | 30 | 0 | 172 | $0.0128 | 27.6 |  |
| ca-mc040-change-address | cascade | 79% | 22/28 | 1 | 5 | 0 | 39 | $0.0066 | 11.6 |  |
| intake-mayo-registration | cascade | 84% | 27/32 | 3 | 2 | 1 | 40 | $0.0272 | 33.6 |  |
| irs-w4-married | cascade | 33% | 3/9 | 3 | 3 | 3 | 44 | $0.0160 | 28.6 |  |
| irs-w9-llc | cascade | 100% | 5/5 | 0 | 0 | 0 | 21 | $0.0091 | 13.0 |  |
| rental-modoc-ha | cascade | 51% | 24/47 | 8 | 15 | 17 | 227 | $0.0221 | 27.2 |  |
| smoke | cascade | 100% | 3/3 | 0 | 0 | 0 | 1 | $0.0026 | 3.4 |  |
| wi-fa4134v-mediation | cascade | 78% | 18/23 | 2 | 3 | 1 | 11 | $0.0144 | 18.5 |  |
| wi-fa4135v-abridgement | cascade | 100% | 10/10 | 0 | 0 | 0 | 0 | $0.0055 | 9.3 |  |
| ca-fl150-income-expense | haiku-low | 47% | 38/81 | 0 | 43 | 0 | 172 | $0.0035 | 14.4 |  |
| ca-mc040-change-address | haiku-low | 71% | 20/28 | 0 | 8 | 0 | 39 | $0.0013 | 6.8 |  |
| intake-mayo-registration | haiku-low | 97% | 31/32 | 1 | 0 | 0 | 41 | $0.0016 | 13.0 |  |
| irs-w4-married | haiku-low | 44% | 4/9 | 1 | 4 | 2 | 45 | $0.0011 | 7.5 |  |
| irs-w9-llc | haiku-low | 80% | 4/5 | 0 | 1 | 1 | 20 | $0.0009 | 6.2 |  |
| rental-modoc-ha | haiku-low | 53% | 25/47 | 5 | 17 | 16 | 228 | $0.0029 | 14.3 |  |
| smoke | haiku-low | 100% | 3/3 | 0 | 0 | 0 | 1 | $0.0001 | 0.8 |  |
| wi-fa4134v-mediation | haiku-low | 78% | 18/23 | 2 | 3 | 2 | 10 | $0.0012 | 10.9 |  |
| wi-fa4135v-abridgement | haiku-low | 100% | 10/10 | 0 | 0 | 0 | 0 | $0.0007 | 5.7 |  |
| ca-fl150-income-expense | sonnet-low | 77% | 62/81 | 1 | 18 | 3 | 169 | $0.0516 | 7.1 |  |
| ca-mc040-change-address | sonnet-low | 82% | 23/28 | 0 | 5 | 0 | 39 | $0.0178 | 3.5 |  |
| intake-mayo-registration | sonnet-low | 100% | 32/32 | 0 | 0 | 0 | 41 | $0.0178 | 4.6 |  |
| irs-w4-married | sonnet-low | 11% | 1/9 | 1 | 7 | 4 | 43 | $0.0106 | 2.7 |  |
| irs-w9-llc | sonnet-low | 100% | 5/5 | 0 | 0 | 0 | 21 | $0.0073 | 1.4 |  |
| rental-modoc-ha | sonnet-low | 53% | 25/47 | 4 | 18 | 8 | 236 | $0.0344 | 4.6 |  |
| smoke | sonnet-low | 100% | 3/3 | 0 | 0 | 0 | 1 | $0.0028 | 1.5 |  |
| wi-fa4134v-mediation | sonnet-low | 96% | 22/23 | 0 | 1 | 2 | 10 | $0.0112 | 4.7 |  |
| wi-fa4135v-abridgement | sonnet-low | 100% | 10/10 | 0 | 0 | 0 | 0 | $0.0063 | 3.0 |  |

## Mistakes

- **ca-fl150-income-expense / haiku**
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyFor_ft[0]` key "Self-represented", got (blank)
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
- **ca-mc040-change-address / haiku**
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].Name[0]` key "Self-represented", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText1[0]` key "Daniel Robert Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText2[0]` key "915 Larkspur Lane", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText3[0]` key "Elk Grove", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText4[0]` key "CA 95758", got (blank)
- **intake-mayo-registration / haiku**
  - missed: `Occup` key "Accounts Payable Specialist", got (blank)
  - wrong: `Emplo Stat` key "Full-time", got "Accounts Payable Specialist"
- **irs-w4-married / haiku**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J."
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield"
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true
  - missed: `topmostSubform[0].Page1[0].c1_2[0]` key true, got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got "4000.00"
  - wrong: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got "4000.00"
  - invented: `topmostSubform[0].Page1[0].f1_09[0]` key "", got "0"
  - invented: `topmostSubform[0].Page1[0].f1_10[0]` key "", got "0"
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc."
  - invented: `topmostSubform[0].Page1[0].f1_13[0]` key "", got "2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / haiku**
  - missed: `1` key "3900.00", got (blank)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank)
  - wrong: `Address_3` key "905 Birch St, Joplin, MO 64801", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Landlord Name` key "Birchwood Example Properties", got "Cedar Point Example Rentals LLC"
  - wrong: `Landlord Phone` key "(417) 555-0158", got "(918) 555-0175"
  - wrong: `Date From` key "06/2019", got "08/2022"
  - wrong: `To` key "07/2022", got "Present"
  - missed: `Reason for Moving` key "To be closer to family", got (blank)
  - invented: `Address_4` key "", got "905 Birch St, Joplin, MO 64801"
  - invented: `Landlord Name_2` key "", got "Birchwood Example Properties"
  - invented: `Landlord Phone_2` key "", got "(417) 555-0158"
  - invented: `Date From_2` key "", got "06/2019"
  - invented: `To_2` key "", got "07/2022"
  - invented: `Reason for Moving_2` key "", got "to be closer to family"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank)
  - invented: `Monthly Gross` key "", got "3900.00"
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
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412"
  - invented: `blank:p0:11@3699,3462,5421,163` key "", got "Eau Claire, WI 54701"
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank)
  - invented: `blank:p0:22@3699,5894,5421,163` key "", got "Chippewa Falls, WI 54729"
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank)
- **wi-fa4135v-abridgement / haiku**
  - missed: `blank:p0:3@4152,2915,1512,163` key "Eau Claire", got (blank)
- **ca-fl150-income-expense / sonnet**
  - missed: `FL-150[0].Page2[0].List11[0].L3[0].persncb[0]` key true, got (blank)
  - wrong: `FL-150[0].Page2[0].List11[0].L3[0].FillText1[0]` key "9000", got "15000.00"
  - invented: `FL-150[0].Page3[0].List13[0].Li19[0].EXPNother[0]` key "", got "4923.00"
  - wrong: `FL-150[0].Page3[0].List14[0].L1[0].TextField2[0]` key "Car loan (2019 Honda CR-V)", got "Car loan for 2019 Honda CR-V"
- **ca-mc040-change-address / sonnet**
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].Name[0]` key "Self-represented", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText1[0]` key "Daniel Robert Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText2[0]` key "915 Larkspur Lane", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText3[0]` key "Elk Grove", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText4[0]` key "CA 95758", got (blank)
- **irs-w4-married / sonnet**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J."
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield"
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got (blank)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / sonnet**
  - missed: `1` key "3900.00", got (blank)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank)
  - wrong: `Name_2` key "Cedar Point Example Rentals LLC", got "Marcus D. Sampleton"
  - wrong: `Phone` key "(918) 555-0175", got "(918) 555-0182"
  - wrong: `Address_2` key "77 Main St, Miami, OK 74354", got "1290 Elm Hollow Dr, Grove, OK 74344"
  - wrong: `Address_3` key "905 Birch St, Joplin, MO 64801", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Landlord Name` key "Birchwood Example Properties", got "Cedar Point Example Rentals LLC"
  - wrong: `Landlord Phone` key "(417) 555-0158", got "(918) 555-0175"
  - wrong: `Date From` key "06/2019", got "08/2022"
  - missed: `To` key "07/2022", got (blank)
  - missed: `Reason for Moving` key "To be closer to family", got (blank)
  - invented: `Address_4` key "", got "905 Birch St, Joplin, MO 64801"
  - invented: `Landlord Name_2` key "", got "Birchwood Example Properties"
  - invented: `Landlord Phone_2` key "", got "(417) 555-0158"
  - invented: `Date From_2` key "", got "06/2019"
  - invented: `To_2` key "", got "07/2022"
  - invented: `Reason for Moving_2` key "", got "To be closer to family"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank)
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - invented: `CityStateZip` key "", got "Joplin, MO 64801"
  - invented: `Company Name` key "", got "Prairie Ridge Example Logistics"
  - invented: `Telephone_2` key "", got "(417) 555-0190"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet**
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412"
  - invented: `blank:p0:29@4220,8461,4862,163` key "", got "Divorce"
- **ca-fl150-income-expense / cascade**
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyFor_ft[0]` key "Self-represented", got (blank)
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
- **ca-mc040-change-address / cascade**
  - wrong: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].TextField1[0]` key "Elena Marisol Vargas, 4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823", got "Elena Marisol Vargas, 4180 Cedar Glen Way, Apt 12B, Sacramento, CA 95823, Tel: (916) 555-0187, Email: elena.vargas@example.com"
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].Name[0]` key "Self-represented", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText1[0]` key "Daniel Robert Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText2[0]` key "915 Larkspur Lane", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText3[0]` key "Elk Grove", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText4[0]` key "CA 95758", got (blank)
- **intake-mayo-registration / cascade**
  - wrong: `Occup` key "Accounts Payable Specialist", got "(417) 555-0196"
  - wrong: `Emplo Stat` key "Full-time", got "Accounts Payable Specialist"
  - missed: `Spou, Emerg relation to pat` key "Brother", got (blank)
  - missed: `Prim ins co name` key "Heartland Example Health Plan", got (blank)
  - wrong: `Prim group no` key "77120-EX", got "Heartland Example Health Plan"
  - invented: `blank:p0:2@5329,2438,2247,164` key "", got "Single"
- **irs-w4-married / cascade**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J."
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield"
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true
  - missed: `topmostSubform[0].Page1[0].c1_2[0]` key true, got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got "4000"
  - wrong: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got "4000"
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / cascade**
  - missed: `1` key "3900.00", got (blank)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `Renting` key "X", got (blank)
  - wrong: `Name_2` key "Cedar Point Example Rentals LLC", got "Jamie Lee Sampleton"
  - wrong: `Phone` key "(918) 555-0175", got "(918) 555-0147"
  - wrong: `Address_2` key "77 Main St, Miami, OK 74354", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Address_3` key "905 Birch St, Joplin, MO 64801", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Landlord Name` key "Birchwood Example Properties", got "Cedar Point Example Rentals LLC"
  - wrong: `Landlord Phone` key "(417) 555-0158", got "(918) 555-0175"
  - wrong: `Date From` key "06/2019", got "08/2022"
  - wrong: `To` key "07/2022", got "Present"
  - missed: `Reason for Moving` key "To be closer to family", got (blank)
  - invented: `Address_4` key "", got "905 Birch St, Joplin, MO 64801"
  - invented: `Landlord Name_2` key "", got "Birchwood Example Properties"
  - invented: `Landlord Phone_2` key "", got "(417) 555-0158"
  - invented: `Date From_2` key "", got "06/2019"
  - invented: `To_2` key "", got "07/2022"
  - invented: `Reason for Moving_2` key "", got "To be closer to family"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank)
  - invented: `Monthly Gross` key "", got "3900.00"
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
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412"
  - wrong: `blank:p0:10@3699,3298,5421,163` key "1427 Maple Ridge Ct", got "1427 Maple Ridge Ct, Eau Claire, WI 54701"
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank)
  - wrong: `blank:p0:21@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got "3150 Cedar Bluff Rd, Chippewa Falls, WI 54729"
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank)
- **ca-fl150-income-expense / haiku-low**
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyName_ft[0]` key "Elena Marisol Vargas", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyStreet_ft[0]` key "4180 Cedar Glen Way, Apt 12B", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyCity_ft[0]` key "Sacramento", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyState_ft[0]` key "CA", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyZip_ft[0]` key "95823", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].Phone_ft[0]` key "(916) 555-0187", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].Email_ft[0]` key "elena.vargas@example.com", got (blank)
  - missed: `FL-150[0].Page1[0].StdP1Header_sf[0].AttyInfo[0].AttyFor_ft[0]` key "Self-represented", got (blank)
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
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].Name[0]` key "Self-represented", got (blank)
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].CourtInfo[0].MailingAdd_ft[0]` key "3341 Power Inn Road", got (blank)
  - missed: `MC-040[0].Page1[0].sign[0].printname[0]` key "Elena Marisol Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText1[0]` key "Daniel Robert Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText2[0]` key "915 Larkspur Lane", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText3[0]` key "Elk Grove", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText4[0]` key "CA 95758", got (blank)
- **intake-mayo-registration / haiku-low**
  - wrong: `Patient name` key "Jamie Lee Sampleton", got "Sampleton, Jamie Lee"
- **irs-w4-married / haiku-low**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J."
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield"
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got false
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true
  - missed: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got (blank)
  - missed: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got (blank)
- **irs-w9-llc / haiku-low**
  - missed: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]` key true, got (blank)
  - invented: `topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[5]` key false, got true
- **rental-modoc-ha / haiku-low**
  - missed: `1` key "3900.00", got (blank)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `Name_2` key "Cedar Point Example Rentals LLC", got (blank)
  - missed: `Phone` key "(918) 555-0175", got (blank)
  - missed: `Address_2` key "77 Main St, Miami, OK 74354", got (blank)
  - wrong: `Address_3` key "905 Birch St, Joplin, MO 64801", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Landlord Name` key "Birchwood Example Properties", got "Cedar Point Example Rentals LLC"
  - wrong: `Landlord Phone` key "(417) 555-0158", got "(918) 555-0175"
  - wrong: `Date From` key "06/2019", got "08/2022"
  - wrong: `To` key "07/2022", got "Present"
  - missed: `Reason for Moving` key "To be closer to family", got (blank)
  - invented: `Address_4` key "", got "905 Birch St, Joplin, MO 64801"
  - invented: `Landlord Name_2` key "", got "Birchwood Example Properties"
  - invented: `Landlord Phone_2` key "", got "(417) 555-0158"
  - invented: `Date From_2` key "", got "06/2019"
  - invented: `To_2` key "", got "07/2022"
  - invented: `Reason for Moving_2` key "", got "to be closer to family"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank)
  - invented: `Monthly Gross` key "", got "3900.00"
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
  - invented: `blank:p0:8@6849,2692,2565,148` key "", got "2025FA000412"
  - wrong: `blank:p0:10@3699,3298,5421,163` key "1427 Maple Ridge Ct", got "1427 Maple Ridge Ct, Eau Claire"
  - missed: `blank:p0:12@3699,3624,2698,163` key "Eau Claire", got (blank)
  - wrong: `blank:p0:21@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got "3150 Cedar Bluff Rd, Chippewa Falls"
  - missed: `blank:p0:23@3699,6058,2698,163` key "Chippewa Falls", got (blank)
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
- **ca-mc040-change-address / sonnet-low**
  - missed: `MC-040[0].Page1[0].StdP1Header_sf[0].AttyPartyInfo[0].Name[0]` key "Self-represented", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText1[0]` key "Daniel Robert Vargas", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText2[0]` key "915 Larkspur Lane", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText3[0]` key "Elk Grove", got (blank)
  - missed: `MC-040[0].Page2[0].List5[0].Lia[0].FillText4[0]` key "CA 95758", got (blank)
- **irs-w4-married / sonnet-low**
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_01[0]` key "Marcus J.", got (blank)
  - wrong: `topmostSubform[0].Page1[0].Step1a[0].f1_02[0]` key "Whitfield", got "Marcus J."
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_03[0]` key "1590 Cedar Bluff Drive", got (blank)
  - missed: `topmostSubform[0].Page1[0].Step1a[0].f1_04[0]` key "Dayton, OH 45419", got (blank)
  - invented: `topmostSubform[0].Page1[0].f1_05[0]` key "", got "Whitfield"
  - missed: `topmostSubform[0].Page1[0].c1_1[1]` key true, got (blank)
  - invented: `topmostSubform[0].Page1[0].c1_1[2]` key false, got true
  - missed: `topmostSubform[0].Page1[0].Step3_ReadOrder[0].f1_06[0]` key "4400", got (blank)
  - missed: `topmostSubform[0].Page1[0].f1_08[0]` key "4400", got (blank)
  - missed: `topmostSubform[0].Page1[0].f1_11[0]` key "25", got (blank)
  - invented: `topmostSubform[0].Page1[0].c1_3[0]` key false, got true
  - invented: `topmostSubform[0].Page1[0].f1_12[0]` key "", got "Harbor Point Logistics Inc., 2200 Example Industrial Parkway, Dayton, OH 45414"
- **rental-modoc-ha / sonnet-low**
  - missed: `1` key "3900.00", got (blank)
  - missed: `2` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `Name_2` key "Cedar Point Example Rentals LLC", got (blank)
  - missed: `Phone` key "(918) 555-0175", got (blank)
  - missed: `Address_2` key "77 Main St, Miami, OK 74354", got (blank)
  - wrong: `Address_3` key "905 Birch St, Joplin, MO 64801", got "418 Willow Bend Rd, Apt 3, Miami, OK 74354"
  - wrong: `Landlord Name` key "Birchwood Example Properties", got "Cedar Point Example Rentals LLC"
  - wrong: `Landlord Phone` key "(417) 555-0158", got "(918) 555-0175"
  - wrong: `Date From` key "06/2019", got "08/2022"
  - missed: `To` key "07/2022", got (blank)
  - missed: `Reason for Moving` key "To be closer to family", got (blank)
  - invented: `Address_4` key "", got "905 Birch St, Joplin, MO 64801"
  - invented: `Landlord Name_2` key "", got "Birchwood Example Properties"
  - invented: `Landlord Phone_2` key "", got "(417) 555-0158"
  - invented: `Date From_2` key "", got "06/2019"
  - invented: `To_2` key "", got "07/2022"
  - invented: `Reason for Moving_2` key "", got "To be closer to family"
  - missed: `Name_3` key "Gregory Hale", got (blank)
  - missed: `Address 1` key "2200 Commerce Way", got (blank)
  - missed: `Address 2` key "Joplin, MO 64801", got (blank)
  - missed: `undefined_4` key "555", got (blank)
  - missed: `undefined_5` key "0193", got (blank)
  - missed: `Text251` key "417", got (blank)
  - missed: `Monthly Gross 1` key "Jamie Lee Sampleton", got (blank)
  - missed: `Monthly Gross 2` key "Since 03/15/2021", got (blank)
  - invented: `Printed Name of Applicant` key "", got "Jamie Lee Sampleton"
  - invented: `Printed Name of Applicant_2` key "", got "Jamie Lee Sampleton"
  - missed: `Text256` key "Jamie Lee Sampleton", got (blank)
  - missed: `Text257` key "Prairie Ridge Example Logistics", got (blank)
  - missed: `NAME print` key "Jamie Lee Sampleton", got (blank)
- **wi-fa4134v-mediation / sonnet-low**
  - invented: `blank:p0:4@6044,1275,647,163` key "", got "Dana Marie Kowalski and Ryan Thomas Kowalski"
  - missed: `blank:p0:21@3699,5732,5421,163` key "3150 Cedar Bluff Rd", got (blank)
  - invented: `blank:p0:22@3699,5894,5421,163` key "", got "3150 Cedar Bluff Rd"
