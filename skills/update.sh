#!/bin/sh
set -e
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$(dirname "$0")"

jobalign=https://www.data.gouv.fr/api/1/datasets/mots-cles-de-cv-par-metier/
curl -sf "$jobalign" > "$tmp/jobalign.json"
for file in mots-cles-cv.csv mots-cles-cv-par-metier.csv appellations-metiers-rome.csv; do
  url=$(python3 -I -c 'import json, sys
print(next(r["url"] for r in json.load(open(sys.argv[1]))["resources"] if r["url"].endswith("/" + sys.argv[2])))' "$tmp/jobalign.json" "$file")
  curl -sf "$url" > "$tmp/$file"
done

esco='https://ec.europa.eu/esco/api/search?type=skill&language=fr&limit=100&full=true&selectedVersion=v1.2.1'
page=0
while :; do
  curl -sf "$esco&offset=$page" > "$tmp/esco-$page.json"
  grep -q '"preferredLabel"' "$tmp/esco-$page.json" || break
  page=$((page + 1))
done

python3 -I - "$tmp" <<'EOF'
import csv, glob, json, sys

tmp = sys.argv[1]
licence_jobalign = "JobAlign, ROME 4.0 de France Travail (Licence Ouverte 2.0)"
licence_esco = "ESCO v1.2.1 de la Commission européenne, connaissances seulement (réutilisation libre)"


def clean(text):
    return " ".join(text.replace("\t", " ").split())


def write(name, source, header, rows):
    with open(name, "w", encoding="utf-8") as out:
        out.write(f"# Généré par skills/update.sh depuis {source}. Ne pas éditer : modifier keywords.txt.\n")
        out.write("\t".join(header) + "\n")
        for row in sorted(set(rows)):
            out.write("\t".join(row) + "\n")


def read(file):
    with open(f"{tmp}/{file}", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def split(cell):
    return [clean(v) for v in cell.split("|") if clean(v)]


keywords = read("mots-cles-cv.csv")
write("jobalign-keywords.tsv", licence_jobalign, ("keyword", "type"), [
    (clean(r["mot_cle"]), clean(r["type"])) for r in keywords
])
write("jobalign-variants.tsv", licence_jobalign, ("keyword", "variant"), [
    (clean(r["mot_cle"]), v)
    for r in keywords
    for v in split(r["variantes"]) + [v for v in split(r["libelles_rome"]) if len(v.split()) <= 4]
])
titles = read("appellations-metiers-rome.csv")
job_keywords = [r for r in read("mots-cles-cv-par-metier.csv") if r["code_rome"]]
write("jobalign-jobs.tsv", licence_jobalign, ("code", "name"), [
    (r["code_rome"], clean(r["metier"])) for r in titles + job_keywords
])
write("jobalign-titles.tsv", licence_jobalign, ("code", "title"), [
    (r["code_rome"], clean(r["appellation"])) for r in titles
])
write("jobalign-job-keywords.tsv", licence_jobalign, ("code", "keyword", "core"), [
    (r["code_rome"], clean(r["mot_cle"]), "1" if r["coeur_de_metier"] == "oui" else "0")
    for r in job_keywords
])

labels, knowledge = [], []
for page in glob.glob(f"{tmp}/esco-*.json"):
    for skill in json.load(open(page, encoding="utf-8"))["_embedded"]["results"]:
        types = [t.get("uri", "") for t in skill["_links"].get("hasSkillType", [])]
        label = clean(skill["preferredLabel"].get("fr", ""))
        if label and any(t.endswith("/knowledge") for t in types):
            alternatives = (skill.get("alternativeLabel") or {}).get("fr", [])
            labels.append((label,))
            knowledge += [(label, v) for v in split("|".join(alternatives))]
write("esco.tsv", licence_esco, ("label",), labels)
write("esco-variants.tsv", licence_esco, ("label", "variant"), knowledge)
EOF
wc -l jobalign-*.tsv esco*.tsv
