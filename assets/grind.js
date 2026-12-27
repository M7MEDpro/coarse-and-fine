// The grind bed: whole beans that break into smaller and smaller pieces. One draw call of point sprites.
// size: 0 whole, then coarse 1 to fine 6
export function Grind(canvas, { beans, count = 300 } = {}) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return null
  const KIDS = 220, N = count * KIDS
  // How many pieces a bean is in at each size, and how wide one is next to a bean
  const PIECES = [1, 7, 14, 27, 52, 100, 220], WIDE = [1, .50, .385, .29, .218, .164, .118]
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const home = [], put = (r) => { for (let t = 0; t < 400; t++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r, x = Math.cos(a) * d, y = Math.sin(a) * d * .9; if (home.every(([p, q]) => Math.hypot(p - x, q - y) > .058)) return [x, y] } const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r; return [Math.cos(a) * d, Math.sin(a) * d * .9] }
  for (let i = 0; i < count; i++) home.push(i < count - 9 ? put(.71) : put(.90))
  const F = 12, data = new Float32Array(N * F); let k = 0
  // Fine pieces are drawn first and lie underneath
  for (let j = KIDS - 1; j >= 0; j--) for (let b = 0; b < count; b++) {
    const [hx, hy] = home[b], a = rnd() * 6.283, d = Math.sqrt(rnd()), out = rnd() ** 3
    data.set([hx, hy, Math.cos(a) * d, Math.sin(a) * d, j, b % 6, rnd(), rnd(), rnd(), out, rnd(), rnd()], k); k += F
  }
  const vs = `attribute vec2 home, off; attribute vec4 a; attribute vec4 r; uniform vec2 res; uniform float span, from, to, t, pf, pt, wf, wt, pour; uniform vec2 aim; varying float whole, id, tone, seen, kind; varying float ang;
  float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
  void main(){
    float d = clamp((t*1.45 - length(home)*.32 - a.z*.13), 0., 1.), e = ease(d);
    float vf = step(a.x+.5, pf), vt = step(a.x+.5, pt);
    float wide = (vf==vt ? mix(wf, wt, e) : vt>.5 ? wt : wf) * mix(.7, 1.3, a.w);
    // a bean's pieces lie where the bean was, then spread into its share of the heap
    float sf = from < .5 ? .026 : .078 + from*.007, st = to < .5 ? .026 : .078 + to*.007;
    float spread = mix(sf, st, 1.-pow(1.-d, 3.)) * (1. + pow(r.y, 5.)*2.);
    vec2 p = home*(1. + r.y*.10*max(e*step(.5,to), (1.-e)*step(.5,from))) + off*spread;
    float hop = sin(d*3.1416)*(.012+.05*a.z)*step(.001,abs(to-from)); p.y -= hop;
    // poured into the bag: the near side leaves first
    float g = ease(pour*1.9 - length(home-aim)*.34 - a.z*.22); p = mix(p, aim + (r.xy-.5)*.16, g); p.y -= sin(g*3.1416)*.10*(.4+r.x);
    whole = a.x < .5 ? mix(1.-step(.5,from), 1.-step(.5,to), step(.42,d)) : 0.;
    seen = mix(vf, vt, step(.42 + a.z*.1, d)); float grow = vf==vt ? 1. : mix(1.-ease((d-.2)*4.)*(1.-vt), ease((d-.4)*4.), vt);
    if (whole > .5) wide = 1.; 
    float s = .105*wide*(whole>.5?1.5:1.)*grow*(1.+hop*2.);
    gl_Position = vec4(p.x*span/res.x*2., -p.y*span/res.y*2., 0., 1.); gl_PointSize = seen>.5 ? max(1., s*span) : 0.;
    ang = r.z*6.2832 + hop*14.*(r.x-.5); id = a.y; tone = r.x; kind = r.w; if (g > .97) gl_PointSize = 0.; else gl_PointSize *= 1.-g*.45;
  }`
  const fs = `precision mediump float; uniform sampler2D tex; varying float whole, id, tone, seen, kind, ang;
  void main(){
    if (seen < .5) discard; vec2 c = gl_PointCoord-.5; float s=sin(ang), o=cos(ang); vec2 q = mat2(o,s,-s,o)*c;
    if (whole > .5) { vec4 v = texture2D(tex, vec2((id+.5+q.x*.98)/8., .5+q.y*.98)); v.rgb *= vec3(.92,.80,.70)*mix(.78,1.12,tone); 
      float sh = smoothstep(.34,.16,length((c-vec2(.05,.07))*vec2(1.,1.1)))*.5; float a = v.a + sh*(1.-v.a); gl_FragColor = vec4(v.rgb*v.a + vec3(.09,.04,.02)*sh*(1.-v.a), a); return; }
    // a broken piece: an uneven stone with one lit side, sometimes a pale fleck of skin
    float edge = 1.; for (int i=0;i<6;i++){ float f=float(i), an=f*1.047+.55*sin(kind*31.+f*2.3); edge=min(edge, .27+.11*fract(tone*7.3+f*.618+kind*3.1) - dot(q, vec2(cos(an),sin(an)))); }
    float body = smoothstep(0., .06, edge);
    float lit = dot(normalize(vec3(c*vec2(1.,1.)*2.2, .55+kind*.5)), normalize(vec3(-.45,-.65,.6)));
    vec3 dark = mix(vec3(.17,.085,.05), vec3(.36,.20,.115), tone*tone*.9), col = dark*(.55+.95*max(0.,lit)); 
    float facet = step(.0, q.x*sin(kind*20.)+q.y*cos(kind*20.)-.03); col *= mix(.86,1.14,facet); if (kind > .955) col = mix(col, vec3(.72,.55,.38), .7);
    float sh = smoothstep(.47,.3,length(c-vec2(.05,.07)))*.34; float a = body + sh*(1.-body); gl_FragColor = vec4(col*body + vec3(.09,.04,.02)*sh*(1.-body), a);
  }`
  const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x }
  const pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  for (const [n, s, o] of [['home', 2, 0], ['off', 2, 2], ['a', 4, 4], ['r', 4, 8]]) { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, F * 4, o * 4) }
  const u = (n, ...v) => gl['uniform' + v.length + 'f'](gl.getUniformLocation(pr, n), ...v)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, beans); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  let from = 0, to = 0, t = 1, raf = 0, pour = 0, aim = [0, 0]
  const draw = () => { const w = canvas.width, h = canvas.height; gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); u('res', w, h); u('span', Math.min(w, h) / 2.1); u('from', from); u('to', to); u('t', t); u('pour', pour); u('aim', ...aim); u('pf', PIECES[from]); u('pt', PIECES[to]); u('wf', WIDE[from]); u('wt', WIDE[to]); gl.drawArrays(gl.POINTS, 0, N) }
  const size = () => { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); if (!r.width) return; canvas.width = r.width * d; canvas.height = r.height * d; draw() }
  const run = (ms, each) => new Promise((end) => { cancelAnimationFrame(raf); const s = performance.now(); const step = (n) => { const k = Math.max(0, Math.min(1, (n - s) / ms)); each(k); draw(); if (k < 1) raf = requestAnimationFrame(step); else end() }; raf = requestAnimationFrame(step) })
  size()
  return {
    size,
    at(f, g, p, q = 0) { from = f; to = g; t = p; pour = q; draw() },
    // From the size it is at now to size g
    go(g, ms = 1100) { from = t > .5 ? to : from; to = g; pour = 0; if (!ms || from === g) { t = 1; draw(); return Promise.resolve() } return run(ms, (k) => { t = k }) },
    // Everything flows to a point on the canvas, then a new heap is there
    async pour(x, y, ms = 1000) { const r = canvas.getBoundingClientRect(), s = Math.min(r.width, r.height) / 2.1; aim = [(x - r.left - r.width / 2) / s, (y - r.top - r.height / 2) / s]; t = 1; if (!ms) return; await run(ms, (k) => { pour = k }); await run(ms * .8, (k) => { pour = 1 - k }) },
    aim(x, y) { aim = [x, y] },
  }
}
