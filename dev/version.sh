#!/bin/sh
# 올리기 전에 실행: sh dev/version.sh 3  → 모든 파일 주소에 ?v=3 을 붙여 예전 파일이 섞이지 않게 함
cd "$(dirname "$0")/.." && sed -i -E "s#(['\"]\./(rules|stage|world|net|sound|chars|tv|phone)\.js)(\?v=[0-9]+)?(['\"])#\1?v=$1\4#g; s#\./phone\.html(\?v=[0-9]+)?\##./phone.html?v=$1\##g" index.html phone.html tv.js phone.js stage.js world.js
