// What lies in the skin of each car, drawn in metres. Red marks glass, green black trim, both together a lamp. Blue is how clean and
// open the surface is: gaps are dark in it, and where it is nothing at all there is a hole. tools/cars.mjs runs this in a browser.
export function draw(g, name, s, c, m) {
  const k = s.k, Y = y => s.y + s.h - y / k, SIDE = x => s.side[0] + (x - s.x0) / k, FRONT = z => s.front[0] + z / k, BACK = z => s.back[0] + z / k
  let X = SIDE; const on = (view, box, fn) => { X = view; g.save(); g.beginPath(); g.rect(box[0] - 4, s.y - 4, box[1] + 8, s.h + 8); g.clip(); fn(); g.restore() }
  const GLASS = '#ff00ff', trim = (b = 1) => `rgb(0,255,${Math.round(b * 255)})`, lamp = (b = 1) => `rgb(255,255,${Math.round(b * 255)})`, HOLE = '#000', PAINT = '#00f'
  /** A line through points with its corners rounded by `r`, or by a third number of their own. */
  const path = (q, r = .02, closed = true) => {
    g.beginPath(); const n = q.length, P = q.map(p => [X(p[0]), Y(p[1])]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    if (closed) { const a = mid(P[0], P[1]); g.moveTo(...a); for (let i = 1; i <= n; i++) g.arcTo(...P[i % n], ...P[(i + 1) % n], rad(i % n)); g.closePath() } else { g.moveTo(...P[0]); for (let i = 1; i < n - 1; i++) g.arcTo(...P[i], ...P[i + 1], rad(i)); g.lineTo(...P[n - 1]) }
    function rad(i) { const a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n], l = Math.min(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(d[0] - b[0], d[1] - b[1])), u = [(a[0] - b[0]), (a[1] - b[1])], v = [(d[0] - b[0]), (d[1] - b[1])], cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) + 1e-9), half = Math.acos(Math.max(-1, Math.min(1, cos))) / 2; return Math.min((q[i][2] ?? r) / k, l * .48 * Math.tan(half)) }
  }
  const fill = (q, col, r) => { path(q, r); g.fillStyle = col; g.fill() }, shut = (q, w = .006, b = .22, r = .05, closed = false) => { g.save(); g.globalCompositeOperation = 'multiply'; path(q, r, closed); g.strokeStyle = `rgb(255,255,${Math.round(b * 255)})`; g.lineWidth = w / k; g.lineCap = 'round'; g.stroke(); g.restore() }
  const disc = (x, y, r, col, r2 = r) => { g.beginPath(); g.ellipse(X(x), Y(y), r / k, r2 / k, 0, 0, 7); g.fillStyle = col; g.fill() }, bars = (x0, x1, ys, w, col) => { g.fillStyle = col; for (const y of ys) g.fillRect(X(x0), Y(y) - w / k / 2, X(x1) - X(x0), w / k) }
  const shade = (q, b, blur) => { g.save(); g.globalCompositeOperation = 'multiply'; g.filter = `blur(${blur / k}px)`; path(q, .03); g.fillStyle = `rgb(255,255,${Math.round(b * 255)})`; g.fill(); g.restore() }
  const arch = (x, foot) => { const y = c.r + .012, a = c.arch; g.beginPath(); g.moveTo(X(x - a - foot), Y(0)); g.lineTo(X(x - a - foot * .4), Y(c.r * .72)); g.lineTo(X(x - a), Y(y)); g.arc(X(x), Y(y), a / k, Math.PI, 0); g.lineTo(X(x + a + foot * .4), Y(c.r * .72)); g.lineTo(X(x + a + foot), Y(0)); g.closePath(); g.fillStyle = HOLE; g.fill() }
  const grow = (q, d) => { const n = q.length; let A = 0; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1] } const w = Math.sign(A) * d; return q.map((p, i) => { const a = q[(i + n - 1) % n], b = q[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, n1 = [u[1] / lu, -u[0] / lu], n2 = [v[1] / lv, -v[0] / lv], e = 1 + n1[0] * n2[0] + n1[1] * n2[1], f = Math.min(3, 1 / Math.max(.2, e / 2)) / 2; return [p[0] + (n1[0] + n2[0]) * w * f, p[1] + (n1[1] + n2[1]) * w * f, p[2]] }) }

  /** A reflector in a lamp: bright above, dark below, with the bulb in the middle. */
  const bowl = (x, y, r) => { const G = g.createLinearGradient(0, Y(y + r), 0, Y(y - r)); G.addColorStop(0, lamp(.95)); G.addColorStop(.45, lamp(.62)); G.addColorStop(1, lamp(.36)); g.beginPath(); g.ellipse(X(x), Y(y), r / k, r / k, 0, 0, 7); g.fillStyle = G; g.fill(); g.lineWidth = .004 / k; g.strokeStyle = lamp(.12); g.stroke(); disc(x, y, r * .42, lamp(.16)); disc(x - r * .04, y + r * .05, r * .30, lamp(.8)); disc(x, y + r * .02, r * .17, lamp(.35)) }

  if (name === 'van') {
    on(SIDE, s.side, () => {
      shade([[-1.92, 1.10], [-1.90, 1.57], [-.60, 1.62], [-.50, 1.12]], .93, .012); shut([[-1.92, 1.10], [-1.90, 1.57], [-.60, 1.62], [-.50, 1.12]], .010, .86, .07, true)
      // Bumpers: raw black plastic, running up to the lamps.
      fill([[1.60, .1], [1.70, .56], [1.722, .685], [1.80, .722], [2.0, .765], [2.4, .778], [2.4, .1]], trim(.80), .015); fill([[-1.62, .1], [-1.685, .42], [-1.70, .575], [-1.80, .60], [-2.4, .60], [-2.4, .1]], trim(.80), .015)
      // The rubbing strip along the doors, scuffed.
      for (const [a, b] of [[-.925, -.222], [-.202, .862]]) { fill([[a, .600], [b, .600], [b - .01, .645], [a, .645]], trim(.95), .008); for (let i = 0; i < 60; i++) { const q = Math.sin(i * 91.7) * .5 + .5, r = Math.sin(i * 47.3) * .5 + .5, u = a + .02 + q * (b - a - .2); bars(u, u + .04 + r * .12, [.606 + .034 * ((i * .618) % 1)], .0022, trim(1.0 - .75 * r)) } bars(a, b, [.597], .006, 'rgb(0,0,165)') }
      // The driver's window: a black frame, the pane, a leaning post and the small quarter light.
      fill([[-.250, 1.070, .012], [-.390, 1.604, .016], [-.12, 1.590, .4], [.13, 1.538, .6], [.38, 1.425, .8], [.68, 1.252, .8], [1.060, 1.032, .02]], trim(.85))
      fill([[-.168, 1.094, .02], [-.302, 1.577, .014], [-.10, 1.562, .4], [.13, 1.510, .6], [.34, 1.412, .6], [.500, 1.322, .02], [.572, 1.080, .02]], GLASS); fill([[.622, 1.082, .015], [.560, 1.278, .015], [.68, 1.208, .5], [.872, 1.076, .02]], GLASS)
      
      shut([[-.248, 1.066], [-.200, .90, .2], [-.180, .60, .3], [-.205, .40, .04], [-.170, .338, .03], [-.160, .318, .03], [.925, .318, .10], [.940, .62, .3], [.915, .86, .3], [.870, 1.050]], .0075, .34); shut([[-.90, .300], [.92, .300]], .005, .6); shade([[-1.0, .20], [1.02, .20], [1.02, .28], [-1.0, .28]], .74, .02)
      disc(-.055, .878, .062, 'rgb(0,0,205)', .042)
      // The badge on the wing: a black blade with a paler strip in it. No name.
      fill([[.912, .903], [1.085, .908], [1.040, .866], [.938, .862]], trim(.9), .008); fill([[.945, .894], [1.040, .898], [1.018, .877], [.955, .874]], 'rgb(0,0,120)', .003)
      fill([[1.650, .876], [1.80, .866], [2.4, .855], [2.4, .772], [1.80, .772], [1.735, .792]], lamp(.42), .012); fill([[1.700, .862], [1.775, .858], [1.80, .800], [1.755, .806]], lamp(.70), .01)
      shut([[1.722, .69], [1.735, .792]], .005, .4)
      fill([[-2.4, .775], [-2.4, 1.205], [-1.995, 1.195], [-1.985, .785]], lamp(.9), .02); for (const y of [.905, 1.05]) bars(-2.4, -1.99, [y], .008, lamp(.45))
      for (const x of c.wheels) arch(x, .015)
    })
    on(FRONT, s.front, () => {
      fill([[-.1, .1], [-.1, .775], [1, .775], [1, .1]], trim(.80), .01); fill([[-.1, .325], [-.1, .515], [.60, .515], [.66, .325]], trim(.30), .02); bars(-.1, .62, [.37, .42, .47], .012, trim(.7)); fill([[.68, .40], [.69, .52], [.80, .50], [.80, .41]], trim(.35), .02); shut([[-.1, .275], [.8, .275]], .006, .4)
      fill([[-.1, .785], [-.1, .892], [.50, .892], [.49, .785]], trim(.34), .008); bars(-.1, .495, [.812, .842, .872], .011, trim(1)); bars(-.1, .50, [.780], .006, trim(.2))
      const L = [[.500, .782], [.518, .884], [.60, .880], [.72, .866], [1, .855], [1, .772], [.60, .772]]; fill(L, lamp(.30), .012); bowl(.590, .826, .041); bowl(.688, .820, .043); fill([[.755, .790], [.755, .848], [1, .846], [1, .786]], lamp(.55), .01)
      shut([[-.1, .905], [.52, .905, .02], [.655, .932], [.695, .99], [.712, 1.045]], .007, .3, .05)
      // The panel under the screen, the wipers lying on it, the black edge of the screen, and the screen.
      const low = d => Array.from({length: 9}, (_, i) => [-.1 + i * .115, 1.108 + d - .098 * (-.1 + i * .115) ** 2]).filter(p => p[0] < .70), arc = (h, w) => Array.from({length: 7}, (_, i) => [w - i * (w + .1) / 6, h - .036 * (w - i * (w + .1) / 6) ** 2])
      fill([...low(-.020), [.728, 1.052], [.712, 1.20], [.672, 1.55], ...arc(1.712, .640)], trim(.9), .01); fill([...low(.052), [.700, 1.112], [.684, 1.20], [.645, 1.53], ...arc(1.688, .610)], GLASS, .02); bars(-.1, .66, [1.100, 1.112], .004, trim(.35))
    })
    on(BACK, s.back, () => {
      fill([[-.1, .1], [-.1, .60], [1, .60], [1, .1]], trim(.80), .01); shut([[-.1, .43], [1, .43]], .006, .5); fill([[.735, .775], [.728, 1.205], [1, 1.205], [1, .775]], lamp(.9), .02); for (const y of [.905, 1.05]) bars(.735, 1, [y], .008, lamp(.45))
      fill([[.05, 1.10], [.05, 1.60], [.555, 1.585], [.605, 1.10]], trim(.9), .05); fill([[.075, 1.125], [.075, 1.575], [.535, 1.562], [.578, 1.125]], GLASS, .04)
      shut([[0, .60], [0, 1.72]], .010, .16); shut([[.715, .60], [.70, 1.22], [.655, 1.66], [-.1, 1.725]], .008, .2); fill([[.03, .84], [.03, .875], [.20, .875], [.20, .84]], trim(.8), .01); 
    }); return
  }

  // The rest are drawn alike, each from its own measures.
  const S = {
    sedan: {pane: [[.775, .958], [.62, 1.062, .5], [.36, 1.228, .5], [.12, 1.335, .4], [-.20, 1.366, .5], [-.62, 1.344, .5], [-.94, 1.252, .3], [-1.17, 1.105, .1], [-1.285, 1.002]], posts: [[-.125, -.165, .075], [-.955, -.955, .035]], door: [.86, -.155], rear: [[-1.10, .985], [-1.045, .72, .2], [-.945, .50, .3], [-.90, .30]], sill: .285, handles: [-.02, -.96, .82],
      lampF: [[1.655, .722], [1.80, .728], [2.5, .76], [2.5, .64], [1.95, .64], [1.80, .658]], front: {lamp: [[.46, .655], [.50, .705], [.75, .727], [.86, .735], [1, .74], [1, .64], [.62, .638]], grille: [[-.1, .565], [-.1, .715], [.42, .715], [.36, .565]], intake: [[-.1, .285], [-.1, .455], [.52, .455], [.58, .285]], bonnet: .742, screen: [.965, 1.405, .685, .515]},
      lampB: [[-1.98, .80], [-1.93, .93], [-2.5, .95], [-2.5, .79]], back: {lamp: [[.40, .80], [.40, .905], [1, .945], [1, .79]], screen: [1.075, 1.372, .66, .53], lid: [.70, .955, .64], plate: [.70, .84], bumper: .60, low: .36}},
    hatch: {pane: [[.72, .972], [.56, 1.082, .5], [.30, 1.248, .5], [.06, 1.362, .4], [-.25, 1.395, .5], [-.75, 1.388, .5], [-1.10, 1.340, .2], [-1.36, 1.205, .08], [-1.36, 1.040]], posts: [[-.165, -.205, .075], [-1.06, -1.12, .045]], door: [.80, -.20], rear: [[-1.09, 1.0], [-1.0, .74, .2], [-.895, .50, .3], [-.85, .30]], sill: .285, handles: [-.07, -.99, .835],
      lampF: [[1.475, .765], [1.62, .767], [2.4, .80], [2.4, .675], [1.78, .675], [1.62, .698]], front: {lamp: [[.47, .69], [.51, .742], [.76, .766], [.86, .773], [1, .78], [1, .675], [.62, .672]], grille: [[-.1, .655], [-.1, .742], [.46, .742], [.44, .655]], intake: [[-.1, .285], [-.1, .52], [.40, .52], [.55, .285]], bonnet: .768, screen: [.985, 1.432, .690, .535]},
      lampB: [[-1.78, .84], [-1.70, 1.02], [-2.4, 1.06], [-2.4, .82]], back: {lamp: [[.50, .835], [.50, .975], [1, 1.055], [1, .825]], screen: [1.055, 1.345, .665, .56], lid: [.66, 1.42, .72], plate: [.70, .81], bumper: .60, low: .36}},
    wagon: {pane: [[.745, 1.135], [.58, 1.252, .5], [.32, 1.428, .5], [.05, 1.555, .4], [-.25, 1.590, .5], [-1.0, 1.585, .5], [-1.50, 1.545, .3], [-1.72, 1.395, .1], [-1.76, 1.185]], posts: [[-.175, -.215, .080], [-1.09, -1.13, .070]], door: [.83, -.205], rear: [[-1.10, 1.14], [-1.055, .86, .2], [-.965, .58, .3], [-.92, .37]], sill: .355, handles: [-.06, -.99, .985], clad: .43,
      lampF: [[1.545, .938], [1.72, .944], [2.4, .98], [2.4, .838], [1.86, .838], [1.70, .864]], front: {lamp: [[.48, .855], [.52, .918], [.77, .943], [.88, .950], [1, .955], [1, .838], [.66, .835]], grille: [[-.1, .715], [-.1, .915], [.46, .915], [.40, .715]], intake: [[-.1, .36], [-.1, .56], [.54, .56], [.60, .36]], bonnet: .945, screen: [1.15, 1.635, .705, .565]},
      lampB: [[-1.98, .95], [-1.93, 1.16], [-2.5, 1.18], [-2.5, .93]], back: {lamp: [[.52, .95], [.52, 1.10], [.76, 1.16], [1, 1.18], [1, .935]], screen: [1.215, 1.545, .69, .60], lid: [.72, 1.60, .74], plate: [.82, .93], bumper: .66, low: .46}},
    ute: {pane: [[.80, 1.178], [.64, 1.290, .5], [.38, 1.480, .5], [.13, 1.628, .4], [-.16, 1.672, .5], [-.62, 1.665, .5], [-.90, 1.615, .10], [-.985, 1.425, .1], [-1.02, 1.182]], posts: [[-.075, -.110, .080]], door: [.88, -.10], rear: [[-1.075, 1.12], [-1.07, .82, .2], [-1.04, .60, .2], [-1.01, .43]], sill: .415, handles: [.04, -.90, 1.02], clad: .48, tray: -1.20,
      lampF: [[1.79, .988], [1.98, .998], [2.6, 1.03], [2.6, .90], [2.10, .90], [1.95, .922]], front: {lamp: [[.52, .915], [.54, .985], [.77, .996], [.88, 1.003], [1, 1.01], [1, .90], [.62, .905]], grille: [[-.1, .72], [-.1, 1.0], [.50, 1.0], [.44, .72]], intake: [[-.1, .43], [-.1, .62], [.56, .62], [.62, .43]], bonnet: 1.025, screen: [1.20, 1.73, .720, .575]},
      lampB: [[-2.50, .80], [-2.50, 1.10], [-3, 1.10], [-3, .78]], back: {lamp: [[.76, .79], [.76, 1.10], [1, 1.10], [1, .78]], screen: [1.235, 1.625, .68, .62], lid: [.755, 1.118, .735], plate: [.555, .665], bumper: .70, low: .50}}
  }[name], cab = S.tray
  on(SIDE, s.side, () => {
    if (S.clad) { fill([[-3, .1], [-3, S.clad], [3, S.clad], [3, .1]], trim(.8), .01); for (const x of c.wheels) { g.beginPath(); g.arc(X(x), Y(c.r + .012), (c.arch + .045) / k, 0, 7); g.fillStyle = trim(.85); g.fill() } } else shade([[-1.0, .15], [1.05, .15], [1.05, .255], [-1.0, .255]], .72, .02)
    const pane = S.pane; fill(grow(pane, .022), trim(.9)); fill(pane, GLASS, .02); for (const [a, b, w] of S.posts) fill([[a - w / 2, pane[0][1] - .06], [b - w / 2, 2], [b + w / 2, 2], [a + w / 2, pane[0][1] - .06]], trim(.9), .001)
    // Whatever of the posts went past the frame is paint again: the frame is drawn as a line over it.
    g.save(); path([[-3, -.1], [-3, 2.2], [3, 2.2], [3, -.1]], .001); const all = new Path2D(); g.restore()
    g.save(); g.beginPath(); g.rect(s.side[0] - 4, s.y - 4, s.side[1] + 8, s.h + 8); { const q = grow(pane, .022).map(p => [X(p[0]), Y(p[1])]); g.moveTo(...q[0]); for (let i = q.length - 1; i > 0; i--) g.lineTo(...q[i]); g.closePath() } g.clip('evenodd'); fill([[pane.at(-1)[0] + .1, pane[0][1] - .1], [pane.at(-1)[0] + .1, 2], [pane[0][0] - .1, 2], [pane[0][0] - .1, pane[0][1] - .1]], PAINT, .001); g.restore()
    const f = S.door[0], b = S.door[1], belt = pane[0][1] - .018, B = S.sill; shut([[f - .02, belt], [f + .035, belt - .22, .3], [f + .02, B, .08], [b, B, .02], [b + .005, belt]], .0065, .18); shut([[b + .005, belt], [b, B, .02], [S.rear.at(-1)[0], B, .05], ...S.rear.slice(0, -1).reverse()], .0065, .18)
    fill(S.lampF, lamp(.32), .02); shut(S.lampF, .006, .3, .02, true); fill(S.lampB, lamp(.9), .02); shut(S.lampB, .006, .3, .02, true)
    { const x = c.wheels[0] + c.arch + .035, y = S.lampF[0][1]; shut([[x - .02, y - .10], [x + .03, y]], .005, .35); const u = c.wheels[1] - c.arch - .04, v = S.lampB[0][1]; shut([[u, v - .16], [S.lampB[0][0] - .02, v]], .005, .35) }
    if (cab) { shut([[cab, 1.2], [cab, .50]], .020, .10, .01); shut([[cab + .02, 1.125], [-2.7, 1.125]], .008, .3) } else { fill([[c.wheels[1] + .10, .84], [c.wheels[1] + .10, .96], [c.wheels[1] - .06, .96], [c.wheels[1] - .06, .84]].map(p => [p[0] - .16, p[1] + (S.lampB[0][1] - .82)]), 'rgb(0,0,235)', .02); shut([[0, .0], [0, .12], [-.16, .12], [-.16, .0]].map(p => [c.wheels[1] - .06 + p[0], S.lampB[0][1] + .02 + p[1]]), .005, .45, .025, true) }
    for (const x of S.handles.slice(0, 2)) disc(x - .02, S.handles[2], .075, 'rgb(0,0,200)', .034)
    for (const x of c.wheels) arch(x, .02)
  })
  on(FRONT, s.front, () => {
    const F = S.front, [y0, y1, w0, w1] = F.screen, low = d => Array.from({length: 9}, (_, i) => [-.1 + i * .105, y0 + d - .10 * (-.1 + i * .105) ** 2]), arc = (h, w) => Array.from({length: 7}, (_, i) => [w - i * (w + .1) / 6, h - .046 * (w - i * (w + .1) / 6) ** 2])
    if (S.clad) fill([[-.1, .1], [-.1, S.clad + .03], [1, S.clad + .01], [1, .1]], trim(.8), .01)
    fill(F.intake, trim(.28), .03); { const a = F.intake[0][1], b = F.intake[1][1]; bars(-.1, .5, [.25, .5, .75].map(t => a + (b - a) * t), .010, trim(.6)) }
    fill(grow(F.grille, .014), trim(1), .03); fill(F.grille, trim(.26), .025); { const a = F.grille[0][1], b = F.grille[1][1], n = Math.round((b - a) / .032); g.save(); path(F.grille, .025); g.clip(); bars(-.1, .6, Array.from({length: n}, (_, i) => a + (b - a) * (i + .5) / n), .010, trim(.85)); g.restore() }
    fill(F.lamp, lamp(.30), .02); { const L = F.lamp, y = (L[0][1] + L[2][1]) / 2; for (const [z, r] of [[.585, .026], [.685, .032]]) bowl(z, y + .004 + (z - .62) * .12, r); bars(.78, 1, [y + .02], .035, lamp(.55)) } shut(F.lamp, .006, .3, .02, true)
    fill([[.66, F.intake[0][1] + .03], [.68, F.intake[1][1] - .03], [.82, F.intake[1][1] - .04], [.82, F.intake[0][1] + .05]], trim(.35), .02)
    shut([[-.1, F.bonnet], [.50, F.bonnet, .1], [.70, F.bonnet + .05, .1], [w0 - .02, y0 - .055]], .007, .2)
    fill([...low(-.024), [w0 + .045, y0 - .04], ...arc(y1 + .022, w1 + .028)], trim(.9), .01); fill([...low(.030), [w0 - .005, y0 - .005], ...arc(y1 - .008, w1 - .01)], GLASS, .02)
  })
  on(BACK, s.back, () => {
    const B = S.back, [y0, y1, w0, w1] = B.screen
    if (S.clad) fill([[-.1, .1], [-.1, S.clad + .06], [1, S.clad + .02], [1, .1]], trim(.8), .01); if (cab) fill([[-.1, .1], [-.1, B.bumper], [1, B.bumper], [1, .1]], trim(.75), .02); else fill([[-.1, .1], [-.1, B.low], [.70, B.low], [.74, .1]], trim(.6), .03)
    fill([[-.1, y0 - .02], [-.1, y1 + .02], [w1 + .02, y1 - .005], [w0 + .025, y0 - .045]], trim(.9), .02); fill([[-.1, y0 + .005], [-.1, y1 - .005], [w1 - .015, y1 - .03], [w0 - .015, y0 - .018]], GLASS, .03)
    fill(B.lamp, lamp(.9), .02); shut(B.lamp, .006, .3, .02, true); bars(B.lamp[0][0], 1, [(B.lamp[0][1] + B.lamp[1][1]) / 2], .008, lamp(.4))
    const [w, top, z] = [B.lid[2], B.lid[1], B.lid[0]]; shut([[-.1, B.bumper], [z - .06, B.bumper, .05], [z, B.lamp[0][1], .05], [cab ? w : w - .04, top]], .007, .2); fill([[-.1, B.plate[0] - .015], [-.1, B.plate[1] + .02], [.29, B.plate[1] + .02], [.31, B.plate[0] - .015]], 'rgb(0,0,205)', .02)
    if (cab) shut([[-.1, 1.118], [.8, 1.118]], .008, .25)
  })
}
