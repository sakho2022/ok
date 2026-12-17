# YEEYIAM V2 — Coach IA

## Déploiement Netlify
- Publier la branche `v2-coach-ia` via un deploy preview ou un déploiement de branche.
- Dans Netlify > Site configuration > Environment variables, ajouter :
  - `OPENAI_API_KEY` : votre clé API OpenAI (ne jamais la mettre dans le code ou GitHub).
  - `OPENAI_MODEL` : facultatif, par défaut `gpt-4.1-mini`.
- Relancer le déploiement après ajout des variables.

L'API OpenAI est appelée depuis la Netlify Function `/.netlify/functions/coach`. La clé reste côté serveur. Un abonnement ChatGPT ne comprend pas les crédits API : l'API est facturée séparément selon son usage.

## Données et confidentialité
- Les tâches, victoires et mémoire sont enregistrées dans le stockage local du navigateur sur cet appareil.
- La mémoire est visible, modifiable et effaçable dans l'interface.
- Le texte envoyé au coach et, si la case est cochée, la mémoire et les tâches sont transmis à OpenAI pour produire la réponse. Cette application ne les enregistre pas dans une base de données serveur.
- Effacer les données du navigateur les supprime aussi. Il n'y a pas encore de compte ni de synchronisation entre appareils.

Avant une mise en production publique : ajouter une politique de confidentialité complète, une limitation de débit côté serveur et idéalement une protection contre les abus.

