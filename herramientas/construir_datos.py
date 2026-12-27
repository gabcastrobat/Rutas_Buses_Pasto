"""Convierte datos/ (CSV de rutas + OpenStreetMap) en app/datos.js, que la app lee sin conexión.
Uso:  python herramientas/construir_datos.py"""
import csv, json, math, re, unicodedata
from collections import defaultdict, OrderedDict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
F = RAIZ / "datos" / "fuente"
leer = lambda n: list(csv.DictReader(open(F / n, encoding="utf8")))
KX = 111320 * math.cos(math.radians(1.21)); KY = 110574

def metros(a, b): return math.hypot((a[1]-b[1])*KX, (a[0]-b[0])*KY)
def norm(t): return re.sub(r"\s+", " ", "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn")).strip()

def simplificar(p, tol):
    if len(p) < 3: return p
    keep = {0, len(p)-1}; pila = [(0, len(p)-1)]
    while pila:
        i, j = pila.pop(); ax, ay = p[i][1]*KX, p[i][0]*KY; bx, by = p[j][1]*KX-ax, p[j][0]*KY-ay
        L2 = bx*bx+by*by; m, k = 0, None
        for n in range(i+1, j):
            x, y = p[n][1]*KX-ax, p[n][0]*KY-ay
            t = max(0, min(1, (x*bx+y*by)/L2)) if L2 else 0
            d = math.hypot(x-t*bx, y-t*by)
            if d > m: m, k = d, n
        if m > tol: keep.add(k); pila += [(i, k), (k, j)]
    return [p[i] for i in sorted(keep)]

def codificar(p):
    """[lat,lon] -> enteros 1e-5 en diferencias"""
    s, y0, x0 = [], 0, 0
    for la, lo in p:
        y, x = round(la*1e5), round(lo*1e5); s += [y-y0, x-x0]; y0, x0 = y, x
    return s

# --- paradas
paradas_csv = leer("stops.csv"); idx = {}; paradas = []
for s in paradas_csv:
    idx[s["stop_id"]] = len(paradas)
    paradas.append([s["stop_id"], s["stop_name"].strip(), round(float(s["lat"]), 5), round(float(s["lon"]), 5)])
pos = lambda i: (paradas[i][2], paradas[i][3])

sec = defaultdict(list)
for x in leer("patterns.csv"): sec[(x["route_id"], x["pattern_id"])].append((int(x["stop_sequence"]), idx[x["stop_id"]], float(x["shape_dist_traveled"])))
trazo = defaultdict(list)
for x in leer("shapes.csv"): trazo[x["pattern_id"]].append((int(x["sequence"]), float(x["lat"]), float(x["lon"]), float(x["shape_dist_traveled"])))

# --- horarios: solo la ventana de salidas (dato de RUTI); los intervalos estimados del CSV se descartan a propósito
mins = lambda t: int(t[:2])*60+int(t[3:5])
ventana = defaultdict(dict)
for x in leer("service.csv"):
    d = {"weekday": 0, "saturday": 1, "sunday": 2}[x["service_id"]]
    a = mins(x["start_time"]); b = mins(x["end_time"]) if x["end_time"] else a
    v = ventana[x["pattern_id"]].get(d)
    ventana[x["pattern_id"]][d] = [min(a, v[0]), max(b, v[1])] if v else [a, b]

rutas = []
for r in leer("routes.csv"):
    giros = [(idx[w.split("=")[0]], w.split("=")[1]) for w in r["waypoints"].split(";") if w]
    rec = []
    for (rid, pid), L in sec.items():
        if rid != r["route_id"]: continue
        L.sort(); st = [a[1] for a in L]; di = [round(a[2]) for a in L]
        assert all(b >= a for a, b in zip(di, di[1:])), pid
        linea = [(a[1], a[2]) for a in sorted(trazo[pid])]
        circ = metros(pos(st[0]), pos(st[-1])) < 700
        corte = None
        if circ:  # punto donde el recorrido de ida se vuelve regreso
            c = [st.index(g) for g, _ in giros if g in st and 3 < st.index(g) < len(st)-4]
            corte = c[0] if c else max(range(len(st)), key=lambda i: metros(pos(st[i]), pos(st[0])))
        else:
            c = [st.index(g) for g, _ in giros if g in st and len(st)*.25 < st.index(g) < len(st)*.75]
            if c: corte = c[0]
        v = ventana[pid]
        rec.append({"id": pid[-3:], "p": st, "d": di, "c": corte, "h": [v.get(0), v.get(1), v.get(2)], "L": round(max(a[3] for a in trazo[pid])), "t": codificar(simplificar(linea, 4))})
    # el recorrido más largo en horario va primero
    rec.sort(key=lambda q: -max((x[1]-x[0] for x in q["h"] if x), default=0))
    # las salidas únicas (p. ej. 5:00 en C6 y C7) se guardan aparte para no inflar el horario
    hor = [[min(v[0] for v in V), max(v[1] for v in V)] if (V := [q["h"][d] for q in rec if q["h"][d] and q["h"][d][0] < q["h"][d][1]]) else None for d in range(3)]
    solo = [sorted({q["h"][d][0] for q in rec if q["h"][d] and q["h"][d][0] == q["h"][d][1]}) for d in range(3)]
    rutas.append({"c": r["short_name"], "n": r["name"], "e": r["operator_2021"], "h": hor, "s": solo, "r": rec})
rutas.sort(key=lambda r: (r["c"][0] != "E", int(re.search(r"\d+", r["c"])[0]), r["c"]))

# --- OpenStreetMap: calles, río, parques, barrios y lugares
osm = json.load(open(RAIZ/"datos"/"osm_calles.json", encoding="utf8"))["elements"]
clase = {"trunk":0,"trunk_link":0,"primary":0,"primary_link":0,"secondary":1,"secondary_link":1,"tertiary":1,"residential":2,"unclassified":2,"living_street":2,"pedestrian":3}
calles = [[], [], [], []]; rio = []; parques = []; lugares = []
ARREGLO = {"Hospitál Civil": "Hospital Civil", "Terminal de Transportes de Pasto": "Terminal de Transportes", "Mercado del tejar": "Mercado El Tejar",
  "Plaza de mercado Potrerillo": "Plaza de mercado El Potrerillo", "Mercado de los dos puentes": "Mercado Dos Puentes", "Fundación Hospital San Pedro": "Hospital San Pedro",
  "Universidad Centro de Estudios Superiores María Goretti CESMAG": "Universidad CESMAG", "Unversidad de Nariño - Sede VIPRI": "Universidad de Nariño, sede VIPRI",
  "Universidad Nacional Abierta y a Distancia UNAD": "UNAD", "San Martín": None, "Cancha 1": None, "Cancha 2": None, "Antigua Clínica Palermo": None, "Centro de Salud": None,
  "Terminal mixto secundario": None, "Terminal de transportes salida sur": None, "Paradero ruta C10": None, "Paradero buses E1 y C16": None}
TIPO = {"hospital": "Salud", "university": "Universidad", "marketplace": "Mercado", "bus_station": "Terminal", "mall": "Centro comercial"}
barrios = OrderedDict()
for e in osm:
    t = e.get("tags", {}); g = [(p["lat"], p["lon"]) for p in e.get("geometry", [])]
    if t.get("highway") in clase and g: calles[clase[t["highway"]]].append(codificar(simplificar(g, 4)))
    elif t.get("waterway") and g: rio.append(codificar(simplificar(g, 6)))
    elif t.get("leisure") == "park" and g: parques.append(codificar(simplificar(g, 4)))
    if e["type"] == "node" and t.get("place") and t["place"] != "city" and t.get("name"):
        n = t["name"].strip(); n = n[0].upper()+n[1:]
        k = norm(n); p = (e["lat"], e["lon"])
        if not any(norm(b[0]) == k and metros(p, b[1:3]) < 600 for b in barrios.values()):
            barrios[e["id"]] = [n, round(p[0], 5), round(p[1], 5), 0 if re.match(r"(?i)condominio|conjunto|urbaniz|unidad resid|quintas|terrazas", n) else 1]
    ti = TIPO.get(t.get("amenity") or t.get("shop"))
    if ti and t.get("name"):
        n = ARREGLO.get(t["name"], t["name"])
        if not n: continue
        b = e.get("bounds"); p = (e["lat"], e["lon"]) if e["type"] == "node" else ((b["minlat"]+b["maxlat"])/2, (b["minlon"]+b["maxlon"])/2)
        if not any(norm(l[0]) == norm(n) and metros(p, l[1:3]) < 500 for l in lugares): lugares.append([n, round(p[0], 5), round(p[1], 5), ti])

# --- direcciones: cruces entre vías con nombre. Cada cruce: vía, vía, lat, lon, calidad
#     (0 = nombres principales, 1 = usa un nombre alterno u antiguo, 2 = las vías pasan a menos de 25 m sin tocarse en OSM)
TV = {"calle": "c", "carrera": "k", "diagonal": "d", "transversal": "t"}; VERTIPO = {v: k.capitalize() for k, v in TV.items()}
def vias_de(nombre):
    """'Carrera 4 B E' -> ('k4b este', 'Carrera 4B Este'); 'Avenida Boyacá' -> ('a:boyaca', 'Avenida Boyacá')"""
    n = norm(nombre); n = re.sub(r"^(avenida )?ca[re]{3,}a\b", "carrera", n); n = re.sub(r"^avenida (calle|carrera)\b", r"\1", n)
    m = re.match(r"(calle|carrera|diagonal|transversal) ?(\d+) ?([a-z](?![a-z]))? ?(bis)? ?([a-z](?![a-z]))? ?(sur|este|oeste|norte)? ?([a-z](?![a-z]))?$", n)
    if m:
        t, num, l1, bis, l2, suf, l3 = m.groups(); letra = l1 or ""
        if not suf:  # la E o la S sueltas al final significan Este y Sur
            fin = l2 or (l1 if re.search(r"\d [es]$", n) else None)
            if fin in ("e", "s"): suf = {"e": "este", "s": "sur"}[fin]; letra = "" if fin == l1 and not l2 else letra
        if l3 and not letra: letra = l3
        if t == "calle" and letra == "s" and not suf: letra, suf = "", "sur"
        k = TV[t]+num+letra+(" bis" if bis else "")+(" "+suf if suf else "")
        return k, VERTIPO[TV[t]]+" "+num+letra.upper()+(" Bis" if bis else "")+(" "+suf.capitalize() if suf else "")
    if re.match(r"avenida |panamericana|carretera panamericana", n):
        q = re.sub(r"^(avenida|carretera) (de )?(los |las )?", "", n); return "a:"+q, "Avenida Panamericana" if q == "panamericana" else nombre.strip()
    return None
nombre_via = {}; en_nodo = defaultdict(set); fijo = defaultdict(set); sitio = {}; malla = defaultdict(lambda: defaultdict(list))
for e in osm:
    t = e.get("tags", {})
    if e["type"] != "way" or "highway" not in t: continue
    ks = set()
    for campo in ("name", "alt_name", "second_name"):
        for n in re.split(r"[;/]", t.get(campo, "")):
            v = vias_de(n) if n.strip() else None
            if v: ks.add(v[0]); nombre_via.setdefault(*v)
    if not ks: continue
    firmes = {v[0] for c in ("name", "second_name") if t.get(c) and (v := vias_de(t[c]))}
    g = [(p["lat"], p["lon"]) for p in e["geometry"]]
    for nd, p in zip(e["nodes"], g): en_nodo[nd] |= ks; fijo[nd] |= firmes; sitio[nd] = p
    for a, b in zip(g, g[1:]):  # puntos cada 8 m para detectar vías que casi se tocan
        m = max(1, int(metros(a, b)//8))
        for i in range(m+1):
            p = (a[0]+(b[0]-a[0])*i/m, a[1]+(b[1]-a[1])*i/m)
            for k in ks: malla[(int(p[0]*KY//25), int(p[1]*KX//25))][k].append(p)
pares = defaultdict(list)
for nd, ks in en_nodo.items():
    for a in ks:
        for b in ks:
            if a < b: pares[(a, b)].append((*sitio[nd], 0 if a in fijo[nd] and b in fijo[nd] else 1))
exactos = len(pares)
cercanos = defaultdict(list)
for (i, j), D_ in list(malla.items()):
    for a, pa in D_.items():
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                for b, pb in malla.get((i+di, j+dj), {}).items():
                    if a < b:
                        d, p, q = min((metros(p, q), p, q) for p in pa for q in pb)
                        if d < 25: cercanos[(a, b)].append((d, ((p[0]+q[0])/2, (p[1]+q[1])/2)))
for ab, L in cercanos.items():
    for d, p in sorted(L):
        if all(metros(p, x) > 150 for x in pares[ab]): pares[ab].append((*p, 2))
claves = sorted(nombre_via); iv = {k: i for i, k in enumerate(claves)}; cruces = []
for (a, b), P in sorted(pares.items()):
    grupos = []  # una avenida de dos calzadas da varios nodos para el mismo cruce
    for p in P:
        g = next((g for g in grupos if metros(p, g[0]) < 150), None)
        g.append(p) if g else grupos.append([p])
    for g in grupos: cruces += [iv[a], iv[b], round(sum(p[0] for p in g)/len(g)*1e5), round(sum(p[1] for p in g)/len(g)*1e5)+7700000, min(p[2] for p in g)]
print(len(claves), "vías;", exactos, "cruces por nodo;", len(cruces)//5, "cruces en total")

datos = {"vias": [[k, nombre_via[k]] for k in claves], "cruces": cruces, "corte": "2026-12-22", "paradas": paradas, "rutas": rutas, "barrios": list(barrios.values()), "lugares": lugares, "calles": calles, "rio": rio, "parques": parques}
sal = RAIZ/"app"/"datos.js"
sal.write_text("var DATOS="+json.dumps(datos, ensure_ascii=False, separators=(",", ":"))+";\nif(typeof module!=='undefined')module.exports=DATOS;\n", encoding="utf8")
f = lambda v: "sin servicio" if not v else f"{v[0]//60:02}:{v[0]%60:02}-{v[1]//60:02}:{v[1]%60:02}"
for r in rutas:
    q = r["r"][0]; print(r["c"], "|", *[f(v) for v in r["h"]], "|", paradas[q["p"][0]][1], ">", paradas[q["p"][q["c"]]][1] if q["c"] is not None else "-", ">", paradas[q["p"][-1]][1], "|", len(r["r"]))
print(len(paradas), "paradas", len(barrios), "barrios", len(lugares), "lugares", [len(c) for c in calles], round(sal.stat().st_size/1024), "KB")
