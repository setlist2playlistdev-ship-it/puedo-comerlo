"""Descarga de Open Food Facts los productos de Mercadona, Dia y Alcampo (España).

Uso:  python tools/descargar_off.py
Usa la API search.openfoodfacts.org (la clásica /api/v2/search devuelve 503 a menudo).
Guarda cada página en tools/raw/<consulta>_<pagina>.json; si se corta, al relanzarlo
se salta las páginas ya descargadas. Cada consulta debe quedar por debajo de 10.000 resultados.
"""
import json, os, time, urllib.parse, urllib.request, urllib.error

RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw")
os.makedirs(RAW, exist_ok=True)
UA = "PuedoComerlo/0.1 (personal app)"
FIELDS = "code,product_name,product_name_es,generic_name_es,brands,stores,categories,labels,ingredients_text_es,ingredients_text"
ES = ' AND countries:"en:spain"'
CONSULTAS = [
    ("mercadona_hacendado", 'brands:"xx:hacendado" AND stores:mercadona'),
    ("hacendado_resto", 'brands:"xx:hacendado" AND NOT stores:mercadona'),
    ("mercadona_otras", 'stores:mercadona AND NOT brands:"xx:hacendado"'),
    ("dia_marca", 'brands:"xx:dia"'),
    ("dia_tienda", 'stores:dia AND NOT brands:"xx:dia"'),
    ("auchan", 'brands:"xx:auchan"'),
    ("alcampo_marca", 'brands:"xx:alcampo"'),
    ("alcampo_tienda", 'stores:alcampo'),
]
PAGE = 100


def get(url):
    for intento in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode("utf-8"))
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            espera = 10 * (intento + 1)
            print(f"  error {e}; reintento en {espera}s", flush=True)
            time.sleep(espera)
    raise RuntimeError("demasiados errores: " + url)


for nombre, q in CONSULTAS:
    page = 1
    while True:
        path = os.path.join(RAW, f"{nombre}_{page:03d}.json")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        else:
            params = urllib.parse.urlencode({"q": q + ES, "page_size": PAGE, "page": page, "fields": FIELDS})
            data = get("https://search.openfoodfacts.org/search?" + params)
            with open(path, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)
            time.sleep(1)
        pages = data.get("page_count") or 0
        if page == 1 or page % 10 == 0 or page >= pages:
            print(f"{nombre} p{page}/{pages}: total {data.get('count')}", flush=True)
        if page >= pages or not data.get("hits"):
            break
        page += 1
print("FIN")
