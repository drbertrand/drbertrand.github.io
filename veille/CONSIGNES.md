# Veille bibliographique hebdomadaire — consignes de mise à jour

La page `veille/index.html` affiche les fichiers de `veille/data/` ; il n'y a rien d'autre à modifier pour publier une semaine.

## Chaque lundi

1. Période : du lundi précédent au dimanche (7 jours). Nom du fichier : `data/AAAA-MM-JJ.json` (date du lundi de publication).
2. Récupérer les articles de chaque revue ci-dessous via l'API Crossref (métadonnées déposées par les éditeurs) :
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
        "date": "AAAA-MM-JJ (date de mise en ligne : published-online, sinon created dans Crossref)" }
    ]}
  ],
  "revues": [ { "revue": "…", "paru": 12, "retenu": 2, "note": "facultatif" } ]
}
```

Thèmes dans cet ordre : Pharmacie clinique, Oncologie, Infectiologie, Réanimation, Revues générales, Transversal (omettre un thème vide).
Entrée à ajouter en tête de `data/semaines.json` : `{ "semaine": "…", "du": "…", "au": "…", "fichier": "AAAA-MM-JJ.json", "nb": <nombre total d'articles retenus> }`.
