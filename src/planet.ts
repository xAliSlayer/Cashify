import {
  Scene,
  WebGLRenderer,
  PerspectiveCamera,
  Mesh,
  Color,
  Group,
  TorusGeometry,
  SphereGeometry,
  ShaderMaterial,
  AdditiveBlending,
  BackSide,
  Vector3,
  MeshBasicMaterial,
  MeshStandardMaterial,
  DirectionalLight,
  HemisphereLight,
  CylinderGeometry,
  RingGeometry,
  DoubleSide,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  PointsMaterial,
  CanvasTexture,
  SpriteMaterial,
  Sprite,
  SRGBColorSpace,
} from 'three'

const vertex = `
  varying vec3 loc, norm, eye;
  void main(){
    loc=position;
    norm=normalize(normalMatrix*normal);
    vec4 v=modelViewMatrix*vec4(position,1.);
    eye=-v.xyz;
    gl_Position=projectionMatrix*v;
  }`
// Domain-warped strata are evaluated in object space so they rotate with the planet.
const planet = `
  varying vec3 loc, norm, eye;
  float hash(vec3 p) {
    p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec3 p){
    vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 k=vec2(1,0);
    return mix(mix(mix(hash(i),hash(i+k.xyy),f.x),mix(hash(i+k.yxy),hash(i+k.xxy),f.x),f.y),
      mix(mix(hash(i+k.yyx),hash(i+k.xyx),f.x),mix(hash(i+k.yxx),hash(i+1.),f.x),f.y),f.z);
  }
  float fbm(vec3 p){
    float a=.56, f=0.;
    for(int i=0;i<5;i++){f+=a*noise(p);p=p.yzx*2.09+3.4;a*=.485;}
    return f;
  }
  void main(){
    vec3 n=normalize(norm),v=normalize(eye),l=normalize(vec3(-.68,.88,.28));
    vec3 p=loc*vec3(1.8,3.2,1.8);
    float w=fbm(p+fbm(p*1.1)*2.4);
    float band=p.y*.68+w*2.55+fbm(p*4.5)*.32;
    float r=.5+.5*sin(6.8*band);
    float threads=.5+.5*sin(58.*band+sin(band*9.));
    float vein=smoothstep(.962,.999,.5+.5*cos(band*4.7));
    vec3 c=mix(vec3(.012,.115,.155),vec3(.12,.73,.65),smoothstep(.13,.94,r)*.77+.23*threads);
    c=mix(c,vec3(.69,1.,.85),pow(r,6.)*(.7+.3*threads));
    c=mix(c,vec3(1.,.79,.43),vein*smoothstep(.45,.7,w));
    float d=dot(n,l);
    float rim=1.-max(dot(n,v),0.);
    c*=.065+1.18*smoothstep(-.52,1.,d);
    c+=vec3(.05,.38,.42)*pow(rim,2.3)+vec3(.57,1.,.87)*pow(rim,5.)*(.5+max(0.,d));
    c+=vec3(.48,.9,.85)*pow(max(dot(reflect(-l,n),v),0.),27.);
    gl_FragColor=vec4(c,1.);
  }`

export function mountPlanet(
  canvas: HTMLCanvasElement,
  motion: boolean,
  budget: { current: number | null },
) {
  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene(),
    camera = new PerspectiveCamera(37, 1, 0.1, 50)
  camera.position.z = 6.1
  const world = new Group()
  scene.add(world)
  const sphere = new SphereGeometry(1.14, 80, 54)
  const orb = new Mesh(sphere, new ShaderMaterial({ vertexShader: vertex, fragmentShader: planet }))
  orb.rotation.z = 0.39
  world.add(orb)
  const glow = new Mesh(
    sphere,
    new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: `
    varying vec3 norm,eye;
    void main(){float d=1.-abs(dot(normalize(norm),normalize(eye)));
    gl_FragColor=vec4(.12,1.,.8,pow(d,4.)*.58);}`,
      transparent: true,
      blending: AdditiveBlending,
      side: BackSide,
      depthWrite: false,
    }),
  )
  glow.scale.setScalar(1.11)
  world.add(glow)
  const halo = new Group()
  halo.rotation.order = 'ZXY'
  halo.rotation.x = 1.23
  halo.rotation.z = 0.34
  world.add(halo)
  const track = (radius: number, width: number, opacity: number, color: number) => {
    const ring = new Mesh(
      new RingGeometry(radius, radius + width, 220),
      new MeshBasicMaterial({
        color,
        opacity,
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    )
    halo.add(ring)
  }
  track(1.44, 0.007, 0.65, 0xb3fff5)
  track(1.53, 0.025, 0.32, 0x86ffef)
  track(1.58, 0.12, 0.11, 0x65ffe6)
  track(1.67, 0.012, 0.88, 0xaeffec)
  track(1.74, 0.005, 0.7, 0xffffff)
  track(2.09, 0.009, 0.54, 0x78cdca)
  track(2.51, 0.005, 0.4, 0x89ffe2)
  track(2.78, 0.006, 0.28, 0xf7c577)
  const arcSteps = 360
  const usage = new Mesh(
    new RingGeometry(2.058, 2.13, arcSteps, 1, Math.PI),
    new MeshBasicMaterial({ color: 0xffc568, side: DoubleSide }),
  )
  halo.add(usage)
  let filled = motion ? 0 : Math.min(1, budget.current ?? 0)
  const light = new DirectionalLight(0xfff8d9, 3.7)
  light.position.set(-4, 6, 5)
  const edge = new DirectionalLight(0x7ffff2, 3)
  edge.position.set(6, -2, -1)
  scene.add(light, edge, new HemisphereLight(0xe2fff9, 0x5b4040, 1.6))
  const gold = new MeshStandardMaterial({ color: 0xffb652, metalness: 0.48, roughness: 0.32 })
  const vanilla = new MeshStandardMaterial({ color: 0xffecae, metalness: 0.26, roughness: 0.22 })
  const coin = new Group()
  const token = new Mesh(new CylinderGeometry(0.295, 0.295, 0.078, 72), gold)
  token.rotation.x = Math.PI / 2
  coin.add(token)
  for (const dir of [-1, 1]) {
    const rim = new Mesh(new TorusGeometry(0.266, 0.014, 8, 64), vanilla)
    rim.position.z = dir * 0.041
    coin.add(rim)
    const logo = new Mesh(new TorusGeometry(0.133, 0.017, 8, 54), vanilla)
    logo.position.z = dir * 0.04
    coin.add(logo)
    const arc = new Mesh(new TorusGeometry(0.198, 0.014, 8, 64), vanilla)
    arc.scale.y = 0.34
    arc.position.z = dir * 0.052
    arc.rotation.z = 0.59
    coin.add(arc)
  }
  world.add(coin)
  const satellite = new Mesh(new SphereGeometry(0.136, 36, 24), vanilla)
  world.add(satellite)
  const starMap = document.createElement('canvas')
  starMap.width = starMap.height = 96
  const ctx = starMap.getContext('2d')!,
    grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.084, '#afffef')
  grad.addColorStop(0.24, '#5cfad373')
  grad.addColorStop(1, '#20ffe000')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  const map = new CanvasTexture(starMap)
  map.colorSpace = SRGBColorSpace
  const spark = new Sprite(
    new SpriteMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false }),
  )
  spark.scale.setScalar(0.46)
  halo.add(spark)
  const stars = []
  for (let i = 0; i < 490; i++)
    stars.push((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 6, -Math.random() * 4)
  const dust = new BufferGeometry()
  dust.setAttribute('position', new Float32BufferAttribute(stars, 3))
  scene.add(
    new Points(
      dust,
      new PointsMaterial({ color: new Color(0xb3fff7), size: 0.018, transparent: true, opacity: 0.72 }),
    ),
  )
  let raf = 0,
    last = 0,
    time = 0,
    angle = 0,
    x = 0,
    y = 0,
    moving = false,
    start = 0,
    live = true
  const coord = new Vector3()
  function draw(now: number) {
    raf = 0
    if (!live || document.hidden) return
    if (motion && !moving) raf = requestAnimationFrame(draw)
    if (now && now - last < 32) return
    if (now && last) time += Math.min((now - last) / 1000, 0.05)
    last = now
    world.rotation.set(-0.08 * y, 0.13 * x, 0.04 * x)
    world.position.y = motion ? 0.035 * Math.sin(time * 1.2) : 0
    orb.rotation.y = time * 0.07 + angle
    orb.rotation.x = angle * 0.2
    halo.rotation.z = 0.35 + 0.04 * Math.sin(time * 0.7) + 0.1 * y
    const target = Math.min(1, budget.current ?? 0)
    filled = motion ? filled + (target - filled) * 0.16 : target
    usage.geometry.setDrawRange(0, Math.round(filled * arcSteps) * 6)
    usage.material.color.setHex((budget.current ?? 0) > 1 ? 0xff7564 : 0xffc568)
    const t = 2.99 + angle + time * 0.12
    const place = (a: number, r: number) =>
      coord.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(halo.quaternion)
    coin.position.copy(place(t, 2.1))
    coin.rotation.set(0.23 + Math.sin(t) * 0.28, 0.47 * Math.cos(t * 2), -0.38 + time * 0.09)
    satellite.position.copy(place(t + 3.82, 1.89))
    spark.position.set(1.68 * Math.cos(1.1 - time * 0.42), 1.68 * Math.sin(1.1 - time * 0.42), 0)
    gl.render(scene, camera)
  }
  function refresh() {
    cancelAnimationFrame(raf)
    draw(0)
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    gl.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    gl.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = Math.max(5.05, 9.5 / camera.aspect)
    camera.updateProjectionMatrix()
    refresh()
  })
  resize.observe(canvas)
  const view = new IntersectionObserver(([e]) => {
    live = e.isIntersecting
    refresh()
  })
  view.observe(canvas)
  canvas.onpointerdown = (e) => {
    moving = true
    start = e.clientX
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    x = e.offsetX / canvas.clientWidth - 0.5
    y = e.offsetY / canvas.clientHeight - 0.5
    if (moving) {
      angle += (e.clientX - start) * 0.012
      start = e.clientX
      refresh()
    }
  }
  canvas.onlostpointercapture = () => {
    moving = false
    refresh()
  }
  canvas.onpointerleave = () => {
    x = 0
    y = 0
  }
  document.addEventListener('visibilitychange', refresh)
  canvas.addEventListener('budgetchange', refresh)
  return () => {
    cancelAnimationFrame(raf)
    resize.disconnect()
    view.disconnect()
    document.removeEventListener('visibilitychange', refresh)
    canvas.removeEventListener('budgetchange', refresh)
    canvas.onpointermove =
      canvas.onpointerdown =
      canvas.onlostpointercapture =
      canvas.onpointerleave =
        null
    scene.traverse((obj) => {
      if (obj instanceof Mesh || obj instanceof Points || obj instanceof Sprite) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    map.dispose()
    gl.dispose()
  }
}
