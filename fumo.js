{
  // Scena di Hollowreck: fumo, corona dell'eclissi, lanterne e campana.
  const VELOCITA = 1.2;        // fumo: più alto = più veloce
  const VOLUME = .16;          // rintocco della campana: 0 = muto, 1 = massimo
  const MUSICA = .085;         // sottofondo della home: deve restare sotto il rintocco
  const VENTO = 1;             // oscillazione delle lanterne
  const W = 1672, H = 941, doc = document, $ = s => doc.querySelector(s);
  const cicli = [], pc = x => x * 100 + "%";

  /* ---- effetti disegnati dalla scheda grafica ---- */
  const VS = "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
  const TESTA = `precision highp float;varying vec2 u;uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float F(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return v;}
`;
  function tela(cv, FS, w, h, img, attivo = () => true, extra = null) {
    const gl = cv && cv.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return false;
    const pr = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, TESTA + FS]]) { const x = gl.createShader(k); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(pr, x); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    if (img) {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    cv.width = w; cv.height = h; gl.viewport(0, 0, w, h);
    const T = gl.getUniformLocation(pr, "t"), prima = extra && extra(gl, pr); let vivo = true;
    cv.addEventListener("webglcontextlost", () => { vivo = false; cv.hidden = true; doc.body.classList.remove("vivo"); });
    cicli.push(s => { if (vivo && attivo()) { if (prima) prima(s); gl.uniform1f(T, 20 + s * VELOCITA); gl.drawArrays(gl.TRIANGLES, 0, 3); } });
    return true;
  }
  const FUMO = `uniform sampler2D s;
void main(){
  vec2 p=vec2(u.x*1.777,u.y);
  vec2 q=vec2(F(p*2.3+vec2(t*.07,-t*.04)),F(p*2.3+vec2(5.2,1.3)-vec2(t*.05,t*.06)));
  float d=smoothstep(.22,.74,F(p*3.2+q*2.6+vec2(-t*.09,t*.05)));
  vec2 w=clamp(u+(q-.48)*vec2(.13,.17),.003,.997);
  vec3 c=texture2D(s,vec2(w.x,w.y*.5)).rgb*(.25+1.65*d);
  float a=texture2D(s,vec2(u.x,.502+u.y*.496)).r*.95;
  vec3 tinta=mix(vec3(.47,.24,.66),vec3(.17,.5,.33),smoothstep(.34,.64,u.x+(q.x-.48)*.3));
  float g=smoothstep(.4,.78,F(p*vec2(1.7,3.4)+q*2.2+vec2(-t*.12,t*.05)));
  float b=g*(smoothstep(.55,.82,u.y)*(1.-smoothstep(.9,1.,u.y))*.62+smoothstep(.2,.4,u.y)*(1.-smoothstep(.5,.7,u.y))*.2);
  gl_FragColor=vec4(c*a*(1.-b)+tinta*b,a+b-a*b);
}`;
  // fiamme viola che escono dal bordo del disco (raggio 1)
  const CORONA = `void main(){
  vec2 p=(u-.5)*4.758;float r=length(p);vec2 d=p/max(r,.001);
  vec2 q=vec2(F(p*1.5-d*t*.22),F(p*1.5+4.7-d*t*.17+vec2(t*.06,0.)));
  float n=F(p*2.1+q*1.9-d*t*.34);
  float raggi=F(d*4.2+vec2(t*.1,-t*.07));
  float k=max(r-1.,0.);
  float I=exp(-k*(3.6-2.3*raggi))*smoothstep(.3,.72,n)*1.35+exp(-k*26.)*(.55+.6*raggi);
  I*=smoothstep(.975,1.,r)*(1.-smoothstep(1.5,2.3,r))*mix(1.,.5,smoothstep(.3,1.3,p.y));
  vec3 c=mix(vec3(.5,.14,.82),vec3(.97,.8,1.),smoothstep(.45,1.35,I));
  I=min(I,1.);gl_FragColor=vec4(c*I,I*.55);
}`;
  // anteprima: fumo a tutto schermo, viola a sinistra e verde a destra, più rado al centro
  // la scia che segue il mouse è fatta di SCIA sbuffi: xy = posizione, z = forza (1 appena nato, 0 svanito)
  const SCIA = 20;
  const ANTEPRIMA = asp => `uniform vec3 z[${SCIA}];
void main(){
  vec2 p=vec2(u.x*${asp.toFixed(3)},u.y)*1.25;
  vec2 q=vec2(F(p*1.7+vec2(t*.08,-t*.05)),F(p*1.7+vec2(5.2,1.3)-vec2(t*.06,t*.07)));
  vec2 w=vec2(F(p*2.4+q*2.4+vec2(-t*.07,t*.03)),F(p*2.4+q*2.4+vec2(8.3,2.8)+vec2(t*.05,-t*.06)));
  vec2 m0=vec2(u.x*${asp.toFixed(3)},u.y)+(q-.48)*.2+(w-.48)*.1,giro=vec2(0.);float sc=0.;
  for(int i=0;i<${SCIA};i++){vec2 e=m0-z[i].xy;float r=.055+.1*(1.-z[i].z),k=z[i].z*exp(-dot(e,e)/(r*r));sc+=k;giro+=vec2(-e.y,e.x)*k;}
  sc=1.-exp(-sc*1.9);
  float f=F(p*1.9+w*2.2+giro*1.6+vec2(-t*.05,-t*.08));
  float d=smoothstep(.2,.72,f)*(.5+1.2*w.x);
  float lato=smoothstep(.3,.7,u.x+(q.x-.48)*.45);
  vec3 c=mix(vec3(.52,.2,.8),vec3(.1,.62,.36),lato);
  c=mix(c*.55,c*1.25+.08,smoothstep(.45,1.1,d));
  vec2 k=(u-vec2(.5,.47))*vec2(1.,.9);
  float m=mix(.3,1.,smoothstep(.12,.5,length(k)))*(.75+.35*u.y);
  float a=clamp(d*m*.95,0.,.92);
  // colori scambiati rispetto allo sfondo, così la scia si vede: verde nel viola e viola nel verde
  float nf=F(p*3.1+w*2.8+giro*2.+vec2(t*.06,-t*.16)),b=sc*(.3+.7*smoothstep(.25,.6,nf));
  float mv=smoothstep(.36,.64,(1.-lato)*.5+F(p*1.5+q*1.4+vec2(-t*.1,t*.08))*.5+.02);
  vec3 cs=mix(vec3(.62,.24,1.),vec3(.14,.85,.48),mv)*(.45+.85*smoothstep(.3,.65,nf))+.22*smoothstep(.5,.75,nf)*sc;
  gl_FragColor=vec4(c*a*(1.-b)+cs*b,a+b-a*b);
}`;
  // il fumo insegue il puntatore con un po' di ritardo e si lascia dietro sbuffi che salgono e svaniscono
  const scia = asp => (gl, pr) => {
    const Z = gl.getUniformLocation(pr, "z"), dati = new Float32Array(SCIA * 3), VITA = 3;
    let sbuffi = [], meta = null, x = 0, y = 0, forza = 0, mosso = -9, prec = 0, ora = 0;
    const segui = e => { const nx = e.clientX / innerWidth * asp, ny = e.clientY / innerHeight; if (!meta || ora - mosso > 4) { x = nx; y = ny; } meta = [nx, ny]; mosso = ora; };
    for (const t of ["pointermove", "pointerdown"]) addEventListener(t, segui, { passive: true });
    return s => {
      const dt = Math.min(.05, s - prec); prec = ora = s;
      if (!meta) return;
      const k = 1 - Math.exp(-dt * 7); x += (meta[0] - x) * k; y += (meta[1] - y) * k;
      forza += ((s - mosso < .5 ? .95 : 0) - forza) * (1 - Math.exp(-dt * (s - mosso < .5 ? 6 : 1.1)));
      const u = sbuffi[0];
      if (s - mosso < 1 && (!u || Math.hypot(x - u.x, y - u.y) > .045)) { sbuffi.unshift({ x, y, s }); sbuffi.length = Math.min(sbuffi.length, SCIA - 1); }
      sbuffi = sbuffi.filter(b => s - b.s < VITA);
      dati.fill(0); dati[0] = x; dati[1] = y; dati[2] = forza;
      sbuffi.forEach((b, i) => { const e = (s - b.s) / VITA; dati[i * 3 + 3] = b.x; dati[i * 3 + 4] = b.y - e * .05; dati[i * 3 + 5] = Math.min(1, (s - b.s) * 5) * (1 - e) * (1 - i / SCIA) * .8; });
      gl.uniform3fv(Z, dati);
    };
  };
  const inAnteprima = () => doc.documentElement.classList.contains("fuori");
  let uscita_t = 0;
  if ($("#fumo-anteprima") && inAnteprima()) {
    const asp = innerWidth / innerHeight, w = asp > 1 ? 560 : Math.round(420 * asp) + 120;
    // resta acceso ancora due secondi dopo l'ingresso, il tempo della dissolvenza, poi non consuma più niente
    tela($("#fumo-anteprima"), ANTEPRIMA(asp), w, Math.round(w / asp), null, () => { const ora = performance.now(); if (inAnteprima()) uscita_t = ora; return ora - uscita_t < 2200; }, scia(asp));
  }
  const fumo = $("#fumo");
  if (fumo) {
    const img = new Image();
    img.onload = () => { const w = Math.min(760, fumo.clientWidth); if (tela(fumo, FUMO, w, Math.round(w * .5628), img)) doc.body.classList.add("vivo"); };
    img.src = "fumo.jpg";
  }
  tela($("#corona"), CORONA, 340, 340);

  /* ---- la scritta HOLLOWRECK: riflesso sull'oro, energia nelle crepe, fuoco fatuo sui bordi, onda di luce a ogni rintocco ---- */
  let colpo = -99; // istante dell'ultimo rintocco
  // scritta.webp: sopra lettere / rilievo / crepe, sotto l'alone attorno alle lettere
  const SCRITTA = `uniform sampler2D s;uniform float w;
vec3 L(vec2 p){return texture2D(s,vec2(p.x,clamp(p.y,.004,.996)*.5)).rgb;}
float A(vec2 p){return texture2D(s,vec2(p.x,.5+clamp(p.y,.004,.996)*.5)).r;}
void main(){
  float al=max(A(u),A(u+vec2(0.,.09)));if(al<.012){gl_FragColor=vec4(0.);return;}
  vec3 l=L(u);vec2 p=vec2(u.x*2.978,u.y);
  float q=F(p*3.+vec2(t*.05,t*.13)),e=F(p*vec2(5.,3.6)+q*1.8+vec2(-t*.06,t*.3));
  vec3 mg=mix(vec3(.68,.26,1.),vec3(.12,.95,.5),smoothstep(.32,.68,u.x+(q-.48)*.5));
  float onda=0.;if(w<3.){vec2 d=p-vec2(1.489,-.4);float r=length(d)-w*1.5;onda=exp(-r*r*(r>0.?60.:9.))*exp(-w*.9)*1.05;}
  // crepe
  vec3 c=mg*l.b*(.35+1.5*smoothstep(.38,.66,e))*1.25;
  // energia che sale dal piede delle lettere
  c+=mg*l.r*(.35+l.g)*smoothstep(.46,.74,e)*smoothstep(.15,.85,u.y)*.42;
  // riflesso che corre da sinistra a destra
  float x=u.x+(.5-u.y)*.07-(fract(t/9.6)*2.1-.4);
  c+=vec3(1.,.84,.52)*l.r*(exp(-x*x*900.)+.35*exp(-x*x*90.))*(.12+1.25*l.g*l.g);
  // lingue di fuoco fatuo attorno ai bordi
  vec2 g=vec2(u.x+(q-.48)*.012,u.y+.02+.1*e);
  c+=mg*A(g)*(1.-l.r)*smoothstep(.4,.72,e)*.62*smoothstep(0.,.13,u.y);
  // onda del rintocco
  c+=(vec3(1.,.86,.6)*l.r*(.25+1.1*l.g)+mg*(l.b*1.6+A(u)*(1.-l.r)*.55*smoothstep(0.,.13,u.y)))*onda;
  float a=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c,min(1.,a)*.35);
}`;
  const scritta = $("#scritta"), sc = $("#scintille");
  if (scritta) {
    const im = new Image();
    im.onload = () => tela(scritta, SCRITTA, Math.min(1072, Math.max(480, Math.round(scritta.clientWidth * Math.min(1.5, devicePixelRatio || 1)))), Math.round(Math.min(1072, Math.max(480, scritta.clientWidth * Math.min(1.5, devicePixelRatio || 1))) * .3358), im, () => !inAnteprima(), (gl, pr) => { const O = gl.getUniformLocation(pr, "w"); return s => gl.uniform1f(O, Math.max(0, s - colpo)); });
    im.src = "scritta.webp";
  }
  // la campana: croce accesa, luce che esce dalla bocca, riflesso sul bronzo e lampo al rintocco. La tela sta dentro la campana, quindi dondola con lei
  // campana-luce.webp: sopra bronzo / rilievo / crepe, sotto alone / croce / bocca
  const BRONZO = `uniform sampler2D s;uniform float w;
vec3 S(vec2 p){return texture2D(s,vec2(p.x,clamp(p.y,.004,.996)*.5)).rgb;}
vec3 I(vec2 p){return texture2D(s,vec2(p.x,.5+clamp(p.y,.004,.996)*.5)).rgb;}
void main(){
  vec3 l=S(u),k=I(u);vec2 p=vec2(u.x*.88,u.y);
  if(l.r+k.r+k.g+k.b<.01&&I(u+vec2(0.,.08)).r<.01){gl_FragColor=vec4(0.);return;}
  float q=F(p*4.+vec2(t*.06,t*.14)),e=F(p*vec2(8.,6.)+q*1.8+vec2(-t*.05,t*.34)),z=.5+.5*sin(t*1.15);
  vec3 mg=mix(vec3(.68,.26,1.),vec3(.12,.95,.5),smoothstep(.3,.7,u.x+(q-.48)*.7));
  float b=w<4.?exp(-w*1.5):0.;                       // lampo del rintocco
  float br=w<3.?exp(-pow((u.y-.25)-w*.75,2.)*40.)*exp(-w*.7):0.; // la luce scende dal colmo alla bocca
  vec3 c=mg*l.b*(.25+1.3*smoothstep(.4,.66,e))*.9;
  c+=mg*k.g*(.55+.45*z+.5*smoothstep(.4,.7,e))*.62*(1.+b)+vec3(1.,.93,.85)*k.g*k.g*(.03+.1*z+1.2*b);
  c+=mg*k.b*(.25+1.1*smoothstep(.36,.68,e))*(.5+.2*z+1.7*b)*smoothstep(.98,.74,u.y);
  float x=u.x+(u.y-.5)*.1-(fract(t/9.6+.12)*2.6-.5);
  c+=vec3(1.,.84,.52)*l.r*(exp(-x*x*260.)+.3*exp(-x*x*40.))*(.08+.95*l.g*l.g);
  vec2 g=vec2(u.x+(q-.48)*.03,u.y+.01+.13*e);
  c+=mg*I(g).r*(1.-smoothstep(.0,.5,l.r+k.b))*smoothstep(.42,.74,e)*(.42+.9*b)*smoothstep(0.,.2,u.y);
  c+=(vec3(1.,.86,.6)*l.r*(.2+l.g)+mg*l.b)*br*.9;
  float a=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c,min(1.,a)*.35);
}`;
  const cl = $("#campana-luce");
  if (cl) {
    const im = new Image();
    im.onload = () => tela(cl, BRONZO, 458, 520, im, undefined, (gl, pr) => { const O = gl.getUniformLocation(pr, "w"); return s => gl.uniform1f(O, Math.max(0, s - colpo)); });
    im.src = "campana-luce.webp";
  }
  if (sc) { // braci che si staccano dalle lettere
    const g = sc.getContext("2d"), braci = []; let prec = 0, prossima = 0, ultimoColpo = colpo;
    const nasce = forte => { const x = .05 + Math.random() * .9; braci.push({ x, y: .52 + Math.random() * .3, vx: (Math.random() - .5) * .02, vy: -(.05 + Math.random() * .07) * (forte ? 1.7 : 1), r: .8 + Math.random() * 1.5, vita: 2.6 + Math.random() * 3, eta: 0, f: Math.random() * 9, c: Math.random() < .4 ? "255,196,110" : x + Math.random() * .3 - .15 < .5 ? "190,110,255" : "80,240,150" }); };
    cicli.push(s => {
      const dt = Math.min(.05, s - prec); prec = s;
      if (inAnteprima()) return;
      const w = Math.round(sc.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return;
      if (sc.width !== w) { sc.width = w; sc.height = Math.round(w * sc.clientHeight / sc.clientWidth); }
      if (s > prossima) { nasce(); prossima = s + .16 + Math.random() * .22; }
      if (colpo !== ultimoColpo) { ultimoColpo = colpo; for (let i = 0; i < 14 && braci.length < 70; i++) nasce(true); }
      g.clearRect(0, 0, w, sc.height); g.globalCompositeOperation = "lighter";
      const k = w / 900;
      for (let i = braci.length; i--;) {
        const b = braci[i]; b.eta += dt; if (b.eta > b.vita) { braci.splice(i, 1); continue; }
        b.x += (b.vx + Math.sin(s * 1.7 + b.f) * .008) * dt; b.y += b.vy * dt;
        const q = b.eta / b.vita, a = Math.min(1, q * 7) * (1 - q) * (.65 + .35 * Math.sin(s * 11 + b.f * 7)), x = b.x * w, y = b.y * sc.height, r = b.r * k;
        const h = g.createRadialGradient(x, y, 0, x, y, r * 5); h.addColorStop(0, `rgba(${b.c},${a})`); h.addColorStop(.22, `rgba(${b.c},${a * .5})`); h.addColorStop(1, `rgba(${b.c},0)`);
        g.fillStyle = h; g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
      }
    });
  }

  /* ---- lanterne: oscillano piano e la fiamma respira ---- */
  const liscio = (x, s) => { const f = i => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }, i = Math.floor(x), k = x - i, e = k * k * (3 - 2 * k); return f(i) * (1 - e) + f(i + 1) * e; };
  const palco = fumo && fumo.parentElement;
  const metti = (tag, cls, x, y, w, h, dove = palco, bw = W, bh = H) => { const e = doc.createElement(tag); e.className = cls; e.alt = ""; Object.assign(e.style, { left: pc(x / bw), top: pc(y / bh), width: pc(w / bw), height: pc(h / bh) }); dove.append(e); return e; };
  if (palco) {
    // [file, x, y, larghezza, altezza, perno x, perno y, centro fiamma x, y, larghezza fiamma, ampiezza]
    for (const [src, x, y, w, h, px, py, fx, fy, fw, amp] of [["lanterna1.webp", 196, 538, 52, 100, 222.5, 541, 219.5, 594, 17, 3], ["lanterna2.webp", 358, 698, 23, 44, 369.7, 702, 368.8, 721, 7, 2.4]]) {
      const l = metti("div", "lanterna", x, y, w, h), i = doc.createElement("img"); i.src = src; i.alt = ""; l.append(i);
      l.style.transformOrigin = `${pc((px - x) / w)} ${pc((py - y) / h)}`;
      const alone = metti("i", "luce", fx - x - fw * 5.5, fy - y - fw * 5.5, fw * 11, fw * 11, l, w, h);
      const f = metti("i", "fiamma", fx - x - fw / 2, fy - y - fw * .95, fw, fw * 1.7, l, w, h);
      cicli.push(s => {
        const n = liscio(s * 3.1, x) * .65 + liscio(s * 7.3, x + 9) * .35, v = liscio(s * 2.2, x + 4) - .5;
        l.style.transform = `rotate(${(Math.sin(s * 1.25 + x) * amp * .7 + Math.sin(s * .53 + x * 2) * amp * .3) * VENTO}deg)`;
        f.style.transform = `scale(${.86 + n * .22},${.74 + n * .5}) skewX(${v * 16}deg)`; f.style.opacity = .6 + n * .4;
        alone.style.opacity = .3 + n * .7; alone.style.transform = `scale(${.88 + n * .2})`;
      });
    }
    // finestre e porta della chiesa
    for (const [x, y, w] of [[62, 588, 180], [1427, 651, 150], [1605, 640, 200]]) {
      const e = metti("i", "luce", x - w / 2, y - w / 2, w, w);
      cicli.push(s => { e.style.opacity = .3 + .6 * (liscio(s * 1.9, x) * .7 + liscio(s * 4.7, x + 3) * .3); });
    }
  }

  /* ---- rintocco: creato dal browser, nessun file audio ---- */
  // [altezza rispetto alla nota, forza, durata in secondi]: i suoni parziali tipici di una campana di bronzo
  const PARZIALI = [[.5, .5, 5.5], [1, .6, 4.2], [1.003, .3, 4], [1.19, .5, 3], [1.5, .22, 2.3], [2, .55, 2], [2.52, .2, 1.2], [3.01, .2, .9], [4.17, .13, .55], [5.43, .08, .35]];
  function rintocco(ac, dest, quando, forza, volume) {
    const nota = 196, out = ac.createGain(); out.gain.value = volume * forza; out.connect(dest);
    for (const [k, g, breve] of PARZIALI) {
      const d = breve * 1.7;
      const o = ac.createOscillator(), e = ac.createGain();
      o.frequency.value = nota * k;
      e.gain.setValueAtTime(0, quando); e.gain.linearRampToValueAtTime(g * .4, quando + .006); e.gain.exponentialRampToValueAtTime(.0004, quando + d);
      o.connect(e); e.connect(out); o.start(quando); o.stop(quando + d + .05);
    }
  }
  let abbassa = () => {}, dondola = () => {};
  let ac = null, uscita = null, ultimoSuono = -9, attesa = -9;
  const suona = forza => {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      if (!ac) { ac = new C(); uscita = ac.createDynamicsCompressor(); uscita.connect(ac.destination); }
      const ora = performance.now() / 1000;
      if (ac.state !== "running") { attesa = ora; ac.resume().then(() => { if (performance.now() / 1000 - attesa < .6) { attesa = -9; suona(forza); } }).catch(() => {}); return; }
      if (ora - ultimoSuono < .45) return; // niente raffiche passando avanti e indietro
      ultimoSuono = ora; rintocco(ac, uscita, ac.currentTime + .01, forza, VOLUME); abbassa();
    } catch {}
  };
  // i browser permettono i suoni solo dopo un primo clic, tocco o tasto sulla pagina
  const sblocca = () => {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (!ac) { ac = new C(); uscita = ac.createDynamicsCompressor(); uscita.connect(ac.destination); } if (ac.state !== "running") ac.resume().catch(() => {}); } catch {}
  };

  /* ---- musica di sottofondo (solo dove c'è il pulsante #musica) ---- */
  const bm = $("#musica");
  if (bm) {
    let brano = null, g = null, voluta = true, accesa = false;
    try { voluta = localStorage.getItem("musica") !== "no"; } catch {}
    const mostra = () => { bm.setAttribute("aria-pressed", accesa); bm.setAttribute("aria-label", accesa ? "Spegni la musica" : "Accendi la musica"); bm.title = accesa ? "Spegni la musica" : "Accendi la musica"; };
    const sfuma = (v, sec) => { const q = ac.currentTime; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(v, q, sec / 3); };
    const avvia = async () => {
      if (accesa) return;
      try {
        sblocca();
        if (!brano) {
          brano = new Audio("musica.mp3"); brano.loop = true;
          g = ac.createGain(); g.gain.value = 0; ac.createMediaElementSource(brano).connect(g); g.connect(ac.destination);
        }
        await Promise.all([brano.play(), ac.resume()]);
        if (accesa) return;
        if (!voluta) { brano.pause(); return; }
        accesa = true; sfuma(MUSICA, 3); mostra();
      } catch {} // il browser vuole prima un clic: riprova al prossimo gesto
    };
    const ferma = () => { accesa = false; sfuma(0, .6); setTimeout(() => { if (!accesa) brano.pause(); }, 900); mostra(); };
    // quando suona la campana la musica si fa da parte, poi torna
    abbassa = () => { if (!accesa) return; const q = ac.currentTime; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(MUSICA * .35, q, .08); g.gain.setTargetAtTime(MUSICA, q + 2.2, .9); };
    bm.onclick = () => { voluta = !accesa; try { localStorage.setItem("musica", voluta ? "si" : "no"); } catch {} voluta ? avvia() : ferma(); };
    const fuori = () => doc.documentElement.classList.contains("fuori");
    const gesto = e => { if (!fuori() && voluta && !accesa && e.key !== "Tab" && !e.target.closest?.("a,#musica")) avvia(); };
    for (const t of ["pointerdown", "pointerup", "keydown"]) addEventListener(t, gesto);
    doc.addEventListener("visibilitychange", () => { if (accesa) doc.hidden ? brano.pause() : brano.play().catch(() => {}); });
    // tornando indietro il telefono può restituire la home "congelata", con la musica ferma: la fa ripartire
    addEventListener("pageshow", e => { if (e.persisted && accesa) { ac.resume().catch(() => {}); brano.play().catch(() => { accesa = false; mostra(); }); } });
    bm.hidden = false; mostra();
    // anteprima: cerchio dei simboli mentre il sito si carica, poi l'emblema; il clic apre la home, suona la campana e accende la musica
    const html = doc.documentElement, entra = $("#entra"), rito = $("#rito");
    if (entra && rito && fuori()) {
      const SEGNI = ["M6 17h12c-1.500-1.500-2-3-2-7a4 4 0 0 0-8 0c0 4-.5 5.500-2 7zM12 3.500V6M11 20h2", "M15.500 4a8.500 8.500 0 1 0 4.500 12A7.500 7.500 0 0 1 15.500 4z", "M9 8h6l1.500 10h-9zM7 20h10M10 8V6h4v2M12 3v3M12 11v4", "M12 3v18M7 8.500h10", "M12 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 1 0 0-7M12 10.500V21M12 16.500h3.500M12 20h3", "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16M4 12h16M12 4v16M6.300 6.300l11.400 11.400M17.700 6.300L6.300 17.700", "M12 21V9M12 15l-5-5V5M12 12.500l5-5V4M12 9L9.500 4M12 9l2-5", "M9 11.500h6V21H9zM12 11.500V9.500M12 3c2 2.500 2 4.500 0 5.500-2-1-2-3 0-5.500z"];
      const svg = rito.querySelector("svg"), NS = "http://www.w3.org/2000/svg";
      const segni = SEGNI.map((d, i) => {
        const a = i * Math.PI / 4 - Math.PI / 2, f = doc.createElementNS(NS, "circle"), g = doc.createElementNS(NS, "g"), q = doc.createElementNS(NS, "path"), x = 200 + Math.cos(a) * 150, y = 200 + Math.sin(a) * 150;
        for (const [k, v] of [["cx", x], ["cy", y], ["r", 29], ["fill", "#0c0a10"]]) f.setAttribute(k, v); // interrompe il cerchio dietro al simbolo
        g.setAttribute("transform", `translate(${x - 21.6},${y - 21.6}) scale(1.8)`); q.setAttribute("d", d); g.append(q); svg.append(f, g); return g;
      });
      let dentro = false;
      const apri = e => {
        if (dentro || html.classList.contains("rito")) return; dentro = true;
        html.classList.remove("fuori"); try { sessionStorage.setItem("dentro", "1"); } catch {} dondola(); suona(1); if (voluta) avvia();
        if (e && e.detail === 0) setTimeout(() => $(".info .btn").focus({ preventScroll: true }), 50); // entrato da tastiera
      };
      entra.onclick = apri;
      const emblema = () => {
        html.classList.remove("rito");
        try { sessionStorage.setItem("rito", "1"); } catch {}
        // se il browser lascia già suonare, o la musica è stata spenta, si entra da soli come in un filmato
        if (voluta) sblocca();
        setTimeout(() => { if (!voluta || (ac && ac.state === "running")) apri(); }, 2600);
      };
      let visto = false; try { visto = sessionStorage.getItem("rito") === "1"; } catch {}
      if (visto) emblema(); // tornando dalla pagina BG il cerchio non si ripete
      else {
        let pronto = false; const via = performance.now();
        Promise.all([...doc.images].map(i => i.decode().catch(() => {})).concat(doc.fonts ? doc.fonts.ready : [])).then(() => pronto = true);
        const passo = () => {
          const t = performance.now() - via, k = t > 9000 ? 1 : Math.min(t / 3000, pronto ? 1 : .92);
          $("#arco").setAttribute("stroke-dasharray", k * 100 + " 100"); $("#cento").textContent = Math.round(k * 100) + "%";
          segni.forEach((g, i) => g.classList.toggle("on", k >= (i + .6) / 8));
          k < 1 ? setTimeout(passo, 40) : setTimeout(emblema, 650);
        };
        passo();
      }
    } else if (voluta) avvia();
  }

  /* ---- campana: spinta dal mouse (o dal dito), poi si ferma da sola ---- */
  const campana = $("#campana"), batt = $("#batacchio"), tocco = $("#tocco");
  if (campana && tocco) {
    let a = 0, v = 0, b = 0, bv = 0, prima = 0, ux = null;
    const spingi = verso => { const ora = performance.now() / 1000; if (ora - colpo > .9) colpo = ora; v = Math.max(-46, Math.min(46, v + verso * 40)); bv -= verso * 60; };
    dondola = () => spingi(1);
    tocco.addEventListener("pointerenter", e => { const r = tocco.getBoundingClientRect(); ux = e.clientX; spingi(e.clientX < r.left + r.width / 2 ? 1 : -1); suona(1); });
    tocco.addEventListener("pointermove", e => { if (ux !== null) v = Math.max(-46, Math.min(46, v + (e.clientX - ux) * .22)); ux = e.clientX; });
    tocco.addEventListener("pointerleave", () => ux = null);
    tocco.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") spingi(v >= 0 ? 1 : -1); suona(1); });
    for (const t of ["pointerdown", "pointerup", "keydown"]) addEventListener(t, sblocca);
    cicli.push(s => {
      let dt = Math.min(.05, s - prima); prima = s;
      for (let i = 0; i < 4; i++) { const h = dt / 4, acc = -13.5 * a - .5 * v; v += acc * h; a += v * h; bv += (-30 * b - 1.1 * bv - acc * .55) * h; b += bv * h; b = Math.max(-17, Math.min(17, b)); }
      if (Math.abs(a) > 12) { a = Math.sign(a) * 12; v *= -.3; }
      campana.style.transform = `rotate(${(a + Math.sin(s * .9) * .35).toFixed(3)}deg)`;
      batt.style.transform = `rotate(${b.toFixed(3)}deg)`;
    });
  }

  let ultimo = -99;
  const giro = ms => { if (ms - ultimo > 15) { ultimo = ms; for (const f of cicli) f(ms / 1000); } requestAnimationFrame(giro); };
  requestAnimationFrame(giro);
}
