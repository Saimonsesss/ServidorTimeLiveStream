import requests, random, time

BASE = "http://127.0.0.1:5051/update"   # cámbialo a http://IP_DE_TU_PC:5051/update para otra máquina

pilotos = [
    {"id":"1", "nombre":"Piloto 1"},
    {"id":"2", "nombre":"Piloto 2"},
    {"id":"3", "nombre":"Piloto 3"},
    {"id":"4", "nombre":"Piloto 4"},
]

def sec_to_str(s):
    m = int(s // 60)    
    r = s % 60
    return f"{m:02d}:{r:06.3f}"

best = {p["id"]: None for p in pilotos}

while True:
    order = pilotos[:]  # simulamos posiciones por última vuelta
    random.shuffle(order)
    for pos, p in enumerate(order, start=1):
        base = 94.0 + pos * 0.6  # 1:34.xxx aprox, más lento según pos
        uv = base + random.uniform(-0.4, 0.7)
        s1 = 28.5 + random.uniform(-0.2, 0.3)
        s2 = 32.1 + random.uniform(-0.2, 0.3)
        s3 = uv - (s1 + s2)

        # mejor vuelta
        if best[p["id"]] is None or uv < best[p["id"]]:
            best[p["id"]] = uv

        data = {
            "id": p["id"],
            "nombre": p["nombre"],
            "posicion": pos,
            "ultima_vuelta": sec_to_str(uv),
            "mejor_vuelta": sec_to_str(best[p["id"]]),
            "sector1": sec_to_str(s1),
            "sector2": sec_to_str(s2),
            "sector3": sec_to_str(s3),
        }
        try:
            requests.post(BASE, json=data, timeout=2)
        except Exception as e:
            print("Error enviando:", e)

    time.sleep(1)
