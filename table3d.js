import * as THREE from "three";

const FELT_Y = 1.12;
const CARD_Y = FELT_Y + 0.075;
const CARD_DEAL_MS = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 180 : 760;
const CARD_WIDTH = 0.82;
const CARD_DEPTH = 1.16;

const COLORS = {
  felt: 0x126047,
  feltLight: 0x1b7659,
  wood: 0x39251a,
  trim: 0x8c6338,
  gold: 0xd8bc7c,
  suit: 0x17221e,
  skin: 0xc98e69,
  jacket: 0x17221f,
};

function ellipseShape(radiusX, radiusZ) {
  const shape = new THREE.Shape();
  shape.moveTo(radiusX, 0);
  shape.bezierCurveTo(radiusX, radiusZ * 0.55, radiusX * 0.55, radiusZ, 0, radiusZ);
  shape.bezierCurveTo(-radiusX * 0.55, radiusZ, -radiusX, radiusZ * 0.55, -radiusX, 0);
  shape.bezierCurveTo(-radiusX, -radiusZ * 0.55, -radiusX * 0.55, -radiusZ, 0, -radiusZ);
  shape.bezierCurveTo(radiusX * 0.55, -radiusZ, radiusX, -radiusZ * 0.55, radiusX, 0);
  return shape;
}

function makeTextTexture(text, color = "#dcc58d") {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color;
  context.font = "600 38px Georgia, serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.letterSpacing = "7px";
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function pipPositions(count) {
  const center = 192;
  const columns = [112, 272];
  if (count === 2) return [[center, 145], [center, 399]];
  if (count === 3) return [[center, 125], [center, center], [center, 419]];
  if (count === 4) return columns.flatMap((x) => [[x, 145], [x, 399]]);
  if (count === 5) return [...pipPositions(4), [center, center]];
  if (count === 6) return columns.flatMap((x) => [[x, 128], [x, center], [x, 416]]);
  if (count === 7) return [...pipPositions(6), [center, 190]];
  if (count === 8) return [...pipPositions(6), [center, 190], [center, 354]];
  if (count === 9) return [108, center, 276].flatMap((x) => [[x, 145], [x, center], [x, 399]]);
  if (count === 10) {
    return [
      ...[108, 276].flatMap((x) => [[x, 125], [x, 220], [x, 324], [x, 419]]),
      [center, 172],
      [center, 372],
    ];
  }
  return [[center, center]];
}

function cardTexture(card, back = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 544;
  const context = canvas.getContext("2d");
  context.fillStyle = back ? "#174637" : "#f7f3e8";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = back ? "#d4b674" : "#d7d0bf";
  context.lineWidth = 12;
  context.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  if (back) {
    context.save();
    context.strokeStyle = "rgba(228, 199, 129, .75)";
    context.lineWidth = 3;
    for (let x = -canvas.height; x < canvas.width; x += 34) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x + canvas.height, canvas.height);
      context.stroke();
    }
    context.restore();
  } else {
    const color = card.color === "red" ? "#ad3d35" : "#1d2823";
    context.fillStyle = color;
    context.font = "bold 74px Georgia, serif";
    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillText(card.rank, 36, 24);
    context.font = "66px Georgia, serif";
    context.fillText(card.suit, 40, 100);
    if (["J", "Q", "K"].includes(card.rank)) {
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.strokeStyle = color;
      context.lineWidth = 5;
      context.strokeRect(78, 142, 228, 260);
      context.strokeStyle = "#bd914b";
      context.lineWidth = 3;
      context.strokeRect(86,150,212,244);
      context.fillStyle = "#bd914b";
      context.font = "56px Georgia, serif";
      context.fillText("♛",192,182);
      context.fillStyle = color;
      context.font = "bold 134px Georgia, serif";
      context.fillText(card.rank, canvas.width / 2, 266);
      context.font = "72px Georgia, serif";
      context.fillText(card.suit, canvas.width / 2, 354);
    } else {
      const count = card.rank === "A" ? 1 : Number(card.rank);
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.font = card.rank === "A" ? "176px Georgia, serif" : "66px Georgia, serif";
      const positions = card.rank === "A" ? [[canvas.width / 2, canvas.height / 2]] : pipPositions(count);
      for (const [x, y] of positions) context.fillText(card.suit, x, y);
    }
    context.save();
    context.translate(canvas.width, canvas.height);
    context.rotate(Math.PI);
    context.textAlign = "left";
    context.textBaseline = "top";
    context.font = "bold 74px Georgia, serif";
    context.fillText(card.rank, 36, 24);
    context.font = "66px Georgia, serif";
    context.fillText(card.suit, 40, 100);
    context.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createBox(scene, geometry, material, position, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  scene.add(mesh);
  return mesh;
}

function createTable(scene) {
  const legsMaterial = new THREE.MeshStandardMaterial({ map: surface(true), color: 0x8a4322, roughness: 0.38, metalness: 0.08 });
  const bodyGeometry = new THREE.ExtrudeGeometry(ellipseShape(6.15, 3.48), {
    depth: 0.45,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.12,
    bevelThickness: 0.1,
    curveSegments: 32,
  });
  bodyGeometry.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeometry, legsMaterial);
  body.position.y = 0.52;
  body.castShadow = true;
  body.receiveShadow = true;
  scene.add(body);

  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.04, 12, 128), new THREE.MeshStandardMaterial({
    map: surface(true), color: 0xa95827,
    roughness: 0.32,
    metalness: 0.14,
  }));
  rail.scale.set(6.02, 3.35, 1);
  rail.rotation.x = -Math.PI / 2;
  rail.position.y = FELT_Y;
  rail.castShadow = true;
  rail.receiveShadow = true;
  scene.add(rail);

  const feltGeometry = new THREE.ShapeGeometry(ellipseShape(5.78, 3.12), 40);
  feltGeometry.rotateX(-Math.PI / 2);
  const weave=surface(false);
  const felt = new THREE.Mesh(feltGeometry, new THREE.MeshStandardMaterial({
    map: weave, bumpMap: weave, bumpScale: .009, color: COLORS.felt,
    roughness: 0.93,
    metalness: 0,
  }));
  felt.position.y = FELT_Y;
  felt.receiveShadow = true;
  scene.add(felt);

  const inlay = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xc6a76c, transparent: true, opacity: 0.68 }),
  );
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.set(0, FELT_Y + 0.012, -0.22);
  scene.add(inlay);

  for (const x of [-4.3, 4.3]) {
    for (const z of [-2.25, 2.25]) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.28, 0.8, 20),
        legsMaterial,
      );
      leg.position.set(x, 0.22, z);
      leg.castShadow = true;
      scene.add(leg);
      const foot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24),
        legsMaterial,
      );
      foot.position.set(x, -0.22, z);
      foot.castShadow = true;
      scene.add(foot);
    }
  }

  const mark = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.48),
    new THREE.MeshBasicMaterial({ map: makeTextTexture("BLACKJACK PAYS 3 TO 2"), transparent: true, depthWrite: false }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, FELT_Y + 0.02, 0.18);
  scene.add(mark);

  const insurance = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.27),
    new THREE.MeshBasicMaterial({ map: makeTextTexture("INSURANCE 2 TO 1", "#b8c5a5"), transparent: true, depthWrite: false }),
  );
  insurance.rotation.x = -Math.PI / 2;
  insurance.position.set(0, FELT_Y + 0.02, -0.32);
  scene.add(insurance);

  const stool = new THREE.Group();
  const seat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.72, 0.23, 36),
    new THREE.MeshStandardMaterial({ color: 0x25231d, roughness: 0.68 }),
  );
  seat.position.y = 0.78;
  seat.castShadow = true;
  stool.add(seat);
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.18, 0.68, 20),
    new THREE.MeshStandardMaterial({ color: 0x665038, metalness: 0.42, roughness: 0.4 }),
  );
  stem.position.y = 0.31;
  stool.add(stem);
  const footRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.045, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x8a6c45, metalness: 0.58, roughness: 0.35 }),
  );
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.19;
  stool.add(footRing);
  stool.position.set(0, 0, 4.25);
  scene.add(stool);
}

function cylinderBetween(a, b, radius, material) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const limb = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.82, radius, direction.length(), 16),
    material,
  );
  limb.position.copy(a).add(b).multiplyScalar(0.5);
  limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  limb.castShadow = true;
  return limb;
}

function createDealer(scene) {
  const dealer = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: COLORS.skin, roughness: 0.72 });
  const jacket = new THREE.MeshStandardMaterial({ color: COLORS.jacket, roughness: 0.52 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xe7dfca, roughness: 0.8 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x332720, roughness: 0.83 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x131916, roughness: 0.72 });
  const gold = new THREE.MeshStandardMaterial({ color: COLORS.gold, metalness: 0.54, roughness: 0.35 });
  const sph = (geometry, material, pos, parent = dealer) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  sph(new THREE.CylinderGeometry(0.34, 0.58, 1.24, 24), jacket, [0, 1.04, 0]);
  sph(new THREE.ConeGeometry(0.15, 0.34, 12), shirt, [0, 1.62, 0.315]);
  sph(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({ color: 0x873f38, roughness: 0.46 }), [0, 1.46, 0.39]);
  sph(new THREE.SphereGeometry(0.43, 28, 22), skin, [0, 2.0, 0.02]);
  for (const side of [-1, 1]) {
    const lapel = sph(new THREE.BoxGeometry(0.13, 0.72, 0.09), shirt, [side * 0.17, 1.16, 0.38]);
    lapel.rotation.z = side * -0.17;
    const eye = sph(new THREE.SphereGeometry(0.035, 12, 10), dark, [side * 0.15, 2.03, 0.42]);
    eye.scale.set(1, 0.65, 0.4);
  }
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.445, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.47),
    hair,
  );
  hairCap.position.set(0, 2.12, -0.005);
  hairCap.castShadow = true;
  dealer.add(hairCap);
  const hairLine = sph(new THREE.SphereGeometry(0.13, 16, 12), hair, [-0.38, 2.03, 0.06]);
  hairLine.scale.set(0.5, 0.9, 0.85);

  const nose = sph(new THREE.ConeGeometry(0.055, 0.15, 8), skin, [0, 1.96, 0.47]);
  nose.rotation.x = Math.PI / 2;
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.012, 6, 18, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x75463b, roughness: 0.6 }),
  );
  smile.position.set(0, 1.83, 0.435);
  smile.rotation.z = Math.PI;
  dealer.add(smile);

  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.47, 1.52, 0.02);
    const elbow = new THREE.Vector3(side * 0.16, -0.4, 0.03);
    const wrist = new THREE.Vector3(side * 0.22, -0.77, 0.08);
    arm.add(cylinderBetween(new THREE.Vector3(0, 0, 0), elbow, 0.17, jacket));
    arm.add(cylinderBetween(elbow, wrist, 0.13, side < 0 ? shirt : jacket));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skin);
    hand.position.copy(wrist);
    hand.castShadow = true;
    arm.add(hand);
    dealer.add(arm);
    if (side < 0) dealer.userData.dealingArm = arm;
  }

  for (const y of [0.98, 1.16, 1.34]) {
    sph(new THREE.SphereGeometry(0.026, 8, 8), gold, [0, y, 0.58]);
  }
  dealer.position.set(0, 0.46, -4.1);
  dealer.rotation.y = 0;
  scene.add(dealer);
  return dealer;
}

function createShoe(scene) {
  const shoe = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x202723, roughness: 0.38, metalness: 0.12 });
  const trim = new THREE.MeshStandardMaterial({ color: COLORS.gold, roughness: 0.32, metalness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.42, 1.42), leather);
  body.position.y = 0.22;
  body.castShadow = true;
  shoe.add(body);
  const opening = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.15), new THREE.MeshStandardMaterial({ color: 0x090d0b, roughness: 0.2 }));
  opening.position.set(0, 0.46, 0.69);
  shoe.add(opening);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.055, 0.08), trim);
  lip.position.set(0, 0.47, 0.78);
  shoe.add(lip);
  for (let i = 0; i < 5; i += 1) {
    const deckCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.018, 1.08),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x194c3d : 0xe7ddc6, roughness: 0.65 }),
    );
    deckCard.position.set(-0.02, 0.47 + i * 0.019, -0.1 - i * 0.025);
    deckCard.rotation.y = -0.12;
    shoe.add(deckCard);
  }
  shoe.position.set(-1.65, FELT_Y, -2.5);
  scene.add(shoe);
  return shoe;
}


function paint(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  draw(canvas.getContext('2d'));
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function surface(wood) {
  return paint(512,512,c=>{
    const pixels=c.createImageData(512,512);
    for(let i=0;i<512*512;i++){
      const x=i%512,y=i>>9;
      const grain=y*.43+3*Math.sin(x*.025+y*.06)+Math.sin(x*.062);
      const v=wood ? 158+28*Math.sin(grain)+13*Math.sin(grain*4)+Math.random()*20
                   : 165+Math.random()*90;
      pixels.data.set([v,v,v,255],i*4);
    }
    c.putImageData(pixels,0,0);
  });
}

function lounge(scene) {
  const map=paint(2048,512,c=>{
    c.fillStyle='#150f10';
    c.fillRect(0,0,2048,512);
    c.filter='blur(6px)';
    for(let i=0;i<32;i++){
      const x=i*64;
      c.fillStyle=i%2?'#30171b':'#102122';
      c.fillRect(x,0,61,512);
      c.fillStyle='#ad7038';
      c.fillRect(x,0,3,512);
      for(let j=0;j<9;j++){
        c.fillStyle=['#ffbd62','#ffe7aa','#e57237','#65b8a4'][j%4];
        c.globalAlpha=.35+Math.random()*.6;
        c.beginPath();
        c.arc(x+Math.random()*64,300+Math.random()*175,3+Math.random()*9,0,Math.PI*2);
        c.fill();
      }
      c.globalAlpha=1;
    }
  });
  const walls=new THREE.Mesh(new THREE.CylinderGeometry(10,10,12,64,1,true),
    new THREE.MeshBasicMaterial({map,side:THREE.BackSide,fog:false}));
  walls.position.y=5.6;
  scene.add(walls);
  const reflection = new THREE.Mesh(new THREE.CircleGeometry(10,64),
    new THREE.MeshBasicMaterial({map,transparent:true,opacity:.18,depthWrite:false}));
  reflection.rotation.x=-Math.PI/2;
  reflection.position.y=-.31;
  scene.add(reflection);
  const lamp=new THREE.SpotLight(0xffd398,85,14,.81,.85);
  lamp.position.set(0,7,1);
  scene.add(lamp);
}

function createChips(scene) {
  const stack=new THREE.Group();
  scene.add(stack);
  const shape=new THREE.CylinderGeometry(.29,.29,.083,40);
  const values=[500,100,50,25,12.5];
  const faces=values.map((value,i)=>{
    const color=['#553981','#202431','#235ba1','#a62f37','#16745a'][i];
    const map=paint(256,256,c=>{
      c.translate(128,128);
      c.fillStyle=color;
      c.fillRect(-128,-128,256,256);
      c.fillStyle=c.strokeStyle='#fff3cf';
      for(let j=0;j<12;j++){
        c.fillRect(-10,-128,20,23);
        c.rotate(Math.PI/6);
      }
      c.lineWidth=4;
      c.beginPath();
      c.arc(0,0,92,0,Math.PI*2);
      c.stroke();
      c.font='bold 64px Georgia';
      c.textAlign='center';
      c.fillText(value,0,21,155);
    });
    const cap=new THREE.MeshStandardMaterial({map});
    return [new THREE.MeshStandardMaterial({color}),cap,cap];
  });
  let previous,started,result;
  function update(amount,phase,outcome){
    const key=[amount,phase==='settled',outcome].join('/');
    if(key===previous)return;
    previous=key;
    started=performance.now();
    result=phase==='settled'?outcome:null;
    stack.clear();
    let n=0;
    values.forEach((v,i)=>{
      while(amount>=v && n<40){
        const chip=new THREE.Mesh(shape,faces[i]);
        chip.castShadow=true;
        chip.position.set(Math.floor(n/6)*.61,.045+(n%6)*.084,0);
        stack.add(chip);
        amount-=v;
        n++;
      }
    });
  }
  function tick(now){
    const t=smoothstep(THREE.MathUtils.clamp((now-started-(result?380:0))/550,0,1));
    stack.position.set(0,FELT_Y+.02+(result ? .38*t:0),2.54+(result?(result==='loss'?-4.8:1.6)*t:0));
    stack.scale.setScalar(result?1-t:.82+.18*t);
  }
  return {update,tick};
}

function makeCardMaterials(card, hidden) {
  const edge = new THREE.MeshStandardMaterial({ color: 0xd8d1c1, roughness: 0.62 });
  const texture = cardTexture(card, false);
  return [
    edge,
    edge,
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.64 }),
    new THREE.MeshStandardMaterial({ map: cardTexture(card,true), roughness: .56 }),
    edge,
    edge,
  ];
}

function createCardMesh(card, hidden) {
  const geometry = new THREE.BoxGeometry(CARD_WIDTH, 0.018, CARD_DEPTH);
  const mesh = new THREE.Mesh(geometry, makeCardMaterials(card, hidden));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.hidden = hidden;
  return mesh;
}

function disposeCard(mesh) {
  const materials = new Set(mesh.material);
  const textures = new Set();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value?.isTexture) textures.add(value);
    }
  }
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  mesh.geometry.dispose();
}

function smoothstep(value) {
  return value * value * (3 - 2 * value);
}

export function createBlackjackScene(canvas) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101814);
  scene.fog = new THREE.Fog(0x101814, 19, 34);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
  const target = new THREE.Vector3(0, 1.1, -0.35);
  let cameraRadius = 12.4;
  const minimumCameraRadius = 7;
  const maximumCameraRadius = 22;
  let cameraAzimuth = 0;
  let cameraPolar = 1.04;
  const cameraViews = {
    overview: { target: [0, 1.1, -0.35], radius: 12.4, polar: 1.04, azimuth: 0 },
    dealer: { target: [0, 1.9, -2.35], radius: 8.6, polar: 1.2, azimuth: 0 },
    player: { target: [0, 1.1, 1.45], radius: 8.6, polar: 1.16, azimuth: 0 },
  };
  const destination = new THREE.Vector3();
  const focus = target.clone();
  function placeCamera() {
    destination.set(
      target.x + cameraRadius * Math.sin(cameraPolar) * Math.sin(cameraAzimuth),
      target.y + cameraRadius * Math.cos(cameraPolar),
      target.z + cameraRadius * Math.sin(cameraPolar) * Math.cos(cameraAzimuth),
    );
    if (!camera.position.lengthSq()) camera.position.copy(destination);
  }
  function zoom(direction) {
    cameraRadius = THREE.MathUtils.clamp(cameraRadius + direction * 1.35, minimumCameraRadius, maximumCameraRadius);
    placeCamera();
  }
  function setView(name) {
    const view = cameraViews[name];
    if (!view) return;
    target.set(...view.target);
    cameraRadius = view.radius;
    cameraPolar = view.polar;
    cameraAzimuth = view.azimuth;
    placeCamera();
  }
  placeCamera();

  scene.add(new THREE.HemisphereLight(0xc9d7c8, 0x362b20, 2.0));
  const keyLight = new THREE.DirectionalLight(0xffe6bd, 3.1);
  keyLight.position.set(-5, 11, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);
  const fillLight = new THREE.PointLight(0x98c5aa, 44, 18, 2);
  fillLight.position.set(6, 7, -2);
  scene.add(fillLight);
  const warmLamp = new THREE.PointLight(0xd19b5e, 22, 12, 2);
  warmLamp.position.set(-6, 5, 1);
  scene.add(warmLamp);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(10, 96),
    new THREE.MeshStandardMaterial({ color: 0x171b18, roughness: 0.31 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.32;
  floor.receiveShadow = true;
  scene.add(floor);
  lounge(scene);
  createTable(scene);
  const dealer = createDealer(scene);
  createShoe(scene);
  const chips = createChips(scene);
  const activeHandIndicator = new THREE.Group();
  const activeHandGlow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 64),
    new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0.14, depthWrite: false }),
  );
  activeHandGlow.rotation.x = -Math.PI / 2;
  activeHandGlow.position.y = FELT_Y + 0.018;
  activeHandGlow.scale.set(1.05, 1.05, 1);
  activeHandIndicator.add(activeHandGlow);
  const activeHandRing = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.022, 8, 64),
    new THREE.MeshBasicMaterial({ color: COLORS.gold, transparent: true, opacity: 0.9 }),
  );
  activeHandRing.rotation.x = Math.PI / 2;
  activeHandRing.position.y = FELT_Y + 0.035;
  activeHandRing.scale.set(1.08, 1.08, 1);
  activeHandIndicator.add(activeHandRing);
  activeHandIndicator.visible = false;
  scene.add(activeHandIndicator);

  const cards = new Map();
  const cardIds = new WeakMap();
  let nextCardId = 0;
  const inlayTexture = makeTextTexture("THE GREEN ROOM", "#d0b87d");
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.55),
    new THREE.MeshBasicMaterial({ map: inlayTexture, transparent: true, depthWrite: false }),
  );
  sign.position.set(0, 2.45, -4.28);
  sign.rotation.y = Math.PI;
  scene.add(sign);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pointerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FELT_Y);
  const pointerPoint = new THREE.Vector3();
  let dragging = false;
  let previousPointer = null;
  const pointerLight = new THREE.PointLight(0xb9db9d, 6, 7, 2);
  pointerLight.position.set(0, 3.4, 0);
  scene.add(pointerLight);

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    dragging = true;
    previousPointer = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(pointerPlane, pointerPoint)) {
      pointerLight.position.set(pointerPoint.x, FELT_Y + 2.1, pointerPoint.z);
    }
    if (dragging && previousPointer) {
      cameraAzimuth -= (event.clientX - previousPointer.x) * 0.004;
      cameraPolar = THREE.MathUtils.clamp(
        cameraPolar + (event.clientY - previousPointer.y) * 0.0025,
        0.72,
        1.28,
      );
      previousPointer = { x: event.clientX, y: event.clientY };
      placeCamera();
    }
  });
  const endDrag = () => {
    dragging = false;
    previousPointer = null;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    zoom(Math.sign(event.deltaY) * Math.min(1.35, Math.abs(event.deltaY) * 0.008));
  }, { passive: false });

  const timer = new THREE.Timer();
  timer.connect(document);
  const resizeObserver = new ResizeObserver(() => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    placeCamera();
  });
  resizeObserver.observe(canvas);

  let dealingUntil = 0;
  function findId(card) {
    if (!cardIds.has(card)) cardIds.set(card, `card-${nextCardId++}`);
    return cardIds.get(card);
  }

  function animateTo(mesh, destination, angle = 0, duration = CARD_DEAL_MS, fromShoe = false) {
    const from = mesh.position.clone();
    const origin = fromShoe
      ? new THREE.Vector3(-1.65, CARD_Y + 0.48, -2.78)
      : from;
    mesh.position.copy(origin);
    mesh.rotation.set(fromShoe ? -0.45 : mesh.rotation.x, angle + (fromShoe ? -0.28 : 0), fromShoe ? Math.PI : mesh.rotation.z);
    const startRotationAfter = mesh.rotation.clone();
    const startedAt = performance.now();
    dealingUntil = startedAt + duration;
    return new Promise((resolve) => {
      mesh.userData.motion = {
        from: origin,
        to: destination.clone(),
        rotationFrom: startRotationAfter,
        rotationTo: new THREE.Euler(0, angle, mesh.userData.hidden ? Math.PI : 0),
        startedAt,
        duration,
        resolve,
      };
    });
  }

  function cardPosition(seat, handIndex, cardIndex, cardCount) {
    const centerX = seat === "dealer" ? 0 : (handIndex - (stateHandCount - 1) / 2) * 2.0;
    const centerZ = seat === "dealer" ? -1.55 : 1.62;
    return new THREE.Vector3(
      centerX + (cardIndex - (cardCount - 1) / 2) * 0.43,
      CARD_Y + cardIndex * 0.012,
      centerZ + (seat === "dealer" ? 0 : 0),
    );
  }

  let stateHandCount = 1;
  function update(snapshot) {
    const desired = new Map();
    const addHand = (hand, seat, handIndex = 0) => {
      hand.cards.forEach((card, cardIndex) => {
        const key = findId(card);
        const hidden = seat === "dealer" && snapshot.hideHoleCard && cardIndex === 1;
        desired.set(key, {
          card,
          hidden,
          seat,
          handIndex,
          cardIndex,
          cardCount: hand.cards.length,
        });
      });
    };
    stateHandCount = Math.max(1, snapshot.playerHands.length);
    const activeHand = snapshot.playerHands[snapshot.activeHandIndex];
    activeHandIndicator.visible = ["player", "dealing"].includes(snapshot.phase) && Boolean(activeHand);
    if (activeHandIndicator.visible) {
      activeHandIndicator.position.set(
        (snapshot.activeHandIndex - (stateHandCount - 1) / 2) * 2.0,
        0,
        1.62,
      );
      const spread = 1.08 + Math.max(0, activeHand.cards.length - 2) * 0.18;
      activeHandGlow.scale.set(spread, 1.05, 1);
      activeHandRing.scale.set(spread, 1.08, 1);
    }
    addHand({ cards: snapshot.dealerHand }, "dealer");
    snapshot.playerHands.forEach((hand, index) => addHand(hand, "player", index));

    for (const [key, mesh] of cards) {
      if (desired.has(key)) continue;
      scene.remove(mesh);
      disposeCard(mesh);
      cards.delete(key);
    }

    const motions = [];
    for (const [key, entry] of desired) {
      const position = cardPosition(entry.seat, entry.handIndex, entry.cardIndex, entry.cardCount);
      const angle = entry.seat === "dealer" ? -0.04 : (entry.handIndex - 0.5) * 0.05;
      let mesh = cards.get(key);
      if (!mesh) {
        mesh = createCardMesh(entry.card, entry.hidden);
        mesh.position.set(-1.65, CARD_Y + 0.48, -2.78);
        scene.add(mesh);
        cards.set(key, mesh);
        motions.push(animateTo(mesh, position, angle, CARD_DEAL_MS, true));
      } else {
        if (mesh.userData.hidden !== entry.hidden) {
          mesh.userData.hidden = entry.hidden;
          motions.push(animateTo(mesh,position,angle,Math.min(510,CARD_DEAL_MS)));
        }
        if (!mesh.userData.motion && mesh.position.distanceTo(position) > 0.2) {
          motions.push(animateTo(mesh, position, angle, 420, false));
        }
      }
    }
    chips.update(snapshot.wager,snapshot.phase,snapshot.outcome);
    return motions.length ? Promise.all(motions) : Promise.resolve();
  }

  function animate(timestamp) {
    requestAnimationFrame(animate);
    timer.update(timestamp);
    const delta = timer.getDelta();
    const elapsed = timer.getElapsed();
    const now = performance.now();
    const arm = dealer.userData.dealingArm;
    const activeDeal = now < dealingUntil;
    if (arm) {
      arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, activeDeal ? -0.78 : 0, 8, delta);
      arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, activeDeal ? 0.16 : 0, 8, delta);
    }
    dealer.position.y = 0.46 + Math.sin(elapsed * 1.2) * 0.018;
    activeHandGlow.material.opacity = 0.12 + Math.sin(elapsed * 2.8) * 0.035;

    for (const mesh of cards.values()) {
      const motion = mesh.userData.motion;
      if (!motion) continue;
      const progress = Math.min(1, (now - motion.startedAt) / motion.duration);
      const eased = smoothstep(progress);
      mesh.position.lerpVectors(motion.from, motion.to, eased);
      if (motion.rotationFrom.z !== motion.rotationTo.z) mesh.position.y += .52*Math.sin(Math.PI*eased);
      mesh.rotation.set(
        THREE.MathUtils.lerp(motion.rotationFrom.x, motion.rotationTo.x, eased),
        THREE.MathUtils.lerp(motion.rotationFrom.y, motion.rotationTo.y, eased),
        THREE.MathUtils.lerp(motion.rotationFrom.z, motion.rotationTo.z, eased),
      );
      if (progress === 1) {
        mesh.userData.motion = null;
        motion.resolve();
      }
    }
    const ease = CARD_DEAL_MS < 200 ? 1 : 1-Math.exp(-9*delta);
    camera.position.lerp(destination,ease);
    focus.lerp(target,ease);
    camera.lookAt(focus);
    dealer.rotation.y = Math.sin(elapsed*.8)*.035 + arm.rotation.z*.45;
    dealer.rotation.x = .016*Math.sin(elapsed*1.3) - arm.rotation.x*.08;
    chips.tick(now);
    renderer.render(scene, camera);
  }
  animate();

  return {
    update,
    zoom,
    setView,
    dispose() {
      resizeObserver.disconnect();
      renderer.dispose();
    },
  };
}
