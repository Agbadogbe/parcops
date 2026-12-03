#!/usr/bin/env python3
"""Inventaire dynamique Ansible alimenté par l'API ParcOps.

Utilisation :
    export PARCOPS_URL=http://localhost:8000
    export PARCOPS_TOKEN=<INVENTAIRE_TOKEN défini côté API>
    ansible-inventory -i inventaire/parcops.py --graph
    ansible -i inventaire/parcops.py web -m ping

Variables facultatives :
    PARCOPS_MAINTENANCE=1   inclut aussi les serveurs en maintenance.
    PARCOPS_TIMEOUT=10      délai de réponse de l'API, en secondes.
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request


def lire_inventaire() -> dict:
    url = os.environ.get("PARCOPS_URL", "http://localhost:8000").rstrip("/")
    jeton = os.environ.get("PARCOPS_TOKEN", "")
    parametres = urllib.parse.urlencode({"inclure_maintenance": os.environ.get("PARCOPS_MAINTENANCE") == "1"})
    requete = urllib.request.Request(
        f"{url}/api/inventaire/ansible?{parametres}",
        headers={"X-Inventaire-Token": jeton, "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(requete, timeout=float(os.environ.get("PARCOPS_TIMEOUT", "10"))) as reponse:
            return json.load(reponse)
    except urllib.error.HTTPError as erreur:
        sys.exit(f"ParcOps a répondu {erreur.code} : vérifier PARCOPS_TOKEN.")
    except urllib.error.URLError as erreur:
        sys.exit(f"ParcOps injoignable à {url} : {erreur.reason}")


def main() -> None:
    parseur = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    groupe = parseur.add_mutually_exclusive_group(required=True)
    groupe.add_argument("--list", action="store_true", help="tout l'inventaire (appelé par Ansible)")
    groupe.add_argument("--host", help="variables d'un hôte (vide : déjà fournies dans _meta)")
    arguments = parseur.parse_args()

    if arguments.host:
        inventaire = lire_inventaire()
        print(json.dumps(inventaire["_meta"]["hostvars"].get(arguments.host, {})))
    else:
        print(json.dumps(lire_inventaire(), indent=2))


if __name__ == "__main__":
    main()
