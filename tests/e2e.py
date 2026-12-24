"""Pruebas de extremo a extremo del frontend compilado (dist/).

Uso:
    npm run build
    python3 tests/e2e.py                 # todas las pruebas
    python3 tests/e2e.py --solo-generales  # solo las que no dependen del diseño
    python3 tests/e2e.py --capturas DIR    # además guarda capturas de cada página

Requiere Playwright para Python y un Chrome o Chromium instalado
(CHROME=/ruta/al/navegador si no está en /usr/bin/google-chrome).

La red queda aislada: la API (localhost:8000) responde con datos de prueba o
no responde, los mosaicos del mapa reciben una imagen vacía y las fuentes
tipográficas no se descargan. Leaflet se sirve desde LEAFLET_DIR si se indica
(carpeta dist/ del paquete leaflet 1.9.4); si no, se descarga de unpkg.
"""
import argparse, base64, functools, http.server, json, os, re, sys, threading, time
from playwright.sync_api import sync_playwright

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
PUERTO = 3017
BASE = f'http://127.0.0.1:{PUERTO}/'
PNG_VACIO = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
LEAFLET = os.environ.get('LEAFLET_DIR')

fallos, pasadas = [], 0
def comprobar(cond, nombre, detalle=''):
    global pasadas
    if cond:
        pasadas += 1
    else:
        fallos.append(f'{nombre}{": " + str(detalle) if detalle else ""}')
        print('  FALLA', nombre, detalle)

def servidor():
    class Silencioso(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Silencioso, directory=RAIZ)
    s = http.server.ThreadingHTTPServer(('127.0.0.1', PUERTO), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def preparar_red(ctx, admin=False):
    peticiones = []
    def ruta(route):
        url = route.request.url
        peticiones.append(url)
        if url.startswith(BASE):
            return route.continue_()
        if 'unpkg.com/leaflet' in url and LEAFLET:
            nombre = url.split('/dist/')[-1].split('?')[0]
            ruta_local = os.path.join(LEAFLET, nombre)
            if os.path.exists(ruta_local):
                tipo = 'text/css' if nombre.endswith('.css') else 'application/javascript' if nombre.endswith('.js') else 'image/png'
                return route.fulfill(status=200, body=open(ruta_local, 'rb').read(), content_type=tipo)
        if 'localhost:8000' in url:
            if admin and url.endswith('/api/auth/login'):
                return route.fulfill(status=200, content_type='application/json',
                                     body=json.dumps({'token': 'prueba', 'usuario': 'admin', 'expira': int(time.time()) + 3600}))
            if admin and url.endswith('/api/auth/me'):
                return route.fulfill(status=200, content_type='application/json', body='{"usuario":"admin"}')
            return route.fulfill(status=503, body='')
        if 'arcgisonline.com' in url or 'tile.openstreetmap.org' in url:
            return route.fulfill(status=200, body=PNG_VACIO, content_type='image/png')
        if 'fonts.googleapis.com' in url or 'fonts.gstatic.com' in url:
            return route.fulfill(status=200, body='', content_type='text/css')
        return route.continue_()
    ctx.route('**/*', ruta)
    return peticiones

def abrir(navegador, ancho, alto, admin=False, geo=None):
    opciones = dict(viewport={'width': ancho, 'height': alto}, locale='es-CO')
    if geo:
        opciones.update(geolocation=geo, permissions=['geolocation'])
    ctx = navegador.new_context(**opciones)
    peticiones = preparar_red(ctx, admin)
    pagina = ctx.new_page()
    errores = []
    pagina.on('pageerror', lambda e: errores.append('pageerror: ' + str(e)))
    pagina.on('console', lambda m: m.type == 'error' and errores.append('console: ' + m.text))
    return ctx, pagina, errores, peticiones

def ir(pagina, ruta):
    pagina.goto(BASE + ruta, wait_until='domcontentloaded')
    pagina.wait_for_selector('h1', timeout=20000)
    pagina.wait_for_timeout(900)

def errores_reales(errores):
    # La API y las fuentes no están disponibles en la prueba: sus fallos de red son esperados
    ignorar = ('Failed to load resource', 'net::', 'ERR_', '503')
    return [e for e in errores if not any(x in e for x in ignorar)]

RUTAS = [('', 'inicio'), ('#/fisicoquimica', 'fisico'), ('#/tendencias', 'tend'),
         ('#/alertas', 'alertas'), ('#/administracion', 'admin')]

def generales(navegador, capturas):
    for ancho, alto, nombre in [(1440, 900, 'escritorio'), (390, 844, 'celular')]:
        print(f'— Generales · {nombre}')
        ctx, p, errores, _ = abrir(navegador, ancho, alto, admin=True)
        ir(p, '#/administracion')
        p.fill('input[type="text"], input[autocomplete="username"]', 'admin')
        p.fill('input[type="password"]', 'clave')
        p.click('button[type="submit"]')
        p.wait_for_timeout(800)
        for ruta, id_ in RUTAS:
            ir(p, ruta)
            h1 = p.inner_text('h1')
            comprobar(len(h1.strip()) > 3, f'{nombre} {id_}: tiene título', h1)
            desborde = p.evaluate('document.documentElement.scrollWidth - window.innerWidth')
            comprobar(desborde <= 1, f'{nombre} {id_}: sin desplazamiento horizontal', f'{desborde}px de más')
            menu = p.locator('.topnav').bounding_box()
            for item in range(p.locator('.topnav .nav-item').count()):
                b = p.locator('.topnav .nav-item').nth(item).bounding_box()
                comprobar(b['y'] >= menu['y'] - 1 and b['y'] + b['height'] <= menu['y'] + menu['height'] + 1,
                          f'{nombre} {id_}: sección {item} del menú dentro de la barra', (b, menu))
            if id_ != 'inicio':
                cabeza = p.locator('.page-head').first.bounding_box()
                comprobar(cabeza['y'] >= menu['y'] + menu['height'], f'{nombre} {id_}: el menú no tapa el encabezado', (menu, cabeza))
                raya = p.evaluate("(() => { const a = document.querySelector('.topnav .nav-item.active'); const r = a.getBoundingClientRect(); const s = getComputedStyle(a, '::after'); return r.bottom - parseFloat(s.bottom || 0) })()")
                comprobar(raya <= menu['y'] + menu['height'] + 1, f'{nombre} {id_}: la raya de la sección activa queda en el menú', raya)
            if id_ != 'admin':
                aviso = p.locator('.aviso-datos')
                comprobar(aviso.count() == 1 and aviso.is_visible() and 'especialista en calidad del agua' in aviso.inner_text(), f'{nombre} {id_}: aviso sobre los datos')
            activo = p.locator('.topnav .nav-item.active').count()
            comprobar(activo == 1, f'{nombre} {id_}: una sección activa en el menú', activo)
            if capturas:
                p.screenshot(path=os.path.join(capturas, f'{nombre}-{id_}.png'), full_page=True)
        reales = errores_reales(errores)
        comprobar(not reales, f'{nombre}: sin errores de JavaScript', reales[:3])
        ctx.close()

def menu_estable(navegador):
    for ancho, alto in [(1920, 1032), (1440, 900), (1100, 800), (390, 844)]:
        print(f'— Menú estable · {ancho}×{alto}')
        ctx, p, errores, _ = abrir(navegador, ancho, alto, admin=True)
        posiciones = {}
        for ruta, id_ in RUTAS:
            ir(p, ruta)
            cajas = [p.locator('.topnav .nav-item').nth(i).bounding_box() for i in range(p.locator('.topnav .nav-item').count())]
            marca = p.locator('.topnav .brand').bounding_box()
            # Texto visible: en el celular el nombre largo queda oculto a la vista (lo leen los lectores de pantalla)
            textos = p.evaluate("""[...document.querySelectorAll('.topnav .nav-item')].map(a =>
                [...a.querySelectorAll('.lbl-largo, .lbl-corto')].filter(s => { const r = s.getBoundingClientRect(); return r.width > 2 && r.height > 2 })
                .map(s => s.firstChild.textContent).join(' '))""")
            esperados = ['Inicio', 'Datos', 'Tendencias', 'Alertas', 'Admin'] if ancho <= 780 else ['Inicio', 'Información fisicoquímica', 'Análisis de tendencias', 'Alertas', 'Administración']
            comprobar(textos == esperados, f'{ancho}×{alto}: cada sección del menú muestra un solo nombre en {id_}', textos)
            posiciones[id_] = [(round(b['x'], 1), round(b['width'], 1), round(b['y'], 1)) for b in [marca] + cajas]
        ref = posiciones['inicio']
        for id_, pos in posiciones.items():
            comprobar(all(abs(a[0] - b[0]) <= 0.5 and abs(a[1] - b[1]) <= 0.5 and abs(a[2] - b[2]) <= 0.5 for a, b in zip(pos, ref)),
                      f'{ancho}×{alto}: el menú no se mueve en {id_}', (pos, ref))
        ctx.close()

def diseno(navegador):
    print('— Inicio')
    ctx, p, errores, peticiones = abrir(navegador, 1440, 900, geo={'latitude': 11.5444, 'longitude': -72.9072})
    ir(p, '')
    comprobar(p.inner_text('h1').strip() == 'Guajiragua', 'inicio: título del hero', p.inner_text('h1'))
    p.wait_for_selector('.hero-map .leaflet-tile', timeout=10000)
    comprobar(any('World_Imagery' in u for u in peticiones), 'inicio: pide mosaicos satelitales de Esri')
    comprobar('Esri' in p.inner_text('.ini-hero'), 'inicio: muestra la atribución de Esri')
    etiquetas = p.locator('.hero-callout')
    comprobar(etiquetas.count() == 15, 'inicio: 15 etiquetas en el mapa', etiquetas.count())
    comprobar(p.locator('.hero-lineas line').count() == 15, 'inicio: una línea por etiqueta', p.locator('.hero-lineas line').count())
    caja = p.locator('.ini-hero').bounding_box()
    for i in range(etiquetas.count()):
        b = etiquetas.nth(i).bounding_box()
        comprobar(b and b['x'] >= caja['x'] and b['x'] + b['width'] <= caja['x'] + caja['width'] and b['y'] >= caja['y'],
                  f'inicio: etiqueta {i} dentro del mapa', b)
    panel = p.locator('.muni-panel').bounding_box()
    comprobar(panel['x'] > caja['x'] + caja['width'] * 0.6 and panel['y'] + panel['height'] <= caja['y'] + caja['height'],
              'inicio: panel del municipio a la derecha, sobre el mapa', panel)
    def cruza(a, b):
        return not (a['x'] + a['width'] <= b['x'] or b['x'] + b['width'] <= a['x'] or a['y'] + a['height'] <= b['y'] or b['y'] + b['height'] <= a['y'])
    for sel in ['.hero-callout', '.hero-punto', '.hero-texto', '.hero-leyenda']:
        for i in range(p.locator(sel).count()):
            b = p.locator(sel).nth(i).bounding_box()
            comprobar(not cruza(panel, b), f'inicio: el panel no tapa {sel} {i}', b)
    filas = p.locator('.muni-tabla tbody tr')
    comprobar(filas.count() == 15, 'inicio: 15 municipios en la tabla', filas.count())
    texto = p.inner_text('.muni-panel')
    comprobar('Uribia' in texto and '2%' in texto, 'inicio: Uribia seleccionado al inicio', texto[:80])
    p.click('.muni-tabla tbody tr:has-text("Riohacha") button')
    p.wait_for_timeout(200)
    texto = p.inner_text('.muni-panel')
    comprobar('Riohacha' in texto and '26%' in texto and '308' in texto, 'inicio: tabla cambia el municipio', texto[:120])
    p.click('.hero-callout:has-text("Albania")')
    p.wait_for_timeout(200)
    texto = p.inner_text('.muni-panel')
    comprobar('Albania' in texto and '29%' in texto, 'inicio: etiqueta del mapa cambia el municipio', texto[:80])
    comprobar(p.locator('.muni-tabla tr[data-sel="true"]').inner_text().startswith('Albania'), 'inicio: fila marcada')
    cerca = p.locator('#cerca')
    comprobar(cerca.is_visible(), 'inicio: sección cerca de ti')
    p.click('#cerca button:has-text("Usar mi ubicación")')
    p.wait_for_selector('.cercana', timeout=5000)
    comprobar(p.locator('.cercana').count() == 6, 'inicio: 6 fuentes cercanas', p.locator('.cercana').count())
    comprobar('km' in p.inner_text('.cercana >> nth=0') or ' m' in p.inner_text('.cercana >> nth=0'), 'inicio: distancia en cada fuente')
    p.click('.cercana >> nth=0')
    p.wait_for_selector('[role="dialog"]')
    comprobar('Qué hacer' in p.inner_text('[role="dialog"]') or 'QUÉ HACER' in p.inner_text('[role="dialog"]'), 'inicio: detalle de la fuente abre')
    p.keyboard.press('Escape')
    p.wait_for_timeout(200)
    comprobar(p.locator('[role="dialog"]').count() == 0, 'inicio: Escape cierra el detalle')
    p.click('button:has-text("Mostrar más")')
    comprobar(p.locator('.cercana').count() == 12, 'inicio: mostrar más', p.locator('.cercana').count())
    qh = p.inner_text('#que-hacer')
    for t in ['Sin problemas detectados', 'Usar con cuidado', 'No apta para beber', 'Teteros de bebé', 'hierve', 'centro de salud']:
        comprobar(t.lower() in qh.lower(), f'inicio: qué hacer incluye "{t}"')
    comprobar(not errores_reales(errores), 'inicio: sin errores', errores_reales(errores)[:3])
    ctx.close()

    print('— Inicio: panel junto al borde derecho del mapa en pantallas anchas')
    for ancho, alto in [(1920, 1032), (1280, 720)]:
        ctx, p, errores, _ = abrir(navegador, ancho, alto)
        ir(p, '')
        p.wait_for_timeout(500)
        b = p.locator('.muni-panel').bounding_box()
        derecha = ancho - (b['x'] + b['width'])
        comprobar(derecha <= ancho * 0.06, f'{ancho}×{alto}: panel pegado a la derecha', derecha)
        comprobar(b['y'] >= 64 and b['y'] + b['height'] <= alto, f'{ancho}×{alto}: panel entero en la primera pantalla', b)
        for i in range(p.locator('.hero-callout').count()):
            c = p.locator('.hero-callout').nth(i).bounding_box()
            comprobar(c['x'] + c['width'] <= b['x'], f'{ancho}×{alto}: etiqueta {i} a la izquierda del panel', c)
        ctx.close()

    print('— Inicio: etiquetas sin choques en varios tamaños')
    def cruzan(a, b):
        return not (a['x'] + a['width'] <= b['x'] or b['x'] + b['width'] <= a['x'] or a['y'] + a['height'] <= b['y'] or b['y'] + b['height'] <= a['y'])
    for ancho, alto in [(1920, 1032), (1440, 900), (1280, 720), (1024, 768), (390, 844), (375, 667), (360, 740)]:
        ctx, p, errores, _ = abrir(navegador, ancho, alto)
        ir(p, '')
        p.wait_for_timeout(500)
        cajas = [p.locator('.hero-callout').nth(i).bounding_box() for i in range(p.locator('.hero-callout').count())]
        nombres = [' '.join(p.locator('.hero-callout').nth(i).inner_text().split()) for i in range(len(cajas))]
        comprobar(len(cajas) == 15, f'{ancho}×{alto}: 15 etiquetas', len(cajas))
        comprobar(all(any(c.isalpha() for c in n) for n in nombres), f'{ancho}×{alto}: cada etiqueta lleva el nombre', nombres)
        hero = p.locator('.ini-hero').bounding_box()
        otros = [p.locator(s).bounding_box() for s in ['.hero-texto', '.hero-leyenda', '.ini-hero .leaflet-control-attribution']]
        if ancho > 780:
            otros.append(p.locator('.muni-panel').bounding_box())
        for i, a in enumerate(cajas):
            comprobar(a['x'] >= 0 and a['x'] + a['width'] <= ancho and a['y'] >= hero['y'] and a['y'] + a['height'] <= hero['y'] + hero['height'],
                      f'{ancho}×{alto}: {nombres[i]} dentro del mapa', a)
            for j in range(i + 1, len(cajas)):
                comprobar(not cruzan(a, cajas[j]), f'{ancho}×{alto}: {nombres[i]} no choca con {nombres[j]}')
            for o in otros:
                comprobar(not cruzan(a, o), f'{ancho}×{alto}: {nombres[i]} no tapa texto, leyenda ni panel', (a, o))
        if ancho <= 780:
            comprobar(abs(hero['height'] - max(alto, 540)) <= 2, f'{ancho}×{alto}: el mapa ocupa toda la pantalla', hero['height'])
            # Bajo el mapa, el resumen va sobre fondo blanco de lado a lado, sin franjas oscuras
            fondo = p.evaluate("getComputedStyle(document.querySelector('.ini-hero-envoltura')).backgroundColor")
            comprobar(fondo == 'rgb(255, 255, 255)', f'{ancho}×{alto}: fondo blanco bajo el mapa', fondo)
            panel = p.locator('.muni-panel').bounding_box()
            comprobar(abs(panel['y'] - (hero['y'] + hero['height'])) <= 1, f'{ancho}×{alto}: el resumen empieza justo debajo del mapa', (panel, hero))
            comprobar(panel['x'] <= 0.5 and panel['width'] >= ancho - 1, f'{ancho}×{alto}: el resumen ocupa todo el ancho', panel)
        ctx.close()

    print('— Margen izquierdo común en escritorio')
    for ancho, alto in [(1920, 1032), (1440, 900), (1100, 800)]:
        ctx, p, errores, _ = abrir(navegador, ancho, alto)
        ir(p, '')
        p.wait_for_timeout(500)
        marca = p.locator('.topnav .brand-logo').bounding_box()['x']
        titulo = p.locator('.ini-hero h1').bounding_box()['x']
        leyenda = p.locator('.hero-leyenda').bounding_box()['x']
        panel = p.locator('.muni-panel').bounding_box()
        derecha = ancho - (panel['x'] + panel['width'])
        borde = 56 if ancho > 1200 else 32
        comprobar(abs(marca - borde) <= 2, f'{ancho}: el nombre del menú está al borde izquierdo', marca)
        comprobar(abs(titulo - marca) <= 6 and abs(leyenda - marca) <= 2, f'{ancho}: nombre, título y leyenda alineados', (marca, titulo, leyenda))
        comprobar(abs(derecha - borde) <= 2, f'{ancho}: el resumen deja el mismo margen a la derecha', derecha)
        ir(p, '#/alertas')
        comprobar(abs(p.locator('.topnav .brand-logo').bounding_box()['x'] - borde) <= 2, f'{ancho}: el nombre no se mueve en otras páginas')
        ctx.close()

    print('— Inicio: leyenda y atribución visibles sin desplazarse')
    for ancho, alto in [(1920, 1032), (1440, 900), (1280, 720), (390, 844), (375, 667)]:
        ctx, p, errores, _ = abrir(navegador, ancho, alto)
        ir(p, '')
        p.wait_for_timeout(500)
        for sel, nombre in [('.hero-leyenda', 'leyenda'), ('.ini-hero .leaflet-control-attribution', 'atribución')]:
            b = p.locator(sel).bounding_box()
            comprobar(b and b['y'] >= 0 and b['y'] + b['height'] <= alto and b['x'] + b['width'] <= ancho,
                      f'{ancho}×{alto}: {nombre} visible en la primera pantalla', b)
        comprobar('Esri' in p.inner_text('.ini-hero .leaflet-control-attribution'), f'{ancho}×{alto}: atribución completa')
        ctx.close()

    print('— Inicio en celular')
    ctx, p, errores, _ = abrir(navegador, 390, 844)
    ir(p, '')
    p.wait_for_timeout(600)
    caja = p.locator('.ini-hero').bounding_box()
    comprobar(abs(caja['height'] - 844) <= 2, 'celular: el mapa ocupa toda la pantalla', caja['height'])
    titulo = p.locator('.ini-hero h1').bounding_box()
    for i in range(p.locator('.hero-callout').count()):
        b = p.locator('.hero-callout').nth(i).bounding_box()
        comprobar(b['x'] >= 0 and b['x'] + b['width'] <= 390, f'celular: etiqueta {i} visible a lo ancho', b)
    p.click('.muni-tabla tbody tr:has-text("Maicao") button')
    comprobar('Maicao' in p.inner_text('.muni-panel'), 'celular: elegir municipio')
    ctx.close()

    print('— Revisión del celular')
    ctx, p, errores, _ = abrir(navegador, 390, 844, admin=True, geo={'latitude': 11.5444, 'longitude': -72.9072})
    ir(p, '')
    p.click('#cerca button:has-text("Usar mi ubicación")'); p.wait_for_selector('.cercana')
    boton = p.locator('#cerca .banda .btn-negro').bounding_box()
    comprobar(boton['width'] >= 300, 'celular: botón de ubicación a todo el ancho', boton['width'])
    p.click('.cercana >> nth=0'); p.wait_for_selector('.modal'); p.wait_for_timeout(600)
    hoja = p.locator('.modal').bounding_box()
    comprobar(hoja['width'] >= 389 and abs(hoja['y'] + hoja['height'] - 844) <= 1, 'celular: el detalle sube desde abajo a todo el ancho', hoja)
    cerrar = p.locator('.btn-close').bounding_box()
    comprobar(cerrar['width'] >= 44 and cerrar['height'] >= 44, 'celular: botón de cerrar de 44 px', cerrar)
    p.keyboard.press('Escape')
    ir(p, '#/fisicoquimica')
    comprobar(p.locator('.map-wrap .muni-label-tip').first.is_hidden(), 'celular: nombres del mapa ocultos hasta tocar')
    for sel in ['.legend > span']:
        for i in range(p.locator(sel).count()):
            b = p.locator(sel).nth(i).bounding_box()
            if b: comprobar(b['height'] <= 22, f'celular: elemento de leyenda {i} en una sola línea', b)
    ir(p, '#/alertas')
    p.locator('.al-grupo-head').first.click(); p.wait_for_timeout(200)
    caja = p.locator('.al-grupo .tbl-wrap').first
    comprobar(caja.evaluate('e => e.scrollWidth <= e.clientWidth + 1'), 'celular: las alertas no se desplazan de lado')
    ir(p, '#/tendencias')
    filas = p.locator('.dumbbell-fila text')
    b = filas.first.bounding_box()
    caja = p.locator('.comparacion-epocas').bounding_box()
    tarjeta = p.locator('.dumbbell-fila').first.locator('xpath=ancestor::div[contains(@class,"card")]').bounding_box()
    comprobar(all(filas.nth(i).bounding_box()['x'] >= tarjeta['x'] for i in range(filas.count())), 'celular: nombres del gráfico de tendencias completos')
    ctx.close()

    print('— Información fisicoquímica')
    ctx, p, errores, peticiones = abrir(navegador, 1440, 900)
    ir(p, '#/fisicoquimica')
    kpis = p.inner_text('.kpi-row')
    for v in ['1.701', '7,33', '267', '1.012']:
        comprobar(v in kpis, f'fisico: indicador {v}', kpis[:160])
    p.wait_for_selector('.map-wrap .leaflet-tile', timeout=10000)
    comprobar(any('World_Imagery' in u for u in peticiones), 'fisico: mapa satelital')
    p.wait_for_timeout(800)
    # Con zoom fraccionario, los mosaicos se mezclan para que no queden rendijas entre ellos
    for sel in ['.map-wrap .leaflet-tile']:
        modo = p.evaluate(f"getComputedStyle(document.querySelector('{sel}')).mixBlendMode")
        comprobar(modo == 'plus-lighter', 'fisico: mosaicos sin rendijas entre ellos', modo)
    comprobar(p.locator('.map-wrap path.leaflet-interactive').count() >= 11, 'fisico: municipios dibujados', p.locator('.map-wrap path.leaflet-interactive').count())
    p.locator('.map-wrap path.leaflet-interactive').first.click(force=True)
    p.wait_for_timeout(300)
    comprobar('Cerrar' in p.inner_text('main, .app'), 'fisico: clic en el mapa abre el detalle del municipio')
    comprobar(not errores_reales(errores), 'fisico: sin errores', errores_reales(errores)[:3])
    ctx.close()

    print('— Tendencias')
    ctx, p, errores, _ = abrir(navegador, 1440, 900)
    ir(p, '#/tendencias')
    tabla = p.inner_text('.comparacion-epocas')
    for v in ['7,34', '7,21']:
        comprobar(v in tabla, f'tend: comparación incluye {v}', tabla[:120])
    p.click('.seg button:has-text("Conductividad")')
    p.wait_for_timeout(300)
    comprobar(p.locator('.dumbbell-fila').count() == 15, 'tend: 15 municipios en el gráfico', p.locator('.dumbbell-fila').count())
    comprobar('estimad' not in p.inner_text('main, .app').lower(), 'tend: sin valores estimados')
    comprobar(not errores_reales(errores), 'tend: sin errores', errores_reales(errores)[:3])
    ctx.close()

    print('— Alertas')
    ctx, p, errores, _ = abrir(navegador, 1440, 900)
    ir(p, '#/alertas')
    t = p.inner_text('main, .app')
    comprobar('267' in t and '1.012' in t, 'alertas: totales por severidad')
    grupos = p.locator('.al-grupo-head')
    comprobar(grupos.count() == 15, 'alertas: 15 municipios', grupos.count())
    grupos.first.click()
    p.wait_for_timeout(200)
    comprobar(p.locator('.al-tabla tbody tr').count() > 0, 'alertas: abrir un municipio muestra sus fuentes')
    p.click('.seg button:has-text("Críticas")')
    p.wait_for_timeout(200)
    comprobar('267' in p.inner_text('.al-total'), 'alertas: filtro de críticas', p.inner_text('.al-total'))
    comprobar(not errores_reales(errores), 'alertas: sin errores', errores_reales(errores)[:3])
    ctx.close()

    print('— Administración')
    ctx, p, errores, _ = abrir(navegador, 1440, 900, admin=True)
    ir(p, '#/administracion')
    p.fill('input[type="text"], input[autocomplete="username"]', 'admin')
    p.fill('input[type="password"]', 'clave')
    p.click('button[type="submit"]')
    p.wait_for_selector('table', timeout=8000)
    comprobar(p.locator('table tbody tr').count() >= 10, 'admin: tabla de mediciones')
    p.fill('input[placeholder^="Buscar"]', 'GJ-00010')
    p.wait_for_timeout(300)
    comprobar(p.locator('table tbody tr').count() == 1, 'admin: búsqueda', p.locator('table tbody tr').count())

    # El reporte sale de las mismas mediciones que anuncia la pantalla
    p.click('button:has-text("Generador de reportes")')
    p.click('button:has-text("Personalizado") >> nth=-1')
    p.locator('input[type="date"]').nth(0).fill('2026-02-01')
    p.locator('input[type="date"]').nth(1).fill('2026-02-28')
    esperado = p.evaluate("""() => { const x = GJ.ALL_POINTS.filter(m => m.fecha >= '2026-02-01' && m.fecha <= '2026-02-28');
        return { n: x.length, crit: x.filter(m => m.estado === 'Crítico').length, texto: GJ.fmtMiles(x.length) }; }""")
    comprobar(esperado['texto'] in p.inner_text('main, .app'), 'reporte: la pantalla anuncia las mediciones filtradas', esperado)
    p.click('button:has-text("CSV")')
    with p.expect_download() as d:
        p.locator('button', has_text=re.compile('Generar reporte')).last.click()
    lineas = open(d.value.path(), encoding='utf-8-sig', newline='').read().split('\r\n')
    comprobar(len(lineas) - 1 == esperado['n'], 'reporte: el CSV trae todas las mediciones del periodo', (len(lineas) - 1, esperado))
    p.wait_for_timeout(3300)
    p.click('button:has-text("PDF")')
    with p.expect_popup() as v:
        p.locator('button', has_text=re.compile('Generar reporte')).last.click()
    v.value.wait_for_load_state()
    doc = v.value.inner_text('body')
    criticas = v.value.locator('.kpi', has_text='Críticas').locator('.val').inner_text()
    suma = sum(int(x.replace('.', '')) for x in v.value.locator('table >> nth=0').locator('tbody tr td:nth-child(3)').all_inner_texts())
    comprobar(criticas == str(esperado['crit']), 'reporte: el PDF cuenta las críticas del periodo', (criticas, esperado))
    comprobar(suma == esperado['n'], 'reporte: los municipios del PDF suman el total', (suma, esperado))
    comprobar('especialista en calidad del agua' in v.value.inner_text('.aviso'), 'reporte: el PDF lleva el aviso sobre los datos')
    comprobar('IPH' not in doc, 'reporte: sin índices sin fuente')
    if os.environ.get('CAPTURA_PDF'):
        v.value.screenshot(path=os.environ['CAPTURA_PDF'], full_page=False)
    p.wait_for_timeout(300)
    if os.environ.get('CAPTURA_PDF'):
        p.screenshot(path=os.environ['CAPTURA_PDF'].replace('.png', '-panel.png'), full_page=True)
    comprobar(not errores_reales(errores), 'admin: sin errores', errores_reales(errores)[:3])
    ctx.close()

def nubes(pw):
    print('— Nubes del inicio')
    # Navegador propio: WebGL por software, para que funcione en equipos sin tarjeta gráfica
    navegador = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'),
                                   args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    estado = "() => { const c = document.querySelector('.hero-nubes'); return c && c.dataset.estado; }"
    # Espera el estado en vez de un tiempo fijo: un equipo cargado tarda más en desplazarse
    def llega_a(p, valor):
        try:
            p.wait_for_function("v => { const c = document.querySelector('.hero-nubes'); return c && c.dataset.estado === v; }", arg=valor, timeout=15000)
            return True
        except Exception:
            return False
    # Reloj parejo para los cuadros: sin él, un equipo lento deja las nubes quietas (como debe ser)
    reloj = """(() => { const pedir = window.requestAnimationFrame.bind(window); let t = performance.now();
        window.requestAnimationFrame = f => pedir(() => f(t += 34)); })()"""
    for ancho, alto in [(1440, 900), (390, 844)]:
        ctx, p, errores, _ = abrir(navegador, ancho, alto)
        p.add_init_script(reloj)
        ir(p, '')
        n = f'nubes {ancho}x{alto}'
        comprobar(llega_a(p, 'en-movimiento'), f'{n}: se mueven', p.evaluate(estado))
        caja, hero = p.locator('.hero-nubes').bounding_box(), p.locator('.ini-hero').bounding_box()
        comprobar(all(abs(caja[k] - hero[k]) <= 1 for k in caja), f'{n}: cubren todo el mapa', (caja, hero))
        orden = p.evaluate("""() => ['.leaflet-tile-pane', '.leaflet-nubes-pane', '.leaflet-overlay-pane']
            .map(s => +getComputedStyle(document.querySelector('.ini-hero ' + s)).zIndex)""")
        comprobar(orden == sorted(orden) and len(set(orden)) == 3, f'{n}: entre la imagen y los límites', orden)
        p.click('.hero-callout[data-muni="MAI"]')
        comprobar('Maicao' in p.inner_text('.muni-panel'), f'{n}: las etiquetas se pueden tocar')
        p.set_viewport_size({'width': ancho - 40, 'height': alto - 60}); p.wait_for_timeout(500)
        caja, hero = p.locator('.hero-nubes').bounding_box(), p.locator('.ini-hero').bounding_box()
        comprobar(all(abs(caja[k] - hero[k]) <= 1 for k in caja), f'{n}: siguen al mapa al cambiar la ventana', (caja, hero))
        p.evaluate('window.scrollTo(0, document.body.scrollHeight)')
        comprobar(llega_a(p, 'quieto'), f'{n}: se detienen fuera de la pantalla', p.evaluate(estado))
        p.evaluate('window.scrollTo(0, 0)')
        comprobar(llega_a(p, 'en-movimiento'), f'{n}: siguen al volver', p.evaluate(estado))
        p.evaluate("location.hash = '#/alertas'"); p.wait_for_selector('.hero-nubes', state='detached')
        p.evaluate("location.hash = '#/'"); p.wait_for_selector('.hero-nubes', state='attached')
        comprobar(p.locator('.hero-nubes').count() == 1, f'{n}: una sola capa al volver al inicio')
        comprobar(not errores_reales(errores), f'{n}: sin errores', errores_reales(errores)[:3])
        ctx.close()

    ctx, p, errores, _ = abrir(navegador, 1440, 900)
    p.emulate_media(reduced_motion='reduce')
    ir(p, '')
    comprobar(p.evaluate(estado) == 'quieto', 'nubes: quietas con "reducir movimiento"')
    ctx.close()

    ctx, p, errores, _ = abrir(navegador, 1440, 900)
    p.add_init_script("HTMLCanvasElement.prototype.getContext = () => null")
    ir(p, '')
    comprobar(p.locator('.hero-nubes').count() == 0 and p.locator('.hero-callout').count() == 15, 'nubes: sin WebGL el mapa queda igual')
    comprobar(not errores_reales(errores), 'nubes: sin WebGL, sin errores', errores_reales(errores)[:3])
    ctx.close()
    navegador.close()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--solo-generales', action='store_true')
    ap.add_argument('--capturas')
    a = ap.parse_args()
    if a.capturas:
        os.makedirs(a.capturas, exist_ok=True)
    srv = servidor()
    with sync_playwright() as pw:
        navegador = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        generales(navegador, a.capturas)
        menu_estable(navegador)
        if not a.solo_generales:
            diseno(navegador)
            nubes(pw)
        navegador.close()
    srv.shutdown()
    print(f'\n{pasadas} comprobaciones correctas, {len(fallos)} fallidas')
    sys.exit(1 if fallos else 0)

if __name__ == '__main__':
    main()
