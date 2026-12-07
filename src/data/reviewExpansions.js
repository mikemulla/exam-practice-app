// Extra sections added to existing Quick Reviews (7 December 2026).
// publicReviews.js appends these sections, exam tips and sources, and moves the editorial date.
const UPDATED = "2026-12-07";

export const reviewExpansions = {
  "copd-exacerbation-assessment": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Treat the exacerbation", paragraphs: ["Most exacerbations are treated with inhaled short-acting bronchodilators, a short course of oral corticosteroid and, when there are signs of bacterial infection, an antibiotic. Treatment starts while the assessment continues, and the response is checked rather than assumed."], points: ["Give inhaled salbutamol, adding ipratropium if needed, by nebuliser or spacer.", "A short course of oral corticosteroid speeds recovery and reduces early treatment failure.", "Keep antibiotics for features of bacterial infection, such as more purulent sputum or pneumonia, and follow local resistance patterns."] },
      { heading: "Before discharge and beyond", paragraphs: ["An exacerbation is a chance to change the course of the disease. Check inhaler technique, confirm the diagnosis with spirometry once the patient has recovered, and deal with whatever is causing repeated attacks."], points: ["Stopping smoking is the single intervention that slows the loss of lung function.", "Ask about smoke from wood or charcoal cooking fires, a common cause of COPD in women in Nigeria and other low- and middle-income countries, including in people who have never smoked.", "Offer influenza and pneumococcal vaccines, refer for pulmonary rehabilitation where it exists, and arrange early follow-up, because the risk of another exacerbation is highest soon after one."] },
    ],
    examTips: ["When asked about prevention, name smoking cessation and exposure to smoke from cooking fires."],
  },
  "brachial-plexus-anatomy": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Upper and lower plexus injuries", paragraphs: ["Erb's palsy (C5 and C6) follows forceful widening of the angle between the neck and the shoulder, as in a difficult delivery with shoulder dystocia or a fall onto the shoulder. The arm hangs by the side, rotated inwards, with the elbow straight and the forearm pronated: the 'waiter's tip' position.", "Klumpke's palsy (C8 and T1) follows forceful upward pulling of the arm, as when grabbing a branch during a fall. The small muscles of the hand are paralysed, giving a claw hand, and damage to the T1 root close to the spinal cord can interrupt the sympathetic supply to the head."], points: ["Erb's palsy: loss of shoulder abduction (deltoid, supraspinatus), lateral rotation (infraspinatus) and elbow flexion (biceps, brachialis).", "Klumpke's palsy: weak intrinsic hand muscles, with numbness along the inner forearm and hand.", "Horner syndrome on the same side (drooping eyelid, small pupil, dry skin) suggests a T1 root torn from the cord."] },
      { heading: "Nerve injuries at typical sites", paragraphs: ["Many exam stems describe an injury at a classic site. Link the site to the nerve at risk, then give one motor sign and one sensory sign."], points: ["Fracture of the surgical neck of the humerus or shoulder dislocation: axillary nerve; weak abduction and a numb patch over the lower deltoid (the 'regimental badge' area).", "Fracture of the shaft of the humerus: radial nerve in the spiral groove; wrist drop and numbness over the back of the hand near the thumb, with triceps usually spared.", "Injury at the medial epicondyle or a cut at the wrist: ulnar nerve; clawing of the ring and little fingers and weak finger spreading.", "Carpal tunnel compression: median nerve; weak thumb abduction and opposition, with tingling in the thumb, index, middle and half of the ring finger."] },
    ],
    examTips: ["For every injury site, give the nerve, one motor sign and one sensory sign."],
  },
  "childhood-pneumonia": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Fast breathing by age", paragraphs: ["WHO uses age-specific cut-offs for fast breathing in a child with cough or difficult breathing. Count for a full minute while the child is calm, ideally before the examination upsets them."], points: ["Under 2 months: 60 breaths per minute or more.", "2 to 11 months: 50 breaths per minute or more.", "12 months to 5 years: 40 breaths per minute or more."] },
      { heading: "Causes and treatment principles", paragraphs: ["Viruses cause many cases, especially in infants, but bacteria cause much of the severe disease, chiefly Streptococcus pneumoniae and, in unvaccinated children, Haemophilus influenzae type b. Nigeria has one of the highest numbers of child deaths from pneumonia in the world, and malnutrition, HIV and smoke from cooking fires all raise the risk.", "WHO recommends oral amoxicillin for children with fast breathing or chest indrawing who have no danger signs. A child with danger signs needs admission, oxygen if the saturation is low, and injectable antibiotics."], points: ["Give oxygen when saturation is below 90%, WHO's threshold for children.", "Review a child on oral treatment after a few days, or sooner if they get worse.", "Prevention: pneumococcal and Hib vaccines, exclusive breastfeeding for six months, good nutrition and less exposure to smoke."] },
    ],
    examTips: ["Quote WHO's fast-breathing cut-offs for the child's age."],
  },
  "asthma-exacerbation-severity": {
    updatedAt: UPDATED,
    sections: [
      { heading: "First-line treatment", paragraphs: ["Start treatment as soon as an acute severe attack is recognised: oxygen to keep the saturation in the target range, a high dose of inhaled short-acting beta-2 agonist by spacer or nebuliser, and a corticosteroid. In severe or life-threatening attacks, nebulised ipratropium is added, and intravenous magnesium sulfate is considered after senior review if the response is poor."], points: ["The usual oxygen target for adults with acute asthma is a saturation of 94–98%.", "Corticosteroids take hours to work, so give them early.", "Antibiotics are not routine: most attacks are triggered by viral infections."] },
      { heading: "Preventing the next attack", paragraphs: ["Before discharge, ask why this attack happened: a viral infection, an allergen or smoke, a preventer inhaler that was not being used, or poor inhaler technique. Each answer leads to a specific change."], points: ["Watch the patient use their inhaler: poor technique is common and easy to fix.", "Regular inhaled corticosteroid is the foundation of long-term control; needing the reliever often is a sign of poor control.", "Give a written action plan and arrange follow-up soon after the attack."] },
    ],
    examTips: ["Give corticosteroids early in any moderate or severe attack."],
  },
  "antibiotic-stewardship-basics": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Why resistance spreads", paragraphs: ["Every course of antibiotics selects for resistant bacteria, in the patient and in the community. Resistance spreads faster when antibiotics are taken for viral illness, bought without a prescription, used at the wrong dose, or given where hospital infection control is weak."], points: ["Buying antibiotics over the counter without a prescription is common in Nigeria and many other countries.", "Hand hygiene and infection control stop resistant bacteria passing between patients.", "Antibiotic use in farm animals adds to resistance in people."] },
      { heading: "WHO's Access, Watch and Reserve groups", paragraphs: ["WHO's AWaRe classification sorts antibiotics into three groups to guide choice and to monitor use. Access antibiotics are the first or second choice for common infections and should be widely available. Watch antibiotics carry a higher risk of resistance and are kept for specific indications. Reserve antibiotics are last-resort options for multidrug-resistant infections."], points: ["Access examples: amoxicillin, co-amoxiclav, gentamicin, doxycycline.", "Watch examples: ceftriaxone, ciprofloxacin, azithromycin.", "Reserve examples: colistin, linezolid."] },
    ],
    examTips: ["Name the AWaRe group when you justify an antibiotic choice."],
    sources: [{ title: "WHO: AWaRe (Access, Watch, Reserve) classification of antibiotics, 2025", url: "https://www.who.int/publications/i/item/B09489" }],
  },
  "approach-to-heart-murmurs": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Innocent or pathological?", paragraphs: ["Many children and pregnant women have a flow murmur with no heart disease. An innocent murmur is soft, systolic and short, is heard over a small area, may change with position, and comes with no symptoms and otherwise normal findings."], points: ["Features that point to disease: any diastolic murmur, a loud murmur or a palpable thrill, a holosystolic murmur, or an abnormal second heart sound.", "Breathlessness, chest pain, fainting, or poor growth in a child need investigation.", "Pregnancy raises blood volume and cardiac output, so a soft ejection systolic murmur is common."] },
      { heading: "Rheumatic heart disease", paragraphs: ["In Nigeria and much of sub-Saharan Africa, rheumatic heart disease remains an important cause of valve disease in children and young adults. Repeated attacks of rheumatic fever after a streptococcal sore throat scar the valves, most often the mitral valve."], points: ["Mitral regurgitation is the commonest lesion in young people with rheumatic heart disease.", "Mitral stenosis gives a low-pitched mid-diastolic rumble at the apex, heard best with the bell with the patient turned to the left, often with an opening snap.", "Long-term benzathine penicillin prophylaxis prevents further attacks of rheumatic fever and further valve damage."] },
    ],
    examTips: ["Ask about sore throats and joint pains when a young patient has a mitral murmur."],
  },
  "acute-kidney-injury": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Complications that need action first", paragraphs: ["Treat what can kill before the cause is found. Check the potassium, fluid status and acid-base balance early, and repeat them."], points: ["Hyperkalaemia: check the potassium and an ECG; peaked T waves or a broad QRS need urgent treatment.", "Fluid overload and pulmonary oedema, especially when urine output is low.", "Severe acidosis and uraemic complications such as pericarditis or confusion, which are indications for dialysis.", "Drugs: stop or adjust nephrotoxic and renally cleared drugs, such as NSAIDs, aminoglycosides and metformin, and pause ACE inhibitors during the episode."] },
      { heading: "Causes seen in practice", paragraphs: ["In Nigeria and other tropical settings, AKI often follows diarrhoeal illness with dehydration, sepsis, severe falciparum malaria, obstetric complications such as haemorrhage and pre-eclampsia, and toxins, including some herbal remedies. Many cases can be prevented with early fluid replacement and by avoiding nephrotoxic drugs in people who are unwell."], points: ["Ask directly about herbal remedies and over-the-counter painkillers.", "Measure urine output with a chart rather than an estimate.", "Recheck kidney function after recovery: an episode of AKI raises the risk of chronic kidney disease."] },
    ],
    examTips: ["Check the potassium and the ECG before chasing the cause."],
  },
  "acute-coronary-syndrome-first-hour": {
    updatedAt: UPDATED,
    sections: [
      { heading: "STEMI, NSTEMI and unstable angina", paragraphs: ["The three forms of ACS share a mechanism, usually rupture of an atherosclerotic plaque with thrombus on top, but differ in the ECG and troponin."], points: ["STEMI: persistent ST elevation, or a presumed new left bundle branch block, with symptoms; the artery is usually completely blocked and needs reperfusion as fast as possible.", "NSTEMI: a raised troponin without persistent ST elevation; the ECG may show ST depression or T-wave inversion, or be normal.", "Unstable angina: ischaemic symptoms at rest or rapidly worsening, without a troponin rise."] },
      { heading: "Reperfusion in your setting", paragraphs: ["Primary PCI is the preferred reperfusion for STEMI when it can be done quickly, usually within 120 minutes of diagnosis. Where it cannot, as in many hospitals in Nigeria, fibrinolysis given as early as possible is the alternative, followed by transfer to a centre that can do angiography."], points: ["Fibrinolysis is contraindicated after a haemorrhagic stroke, with active bleeding or when aortic dissection is suspected.", "Secondary prevention: antiplatelet therapy, a statin, and a beta-blocker and ACE inhibitor where indicated.", "Stopping smoking and controlling blood pressure and diabetes cut the risk of another event."] },
    ],
    examTips: ["For STEMI, state which reperfusion route is available in your setting and its time limit."],
  },
  "normal-labour-stages": {
    updatedAt: UPDATED,
    sections: [
      { heading: "The mechanism of labour", paragraphs: ["In a normal vertex presentation the baby passes through the pelvis in a sequence of movements that bring the smallest diameters of the head into line with the widest diameters of the pelvis."], points: ["Engagement and descent, with the head flexing as it meets resistance.", "Internal rotation, so that the occiput turns to lie behind the pubic symphysis.", "Extension to deliver the head, then restitution and external rotation as the shoulders rotate.", "Delivery of the anterior shoulder, then the posterior shoulder and the body."] },
      { heading: "Recording labour", paragraphs: ["The partograph remains widely used in Nigeria to record labour on one chart: cervical dilatation against time, with descent, contractions, the fetal heart, liquor, moulding and maternal observations. WHO's newer Labour Care Guide uses updated definitions, with the active first stage starting at 5 cm."], points: ["On the classic partograph, crossing the alert line prompts closer review and reaching the action line prompts action.", "Increasing moulding and caput with poor descent suggest obstruction.", "Record the fetal heart at the intervals your unit's protocol sets, more often in the second stage."] },
    ],
    examTips: ["Describe the cardinal movements of labour in order."],
  },
  "ectopic-pregnancy-red-flags": {
    updatedAt: UPDATED,
    sections: [
      { heading: "Where ectopic pregnancies occur", paragraphs: ["Most ectopic pregnancies are in the uterine tube, usually in the ampulla. Rarer sites include the part of the tube within the uterine wall (interstitial), the cervix, the ovary, a caesarean section scar and the abdomen. Interstitial pregnancies can grow larger before rupture and bleed heavily because of the rich blood supply."], points: ["About 95% are tubal.", "Rupture causes bleeding into the peritoneal cavity: shoulder-tip pain from blood under the diaphragm, fainting and signs of shock.", "Cervical motion tenderness and tenderness at the side of the pelvis are common but not always present."] },
      { heading: "Treatment options", paragraphs: ["Management depends on whether the woman is stable, the size of the ectopic, the hCG level and her own wishes."], points: ["Unstable or ruptured: resuscitation and surgery, usually removal of the tube (salpingectomy), by laparoscopy or laparotomy.", "Stable, small and unruptured with a low hCG: methotrexate may be offered, with hCG follow-up until it falls to non-pregnant levels.", "Some carefully selected women with a falling hCG can be watched without treatment; rhesus-negative women having surgery need anti-D."] },
    ],
    examTips: ["Shoulder-tip pain in early pregnancy suggests blood under the diaphragm."],
  },
};
