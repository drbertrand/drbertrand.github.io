# Veille bibliographique hebdomadaire — consignes de mise à jour

La page `veille/index.html` affiche les fichiers de `veille/data/` ; il n'y a rien d'autre à modifier pour publier une semaine.

## Chaque lundi

1. Période : du lundi précédent au dimanche (7 jours). Nom du fichier : `data/AAAA-MM-JJ.json` (date du lundi de publication).
2. Lire les métadonnées de la semaine dans `brut/AAAA-MM-JJ.json`. Ce fichier est déposé le dimanche soir vers 23 h puis complété le lundi vers 4 h (heure de Paris ; GitHub peut retarder ces passages de plusieurs heures) par la GitHub Action « Veille – collecte Crossref » (`.github/workflows/veille-crossref.yml`, script `collecte/crossref.py`), qu'on peut aussi lancer à la main depuis l'onglet Actions (Run workflow, date du lundi). Ne pas interroger Crossref ou un autre site depuis la tâche planifiée : ces accès y sont bloqués. Si le fichier manque, ne rien publier et signaler que la collecte n'a pas tourné.
   Pour mémoire, la collecte procède ainsi (la liste des revues du script doit rester alignée sur le tableau ci-dessous) :
   `https://api.crossref.org/journals/<ISSN>/works?filter=from-created-date:<lundi précédent>,until-created-date:<dimanche>&rows=200&select=title,DOI,created,type,abstract&sort=created&order=desc`
   - Si 0 résultat, essayer l'autre ISSN ; vérifier que les résultats appartiennent bien à la revue.
   - Pour les revues sans ISSN fiable, utiliser le préfixe DOI : `https://api.crossref.org/prefixes/<préfixe>/works?filter=from-created-date:...&rows=1000&select=title,DOI,created` puis garder les DOI contenant le motif indiqué.
   - Flux RSS utilisable en complément pour Wiley : `https://onlinelibrary.wiley.com/feed/<code>/most-recent`.
3. Filtrer selon les centres d'intérêt (voir plus bas), rédiger (titres laissés dans leur langue d'origine, jamais traduits ; la phrase d'intérêt est en français), écrire le JSON, ajouter la semaine EN TÊTE de `data/semaines.json`, vérifier que les deux fichiers sont du JSON valide, committer et pousser sur `main`.

## Revues

| Thème | Revue | ISSN (impr. / élec.) ou préfixe |
|---|---|---|
| Pharmacie clinique | Pharmacotherapy | 0277-0008 / 1875-9114 (RSS Wiley 18759114) |
| | International Journal of Clinical Pharmacy | 2210-7703 / 2210-7711 |
| | British Journal of Clinical Pharmacology | 0306-5251 / 1365-2125 (RSS Wiley 13652125) |
| | Journal of Clinical Pharmacy and Therapeutics | 0269-4727 / 1365-2710 (RSS Wiley 13652710) |
| | Journal of the American Pharmacists Association | 1544-3191 / 1544-3450 |
| | European Journal of Hospital Pharmacy | 2047-9956 / 2047-9964 |
| | Annales Pharmaceutiques Françaises | 0003-4509 |
| | Le Pharmacien Clinicien | 2772-9532 |
| | Journal de Pharmacie Clinique (JLE) | préfixe 10.1684, DOI contenant « jpc » |
| Oncologie | Cancer Chemotherapy and Pharmacology | 0344-5704 / 1432-0843 |
| | Journal of Oncology Pharmacy Practice | 1078-1552 / 1477-092X |
| | Nature Reviews Cancer | 1474-175X / 1474-1768 |
| | Lancet Oncology | 1470-2045 / 1474-5488 |
| | Journal of Clinical Oncology | 0732-183X / 1527-7755 |
| | JAMA Oncology | 2374-2437 / 2374-2445 |
| | Annals of Oncology | 0923-7534 / 1569-8041 |
| Infectiologie | Lancet Infectious Diseases | 1473-3099 / 1474-4457 |
| | Clinical Infectious Diseases | 1058-4838 / 1537-6591 |
| | Clinical Microbiology and Infection | 1198-743X / 1469-0691 |
| | Journal of Antimicrobial Chemotherapy | 0305-7453 / 1460-2091 |
| | International Journal of Antimicrobial Agents | 0924-8579 / 1872-7913 |
| | Antimicrobial Agents and Chemotherapy | 0066-4804 / 1098-6596 |
| | Infectious Diseases Now (ex-Médecine et Maladies Infectieuses) | 2666-9919 |
| Réanimation | AJRCCM | 1073-449X / 1535-4970 |
| | Intensive Care Medicine | 0342-4642 / 1432-1238 |
| | Critical Care Medicine | 0090-3493 / 1530-0293 |
| | Chest | 0012-3692 / 1931-3543 |
| | Resuscitation | 0300-9572 / 1873-1570 |
| | Annals of Intensive Care | 2110-5820 |
| | Critical Care | 1364-8535 / 1466-609X |
| | Médecine Intensive Réanimation (SRLF) | préfixe 10.37051 |
| Générales | NEJM | 0028-4793 / 1533-4406 |
| | Lancet | 0140-6736 / 1474-547X |
| | JAMA | 0098-7484 / 1538-3598 |

## Centres d'intérêt (filtre)

- Pharmacie clinique : conciliation, bilans de médication, sujet âgé et déprescription, observance, lien ville-hôpital, analyse et validation pharmaceutique, interactions, pharmacie clinique en réanimation, aux urgences et en chirurgie, erreurs médicamenteuses, outils d'aide à la décision.
- Oncologie : thérapies orales (interactions, PK, toxicités, adhésion, accès), soins oncologiques de support (nausées, neuropathie, fatigue, hypersensibilité, médecines complémentaires, cannabis, résultats rapportés par les patients), cancer du sein, CBNPC, ovaire, hématologie, toxicités des immunothérapies, DPD et UGT1A1, UCPC (préparation, stabilité, sécurisation, dose banding), médico-économie, grands essais qui changent les pratiques.
- Infectiologie : bon usage des antibiotiques et rôle du pharmacien, durées, relais oral, PK/PD et dosages, BMR et nouvelles molécules, allergie aux bêta-lactamines, effets indésirables des antibiotiques, C. difficile, infections urinaires, bactériémies, antifongiques, vaccins, COVID et antiviraux, VIH (interactions).
- Réanimation : médicaments en réanimation (sédation-analgésie, vasopresseurs, corticoïdes, nutrition), adaptation des doses en insuffisance rénale, épuration extrarénale, ECMO, obésité, sepsis et choc, recommandations.
- Transversal : IA et santé, situations sanitaires exceptionnelles, médecine de catastrophe, préhospitalier, ruptures d'approvisionnement, drones, développement durable, recherche clinique et éthique (CPP).
- À exclure : recherche préclinique ou animale, phases 1 chez le volontaire sain (sauf interaction utile en pratique), galénique et chimie analytique pure, épidémiologie moléculaire, politique de santé propre aux États-Unis, éditoriaux sans contenu pratique, erratums, corrections.

## Format du fichier de semaine

```json
{
  "semaine": "AAAA-MM-JJ",
  "periode": { "du": "AAAA-MM-JJ", "au": "AAAA-MM-JJ" },
  "genere_le": "7 décembre 2026",
  "note": "facultatif : remarque sur la semaine",
  "priorites": [ /* 5 à 8 articles, même format que ci-dessous + "theme" */ ],
  "themes": [
    { "theme": "Pharmacie clinique", "articles": [
      { "revue": "…", "type": "Essai randomisé | Cohorte | Revue systématique | Recommandations | Cas clinique | …",
        "titre": "titre original, NON traduit",
        "interet": "une phrase sur l'intérêt pour la pratique", "doi": "10.xxxx/…",
        "date": "AAAA-MM-JJ (date de mise en ligne : published-online, sinon created dans Crossref)",
        "readcube": { "dossier": "chemin exact d'un dossier ReadCube (liste ci-dessous)", "dossiers": ["facultatif : dossier principal puis 1 ou 2 dossiers supplémentaires"], "tags": ["#dci", "…"] } }
    ]}
  ],
  "revues": [ { "revue": "…", "paru": 12, "retenu": 2, "note": "facultatif" } ]
}
```

Thèmes dans cet ordre : Pharmacie clinique, Oncologie, Infectiologie, Réanimation, Revues générales, Transversal (omettre un thème vide).
Entrée à ajouter en tête de `data/semaines.json` : `{ "semaine": "…", "du": "…", "au": "…", "fichier": "AAAA-MM-JJ.json", "nb": <nombre total d'articles retenus> }`.


## Proposition ReadCube (bouton « → ReadCube » de la page)

Pour chaque article retenu, propose dans `readcube` le dossier où Benjamin le rangerait et les tags #. Il valide ou corrige dans ReadCube avant l'envoi.

**Logique de rangement** : par pathologie pour l'infectiologie (ID) et l'oncologie (ONCO), par type d'activité pharmaceutique pour la pharmacie (PHARM). Un dossier principal, le plus précis possible ; si l'article relève clairement de deux ou trois dossiers (par exemple un effet indésirable d'une thérapie orale), ajoute `dossiers` avec le dossier principal en premier puis les autres (3 au maximum). En cas de doute : `À trier`.

**Tags** : un tag `#` par médicament étudié, en DCI anglaise minuscule, en réutilisant ses graphies (#pip-taz, #cefta-avi, #ceftolo-taz, #T-DXd, #T-DM1, #HCQ, #TMP-SMX, #amikacine, #cefepim, #amphoB, #5FU…). Toutes les chimiothérapies cytotoxiques classiques sont regroupées sous `#cytotox` (pas de tag par molécule) ; les conjugués anticorps-médicament gardent leur nom. Autres tags existants utilisables : #DDI, #oncOral, #IPP, #PRO, #adherence, #deprescribing, #PIM, #allergy, #ATBduration, #BLactam, #stability, #guidelines, #biosimilar, #CAR-T.

**Dossiers ReadCube** (chemins exacts) :
- `À trier` · `IA` · `IA > IA Geriatric`
- ID : `ID > ABSSSI`, `ID > AEs ATB`, `ID > antisepsis`, `ID > BMR`, `ID > BSI`, `ID > BU ATB`, `ID > BU ATB > Allergy`, `ID > BU ATB > AMS`, `ID > BU ATB > BU ATF`, `ID > BU ATB > miscellaneous BU ATB`, `ID > BU ATB > OPAT`, `ID > BU ATB > Panel PCR`, `ID > BU ATB > pharm AMS`, `ID > BU ATB > SIVO`, `ID > C diff`, `ID > COVID` (et sous-dossiers : `cohorte COVID`, `Long COVID`, `onco COVID`, `physiopath COVID`, `treatment COVID` et ses sous-dossiers par traitement, `vaccine` et ses sous-dossiers, `Variants`, `z divers COVID`), `ID > ecotoxicity`, `ID > FN`, `ID > HIV`, `ID > IAI`, `ID > IAI > cholecystitis cholangitis`, `ID > IAI > cIAI`, `ID > IAI > diarrhea`, `ID > ICU`, `ID > IE`, `ID > IOI`, `ID > IST`, `ID > microbiology`, `ID > MKP`, `ID > myco`, `ID > myco > aspergillosis`, `ID > myco > candidiasis`, `ID > myco > z_miscellaneous myco`, `ID > NCS`, `ID > PK ATB`, `ID > respiratory`, `ID > respiratory > AECOPD`, `ID > respiratory > CAP`, `ID > respiratory > cystic fibrosis`, `ID > respiratory > HAP`, `ID > respiratory > influenzae`, `ID > respiratory > respiratory microbiome`, `ID > respiratory > upper`, `ID > respiratory > VAP`, `ID > septic shock`, `ID > UTI`, `ID > UTI > cUTI`, `ID > UTI > cystitis`, `ID > UTI > IU à répétition`, `ID > UTI > protatitis`, `ID > vaccines`, `ID > z_miscellaneous ID`
- ONCO : `ONCO > $$$`, `ONCO > AEs onco` (sous-dossiers : `alopecia`, `cardiac`, `digestive AEs onco`, `DPD`, `extravasation`, `fatigue`, `foot & hand`, `hemato`, `ICI AE`, `infusion reaction`, `neuropathy`, `oncoral AE`, `pain`, `PRO`, `TXT colitis`, `z miscellaneous AE onco`), `ONCO > biliary tract`, `ONCO > bladder`, `ONCO > breast`, `ONCO > CAM`, `ONCO > cervical`, `ONCO > CNS`, `ONCO > CRC`, `ONCO > endometrial`, `ONCO > gastric gastroesophageal`, `ONCO > H&N`, `ONCO > haematol`, `ONCO > HCC`, `ONCO > IA Onco`, `ONCO > lymphoma`, `ONCO > melanoma`, `ONCO > mesothelioma`, `ONCO > MM`, `ONCO > NSCLC`, `ONCO > oesophag`, `ONCO > oral therapy`, `ONCO > oral therapy > DDI`, `ONCO > oral therapy > gestion oral therap`, `ONCO > oral therapy > PK oral`, `ONCO > ovarian`, `ONCO > palliative`, `ONCO > pancreatic`, `ONCO > PRO`, `ONCO > prostate`, `ONCO > RCC`, `ONCO > SCLC`, `ONCO > soins support`, `ONCO > TDM`, `ONCO > thyroid`, `ONCO > urothelial`, `ONCO > uterine`, `ONCO > z_immunotherapy`, `ONCO > z_miscellaneous onco`
- PHARM : `PHARM > Cannabis`, `PHARM > clin pharm` (sous-dossiers : `ClinPharm adherence`, `ClinPharm bilan medication`, `ClinPharm chirurgie`, `ClinPharm CTM`, `ClinPharm deprescription`, `ClinPharm ED`, `ClinPharm enseignement`, `ClinPharm generality`, `ClinPharm LADP`, `ClinPharm lien V-H-V`, `ClinPharm médecine`, `ClinPharm miscellaneous`, `ClinPharm pneumo`, `ClinPharm sujet âgé`, `ClinPharm ward rounds`, `consult onco`, `DDI`, `exciting tools`, `prioritisation`, `revue therapeutique`, `Validation / precription`), `PHARM > CPP`, `PHARM > Drone`, `PHARM > ED`, `PHARM > ED > ED Pharm`, `PHARM > gastro`, `PHARM > gynecol obst`, `PHARM > hemostasis`, `PHARM > ICU`, `PHARM > ICU > ICU Clin Pharm`, `PHARM > ICU > ICU pharm`, `PHARM > Logistic`, `PHARM > Medico-eco`, `PHARM > Pediatric`, `PHARM > SDIS`, `PHARM > stability / compatibility`, `PHARM > UCPC`, `PHARM > z miscellaneous pharm`, `PHARM > Zet`

Écrire les sous-dossiers avec leur chemin complet, par exemple `PHARM > clin pharm > ClinPharm sujet âgé` ou `ONCO > AEs onco > neuropathy`.

## Tenir compte des choix de Benjamin

Ses décisions sont enregistrées sur la branche `statuts` du dépôt (fichier `veille/statuts.json`) : pour chaque article, `"s": "ok"` = intégré dans ReadCube, `"s": "non"` = non retenu. Les clés sont `doi:<doi en minuscules>` ou, sans DOI, `t:<titre simplifié>`.
Avant de sélectionner, lis ce fichier (`git fetch --depth 1 origin statuts && git show FETCH_HEAD:veille/statuts.json`) et rapproche-le des fichiers `veille/data/*.json` pour voir quels types d'articles il garde ou écarte. Sers-t'en pour affiner la sélection et la priorisation, sans jamais modifier cette branche.
