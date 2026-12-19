#!/bin/sh
set -e
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$(dirname "$0")"

CONCEPTS='
java=Q251
spring=Q720314 Q98731994
rust=Q575650
python=Q28865
c++=Q2407
typescript=Q978185
javascript=Q2005
angular=Q28925578
react=Q19399674
flutter=Q39072787
dart=Q406009
sql=Q47607 Q41574
postgresql=Q192490
oracle=Q185524
mysql=Q850
nosql=Q82231 Q1165204
docker=Q15206305 Q70876440
kubernetes=Q22661306
git=Q186055
gitlab=Q16639197 Q364
ci/cd=Q965769 Q2507377
api=Q749568
websocket=Q859938
jwt=Q22284678 Q743238
openapi=Q18393146
maven=Q139941 Q965596
liquibase=Q17097280 Q21113187
frontend=Q4130556
tests unitaires=Q907375 Q847675
qualité de code=Q541691 Q1068794
refactoring=Q116877
uml=Q169411
architecture logicielle=Q846636
microservices=Q18344624
linux=Q388
agile=Q30232 Q460387
nginx=Q306144
llm=Q115305900 Q2539
'

valeurs=$(echo "$CONCEPTS" | sed -n 's/^[^=]*=//p' | tr ' ' '\n' | sed 's/^/wd:/' | tr '\n' ' ')
requete="SELECT ?item ?nom WHERE {
  VALUES ?item { $valeurs }
  { ?item rdfs:label ?nom } UNION { ?item skos:altLabel ?nom }
  FILTER(LANG(?nom) IN (\"fr\", \"en\"))
}"

curl -sf -G https://query.wikidata.org/sparql \
  --data-urlencode "query=$requete" \
  -H 'Accept: text/tab-separated-values' \
  -A 'cv-outil/0.1' > "$tmp/wikidata.tsv"

echo "$CONCEPTS" | awk -F= 'NF==2 { n = split($2, q, " "); for (i = 1; i <= n; i++) print q[i] "\t" $1 }' > "$tmp/qid.tsv"
{
  echo "# Généré par referentiel/wikidata.sh depuis Wikidata (CC0). Ne pas éditer : modifier mots-cles.txt."
  awk -F'\t' '
    NR == FNR { lib[$1] = $2; next }
    FNR == 1 { next }
    {
      qid = $1; sub(/.*\//, "", qid); sub(/>$/, "", qid)
      nom = $2; sub(/^"/, "", nom); sub(/"@[a-z-]+$/, "", nom)
      if (length(nom) < 3 || index(nom, ",") || nom ~ /^Zoom$|word (salad|soup)|^factorisation/) next
      cle = lib[qid] SUBSEP tolower(nom)
      if (!(cle in vu)) { vu[cle] = 1; alias[lib[qid]] = alias[lib[qid]] ", " nom }
    }
    END { for (l in alias) print l alias[l] }
  ' "$tmp/qid.tsv" "$tmp/wikidata.tsv" | sort
} > mots-cles-wikidata.txt
wc -l mots-cles-wikidata.txt
