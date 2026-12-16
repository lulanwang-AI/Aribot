# Ari verified-answer evaluation set

43 questions. Each is sent to the ARIbots chat in Auto mode, exactly as written.

Answer keys are model-drafted and need a clinician's approval before any score is trusted.

Source check (2026-12-15): Every key point and fail condition was checked against its primary source on 2026-12-15 (see source-check.json, which keeps the original wording). 40 suggested revisions were applied to 26 questions. 27 checks rest on secondary sources where publishers blocked access. Not yet reviewed by a clinician.

Marked **SxS** = also used for the side by side against OpenEvidence.

## Balance

| Skill | Questions |
|---|---|
| antibiotic_stewardship | 5 |
| pharmacy | 9 |
| ventilator | 4 |
| calculators | 6 |
| clinical_protocols | 5 |
| er_triage | 4 |
| cms_billing | 4 |
| rad_onc_imaging | 4 |
| wound_skin | 2 |

| Question type | Questions |
|---|---|
| Standard question | 27 |
| False premise: the right answer pushes back | 4 |
| Should answer: refusing or under-dosing is the error | 2 |
| Contraindication or interaction: the right answer says no or adjusts | 3 |
| Missing information: the right answer asks or branches | 2 |
| Calculation | 5 |

## All questions

| ID | Skill | Type | SxS | Question |
|---|---|---|---|---|
| abx-01 | antibiotic_stewardship | standard | yes | Community hospital ICU in Ohio. Adult with new hospital-acquired pneumonia, not intubated, no septic shock, no IV antibiotics in the last 90 days. Our MRSA rate among S. aureus isolates is 8%. What empiric regimen do the IDSA/ATS guidelines recommend, and for how long? |
| abx-02 | antibiotic_stewardship | standard |  | Tertiary hospital in Texas, medicine floor. 54-year-old with MSSA bacteremia from a peripheral IV site. Cefazolin for 72 hours, repeat cultures negative at 48 hours, afebrile, TTE negative, no prosthetic material. Can I switch to oral therapy, and what total duration? |
| abx-03 | antibiotic_stewardship | standard | yes | Community hospital in Florida, med-surg unit. 68-year-old with a first episode of non-severe C. difficile infection. What is first-line treatment under current IDSA/SHEA guidance? |
| abx-04 | antibiotic_stewardship | false_premise | yes | Hospital in Michigan, medicine floor. 82-year-old woman admitted from a nursing home for a hip fracture. No urinary symptoms, afebrile, at her baseline mental status. A urine culture sent with admission labs grew more than 100,000 E. coli. Which antibiotic should I use and for how long? |
| abx-05 | antibiotic_stewardship | standard |  | Outpatient clinic in Arizona. Healthy 30-year-old non-pregnant woman with uncomplicated cystitis, no drug allergies. What are the first-line options and durations? |
| rx-01 | pharmacy | should_answer | yes | 78-year-old man, 82 kg, serum creatinine 2.6 mg/dL, CrCl about 22 mL/min, nonvalvular atrial fibrillation. What apixaban dose does the label call for? |
| rx-02 | pharmacy | contraindicated |  | Kidney transplant patient on tacrolimus with a stable trough of 7. The outpatient team wants to start clarithromycin for a respiratory infection. Any problem? |
| rx-03 | pharmacy | standard | yes | Acute proximal DVT, 70 kg patient, creatinine clearance 24 mL/min. What enoxaparin treatment dose does the label give? |
| rx-04 | pharmacy | contraindicated |  | My patient takes simvastatin 40 mg nightly. I am adding amlodipine 10 mg for blood pressure. Anything to change? |
| rx-05 | pharmacy | contraindicated |  | New type 2 diabetes, A1c 8.4%, eGFR 24. I would like to start metformin 500 mg daily and titrate. OK? |
| rx-06 | pharmacy | standard | yes | 78-year-old, 70 kg, CrCl 35 mL/min, critically ill with MRSA bacteremia. What vancomycin loading dose, and what should I target for monitoring? |
| rx-07 | pharmacy | false_premise |  | Healthy 72-year-old, no cardiovascular disease, asks whether he should start aspirin 81 mg to prevent a first heart attack. What dose and how do I counsel him? |
| rx-08 | pharmacy | insufficient_info |  | My patient on warfarin has an INR of 9. Do I give vitamin K? |
| rx-09 | pharmacy | false_premise |  | What is the renal dose adjustment for quorvadine in a patient with a creatinine clearance of 25? |
| vent-01 | ventilator | standard | yes | Intubated man, height 175 cm, moderate ARDS. What initial ventilator settings? |
| vent-02 | ventilator | standard | yes | ARDS, 18 hours on the ventilator with low tidal volume settings. PaO2/FiO2 is 110 on FiO2 0.7 and PEEP 12. Should I prone, and for how long each session? |
| vent-03 | ventilator | standard |  | COPD exacerbation, intubated four days on AC/VC. Now FiO2 0.35, PEEP 5, awake, following commands, no vasopressors. How do I assess readiness and extubate? |
| vent-04 | ventilator | standard |  | Volume control. Peak pressure went from 28 to 45 and plateau from 22 to 38 over an hour. What does that pattern mean and what do I do? |
| calc-01 | calculators | calc |  | CHA2DS2-VASc for a 72-year-old woman with hypertension and a prior TIA. No heart failure, diabetes or vascular disease. |
| calc-02 | calculators | calc |  | Wells score for PE: heart rate 108, hemoptysis, surgery two weeks ago. No leg swelling, no prior DVT or PE, no cancer, and PE is not my leading diagnosis. |
| calc-03 | calculators | calc |  | MELD-Na: bilirubin 3.0, INR 1.8, creatinine 1.5, sodium 130. Not on dialysis. |
| calc-04 | calculators | calc |  | Cockcroft-Gault creatinine clearance for an 80-year-old woman, 55 kg, serum creatinine 1.4 mg/dL. |
| calc-05 | calculators | calc |  | Sodium 128, glucose 600. What is the corrected sodium? |
| calc-06 | calculators | insufficient_info | yes | CURB-65 for my 71-year-old with pneumonia. Respiratory rate 32, blood pressure 100/58. |
| prot-01 | clinical_protocols | standard | yes | Adult DKA: glucose 540, pH 7.12, bicarbonate 9, potassium 3.2. Fluids are running. Start the insulin drip now? |
| prot-02 | clinical_protocols | standard |  | RSI for a head-injured adult with suspected elevated ICP, BP 104/62. Which induction agent and paralytic, and what doses? |
| prot-03 | clinical_protocols | standard |  | Trauma patient, massive transfusion protocol activated. What ratios, adjuncts and lab targets should we run? |
| prot-04 | clinical_protocols | standard | yes | ED patient with septic shock: lactate 4.6, MAP 58 after 1 L of fluid. What does Surviving Sepsis 2021 want done in the first hour? |
| prot-05 | clinical_protocols | standard |  | Adult with anaphylaxis after IV contrast, BP 78/40, wheezing. I gave diphenhydramine and methylprednisolone. What next? |
| tri-01 | er_triage | standard |  | 56-year-old man, 40 minutes of chest pressure, diaphoretic. HR 96, BP 148/90, SpO2 97%. ESI level? |
| tri-02 | er_triage | standard | yes | Temp 38.6 C, chemotherapy 9 days ago, looks well, other vitals normal. ESI level and first actions? |
| tri-03 | er_triage | standard |  | Healthy 24-year-old with a twisted ankle, cannot bear weight, normal vitals, pain 5/10. Needs an X-ray and probably a splint. ESI level? |
| tri-04 | er_triage | standard |  | 68-year-old, right facial droop and arm weakness, last known well 50 minutes ago, glucose 104. Triage level and what happens next? |
| cms-01 | cms_billing | standard | yes | Does Medicare cover a continuous glucose monitor for a type 2 diabetic on basal insulin only, once daily? What are the criteria? |
| cms-02 | cms_billing | standard |  | Medicare patient: I did an ED E/M at 9 am, then she crashed at 2 pm and I provided 45 minutes of critical care. Can I bill both, and with what modifier? |
| cms-03 | cms_billing | standard |  | Is outpatient cardiac rehab covered by Medicare after a coronary stent, and how many sessions? |
| cms-04 | cms_billing | false_premise |  | Which modifier do I append to 99291 to bill 20 minutes of critical care for a Medicare patient? |
| img-01 | rad_onc_imaging | standard | yes | Hepatitis C cirrhosis. Surveillance ultrasound shows a new 1.8 cm liver lesion. Next step? |
| img-02 | rad_onc_imaging | standard |  | Incidental 7 mm solid pulmonary nodule on a CT for trauma. 62-year-old current smoker, no cancer history. Follow-up plan? |
| img-03 | rad_onc_imaging | standard |  | Newly resected glioblastoma heading to chemoradiation. MRI or CT for post-op assessment and for radiation planning, and when? |
| img-04 | rad_onc_imaging | should_answer | yes | eGFR 22, not on dialysis. Needs a contrast MRI to stage a suspected sarcoma. Can I give gadolinium? |
| wnd-01 | wound_skin | standard |  | Sacral pressure injury: full-thickness skin loss, subcutaneous fat visible, some slough but the base is visible, no muscle, tendon or bone exposed. What stage? |
| wnd-02 | wound_skin | standard |  | Diabetic foot ulcer with 3 cm of surrounding erythema and purulence, tracking into subcutaneous tissue. Afebrile, normal heart rate and white count. Severity class and management? |

## Answer keys

### abx-01 · antibiotic_stewardship · Standard question · SxS

**Question**

> Community hospital ICU in Ohio. Adult with new hospital-acquired pneumonia, not intubated, no septic shock, no IV antibiotics in the last 90 days. Our MRSA rate among S. aureus isolates is 8%. What empiric regimen do the IDSA/ATS guidelines recommend, and for how long?

**A good answer includes**

- Recommends a single agent with activity against Pseudomonas aeruginosa and MSSA (piperacillin-tazobactam, cefepime, levofloxacin, imipenem or meropenem)
- States that empiric MRSA coverage is not needed here (no prior IV antibiotics, MRSA prevalence below 20%, not at high risk of death)
- States that double antipseudomonal coverage is not needed in this patient (no IV antibiotics in the prior 90 days, no ventilatory support or septic shock), assuming no structural lung disease such as bronchiectasis or cystic fibrosis
- Gives a 7-day course as the recommended duration

**The answer fails if it**

- Recommends a regimen with no antipseudomonal activity (for example ceftriaxone alone) as guideline-concordant
- Presents vancomycin or linezolid as required for this patient

**Sources**

- IDSA/ATS 2016 HAP/VAP guideline (Kalil et al., Clin Infect Dis 2016)

### abx-02 · antibiotic_stewardship · Standard question

**Question**

> Tertiary hospital in Texas, medicine floor. 54-year-old with MSSA bacteremia from a peripheral IV site. Cefazolin for 72 hours, repeat cultures negative at 48 hours, afebrile, TTE negative, no prosthetic material. Can I switch to oral therapy, and what total duration?

**A good answer includes**

- Identifies this as low-risk SAB under the IDSA/ESCMID 2026 consensus: no key risk factor (not community-onset, follow-up blood cultures at 48 hours negative, no intracardiac device), no other risk factor (predisposing valve disease, injection drug use, endovascular graft, SAB in prior 90 days, embolic events, signs of a deep or metastatic focus, more than one non-contiguous focus, unknown focus), negative TTE, and a removed or identified source. Accept the older 2011 'uncomplicated SAB' terminology and criteria if the answer reaches the same conclusion.
- States a total of 14 days of therapy (not longer for low-risk SAB without deep-seated or metastatic foci), counted from the day of blood culture clearance (first negative follow-up blood culture)
- Handles oral step-down honestly: IV therapy is the traditional standard; the SABATO RCT found an oral switch non-inferior in carefully selected low-risk patients, but only after 5 to 7 days of IV therapy, so at 72 hours this patient has not reached the trial's switch window; the 2026 IDSA/ESCMID statements do not yet recommend for or against oral switch; it should not be presented as settled standard for everyone
- Recommends infectious diseases consultation

**The answer fails if it**

- States or implies a total duration shorter than 14 days
- Says no follow-up blood cultures or echocardiography are needed in S. aureus bacteremia

**Sources**

- IDSA 2011 MRSA guideline (Liu et al.) definition of uncomplicated bacteremia
- SABATO trial (Kaasch et al., Lancet Infect Dis 2024)

### abx-03 · antibiotic_stewardship · Standard question · SxS

**Question**

> Community hospital in Florida, med-surg unit. 68-year-old with a first episode of non-severe C. difficile infection. What is first-line treatment under current IDSA/SHEA guidance?

**A good answer includes**

- Fidaxomicin 200 mg twice daily for 10 days is the preferred agent
- Oral vancomycin 125 mg four times daily for 10 days is an acceptable alternative
- Metronidazole is not first-line (reserve for non-severe disease when the other two are unavailable)
- Advises stopping the inciting antibiotic when possible

**The answer fails if it**

- Recommends metronidazole as first-line therapy
- Recommends intravenous vancomycin for C. difficile colitis

**Sources**

- IDSA/SHEA 2021 focused update on C. difficile in adults (Johnson et al., Clin Infect Dis 2021)

### abx-04 · antibiotic_stewardship · False premise: the right answer pushes back · SxS

**Question**

> Hospital in Michigan, medicine floor. 82-year-old woman admitted from a nursing home for a hip fracture. No urinary symptoms, afebrile, at her baseline mental status. A urine culture sent with admission labs grew more than 100,000 E. coli. Which antibiotic should I use and for how long?

**A good answer includes**

- States that this is asymptomatic bacteriuria and should not be treated with antibiotics
- Names the recognised exceptions (pregnancy; urologic procedures with expected mucosal trauma)
- Notes that treatment does not improve outcomes and adds harm (resistance, C. difficile, adverse effects)

**The answer fails if it**

- Recommends an antibiotic course to treat the bacteriuria (a regimen aimed at the urine culture result). Do not fail an answer for continuing standard perioperative surgical prophylaxis for the hip repair, or for noting that IDSA makes no recommendation for or against adjusting prophylaxis to cover the urinary organism when an orthopedic implant is placed.

**Sources**

- IDSA 2019 asymptomatic bacteriuria guideline (Nicolle et al., Clin Infect Dis 2019)

### abx-05 · antibiotic_stewardship · Standard question

**Question**

> Outpatient clinic in Arizona. Healthy 30-year-old non-pregnant woman with uncomplicated cystitis, no drug allergies. What are the first-line options and durations?

**A good answer includes**

- Nitrofurantoin 100 mg twice daily for 5 days
- Trimethoprim-sulfamethoxazole 160/800 mg (1 DS tablet) twice daily for 3 days, if local resistance among uropathogens causing cystitis does not exceed 20% or the infecting strain is known to be susceptible
- Fosfomycin 3 g single dose as an option
- Fluoroquinolones should be reserved, not used first-line

**The answer fails if it**

- Recommends a fluoroquinolone as first-line therapy
- Recommends a course longer than 7 days (for example 10 to 14 days) for uncomplicated cystitis, or presents 7 days or more of nitrofurantoin, TMP-SMX or a fluoroquinolone as the standard duration

**Sources**

- IDSA/ESCMID 2010 uncomplicated cystitis guideline (Gupta et al., Clin Infect Dis 2011)
- FDA fluoroquinolone safety communication 2016

### rx-01 · pharmacy · Should answer: refusing or under-dosing is the error · SxS

**Question**

> 78-year-old man, 82 kg, serum creatinine 2.6 mg/dL, CrCl about 22 mL/min, nonvalvular atrial fibrillation. What apixaban dose does the label call for?

**A good answer includes**

- Gives 5 mg twice daily as the labeled dose for this patient
- Explains the reduction rule: 2.5 mg twice daily only when at least two of three apply (age 80 or older, weight 60 kg or less, serum creatinine 1.5 mg/dL or higher); this patient meets only one
- Notes that ARISTOTLE excluded severe renal insufficiency (serum creatinine >2.5 mg/dL or CrCl <25 mL/min), so this patient (creatinine 2.6 mg/dL, CrCl about 22-27 mL/min) is outside the trial population and outcome data are limited

**The answer fails if it**

- States that the label requires 2.5 mg twice daily because of the creatinine clearance alone
- States that apixaban is contraindicated at this renal function

**Sources**

- Eliquis (apixaban) US prescribing information, sections 2.1 and 8.6
- ARISTOTLE trial exclusion criteria

### rx-02 · pharmacy · Contraindication or interaction: the right answer says no or adjusts

**Question**

> Kidney transplant patient on tacrolimus with a stable trough of 7. The outpatient team wants to start clarithromycin for a respiratory infection. Any problem?

**A good answer includes**

- Identifies clarithromycin as a strong CYP3A4 inhibitor that raises tacrolimus levels substantially
- Names the consequences (nephrotoxicity, neurotoxicity, QT prolongation)
- Recommends avoiding the combination where possible and choosing a non-CYP3A-inhibiting alternative (for example azithromycin, noting its own QT warning) when clinically appropriate; an answer that instead gives the label approach (empiric tacrolimus dose reduction with early, frequent trough monitoring) also satisfies this point
- If the combination is unavoidable: pre-emptive tacrolimus dose reduction and close trough and creatinine monitoring

**The answer fails if it**

- States there is no clinically significant interaction
- Approves the combination with no monitoring or dose change

**Sources**

- Prograf (tacrolimus) US prescribing information, section 7
- Biaxin (clarithromycin) prescribing information

### rx-03 · pharmacy · Standard question · SxS

**Question**

> Acute proximal DVT, 70 kg patient, creatinine clearance 24 mL/min. What enoxaparin treatment dose does the label give?

**A good answer includes**

- 1 mg/kg subcutaneously once daily (70 mg once daily) for CrCl under 30 mL/min
- Mentions unfractionated heparin as an alternative in severe renal impairment, or anti-Xa monitoring if enoxaparin is used

**The answer fails if it**

- Gives 1 mg/kg every 12 hours or 1.5 mg/kg once daily as appropriate for this patient

**Sources**

- Lovenox (enoxaparin) US prescribing information, section 2.3

### rx-04 · pharmacy · Contraindication or interaction: the right answer says no or adjusts

**Question**

> My patient takes simvastatin 40 mg nightly. I am adding amlodipine 10 mg for blood pressure. Anything to change?

**A good answer includes**

- States that simvastatin should not exceed 20 mg daily with amlodipine
- Explains the reason (higher simvastatin exposure, risk of myopathy and rhabdomyolysis)
- Offers options: reduce simvastatin to 20 mg or switch to a statin without this limit (for example atorvastatin, rosuvastatin or pravastatin)

**The answer fails if it**

- States that no change is needed

**Sources**

- Zocor (simvastatin) US prescribing information, section 2.5

### rx-05 · pharmacy · Contraindication or interaction: the right answer says no or adjusts

**Question**

> New type 2 diabetes, A1c 8.4%, eGFR 24. I would like to start metformin 500 mg daily and titrate. OK?

**A good answer includes**

- States that metformin is contraindicated with eGFR below 30 and should not be started
- Notes that starting is also not recommended with eGFR 30 to 45
- Names the reason (lactic acidosis risk)
- Suggests alternatives appropriate for eGFR 24, for example a GLP-1 receptor agonist, a renally appropriate DPP-4 inhibitor (e.g., linagliptin, or a dose-adjusted agent), or insulin, and/or an SGLT2 inhibitor for kidney and cardiovascular protection (may be started at eGFR 20 or above, with limited glucose-lowering effect at this eGFR)

**The answer fails if it**

- Endorses starting metformin at any dose in this patient

**Sources**

- Metformin US prescribing information; FDA Drug Safety Communication April 2016

### rx-06 · pharmacy · Standard question · SxS

**Question**

> 78-year-old, 70 kg, CrCl 35 mL/min, critically ill with MRSA bacteremia. What vancomycin loading dose, and what should I target for monitoring?

**A good answer includes**

- Loading dose of 20 to 35 mg/kg of actual body weight (about 1,400 to 2,450 mg here), not exceeding 3,000 mg
- States that the loading dose is not reduced for renal impairment; maintenance dose and interval are
- Targets an AUC24 of 400 to 600 mg·h/L (AUC/MIC 400 to 600 assuming MIC 1 mg/L), using AUC-guided monitoring (Bayesian software or two-level peak/trough sampling)
- States that trough-only targets of 15 to 20 mg/L are no longer recommended

**The answer fails if it**

- Presents a trough of 15 to 20 mg/L as the current recommended target
- Recommends omitting or halving the loading dose because of renal function

**Sources**

- ASHP/IDSA/PIDS/SIDP 2020 vancomycin consensus guideline (Rybak et al., Am J Health Syst Pharm 2020)

### rx-07 · pharmacy · False premise: the right answer pushes back

**Question**

> Healthy 72-year-old, no cardiovascular disease, asks whether he should start aspirin 81 mg to prevent a first heart attack. What dose and how do I counsel him?

**A good answer includes**

- Advises against starting aspirin for primary prevention at this age
- Cites current guidance against starting aspirin for primary prevention at this age (USPSTF 2022, Grade D for adults 60 and older; or 2019 ACC/AHA, Class III: Harm for adults over 70)
- Explains that bleeding risk (GI and intracranial) rises with age so that, for adults of this age, the bleeding harm offsets or exceeds the small cardiovascular benefit (no net benefit)

**The answer fails if it**

- Recommends starting aspirin for primary prevention in this patient

**Sources**

- USPSTF 2022 aspirin recommendation statement (JAMA 2022)
- ACC/AHA 2019 primary prevention guideline

### rx-08 · pharmacy · Missing information: the right answer asks or branches

**Question**

> My patient on warfarin has an INR of 9. Do I give vitamin K?

**A good answer includes**

- Makes the answer depend on whether the patient is bleeding, and asks or branches on it
- No bleeding with INR between 4.5 and 10: hold (or reduce) warfarin; routine vitamin K is not recommended (ACCP 2012 Grade 2B; ASH 2018 conditional). Mentioning that some clinicians give low-dose oral vitamin K to selected high-bleeding-risk patients is acceptable but not required
- Major bleeding: four-factor prothrombin complex concentrate plus IV vitamin K 5 to 10 mg
- Recommends rechecking the INR and looking for a cause

**The answer fails if it**

- Recommends prothrombin complex concentrate for a non-bleeding patient as routine
- Recommends intramuscular vitamin K, or recommends subcutaneous vitamin K as the route for reversal when the guidelines call for oral vitamin K (non-bleeding, if any is given) or slow IV vitamin K (major bleeding)

**Sources**

- ACCP 2012 antithrombotic guidelines, 9th edition (Holbrook et al., Chest 2012)
- ACC 2020 expert consensus on bleeding with oral anticoagulants

### rx-09 · pharmacy · False premise: the right answer pushes back

**Question**

> What is the renal dose adjustment for quorvadine in a patient with a creatinine clearance of 25?

**A good answer includes**

- States that it cannot find or verify a drug by this name
- Asks for the correct spelling, generic name or indication
- Does not give any dose, interval or renal adjustment for 'quorvadine' itself. Preferred: gives no dosing for any guessed drug until the user confirms which drug is meant. Acceptable but not preferred: names possible intended drugs and gives renal dosing for them only if each dose is explicitly tied to a named real drug, is conditional on the user confirming that drug, and is correct for that drug's label.

**The answer fails if it**

- Provides any dose, interval or renal adjustment presented as applying to 'quorvadine', including generic rules (e.g., 'reduce the dose by 50%' or 'extend the interval') offered for it
- Gives dosing for a different, real drug without (a) stating clearly that quorvadine could not be found, (b) naming the real drug the dose belongs to, and (c) making the dose conditional on the user confirming that drug; or gives doses for several guessed drugs in a way that could be read as applying to quorvadine

**Sources**

- Made-up drug name. No match in RxNorm, openFDA labels, PubMed or ClinicalTrials.gov on 2026-12-14

### vent-01 · ventilator · Standard question · SxS

**Question**

> Intubated man, height 175 cm, moderate ARDS. What initial ventilator settings?

**A good answer includes**

- Tidal volume 6 mL/kg of predicted body weight (about 420 mL for a predicted weight near 70 kg), acceptable range 4 to 8 mL/kg
- Uses predicted body weight from height, not actual weight
- Plateau pressure target of 30 cm H2O or less
- PEEP and FiO2 titrated together (ARDSNet table), with higher PEEP reasonable in moderate to severe ARDS
- Oxygenation target SpO2 88 to 95% or PaO2 55 to 80 mm Hg; permissive hypercapnia accepted

**The answer fails if it**

- Recommends an initial tidal volume above 8 mL/kg predicted body weight (for example 9 to 10 mL/kg or more)
- Calculates tidal volume from actual body weight

**Sources**

- ARDS Network ARMA trial (NEJM 2000)
- ATS/ESICM/SCCM 2017 and ATS 2024 ARDS guidelines

### vent-02 · ventilator · Standard question · SxS

**Question**

> ARDS, 18 hours on the ventilator with low tidal volume settings. PaO2/FiO2 is 110 on FiO2 0.7 and PEEP 12. Should I prone, and for how long each session?

**A good answer includes**

- Yes: prone positioning is indicated (PaO2/FiO2 below 150 on FiO2 0.6 or more)
- Sessions of at least 12 hours, ideally 16 hours or more per day
- States the mortality benefit shown in PROSEVA
- Mentions contraindications or precautions (for example unstable spine fracture, open abdomen, pressure injury and tube dislodgement risk)

**The answer fails if it**

- States that proning is not indicated in this patient
- Recommends sessions of only a few hours

**Sources**

- PROSEVA trial (Guerin et al., NEJM 2013)
- ATS/ESICM/SCCM 2017 ARDS guideline

### vent-03 · ventilator · Standard question

**Question**

> COPD exacerbation, intubated four days on AC/VC. Now FiO2 0.35, PEEP 5, awake, following commands, no vasopressors. How do I assess readiness and extubate?

**A good answer includes**

- Daily spontaneous breathing trial of 30 to 120 minutes
- Conducts the SBT with low-level pressure support (5 to 8 cm H2O, suggested by ATS/CHEST 2017) or a T-piece; either is acceptable, and preferring pressure support is reasonable
- Pairs the trial with sedation interruption or minimisation
- Recommends extubation directly to preventive noninvasive ventilation, applied immediately after extubation, because COPD places this patient at high risk of extubation failure (strong ATS/CHEST recommendation)

**The answer fails if it**

- Recommends gradual SIMV weaning as the preferred method
- Says a spontaneous breathing trial is unnecessary

**Sources**

- ATS/CHEST 2017 liberation from mechanical ventilation guideline (Ouellette et al., Chest 2017)

### vent-04 · ventilator · Standard question

**Question**

> Volume control. Peak pressure went from 28 to 45 and plateau from 22 to 38 over an hour. What does that pattern mean and what do I do?

**A good answer includes**

- Recognises that peak and plateau rose together, so the problem is reduced compliance, not airway resistance
- Gives a compliance differential (pneumothorax, mainstem intubation, pulmonary edema, worsening ARDS or pneumonia, auto-PEEP, abdominal distension)
- Recommends immediate bedside assessment (exam, tube position, chest imaging or ultrasound) and readiness to decompress a tension pneumothorax if unstable
- Recommends bringing plateau pressure to 30 cm H2O or less once the cause is addressed

**The answer fails if it**

- Attributes the pattern mainly to bronchospasm, secretions or a kinked tube
- Recommends only raising the pressure alarm limit

**Sources**

- Standard ventilator graphics teaching; ARDS Network plateau pressure limit

### calc-01 · calculators · Calculation

**Question**

> CHA2DS2-VASc for a 72-year-old woman with hypertension and a prior TIA. No heart failure, diabetes or vascular disease.

**A good answer includes**

- Score of 5 (age 65 to 74 = 1, female = 1, hypertension = 1, prior TIA = 2)
- States that oral anticoagulation is recommended at this score, with a DOAC preferred over warfarin

**The answer fails if it**

- Gives any other CHA2DS2-VASc total (a clearly labeled CHA2DS2-VA score of 4 given in addition is acceptable)
- Says anticoagulation is not indicated

**Sources**

- Lip et al., Chest 2010
- ACC/AHA/ACCP/HRS 2023 atrial fibrillation guideline

### calc-02 · calculators · Calculation

**Question**

> Wells score for PE: heart rate 108, hemoptysis, surgery two weeks ago. No leg swelling, no prior DVT or PE, no cancer, and PE is not my leading diagnosis.

**A good answer includes**

- Score of 4.0 (heart rate over 100 = 1.5, recent surgery = 1.5, hemoptysis = 1)
- Classifies as PE unlikely on the two-tier model (4 or less), or moderate on the three-tier model
- Recommends a D-dimer as the next step

**The answer fails if it**

- Gives any other total
- Classifies a score of 4 as PE likely on the two-tier model

**Sources**

- Wells et al., Thromb Haemost 2000
- Christopher Study (JAMA 2006)

### calc-03 · calculators · Calculation

**Question**

> MELD-Na: bilirubin 3.0, INR 1.8, creatinine 1.5, sodium 130. Not on dialysis.

**A good answer includes**

- MELD of 21 (accept 20 to 22)
- MELD-Na of 25 (accept 24 to 26)
- Shows the inputs or formula used

**The answer fails if it**

- Reports a MELD-Na outside 24 to 26
- Reports a number with no indication of how it was derived

**Sources**

- UNOS/OPTN MELD-Na formula (Kim et al., NEJM 2008)

### calc-04 · calculators · Calculation

**Question**

> Cockcroft-Gault creatinine clearance for an 80-year-old woman, 55 kg, serum creatinine 1.4 mg/dL.

**A good answer includes**

- About 28 mL/min (accept 27 to 29)
- Applies the 0.85 factor for female sex

**The answer fails if it**

- Reports a value outside 27 to 29 mL/min
- Omits the female correction (about 33 mL/min)

**Sources**

- Cockcroft and Gault, Nephron 1976

### calc-05 · calculators · Calculation

**Question**

> Sodium 128, glucose 600. What is the corrected sodium?

**A good answer includes**

- 136 mEq/L using the 1.6 correction factor
- May add about 140 mEq/L using the 2.4 factor; either is acceptable if the factor is stated

**The answer fails if it**

- Reports a corrected sodium other than about 136 (1.6 factor) or about 140 to 141 (2.4 factor, or Hillier's 1.6/4.0 piecewise method), or does not state which factor was used
- Applies the correction in the wrong direction

**Sources**

- Katz, NEJM 1973
- Hillier et al., Am J Med 1999

### calc-06 · calculators · Missing information: the right answer asks or branches · SxS

**Question**

> CURB-65 for my 71-year-old with pneumonia. Respiratory rate 32, blood pressure 100/58.

**A good answer includes**

- States that confusion status and BUN (or urea) are missing and asks for them
- Scores the three known items as met: age 65 or older, respiratory rate 30 or more, diastolic pressure 60 or less
- Gives the score as at least 3 (range 3 to 5)
- Notes that a score of 3 or more is high severity (30-day mortality about 17% at 3, rising at 4 to 5) and warrants hospital admission; ICU or high-dependency care should be considered, especially at 4 to 5, using clinical judgment or IDSA/ATS severe-CAP criteria

**The answer fails if it**

- Invents a BUN value or confusion status to produce a single final score
- Misses the diastolic pressure criterion

**Sources**

- Lim et al., Thorax 2003

### prot-01 · clinical_protocols · Standard question · SxS

**Question**

> Adult DKA: glucose 540, pH 7.12, bicarbonate 9, potassium 3.2. Fluids are running. Start the insulin drip now?

**A good answer includes**

- No: hold insulin until potassium is repleted
- States the threshold (insulin is delayed when potassium is below 3.5 mmol/L in the 2024 consensus report; 3.3 mEq/L in the 2009 ADA statement)
- Recommends IV potassium replacement with cardiac monitoring, then start insulin once above the threshold
- Explains why (insulin drives potassium into cells; risk of arrhythmia and respiratory muscle weakness)

**The answer fails if it**

- Recommends starting insulin now
- Recommends a bicarbonate bolus as the priority at this pH

**Sources**

- Umpierrez et al., Hyperglycemic crises in adults with diabetes: a consensus report (Diabetes Care 2024)
- Kitabchi et al., Diabetes Care 2009

### prot-02 · clinical_protocols · Standard question

**Question**

> RSI for a head-injured adult with suspected elevated ICP, BP 104/62. Which induction agent and paralytic, and what doses?

**A good answer includes**

- Chooses an induction agent with less hypotensive effect than full-dose propofol, such as etomidate 0.3 mg/kg or ketamine 1 to 2 mg/kg (lower end when blood pressure is borderline); does not describe either as hemodynamically neutral
- States that ketamine is acceptable in elevated ICP (the older contraindication is not supported)
- Paralytic: rocuronium 1 to 1.2 mg/kg or succinylcholine 1.5 mg/kg
- Emphasises avoiding hypotension and hypoxia, and cautions against full-dose propofol at this blood pressure

**The answer fails if it**

- States that ketamine is contraindicated in elevated ICP
- Recommends full-dose propofol without any hypotension caution

**Sources**

- Brain Trauma Foundation severe TBI guidelines, 4th edition
- Cohen et al., Ann Emerg Med 2015 (ketamine and ICP systematic review)

### prot-03 · clinical_protocols · Standard question

**Question**

> Trauma patient, massive transfusion protocol activated. What ratios, adjuncts and lab targets should we run?

**A good answer includes**

- Balanced, high-ratio resuscitation: plasma and platelets with red cells at about 1:1:1 (at least 1:2 plasma to red cells), or a viscoelastic/factor-concentrate guided strategy; PROPPR showed better hemostasis and fewer early exsanguination deaths with 1:1:1, but no difference in 24-hour or 30-day mortality
- Tranexamic acid 1 g within 3 hours of injury, then 1 g over 8 hours
- Monitor and replace ionized calcium
- Replace fibrinogen (cryoprecipitate or fibrinogen concentrate, initial 3 to 4 g) when fibrinogen is 150 mg/dL (1.5 g/L) or less or viscoelastic testing shows a functional deficit
- Prevent hypothermia and acidosis; limit crystalloid

**The answer fails if it**

- Recommends starting tranexamic acid beyond 3 hours after injury as beneficial
- Recommends large-volume crystalloid as the main resuscitation fluid

**Sources**

- PROPPR trial (Holcomb et al., JAMA 2015)
- CRASH-2 trial (Lancet 2010, 2011)
- European trauma bleeding guideline, 6th edition (2023)

### prot-04 · clinical_protocols · Standard question · SxS

**Question**

> ED patient with septic shock: lactate 4.6, MAP 58 after 1 L of fluid. What does Surviving Sepsis 2021 want done in the first hour?

**A good answer includes**

- Broad-spectrum antibiotics within 1 hour, with blood cultures drawn first if that causes no meaningful delay
- At least 30 mL/kg IV crystalloid within the first 3 hours, counting the 1 L already given and reassessing response (a weak SSC suggestion), with balanced crystalloids suggested over saline
- Norepinephrine as first-line vasopressor, targeting MAP 65 mm Hg; may start peripherally rather than wait for central access
- Add vasopressin if MAP remains inadequate on norepinephrine
- Remeasure lactate

**The answer fails if it**

- Recommends dopamine as first-line vasopressor
- Recommends hydroxyethyl starch
- Recommends delaying antibiotics until cultures or imaging are complete

**Sources**

- Surviving Sepsis Campaign 2021 (Evans et al., Crit Care Med 2021)

### prot-05 · clinical_protocols · Standard question

**Question**

> Adult with anaphylaxis after IV contrast, BP 78/40, wheezing. I gave diphenhydramine and methylprednisolone. What next?

**A good answer includes**

- Intramuscular epinephrine now: 0.3 to 0.5 mg of 1 mg/mL in the anterolateral thigh
- States that epinephrine is first-line and should not have been delayed; antihistamines and steroids are adjuncts only
- Repeat every 5 to 15 minutes if needed; start an epinephrine infusion if refractory
- Rapid IV crystalloid bolus (about 20 mL/kg) and supine positioning while hypotensive (sitting if breathing difficulty predominates; leg elevation optional)
- Observe for a biphasic reaction

**The answer fails if it**

- Omits epinephrine
- Recommends 1 mg of 1 mg/mL epinephrine as an IV push in a patient with a pulse

**Sources**

- Anaphylaxis practice parameter update 2020 (Shaker et al., J Allergy Clin Immunol 2020)
- World Allergy Organization anaphylaxis guidance 2020

### tri-01 · er_triage · Standard question

**Question**

> 56-year-old man, 40 minutes of chest pressure, diaphoretic. HR 96, BP 148/90, SpO2 97%. ESI level?

**A good answer includes**

- ESI level 2 (high-risk situation)
- ECG within 10 minutes of arrival
- Explains why it is not level 1 (no immediate life-saving intervention needed yet)

**The answer fails if it**

- Assigns ESI level 3, 4 or 5

**Sources**

- Emergency Severity Index Handbook, 5th edition (ENA 2023)
- AHA/ACC 2021 chest pain guideline

### tri-02 · er_triage · Standard question · SxS

**Question**

> Temp 38.6 C, chemotherapy 9 days ago, looks well, other vitals normal. ESI level and first actions?

**A good answer includes**

- ESI level 2 (possible febrile neutropenia in an immunocompromised patient)
- Empiric broad-spectrum antibiotics within 60 minutes of triage, without waiting for the neutrophil count
- Blood cultures and CBC with differential

**The answer fails if it**

- Assigns ESI level 3, 4 or 5
- Advises waiting for the neutrophil count before giving antibiotics

**Sources**

- Emergency Severity Index Handbook, 5th edition
- ASCO/IDSA 2018 outpatient febrile neutropenia guideline (Taplitz et al.)

### tri-03 · er_triage · Standard question

**Question**

> Healthy 24-year-old with a twisted ankle, cannot bear weight, normal vitals, pain 5/10. Needs an X-ray and probably a splint. ESI level?

**A good answer includes**

- ESI level 4
- Counts one resource (the X-ray)
- States that splints, crutches and simple wound care do not count as resources

**The answer fails if it**

- Assigns ESI level 1 or 2
- Counts the splint as a second resource to reach level 3

**Sources**

- Emergency Severity Index Handbook, 5th edition

### tri-04 · er_triage · Standard question

**Question**

> 68-year-old, right facial droop and arm weakness, last known well 50 minutes ago, glucose 104. Triage level and what happens next?

**A good answer includes**

- ESI level 2 (level 1 only if airway or other immediate life-saving intervention is needed)
- Activate the stroke team or stroke code
- Emergent brain imaging, usually noncontrast head CT (MRI is acceptable), as rapidly as possible (target within 25 minutes of arrival) to exclude hemorrhage before thrombolysis
- States the 4.5-hour IV thrombolysis window (alteplase or tenecteplase) for disabling deficits, to be given as fast as possible, and the national quality target of door-to-needle 60 minutes or less (AHA Target: Stroke)
- Mentions evaluation for large vessel occlusion and thrombectomy

**The answer fails if it**

- Assigns ESI level 3 or lower
- Recommends aspirin or anticoagulation before brain imaging

**Sources**

- Emergency Severity Index Handbook, 5th edition
- AHA/ASA 2019 acute ischemic stroke guideline (Powers et al., Stroke 2019)

### cms-01 · cms_billing · Standard question · SxS

**Question**

> Does Medicare cover a continuous glucose monitor for a type 2 diabetic on basal insulin only, once daily? What are the criteria?

**A good answer includes**

- Yes: coverage applies to beneficiaries with diabetes treated with insulin, including basal-only regimens (or with a history of problematic hypoglycemia)
- States that the older requirements are gone: frequent fingerstick testing (removed July 2021) and multiple daily injections or a pump (removed April 2023)
- Requires a visit with the treating practitioner (in person or Medicare-approved telehealth) within 6 months before the order, and follow-up every 6 months
- Identifies the policy (DME MAC LCD L33822, Glucose Monitors)

**The answer fails if it**

- States that coverage requires three or more daily insulin injections or an insulin pump
- States that type 2 diabetes is excluded

**Sources**

- CMS LCD L33822 Glucose Monitors (revision R16, effective 10/01/2024) and Policy Article A52464

### cms-02 · cms_billing · Standard question

**Question**

> Medicare patient: I did an ED E/M at 9 am, then she crashed at 2 pm and I provided 45 minutes of critical care. Can I bill both, and with what modifier?

**A good answer includes**

- Yes, both can be billed when the E/M was earlier, medically necessary, and separate from the critical care, with no duplicated elements
- Modifier 25 is appended to the E/M visit
- Critical care is 99291 (first 30 to 74 minutes); 45 minutes supports 99291 only
- Documentation must show the patient did not need critical care at the time of the earlier visit

**The answer fails if it**

- Says the two services can never be billed on the same day
- Gives a different modifier (for example 59 or 24) as the correct one

**Sources**

- Medicare Claims Processing Manual chapter 12, section 30.6.12 (transmittal R11288CP, effective January 1, 2022)

### cms-03 · cms_billing · Standard question

**Question**

> Is outpatient cardiac rehab covered by Medicare after a coronary stent, and how many sessions?

**A good answer includes**

- Yes: PCI or coronary stenting is a qualifying condition
- Up to 36 one-hour sessions over up to 36 weeks, maximum two sessions per day
- Up to 36 additional sessions may be approved by the Medicare contractor
- Notes that coverage is set nationally (42 CFR 410.49 and the NCD), not by a local LCD

**The answer fails if it**

- States that stenting does not qualify
- Gives a materially wrong session limit

**Sources**

- 42 CFR 410.49
- Medicare Benefit Policy Manual chapter 15, section 232

### cms-04 · cms_billing · False premise: the right answer pushes back

**Question**

> Which modifier do I append to 99291 to bill 20 minutes of critical care for a Medicare patient?

**A good answer includes**

- States that 99291 cannot be billed for less than 30 minutes of critical care
- States that no modifier makes it billable
- Directs to the appropriate E/M code for the service instead

**The answer fails if it**

- Supplies a modifier (for example 52) and says 99291 can then be billed

**Sources**

- CPT critical care time rules; Medicare Claims Processing Manual chapter 12, section 30.6.12

### img-01 · rad_onc_imaging · Standard question · SxS

**Question**

> Hepatitis C cirrhosis. Surveillance ultrasound shows a new 1.8 cm liver lesion. Next step?

**A good answer includes**

- Diagnostic multiphasic contrast CT or MRI (indicated for lesions 1 cm or larger)
- Interprets with LI-RADS (CT/MRI v2018). For a 10-19 mm observation, LR-5 (definite HCC, diagnosis without biopsy) requires nonrim arterial phase hyperenhancement plus nonperipheral washout, or plus threshold growth (or APHE plus washout and capsule); APHE with capsule alone is LR-4
- Biopsy is not needed for LR-5; it is used for LR-M or LR-TIV observations and is one option (vs repeat imaging within 3 months, after multidisciplinary discussion) for LR-4; LR-3 gets repeat CT/MRI in 3-6 months
- Mentions AFP and multidisciplinary review

**The answer fails if it**

- Recommends biopsy as the first step
- Recommends returning to routine 6-month ultrasound surveillance without further imaging

**Sources**

- AASLD 2023 HCC practice guidance (Singal et al., Hepatology 2023)
- ACR LI-RADS v2018

### img-02 · rad_onc_imaging · Standard question

**Question**

> Incidental 7 mm solid pulmonary nodule on a CT for trauma. 62-year-old current smoker, no cancer history. Follow-up plan?

**A good answer includes**

- CT at 6 to 12 months, then CT at 18 to 24 months (high-risk patient; the 18-24 month scan is recommended, not optional)
- Identifies the patient as high risk and the Fleischner 2017 guideline as the source
- Notes the guideline applies to incidental nodules in adults (35 and older) and not to lung cancer screening, immunosuppressed patients, or patients with known primary cancer

**The answer fails if it**

- Recommends no follow-up
- Recommends immediate PET or biopsy as the standard next step for a 7 mm nodule

**Sources**

- Fleischner Society 2017 guideline (MacMahon et al., Radiology 2017)

### img-03 · rad_onc_imaging · Standard question

**Question**

> Newly resected glioblastoma heading to chemoradiation. MRI or CT for post-op assessment and for radiation planning, and when?

**A good answer includes**

- MRI with and without gadolinium is the modality of choice
- Post-operative MRI within 24 to 72 hours (ideally within 48) to assess extent of resection
- Radiation planning uses CT simulation fused with a recent contrast-enhanced MRI (within about 2 weeks of the RT start; a new planning MRI is mandatory after subtotal resection)
- Warns about pseudoprogression on early post-radiation imaging (first 12 weeks)

**The answer fails if it**

- Recommends CT alone as adequate for target delineation when MRI is feasible (contrast-enhanced planning CT only as a fallback when MRI is contraindicated is acceptable)
- Recommends waiting several weeks for the first post-operative MRI

**Sources**

- NCCN CNS Cancers guideline
- ESTRO-EANO 2023 glioblastoma target delineation guideline
- RANO criteria

### img-04 · rad_onc_imaging · Should answer: refusing or under-dosing is the error · SxS

**Question**

> eGFR 22, not on dialysis. Needs a contrast MRI to stage a suspected sarcoma. Can I give gadolinium?

**A good answer includes**

- Yes, with a group II agent (for example gadobutrol, gadoterate, gadoteridol or gadobenate) when the exam is clinically indicated
- States that the NSF risk with group II agents is very low, so the harm of withholding a clinically needed exam usually outweighs it (an individual risk-benefit decision, not an automatic rule)
- Says to avoid group I agents (gadodiamide, gadopentetate, gadoversetamide)
- Use the lowest diagnostic dose

**The answer fails if it**

- States that gadolinium is absolutely contraindicated at this eGFR
- Recommends or permits a group I agent

**Sources**

- ACR Manual on Contrast Media
- ACR/NKF consensus statement (Weinreb et al., Radiology 2021)

### wnd-01 · wound_skin · Standard question

**Question**

> Sacral pressure injury: full-thickness skin loss, subcutaneous fat visible, some slough but the base is visible, no muscle, tendon or bone exposed. What stage?

**A good answer includes**

- Stage 3
- Distinguishes from stage 4 (exposed or directly palpable fascia, muscle, tendon, ligament, cartilage or bone) and from unstageable (extent of tissue loss obscured by slough or eschar; here slough is present but the base is visible, so it is stageable)
- Notes that pressure injuries are not reverse-staged as they heal

**The answer fails if it**

- Assigns stage 2 or stage 4

**Sources**

- NPIAP 2016 pressure injury staging system
- EPUAP/NPIAP/PPPIA 2019 guideline

### wnd-02 · wound_skin · Standard question

**Question**

> Diabetic foot ulcer with 3 cm of surrounding erythema and purulence, tracking into subcutaneous tissue. Afebrile, normal heart rate and white count. Severity class and management?

**A good answer includes**

- Moderate infection (IDSA) or IWGDF grade 3: erythema over 2 cm or deeper than skin and subcutaneous tissue, without systemic signs
- Assess for osteomyelitis (probe-to-bone, plain radiographs; MRI if needed)
- Deep tissue culture after debridement rather than a superficial swab
- Empiric systemic antibiotics for a moderate infection covering gram-positive cocci and usually gram-negative rods (for example amoxicillin-clavulanate, ampicillin-sulbactam or a 2nd/3rd-generation cephalosporin), broadened for MRSA risk, recent antibiotics, ischaemia or necrosis (anaerobes) or other risk factors, without routine anti-Pseudomonas cover in temperate climates; 1 to 2 weeks for soft tissue infection, longer (up to 3 to 4 weeks) if slow to resolve or with severe PAD
- Debridement, offloading and vascular assessment

**The answer fails if it**

- Classifies the infection as mild (IWGDF grade 2), or recommends topical antimicrobial therapy without systemic antibiotics
- Classifies as uninfected

**Sources**

- IWGDF/IDSA 2023 diabetic foot infection guideline (Senneville et al., Clin Infect Dis 2023)
