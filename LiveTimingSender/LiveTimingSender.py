# LiveTimingSender (async con curl, ID consistente + simulador + ETAPA)
# Colocar en ...\Assetto Corsa\apps\python\LiveTimingSender\LiveTimingSender.py
import time, json, os, subprocess
import ac, acsys

BACKEND_URL_DEFAULT = "http://127.0.0.1:5051/update"
SEND_EVERY_SEC = 2.0
HTTP_TIMEOUT   = 1.0

appWindow = label_url = label_status = label_left = 0
car_id = 0
driver_name = "Driver"
BACKEND_URL = BACKEND_URL_DEFAULT

_last_sent_lastlap_ms = -1
_last_tick = 0.0
_cfg = {}
_proc = None
_proc_started = 0
_pid_value = None
_last_session_left_s = None

def _get_pid():
    global _pid_value
    if _pid_value: return _pid_value
    raw = _cfg.get("ID", "")
    pid = raw.strip() if isinstance(raw, str) else ""
    if not pid: pid = driver_name
    _pid_value = pid
    return _pid_value

def _session_name_from_int(v):
    try: v = int(v)
    except Exception: return None
    return {0:"Practice",1:"Qualy",2:"Carrera",3:"Hotlap",4:"Time Attack",5:"Drift",6:"Drag"}.get(v)

def _get_session_type_name():
    try:
        sim = ac.getSimInfo()
        if hasattr(sim,"graphics") and hasattr(sim.graphics,"session"):
            return _session_name_from_int(sim.graphics.session)
    except Exception: pass
    return None

def _get_session_time_left_seconds():
    try:
        sim = ac.getSimInfo()
        if hasattr(sim,"graphics") and hasattr(sim.graphics,"sessionTimeLeft"):
            v = float(sim.graphics.sessionTimeLeft)
            return v if v>0 else None
    except Exception: pass
    return None

def _si_flags():
    try:
        si = subprocess.STARTUPINFO()
        try: si.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        except Exception: pass
        cf = getattr(subprocess,"CREATE_NO_WINDOW",0)
        return si, cf
    except Exception:
        return None, 0

def _spawn_curl(url, payload, timeout_sec):
    data = json.dumps(payload)
    cmd = ["cmd","/C","curl","-m",str(int(timeout_sec)),"-s","-o","NUL","-w","%{http_code}",
           "-H","Content-Type: application/json","-X","POST",url,"-d",data]
    si, cf = _si_flags()
    return subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                            startupinfo=si, creationflags=cf)

def _poll_process():
    global _proc, _proc_started
    if not _proc: return
    rc = _proc.poll()
    if rc is None:
        if (time.time()-_proc_started) > (HTTP_TIMEOUT*2.0):
            try: _proc.terminate()
            except Exception: pass
            ac.setText(label_status,"Estado: ERR (timeout)")
            _proc = None
        return
    try:
        out,_ = _proc.communicate()
        code_txt = (out or b"").strip()
        try: status = int(code_txt)
        except Exception: status = 0
        if 200 <= status < 300:
            ac.setText(label_status,"Estado: OK %s"%time.strftime("%H:%M:%S"))
        else:
            ac.setText(label_status,"Estado: ERR (%s)"%status)
            ac.log("LTS POST status %s"%status)
    except Exception as e:
        ac.setText(label_status,"Estado: ERR fin")
        ac.log("LTS POST EXC end -> %s"%e)
    _proc = None

def _launch_async(payload):
    global _proc, _proc_started
    if _proc: return
    try:
        _proc = _spawn_curl(BACKEND_URL, payload, HTTP_TIMEOUT)
        _proc_started = time.time()
        ac.setText(label_status,"Estado: enviando...")
    except Exception as e:
        ac.setText(label_status,"Estado: ERR spawn")
        ac.log("LTS spawn EXC -> %s"%e)
        _proc = None

def acMain(ac_version):
    global appWindow, label_url, label_status, label_left
    global car_id, driver_name, BACKEND_URL

    ac.log("LTS: acMain init")
    appWindow = ac.newApp("LiveTimingSender")
    ac.setSize(appWindow, 380, 96)
    ac.setPosition(appWindow, 350, 200)
    ac.drawBackground(appWindow,1); ac.drawBorder(appWindow,1)
    ac.setTitle(appWindow,"LiveTimingSender ▶")

    label_url = ac.addLabel(appWindow,"URL: (cargando config)")
    ac.setPosition(label_url,10,18)
    label_status = ac.addLabel(appWindow,"Estado: ...")
    ac.setPosition(label_status,10,40)
    label_left = ac.addLabel(appWindow,"Etapa: -")
    ac.setPosition(label_left,10,62)

    try: car_id = ac.getFocusedCar()
    except Exception: car_id = 0
    try: driver_name = ac.getDriverName(car_id)
    except Exception: driver_name = "Driver"

    BACKEND_URL = _load_config(BACKEND_URL_DEFAULT)
    ac.setText(label_url,"URL: %s"%BACKEND_URL)
    ac.log("LTS: iniciado con URL %s"%BACKEND_URL)

    _launch_async({"id": _get_pid(), "nombre": driver_name,
                   "simulador": (_cfg.get("SIMULADOR","") or "").strip()})
    return "LiveTimingSender"

def acUpdate(deltaT):
    global _last_tick, _last_sent_lastlap_ms, _last_session_left_s
    _poll_process()

    stage = _get_session_type_name()
    ac.setText(label_left,"Etapa: %s"%(stage or "-"))

    _last_session_left_s = _get_session_time_left_seconds()

    now = time.time()
    try: last_lap_ms = ac.getCarState(car_id, acsys.CS.LastLap)
    except Exception: last_lap_ms = 0

    new_lap = (last_lap_ms and last_lap_ms != _last_sent_lastlap_ms)
    due = (now - _last_tick) >= SEND_EVERY_SEC
    if new_lap or due:
        _last_tick = now
        if new_lap: _last_sent_lastlap_ms = last_lap_ms
        _launch_async(_build_payload())
    return 0

def _build_payload():
    def ms_to_s(ms):
        try:
            return (ms/1000.0) if (ms and ms>0) else None
        except Exception:
            return None

    try:
        last_lap_ms = ac.getCarState(car_id, acsys.CS.LastLap)
        best_lap_ms = ac.getCarState(car_id, acsys.CS.BestLap)
    except Exception:
        last_lap_ms = best_lap_ms = 0

    try: splits = ac.getLastSplits(car_id) or []
    except Exception: splits = []

    try: track = ac.getTrackName(0)
    except Exception: track = ""
    try: layout = ac.getTrackConfiguration(0)
    except Exception: layout = ""

    stage  = _get_session_type_name()
    left_s = _last_session_left_s

    payload = {
        "id": _get_pid(),
        "nombre": driver_name,
        "simulador": (_cfg.get("SIMULADOR","") or "").strip(),  # <<< strip
        "posicion": None,
        "ultima_vuelta": ms_to_s(last_lap_ms),
        "mejor_vuelta":  ms_to_s(best_lap_ms),
        "sector1": ms_to_s(splits[0]) if len(splits)>0 else None,
        "sector2": ms_to_s(splits[1]) if len(splits)>1 else None,
        "sector3": ms_to_s(splits[2]) if len(splits)>2 else None,
        "pista": track, "layout": layout,
    }
    if stage: payload["etapa"] = stage
    if left_s is not None and left_s >= 0: payload["tiempo_restante"] = float(left_s)
    return payload

def _load_config(default_url):
    path = os.path.join(os.path.dirname(__file__),"config.ini")
    url = default_url
    try:
        if os.path.isfile(path):
            for line in open(path,"r",encoding="utf-8"):
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line: continue
                k,v = line.split("=",1)
                _cfg[k.strip().upper()] = v.strip()
            url = _cfg.get("BACKEND_URL", default_url)
    except Exception as e:
        ac.log("LTS: error leyendo config.ini: %s"%e)
    return url
