#!/bin/bash
URL="http://localhost:8080/api/sensors/logs"
MAC="24:6F:28:AA:BB:01"
COUNT=20
DELAY=1

for i in $(seq 1 $COUNT); do
  T=$(awk -v s=$RANDOM 'BEGIN{srand(s); printf "%.2f", 30+rand()*5}')
  H=$(awk -v s=$RANDOM 'BEGIN{srand(s+1); printf "%.2f", 60+rand()*10}')
  P=$(awk -v s=$RANDOM 'BEGIN{srand(s+2); printf "%.2f", 1010+rand()*10}')
  L=$(awk -v s=$RANDOM 'BEGIN{srand(s+3); printf "%.2f", 200+rand()*300}')

  BODY="{\"mac_address\":\"$MAC\",\"status\":\"OK\",\"temperature\":$T,\"humidity\":$H,\"pressure\":$P,\"light_intensity\":$L}"

  CODE=$(curl -s -o /tmp/resp.txt -w "%{http_code}" -X POST "$URL" \
    -H "Content-Type: application/json" -d "$BODY")

  echo "[$i/$COUNT] HTTP $CODE  T=$T H=$H P=$P L=$L"
  [ "$CODE" != "201" ] && echo "   -> $(cat /tmp/resp.txt)"

  sleep $DELAY
done
