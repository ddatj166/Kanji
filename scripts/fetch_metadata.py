import requests
import json

print("Downloading kanji-data...")
r_kanji = requests.get('https://raw.githubusercontent.com/davidluzgouveia/kanji-data/master/kanji.json')
kanji_meta = r_kanji.json()
with open('/home/dattruong/Documents/JPNKanji/data/kanji_meta.json', 'w', encoding='utf-8') as f:
    json.dump(kanji_meta, f, ensure_ascii=False)
print("Saved kanji_meta.json, total entries:", len(kanji_meta))

# The Vietnamese dictionary in data/han_viet_map.json is maintained separately.
