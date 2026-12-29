import * as THREE from "three";

const FELT_Y = 1.12;
const CARD_Y = FELT_Y + 0.047;
const CARD_DEAL_MS = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 180 : 760;
const CARD_WIDTH = 1.06;
const CARD_DEPTH = 1.50;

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

function pipPositions(count) {
  const center = 192;
  const columns = [112, 272];
  if (count === 2) return [[center, 145], [center, 399]];
  if (count === 3) return [[center, 125], [center, 272], [center, 419]];
  if (count === 4) return columns.flatMap((x) => [[x, 145], [x, 399]]);
  if (count === 5) return [...pipPositions(4), [center, 272]];
  if (count === 6) return columns.flatMap((x) => [[x, 128], [x, 272], [x, 416]]);
  if (count === 7) return [...pipPositions(6), [center, 190]];
  if (count === 8) return [...pipPositions(6), [center, 190], [center, 354]];
  if (count === 9) return [108, center, 276].flatMap((x) => [[x, 145], [x, 272], [x, 399]]);
  if (count === 10) {
    return [
      ...[108, 276].flatMap((x) => [[x, 125], [x, 220], [x, 324], [x, 419]]),
      [center, 172],
      [center, 372],
    ];
  }
  return [[center, 272]];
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
    context.font = "bold 90px Georgia, serif";
    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillText(card.rank, 20, 18);
    context.font = "66px Georgia, serif";
    context.fillText(card.suit, 25, 106);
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
    context.font = "bold 90px Georgia, serif";
    context.fillText(card.rank, 20, 18);
    context.font = "66px Georgia, serif";
    context.fillText(card.suit, 25, 106);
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

// The straight edge faces the dealer. Local shape Y becomes negative world Z.
function tabletop() {
  const shape=new THREE.Shape();
  shape.moveTo(-5.36,3.02);
  shape.lineTo(5.36,3.02);
  shape.quadraticCurveTo(6,3.02,6,2.38);
  shape.lineTo(6,1.65);
  shape.bezierCurveTo(6,-1.62,3.38,-3.65,0,-3.65);
  shape.bezierCurveTo(-3.38,-3.65,-6,-1.62,-6,1.65);
  shape.lineTo(-6,2.38);
  shape.quadraticCurveTo(-6,3.02,-5.36,3.02);
  return shape;
}

function printedFelt() {
  const map=paint(2048,1280,c=>{
    c.fillStyle='#116047';
    c.fillRect(0,0,2048,1280);
    c.translate(1024,640);
    c.scale(170.667,160);
    c.textAlign='center';
    c.fillStyle=c.strokeStyle='#f5df9f';
    c.lineWidth=.016;
    c.font='900 .53px Arial';
    c.fillText('BLACKJACK',0,-.19);
    c.font='bold .26px Georgia';
    c.fillText('PAYS 3 TO 2',0,.14);
    c.font='.19px Georgia';
    c.fillText('Dealer stands on all 17s',0,.43);
    for(const offset of [0,.4]){
      c.beginPath();
      c.ellipse(0,-1.26+offset,3.65,1.98,0,.27,Math.PI-.27);
      c.stroke();
    }
    c.font='bold .23px Georgia';
    for(const side of [-1,1]){
      c.save();
      c.translate(side*2.06,.54);
      c.rotate(-side*.36);
      c.fillText(side<0?'INSURANCE':'PAYS 2 TO 1',0,.07);
      c.restore();
    }
    for(let k=-3;k<=3;k++){
      const a=k*.435;
      c.save();
      c.translate(4.71*Math.sin(a),-1.28+4.11*Math.cos(a));
      c.rotate(-a);
      c.beginPath();
      c.roundRect(-.343,-.415,.686,.83,.065);
      c.stroke();
      c.restore();
    }
  });
  map.anisotropy=8;
  return map;
}

function createTable(scene) {
  const shape=tabletop();
  const wood=new THREE.MeshStandardMaterial({color:0xa04926,map:surface(true),roughness:.31});
  const brass=new THREE.MeshStandardMaterial({color:0xffbe62,metalness:.78,roughness:.22});
  const leather=new THREE.MeshStandardMaterial({color:0x241916,roughness:.41,bumpMap:surface(false),bumpScale:.009});
  leather.bumpMap.repeat.set(24,1);
  const black=new THREE.MeshStandardMaterial({color:0x100907,roughness:.56});
  function slab(scale,y,depth,material){
    const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:48});
    geo.rotateX(-Math.PI/2);
    const part=createBox(scene,geo,material,[0,y,0]);
    part.scale.set(scale,1,scale);
  }
  function edge(scale,y,r,material){
    const points=shape.getSpacedPoints(180).slice(0,-1).map(p=>new THREE.Vector3(p.x*scale,y,-p.y*scale));
    const curve=new THREE.CatmullRomCurve3(points,true);
    createBox(scene,new THREE.TubeGeometry(curve,256,r,14,true),material,[0,0,0]);
  }
  slab(.79,-1.58,2.36,new THREE.MeshStandardMaterial({color:0x68251a,map:wood.map}));
  slab(.81,-1.6,.16,black);
  edge(.795,.56,.032,brass);
  edge(.97,-.96,.055,brass);
  for(let k=-3;k<=3;k++){
    const a=k*.44;
    const point=r=>new THREE.Vector3(6*r*Math.sin(a),-.96,r*(5.3*Math.cos(a)-1.65));
    scene.add(cylinderBetween(point(.74),point(.98),.036,brass));
  }
  slab(1,.69,.41,wood);
  edge(1,1.1,.254,leather);
  edge(.992,1.351,.007,wood);
  edge(.876,1.114,.022,brass);
  const geo=new THREE.ShapeGeometry(shape,64);
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/12+.5,position.getY(i)/8+.5);
  geo.rotateX(-Math.PI/2);
  const weave=surface(false);
  weave.repeat.set(4,3);
  const felt=createBox(scene,geo,new THREE.MeshStandardMaterial({
    map:printedFelt(),bumpMap:weave,bumpScale:.018,roughness:1
  }),[0,FELT_Y,0],{castShadow:false});
  felt.scale.set(.875,1,.875);
  for(let k=-3;k<=3;k++){
    const a=k*.47;
    const x=5.55*Math.sin(a),z=4.91*Math.cos(a)-1.53;
    const hole=createBox(scene,new THREE.CircleGeometry(.231,48),black,[x,1.107,z]);
    hole.rotation.x=-Math.PI/2;
    const rim=createBox(scene,new THREE.TorusGeometry(.232,.03,12,48),brass,[x,1.122,z]);
    rim.rotation.x=Math.PI/2;
  }
  // Dealer's chip tray, with one instanced draw for all nine rolls.
  createBox(scene,new THREE.BoxGeometry(3.28,.1,.79),wood,[0,1.18,-2.26]);
  createBox(scene,new THREE.BoxGeometry(3.14,.06,.69),black,[0,1.24,-2.26]);
  const rolls=new THREE.InstancedMesh(new THREE.CylinderGeometry(.15,.15,.049,24),
    new THREE.MeshStandardMaterial({roughness:.47}),108);
  const pose=new THREE.Object3D();
  pose.rotation.x=Math.PI/2;
  const colors=[0xfbe6c6,0xcb3424,0x184b94,0x147348,0x201a18];
  for(let i=0;i<108;i++){
    const col=Math.floor(i/12);
    pose.position.set((col-4)*.343,1.31,-2.55+(i%12)*.053);
    pose.updateMatrix();
    rolls.setMatrixAt(i,pose.matrix);
    rolls.setColorAt(i,new THREE.Color(i%4===0 ? 0xf1dfc0 : colors[Math.min(col,8-col)]));
  }
  rolls.castShadow=true;
  scene.add(rolls);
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

  const sphere = new THREE.SphereGeometry(1,24,16);
  function oval(parent, material, pos, scale, tilt=0) {
    const part=sph(sphere,material,pos,parent);
    part.scale.set(...scale);
    part.rotation.z=tilt;
    part.receiveShadow=true;
    return part;
  }
  // Horizontal sections define the jaw, temples and tailored silhouette.
  function profile(parent,material,sections,depth) {
    const geometry=new THREE.LatheGeometry(
      sections.map(([r,y])=>new THREE.Vector2(r,y)),40);
    const part=sph(geometry,material,[0,0,0],parent);
    part.scale.z=depth;
    part.receiveShadow=true;
    return part;
  }
  profile(dealer,jacket,[[.4,-.72],[.44,.4],[.42,.86],[.5,1.39],
    [.55,1.56],[.49,1.68],[.22,1.79],[0,1.79]],.61);
  oval(dealer,skin,[0,1.83,0],[.158,.29,.16]);
  oval(dealer,shirt,[0,1.67,.02],[.265,.15,.24]);
  const bib=sph(new THREE.ConeGeometry(.22,.58,32),shirt,[0,1.42,.275]);
  bib.rotation.z=Math.PI;
  bib.scale.z=.32;
  const satin=new THREE.MeshStandardMaterial({color:0x24262b,roughness:.36});
  const silk=new THREE.MeshStandardMaterial({color:0x651627,roughness:.42});
  for(const side of [-1,1]) {
    oval(dealer,satin,[side*.2,1.4,.269],[.065,.348,.035],-side*.45);
    oval(dealer,silk,[side*.084,1.65,.359],[.082,.058,.035],side*.18);
  }
  oval(dealer,silk,[0,1.65,.378],[.041,.045,.032]);
  for(const y of [.82,.99,1.15]) oval(dealer,gold,[0,y,.285],[.022,.022,.012]);
  sph(new THREE.BoxGeometry(.16,.052,.017),gold,[.32,1.48,.253]).rotation.y=.44;

  const head=new THREE.Group();
  dealer.add(head);
  head.position.set(0,2.14,.035);
  dealer.userData.head=head;
  profile(head,skin,[[0,-.338],[.092,-.328],[.171,-.268],[.218,-.17],
    [.249,-.055],[.25,.117],[.222,.214],[.16,.283],[0,.324]],1.07);
  oval(head,hair,[0,.117,-.088],[.267,.26,.242]);
  oval(head,hair,[-.034,.25,.072],[.245,.118,.19],.2);
  oval(head,hair,[.148,.221,.074],[.121,.108,.17],-.48);
  const lips=new THREE.MeshStandardMaterial({color:0x803e36});
  const eyes=[];
  dealer.userData.eyes=eyes;
  for(const side of [-1,1]){
    oval(head,skin,[side*.242,-.042,-.003],[.048,.083,.043]);
    oval(head,hair,[side*.231,.092,.012],[.035,.116,.115]);
    const eye=new THREE.Group();
    head.add(eye);
    eye.position.set(side*.095,-.026,.244);
    eye.rotation.y=side*.39;
    eyes.push(eye);
    oval(eye,shirt,[0,0,0],[.051,.019,.012]);
    oval(eye,dark,[0,-.003,.011],[.019,.017,.007]);
    oval(eye,shirt,[-.006,.004,.018],[.004,.004,.002]);
    oval(eye,hair,[0,.047,0],[.063,.011,.012],-side*.1);
    oval(head,skin,[side*.024,-.119,.25],[.024,.017,.025]);
  }
  oval(head,skin,[0,-.074,.263],[.032,.077,.038]);
  oval(head,lips,[0,-.192,.226],[.072,.012,.012]);
  oval(head,skin,[0,-.263,.147],[.108,.066,.068]);

  for(const side of [-1,1]){
    const arm=new THREE.Group();
    dealer.add(arm);
    arm.position.set(side*.46,1.53,0);
    const elbow=new THREE.Vector3(side*.24,-.55,.32);
    const wrist=new THREE.Vector3(side*.34,-.69,1.11);
    oval(arm,jacket,[0,0,0],[.166,.164,.169]);
    arm.add(cylinderBetween(new THREE.Vector3(),elbow,.166,jacket));
    oval(arm,jacket,elbow.toArray(),[.137,.137,.137]);
    arm.add(cylinderBetween(elbow,wrist,.129,jacket));
    arm.add(cylinderBetween(elbow.clone().lerp(wrist,.9),wrist,.108,shirt));
    const palm=new THREE.Group();
    arm.add(palm);
    palm.position.copy(wrist);
    palm.rotation.y=-side*.26;
    oval(palm,skin,[0,0,.094],[.107,.06,.151]);
    for(let i=0;i<4;i++){
      const finger=oval(palm,skin,[(i-1.5)*.045,-.026,.233],
        [.024,.026,[.093,.113,.108,.085][i]]);
      finger.rotation.x=.22;
    }
    oval(palm,skin,[-side*.098,-.016,.124],[.037,.036,.094]).rotation.y=-side*.44;
    if(side<0) dealer.userData.dealingArm=arm;
  }
  dealer.position.set(0,.46,-3.94);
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
  shoe.position.set(-3.51, FELT_Y, -1.77);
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
  const brass=new THREE.MeshStandardMaterial({color:0xf7ad4a,metalness:.74,roughness:.26});
  const panel=new THREE.MeshStandardMaterial({color:0x371c13,map:surface(true)});
  const glow=new THREE.MeshBasicMaterial({color:0xffdb8e,toneMapped:false});
  for(const side of [-1,1]){
    const x=side*4.85;
    createBox(scene,new THREE.CylinderGeometry(.94,.76,2.38,40),panel,[x,-.42,-5.66]);
    createBox(scene,new THREE.CylinderGeometry(1,1,.084,40),brass,[x,.8,-5.66]);
    createBox(scene,new THREE.CylinderGeometry(.36,.4,.105,32),brass,[x,.9,-5.66]);
    createBox(scene,new THREE.CylinderGeometry(.064,.09,1.18,20),brass,[x,1.5,-5.66]);
    createBox(scene,new THREE.SphereGeometry(.64,32,16,0,Math.PI*2,0,Math.PI/2),brass,[x,2.01,-5.66]);
    createBox(scene,new THREE.CylinderGeometry(.62,.62,.065,32),glow,[x,2,-5.66]);
    const light=new THREE.PointLight(0xff993c,8,5);
    light.position.set(x,1.83,-5.3);
    scene.add(light);
  }
  // Large overhead softboxes and amber sconces reflected by polished surfaces.
  const studio=paint(512,256,c=>{
    c.fillStyle='#171317';
    c.fillRect(0,0,512,256);
    c.fillStyle='#fff3d7';
    c.fillRect(42,38,151,32);
    c.fillRect(298,52,94,22);
    c.fillStyle='#ffae53';
    for(let x=8;x<512;x+=32) c.fillRect(x,94,6,27);
  });
  studio.mapping=THREE.EquirectangularReflectionMapping;
  scene.environment=studio;
  scene.environmentIntensity=.72;
  const rim=new THREE.PointLight(0xffb467,14,6);
  rim.position.set(1.8,3.9,-5.4);
  scene.add(rim);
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
    stack.position.set(0,FELT_Y+.02+(result ? .38*t:0),2.89+(result?(result==='loss'?-4.8:1.6)*t:0));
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
    new THREE.MeshBasicMaterial({ map: texture, toneMapped:false }),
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
  let cameraRadius = 14.6;
  const minimumCameraRadius = 7;
  const maximumCameraRadius = 22;
  let cameraAzimuth = .25;
  let cameraPolar = .99;
  const cameraViews = {
    overview: { target: [0, 1.1, -0.35], radius: 14.6, polar: .99, azimuth: .25 },
    dealer: { target: [0, 1.9, -2.35], radius: 8.6, polar: 1.2, azimuth: 0 },
    player: { target: [0, 1.1, .22], radius: 9.7, polar: .49, azimuth: 0 },
  };
  const destination = new THREE.Vector3();
  const focus = target.clone();
  let currentView="overview";
  function placeCamera() {
    const radius=cameraRadius*(currentView==="overview" ? Math.max(1,Math.min(1.48,1.43/camera.aspect)) : 1);
    destination.set(
      target.x + radius * Math.sin(cameraPolar) * Math.sin(cameraAzimuth),
      target.y + radius * Math.cos(cameraPolar),
      target.z + radius * Math.sin(cameraPolar) * Math.cos(cameraAzimuth),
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
    currentView=name;
    target.set(...view.target);
    cameraRadius = view.radius;
    cameraPolar = view.polar;
    cameraAzimuth = view.azimuth;
    placeCamera();
  }
  placeCamera();

  scene.add(new THREE.HemisphereLight(0xc9d7c8, 0x362b20, 1.14));
  const keyLight = new THREE.DirectionalLight(0xffe6bd, 2.36);
  keyLight.position.set(-5, 11, 6);
  keyLight.castShadow = true;
  const shadowSize=window.innerWidth<700 ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize,shadowSize);
  keyLight.shadow.radius=2.5;
  keyLight.shadow.normalBias=.006;
  keyLight.shadow.camera.left = -7;
  keyLight.shadow.camera.right = 7;
  keyLight.shadow.camera.top = 7;
  keyLight.shadow.camera.bottom = -7;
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
    new THREE.MeshStandardMaterial({ color: 0x08291e, roughness: .91, map: surface(false) }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.61;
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
        0.28,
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
      ? new THREE.Vector3(-3.51, CARD_Y + 0.48, -1.77)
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
    const centerX = seat === "dealer" ? 0 : (handIndex - (stateHandCount - 1) / 2) * 2.52;
    const centerZ = seat === "dealer" ? -1.02 : 1.48;
    return new THREE.Vector3(
      centerX + (cardIndex - (cardCount - 1) / 2) * Math.min(.76,(seat==="player" && stateHandCount>1 ? 1.34 : 4.1)/Math.max(1,cardCount-1)),
      CARD_Y + cardIndex * 0.019,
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
        (snapshot.activeHandIndex - (stateHandCount - 1) / 2) * 2.52,
        0,
        1.48,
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
        mesh.position.set(-3.51, CARD_Y + 0.48, -1.77);
        scene.add(mesh);
        cards.set(key, mesh);
        motions.push(animateTo(mesh, position, angle, CARD_DEAL_MS, true));
      } else {
        if (mesh.userData.hidden !== entry.hidden) {
          mesh.userData.hidden = entry.hidden;
          motions.push(animateTo(mesh,position,angle,Math.min(510,CARD_DEAL_MS)));
        }
        if (!mesh.userData.motion && mesh.position.distanceTo(position) > 0.01) {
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
      arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, activeDeal ? -.16 : 0, 8, delta);
      arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, activeDeal ? .04 : 0, 8, delta);
    }
    arm.rotation.y = THREE.MathUtils.damp(arm.rotation.y,activeDeal ? -.56 : 0,6,delta);
    const {head,eyes}=dealer.userData;
    head.rotation.x=.16+.038*Math.sin(elapsed*1.4);
    head.rotation.y=THREE.MathUtils.damp(head.rotation.y,activeDeal ? -.33 : .09*Math.sin(elapsed),5,delta);
    const blink=Math.max(.06,Math.min(1,Math.abs((elapsed%4.3)-2.2)*12));
    for(const eye of eyes) eye.scale.y=blink;
    dealer.position.y = 0.46 + Math.sin(elapsed * 1.2) * 0.018;
    activeHandGlow.material.opacity = 0.12 + Math.sin(elapsed * 2.8) * 0.035;

    for (const mesh of cards.values()) {
      const motion = mesh.userData.motion;
      if (!motion) continue;
      const progress = Math.min(1, (now - motion.startedAt) / motion.duration);
      const eased = smoothstep(progress);
      mesh.position.lerpVectors(motion.from, motion.to, eased);
      if (motion.rotationFrom.z !== motion.rotationTo.z) mesh.position.y += .62*Math.sin(Math.PI*eased);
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
    if (canvas.clientWidth) renderer.render(scene, camera);
  }
  animate();

  return {
    update,
    dealDuration: CARD_DEAL_MS / 1000,
    zoom,
    setView,
    dispose() {
      resizeObserver.disconnect();
      renderer.dispose();
    },
  };
}
