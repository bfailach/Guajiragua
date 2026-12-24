// nubes.jsx — Nubes en movimiento sobre la imagen satelital del inicio
//
// Un lienzo WebGL dibuja las nubes vistas desde arriba: su forma, la luz del
// sol sobre ellas y la sombra que dejan en el suelo. Van en una capa propia del
// mapa, encima de la imagen y debajo de los límites, las etiquetas y la
// atribución. Son decorativas: si el navegador no puede dibujarlas, el mapa
// queda igual que sin ellas.
//   · Se mueven hacia el suroeste, como los vientos alisios en La Guajira.
//   · Se detienen con la pestaña oculta o el mapa fuera de la pantalla.
//   · Con "reducir movimiento" activado se ve un solo cuadro, quieto.
//   · En equipos lentos bajan de resolución y, si no basta, quedan quietas.

const NUBES_VERTICE = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
const NUBES_FRAGMENTO = `
precision highp float;
uniform sampler2D ruido;
uniform vec2 tam;      // tamaño del lienzo, en píxeles
uniform vec2 centro;   // centro del departamento, en píxeles desde arriba
uniform float grado;   // píxeles por grado de latitud
uniform float t;       // segundos

float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(ruido, (i + f + 0.5) / 256.0).r;
}
const mat2 giro = mat2(1.616, 1.212, -1.212, 1.616);

// Grosor de la nube en un punto (0 = cielo despejado)
float grosor(vec2 p, float despeje, float fino) {
  vec2 q = p + vec2(0.030, -0.011) * t;
  q += 0.22 * (vec2(n2(q * 2.1 + 0.021 * t), n2(q * 2.1 + 41.7 - 0.017 * t)) - 0.5);
  float grupos = n2(q * 0.9 + 7.3);
  float s = 0.0, a = 0.5;
  vec2 r = q * 2.6;
  for (int i = 0; i < 3; i++) { s += a * n2(r); r = giro * r + 0.013 * t; a *= 0.5; }
  // Copos redondeados como coliflor: ruido plegado, cada vez más pequeño
  float b = 0.0; a = 0.5;
  for (int i = 0; i < 4; i++) {
    if (i > 1 && fino < 0.5) break;
    b += a * abs(2.0 * n2(r) - 1.0); r = giro * r - 0.019 * t; a *= 0.55;
  }
  return max(0.0, s + 0.46 * (grupos - 0.5) + 0.34 * (b - 0.42) - despeje);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, tam.y - gl_FragCoord.y);
  vec2 p = px / grado;
  // Más despejado sobre el departamento, para que el mapa se siga leyendo
  vec2 c = (px - centro) / grado;
  float cerca = 1.0 - smoothstep(0.35, 1.5, length(c * vec2(1.0, 0.85)));
  float despeje = 0.475 + 0.055 * cerca;

  float g = grosor(p, despeje, 1.0);
  float nube = 1.0 - exp(-g * 13.0);
  // El sol viene del noroeste: se compara con el grosor hacia ese lado
  vec2 sol = vec2(-0.72, -0.69);
  float g1 = grosor(p + sol * 0.022, despeje, 1.0);
  float g2 = grosor(p + sol * 0.070, despeje, 0.0);
  float luz = clamp(0.74 + (g - g1) * 5.0 - g2 * 1.1, 0.0, 1.0);
  vec3 color = mix(vec3(0.50, 0.56, 0.64), vec3(1.0, 0.99, 0.97), luz);

  float sombra = 1.0 - exp(-9.0 * grosor(p + sol * 0.125, despeje, 0.0));
  // Se desvanecen al pie, donde van la leyenda y la atribución de las imágenes
  float pie = mix(0.15, 1.0, smoothstep(0.05, 0.17, 1.0 - px.y / tam.y));
  float a = nube * (0.60 - 0.10 * cerca) * pie;
  float s = 0.28 * sombra * (1.0 - a);
  gl_FragColor = vec4(color * a, a + s);
}`;

// Crea las nubes en `lienzo`. medidas() devuelve { w, h, cx, cy, grado } en
// píxeles de pantalla. Devuelve { ajustar, destruir }, o null sin WebGL.
function crearNubes(lienzo, medidas) {
  const gl = lienzo.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const quieto = window.matchMedia('(prefers-reduced-motion: reduce)');
  const MAX_PIXELES = 700000, CUADRO_MS = 1000 / 30;
  let u = null, escala = 1, id = 0, visible = true, lento = false, perdido = false;
  let tiempo = 40, previo = 0, cuadros = 0, suma = 0;

  function preparar() {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, NUBES_VERTICE], [gl.FRAGMENT_SHADER, NUBES_FRAGMENTO]].forEach(([tipo, codigo]) => {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, codigo); gl.compileShader(s); gl.attachShader(prog, s);
    });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    // Ruido con semilla fija: las nubes empiezan siempre igual
    const datos = new Uint8Array(256 * 256);
    let x = 20181;
    for (let i = 0; i < datos.length; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; datos[i] = x >>> 24; }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, datos);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR));
    u = {};
    ['tam', 'centro', 'grado', 't'].forEach(k => { u[k] = gl.getUniformLocation(prog, k); });
    return true;
  }

  function dibujar() {
    if (perdido) return;
    gl.uniform1f(u.t, tiempo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function ajustar() {
    if (perdido) return;
    const m = medidas();
    if (!m.w || !m.h) return;
    const k = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELES / (m.w * m.h))) * escala;
    lienzo.width = Math.max(1, Math.round(m.w * k));
    lienzo.height = Math.max(1, Math.round(m.h * k));
    lienzo.style.width = m.w + 'px';
    lienzo.style.height = m.h + 'px';
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.uniform2f(u.tam, lienzo.width, lienzo.height);
    gl.uniform2f(u.centro, m.cx * k, m.cy * k);
    gl.uniform1f(u.grado, m.grado * k);
    dibujar();
  }

  function cuadro(ahora) {
    id = requestAnimationFrame(cuadro);
    const dt = ahora - previo;
    if (dt < CUADRO_MS - 4) return;
    previo = ahora;
    tiempo += Math.min(dt, 100) / 1000;
    dibujar();
    // Cada 45 cuadros se revisa si el equipo da abasto
    suma += dt;
    if (++cuadros < 45) return;
    const media = suma / cuadros;
    cuadros = 0; suma = 0;
    if (media <= 55) return;
    if (escala > 0.5) { escala *= 0.7; ajustar(); }
    else { lento = true; revisar(); }
  }

  function revisar() {
    const mover = visible && !document.hidden && !quieto.matches && !lento && !perdido;
    if (mover && !id) { previo = performance.now(); cuadros = 0; suma = 0; id = requestAnimationFrame(cuadro); }
    if (!mover && id) { cancelAnimationFrame(id); id = 0; }
    lienzo.dataset.estado = mover ? 'en-movimiento' : 'quieto';
  }

  if (!preparar()) return null;
  const alPerder = e => { e.preventDefault(); perdido = true; revisar(); };
  const alVolver = () => { perdido = !preparar(); ajustar(); revisar(); };
  lienzo.addEventListener('webglcontextlost', alPerder);
  lienzo.addEventListener('webglcontextrestored', alVolver);
  document.addEventListener('visibilitychange', revisar);
  if (quieto.addEventListener) quieto.addEventListener('change', revisar);
  const io = new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; revisar(); });
  io.observe(lienzo);
  ajustar();
  revisar();

  return {
    ajustar,
    destruir() {
      cancelAnimationFrame(id); id = 0;
      io.disconnect();
      lienzo.removeEventListener('webglcontextlost', alPerder);
      lienzo.removeEventListener('webglcontextrestored', alVolver);
      document.removeEventListener('visibilitychange', revisar);
      if (quieto.removeEventListener) quieto.removeEventListener('change', revisar);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    },
  };
}
