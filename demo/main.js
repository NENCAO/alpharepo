(()=>{'use strict';
const $=s=>document.querySelector(s),cv=$('#game'),PI=Math.PI,TAU=2*PI,{abs,min,max,sin,cos,sign}=Math,clamp=(v,a,b)=>max(a,min(b,v)),ease=(a,b,v)=>a+(b-a)*min(1,v),moveToward=(v,to,step)=>abs(to-v)<=step?to:v+sign(to-v)*step,T=Tuning,gold='#ffda8b',mint='#92ffef',rose='#ff8095',white='#fff9eb',debug=$('#d');

const screen=cv.getContext('2d'),screenBuffer=document.createElement('canvas')
screenBuffer.width=640;screenBuffer.height=360
const world=screenBuffer.getContext('2d')
let c=screen,answer=0,shots=[],arrival=0,ready=false,shake=0,ghosts=[],floats=[],slashArcs=[]
let down={},edge={},lastpad={},pad=false,mode='start',s,p,units,particles,fx,clock=0,cx=0,cy=0,t=0,stop=0,flash=0,secret=null,toast='',sub='',show=0,cut=0,held=0,freeze=0,flashType=0,zoom=1,stepNo=0,nowPad=null;
const keys={ArrowLeft:'left',KeyA:'left',KeyD:'right',ArrowRight:'right',Space:'jump',KeyJ:'hit',KeyK:'hit',KeyX:'hit',ShiftLeft:'roll',ShiftRight:'roll',KeyS:'down',ArrowDown:'down',KeyE:'use',ArrowUp:'up',KeyW:'up',Equal:'zin',NumpadAdd:'zin',Minus:'zout',NumpadSubtract:'zout',KeyG:'target',Escape:'pause',KeyP:'pause',Tab:'map',KeyM:'map',KeyR:'retry',KeyF:'full',KeyV:'sound',F2:'tool',F3:'quiet',Enter:'enter'};
function makeUnit(type,x,y,l,r,h){return {type,x,y,l,r,h,max:h,poise:0,seal:0,blockCount:0,brace:0,flinch:0,shoving:false,sweep:false,dir:-1,state:'rest',timer:.7,duration:.7,combo:0,count:0,phase:1,walk:0,stiff:0,inv:0,done:false,post:0,hit:false,strikeWait:0,atkId:0}}
// Positions in 1280 x 720 world units. The rendering grid is two units per pixel.
// The sleeping organ sits underneath a bridge. Its pipes become the return route.
const extension=1800,W=7100+extension,gates=5550+extension,saveKey='dream-bat-pixel-04',mutekey=saveKey+'-mute'
const upper=[
 [0,550,1020,680,'floor'],
 [1164,510,406,720,'floor'],[1990,510,800,720,'floor'],[2170,230,310,58,'canopy'],
 [2790,510,320,22,'bridge'],[3110,510,360,70,'arcade'],[4230,478,630,70,'arcade'],
 [4860,514,510,716,'floor'],[6100,256,652,66,'belfry'],
 [6900,514,W-6900,716,'floor']
]
const lower=[
 [1570,942,420,22,'bridge'],[1670,654,320,48,'stair'],
 [2790,950,650,22,'bridge'],[2890,654,165,48,'stair'],[3055,798,385,48,'ramp'],
 [3600,950,1260,300,'floor'],
 [5370,932,470,330,'floor'],[5370,676,284,52,'west'],[6660,724,240,58,'east']
]
const crossing=[1570,510,420,22,'bridge'],returnShelf=[3600,568,220,48,'organ'],organKeys=[3954,722,348,48,'organ']
const tiles=[...upper,...lower],hazard=[[1837,3118,193,60],[3570,2830,1310,72],[1758,1706,202,64],[2732,1706,208,64],[1020,641,144,57],[3440,960,160,108],[5840,1016,1060,74]]
const railTiles=Array.from({length:9},(_,i)=>[5370+i*170,514,170,22,'bridge'])
const lamps=[[5740,851],[6110,814],[6480,762]],eye=[6135,441]
const railOn=i=>s.rail&&(!p?.erect||p.erect<=.8-abs(i-4)*.16)
// Branches share the same world and collision pass. A return trip never needs a second key.
const tiers=[
 // Observatory: the familiar spandrel over the start becomes a way back up.
 [650,28,430,52,'east','skylight'],[1080,-166,252,56,'west','skylight'],
 [1510,-178,438,58,'arcadeRoof','lens'],[1220,-426,258,54,'east','crownWest'],
 [636,-564,296,56,'west','crownWest'],[2250,-424,336,52,'east','crownEast'],
 [2710,-598,358,56,'west','crownEast'],
 // Two sloped mezzanines above a sunken auditorium. The returns follow the walls.
 [1570,1370,482,55,'west','reelW'],[2560,1370,880,58,'east','reelE'],
 [1310,1670,448,320,'floor','archive'],[1960,1670,772,320,'floor','screen'],
 [2940,1670,500,320,'floor','booth']
]
const machines=[
 // One bank shot raises a ledge. The lens splits depending on which side is struck.
 {key:'liftStar',path:[[2205,160],[1980,-94],[1690,12]],deck:[1810,22,277,26,'bridge','lens']},
 {key:'westStar',path:[[1720,-250],[1510,-498],[1080,-366],[915,-485]],deck:[922,-484,302,26,'bridge','crownWest']},
 {key:'eastStar',path:[[1720,-250],[2130,-126],[2370,-312]],deck:[1936,-286,318,26,'bridge','crownEast']},
 {key:'film',path:[[1996,1302],[2194,1130],[2450,1280],[2630,1168]],deck:[2052,1370,508,26,'bridge','film']},
 {key:'vault',path:[[2326,1598],[1932,1454],[1540,1564]]},
 {key:'matinee',path:[[2326,1598],[2668,1440],[3100,1564]]}
]
// Downstairs is a loop. Return staircases fit the starting jump, including on an old save.
const studio=[
 // The editing floor is one continuous canopy. Its right edge opens over the film store.
 [1310,2380,948,50,'west','red'],[2420,2540,730,56,'east','projector'],
 [1310,3090,527,325,'floor','darkroom'],[2030,3090,390,335,'floor','negative'],
 [3150,2676,420,520,'floor','boarding'],[4880,2676,480,512,'floor','arrival'],
 [3960,2534,346,48,'west','catwalk'],
 [3970,2250,260,48,'west','balcony2'],[4650,2250,300,48,'east','balcony2']
]
const cameraDeck=s=>s?.printed?[[s.carX??3570,2676,318,96,'car','train']]:[]
const flashRail=[4250,2250,376,22,'bridge','balcony2']
const boothPaths=()=>studio.concat(cameraDeck(s),p?.timerBridge>t?[flashRail]:[])
const cellars=[
 ['hatch','底片井',1310,1770,2000,'opera'],['shaft','送風井',2940,3440,2020,'submerged'],
 ['red','紅燈暗房',1280,1870,2380,'opera'],['cutting','剪接台',1860,2280,2540,'opera'],
 ['darkroom','底片架',1270,1840,3090,'opera'],['negative','顯影槽',2040,3130,3020,'submerged'],
 ['projector','首映廳',2430,3160,2520,'midnight'],['boarding','銀幕西台',3160,3610,2680,'midnight'],
 ['train','逐格列車',3610,4870,2700,'atrium'],['arrival','東站升降井',4870,5390,2670,'atrium'],
 ['catwalk','放映天橋',3670,4070,2350,'submerged'],['balcony2','特等包廂',4090,4820,2220,'opera']
]
const carLeft=3570,carRight=4562
function sendCar(dir){
 const goal=dir>0?carRight:carLeft
 if(s.carGoal===goal)return
 s.carGoal=goal;snd('bell');ring(s.carX+159,2676,gold,94)
}
function rollCar(dt){
 if(!s.printed)return
 const x=s.carX??carLeft,goal=s.carGoal??carLeft
 const step=clamp(goal-x,-258*dt,258*dt)
 s.carX=x+step
 if(p.ground?.[4]==='car')p.x+=step
 if(step&&s.carX===goal){snd('land');burst(goal+159,2674,mint,10)}
}
function destination(){
 return !s.double||s.t1&&!s.t2?[3980,950,'沉眠樂池']:!s.t1?[2600,510,'高架票亭']: [5020,514,'鐘擺回廊']
}
function startLift(){
 interrupt();p.elevator={time:0,stop:destination()};p.vx=p.vy=0
 s.express=true;save();snd('bell')
}
function liftRide(dt){
 const l=p.elevator;l.time+=dt
 if(!l.arrived&&l.time>=.51){
   const [x,y]=l.stop
   s.cp=restartPoint(x,y);spawn(x,y);p.dir=x===2600||x===3980&&s.double?-1:1;p.elevator=l;l.arrived=true
   cx=followX();cy=y===950?465:76
   s.room=footRoom();save()
 }
 if(l.time>1.15){p.elevator=null;p.land=.12;p.inv=1;ring(p.x,p.y-33,mint);snd('land')}
}
function alignment(){return Math.sin(t*2.5)}
function filmPress(dt){

 if(p.y<1680)return
 if(p.y>1700&&p.y<1820&&(p.vy<0||p.grip)){
   if(p.x<1758&&!s.vault){s.vault=true;save()}
   if(p.x>2940&&!s.matinee){s.matinee=true;save()}
 }
 if(!s.negative&&abs(p.x-1480)<56&&abs(p.y-3090)<64){
   s.negative=true;p.missingUntil=0;snd('pickup');burst(1480,3010,gold,20);ring(1480,3010,mint,92);save()
 }
 // The spent spool doubles as a spring once the film has been removed.
 if(s.negative&&p.ground?.[5]==='darkroom'&&canHit(1500,3018)){
   p.vy=-2180;p.boost=true;p.vx=0;p.coy=0;p.ground=null;p.charging=false;snd('bubble');ring(1500,3078,mint,96)
 }
 if(!s.printed&&p.y===2540&&canHit(3060,2456)&&p.pulseId!==p.aid){
  p.pulseId=p.aid
  if(s.negative&&!p.beam){
    p.beam=.001;p.mirror=alignment();snd('reflect');burst(3060,2456,mint)
  }
  else if(!s.negative){ring(3060,2456,rose);snd('switch',.5);p.missingUntil=t+3}
 }
 if(p.beam){
   p.beam+=dt
   if(p.beam>=.43&&abs(p.mirror)>.44){
     burst(3288,2330+p.mirror*106,rose,15);snd('switch');p.beam=0
   }else if(p.beam>=1.05){
     s.printed=true;s.carX=s.carGoal=carLeft;p.beam=0
     ring(3729,2676,gold,154);burst(3729,2676,mint,32);snd('unlock');save()
   }
 }
 if(s.printed&&p.ground&&p.y===2676&&p.swing&&p.length-p.swing>=.05&&p.length-p.swing<.23&&p.pulseId!==p.aid){
   if(p.ground[4]==='car'){
     p.pulseId=p.aid
     if(!s.transfer&&canHit(4140,2604,164)){
       // Brake below the catwalk. The contact closes the upstairs circuit.
       s.transfer=true;s.carGoal=3981
       ring(4140,2604,gold,89);burst(4140,2464,mint,18);snd('unlock');save()
     }else sendCar(p.dir)
   }
   else if(canHit(3480,2600)){p.pulseId=p.aid;sendCar(-1)}
   else if(canHit(4970,2600)){p.pulseId=p.aid;sendCar(1)}
   else if(canHit(5160,2600))startLift()
 }
 if(s.printed&&p.ground?.[5]==='catwalk'&&canHit(4140,2464)&&p.pulseId!==p.aid){
   p.pulseId=p.aid
   if(!s.transfer){
     s.carGoal=3981;ring(4140,2604,gold,77);snd('switch');return
   }
   p.timerBridge=t+3.65;s.carGoal=4200;snd('bell');ring(4140,2464,mint)
 }
 if(s.transfer&&!s.spark&&p.ground?.[0]===4650&&abs(p.x-4750)<58){
   s.spark=true;say('安可心燈　·　決戰中抵擋一次致命傷','',2.25);snd('ability');burst(4750,2180,gold,21);ring(4750,2180,white);save()
 }
}
function spool(x,y,r,hot=true){
 c.save();c.translate(x,y);c.rotate(hot?t*.87:0)
 dot(0,0,r+4,'#130f28');dot(0,0,r,hot?'#fbc478':'#887363');dot(0,0,r-3,hot?'#b97342':'#443344')
 for(let i=0;i<6;i++){c.rotate(PI/3);dot(0,r*.56,r*.22,'#221831')}
 dot(0,0,r*.21,hot?mint:gold);c.restore()
}
function mouth(x,y,lift){
 const color=lift?mint:gold
 glow(x,y-21,80,lift?'#6cfff65e':'#ffc2615c')
 for(let j=0;j<4;j++){
  rect(x-56+j*7,y-j*7-8,112-j*14,8,j%2?'#634454':'#e1a05c')
  rect(x-53+j*7,y-j*7-8,106-j*14,2,gold)
 }
 for(let j=-1;j<=1;j++){
  let k=(t*1.2+j*.28+1)%1
  c.globalAlpha=sin(PI*k);line(x+22*j,y-35-k*140,x+28*j,y-60-k*140,color,3)
  gem(x+28*j,y-60-k*140,5,white)
 }
 c.globalAlpha=1
}
function marqueeSign(x,y,label){
 c.save();c.translate(x,y)
 const w=label.length*32+32
 rect(-w/2-3,-21,w+6,40,'#0c1024');rect(-w/2,-18,w,34,'#c38a4e');rect(3-w/2,-15,w-6,28,'#15182d')
 text(label,0,10,30,'#ffdea1')
 c.restore()
}
function missingReel(x,y){
 // The empty spindle never receives a solid, rotating reel.
 const sx=x+36,sy=y-63
 dot(sx,sy,33,'#140f27')
 for(let i=0;i<12;i++)rim(sx,sy,33,gold,3,i*PI/6,i*PI/6+.29)
 dot(sx,sy,10,'#654054');dot(sx,sy,5,gold)
 if(!(p.missingUntil>t))return
 const age=3-(p.missingUntil-t)
 c.save()
 if(age<.94){
  // Only an exposure in the lens, above the gap and without a walkable edge.
  c.save();c.translate(x+82,y);c.globalAlpha=sin(PI*age/.94)*.82
  c.fillStyle='#9bedff44';c.beginPath();c.moveTo(0,-14);c.lineTo(210,-117);c.lineTo(210,-27);c.lineTo(0,14);c.fill()
  c.translate(185,-71)
  rect(-52,-27,106,50,'#1d324c');rect(-56,-30,95,4,mint)
  rect(40,-24,8,10,mint);rect(48,-14,6,25,mint)
  for(let j=0;j<4;j++)rect(-45+23*j,-18,17,20,j===3?white:mint)
  rect(-50,9,102,4,gold);dot(47,11,5,white)
  for(const d of [-30,31]){dot(d,24,10,'#17263e');rim(d,24,7,gold,3)}
  c.restore()
 }
 const k=clamp((age-.55)/2.2,0,1)
 c.globalAlpha=sin(PI*k)
 for(let i=0;i<8;i++){
   const u=clamp(k*1.4-i*.055,0,1)
   gem(x-82-280*u,y+8+163*u*u,8-i*.64,gold)
 }
 c.restore()
}
function studioArt(){
 if(cy<738||cx>5360)return
 c.save()
 if(cy<1790){
  if(!s.vault||p.shutter>t){
   c.save()
   const open=s.vault?1-(p.shutter-t)/.48:0
   const bounce=clamp(((p.recoilUntil||0)-t)/.46,0,1)
   c.translate(-8*bounce*sin(26*bounce),-217*open)
   c.globalAlpha=1-open
   // The small lock guards a visible second shield. The floor underneath opens with it.
   if(!s.vault){icon(8,1540,1458,67);encoreMark(1540,1401)}
   for(let i=-1;i<=1;i+=2){
    line(1540+48*i,1666,1540+48*i,1413,'#27142b',10)
    line(1540+48*i,1666,1540+48*i,1413,'#c48955',3)
    line(1540+48*i,1440,1540-48*i,1534,'#fa9567',3)
   }
   line(1492,1413,1588,1413,gold,4)
   line(1540,1533,1540,1494,gold,3)
   if(bounce>0){
    glow(1540,1540,110,'#ff476969')
    for(const d of [-1,1])line(1540+48*d,1440,1540-48*d,1534,rose,7)
   }
   c.restore()
  }
  if(s.matinee)mouth(3150,1670,true)
  else{
   // The same turbine silhouette before and after rewiring.
   c.globalAlpha=.48;spool(3150,1628,29,false);c.globalAlpha=1
  }
 }
 if(cy<1050){c.restore();return}
 if(!s.negative){
  glow(1480,3015,120,'#ffb5539a');spool(1480,3015,40)
 }else mouth(1500,3090,true)
 if(cy<2690){
  const u=3060,v=2456
  for(const side of [-1,1])line(u+side*13,v+19,u+side*39,v+83,'#d5965c',8)
  rect(u-58,v-34,108,70,'#140f27');rect(u-54,v-30,100,60,'#be8055')
  rect(u-49,v-26,92,52,'#36233d')
  rect(u+45,v-17,37,35,'#d09a5d');rect(u+69,v-23,13,47,gold)
  spool(u-41,v-64,37)
  if(s.negative)spool(u+36,v-63,35)
  else missingReel(u,v)
  gem(u,v,16,s.negative?mint:gold)
  if(s.negative&&!s.printed){
   const d=p.beam?p.mirror:alignment(),y=2330+d*106
   const col=abs(d)<=.44?mint:rose
   line(3288,2215,3288,2445,'#20142c',11)
   line(3288,2283,3288,2377,mint,6)
   for(const Y of [2283,2377]){line(3258,Y,3318,Y,gold,4);gem(3288,Y,6,white)}
   glow(3288,y,48,col+'7c');gem(3288,y,21,col);gem(3288,y,11,'#2a254b')
   line(3142,2456,3288,y,col+'88',3)
   if(p.beam){
    const f=p.beam<=.43?p.beam/.43:(p.beam-.43)/.62
    const x=p.beam<=.43?ease(3142,3288,f):ease(3288,3730,f)
    const b=p.beam<=.43?ease(2456,y,f):ease(y,2676,f)
    glow(x,b,63,'#65fffacc');gem(x,b,16,white)
   }
  }
  if(s.printed){
   for(const a of [3480,4970]){
    rect(a-5,2590,10,86,'#9d6f58');spool(a,2600,25,true)
   }
   const X=s.carX??3570
   // The recessed track stays below the bogies. Its ties have no landing highlight.
   rect(3570,2763,1310,34,'#0b1024')
   for(let u=3570;u<4880;u+=44){
     line(u,2765,u+22,2795,'#48384a',7)
     line(u+22,2795,u+44,2765,'#28304a',7)
     dot(u,2769,3,'#ac8353')
   }
   rect(3570,2762,1310,4,'#88654e')
   rect(3570,2794,1310,4,'#493545')
   rect(X,2676,318,70,'#181b34');rect(X,2676,318,6,'#fff4c4')
   rect(X,2684,318,4,'#d69e5a');rect(X,2735,318,4,'#e3b874')
   for(let i=0;i<9;i++){
    const x=X+11+i*34
    rect(x,2694,24,31,'#754545');rect(x+3,2697,18,24,'#f3ab5c');rect(x+3,2697,18,8,'#fff5ad')
   }
   for(const i of [19,290]){spool(X+i,2747,14);gem(X+i,2708,6,mint)}
   if(s.carGoal===s.carX&&s.carX!==3981){
    const side=s.carX===carRight?-1:1
    for(let i=0;i<4;i++)gem(X+159+side*((t*90+i*24)%130),2664,4,mint)
   }
   if(cx+1280>5030){
     for(const x of [5090,5230]){line(x,2676,x,2462,'#281732',16);line(x,2676,x,2462,'#cfa16a',4)}
     rect(5098,2462,124,214,'#090d20');glow(5160,2586,118,'#d7fdff66')
     marqueeSign(5160,2456,destination()[2])
     // A lift, visually distinct from the film spools that recall a carriage.
     for(let j=0;j<3;j++){
       const h=2632-j*26-(t*28%26)
       line(5136,h,5160,h-18,mint,6);line(5160,h-18,5184,h,mint,6)
     }
   }
    if(!s.spark){
      glow(4750,2175,100,'#ffba6677');icon(2,4750,2175+sin(t*3)*6,63)
      if(!s.transfer)for(const d of [-1,1]){
        line(4750+50*d,2249,4750+50*d,2137,'#ab805c',6)
        line(4750+50*d,2137,4750,2117,gold,4)
        line(4750+26*d,2130,4750+26*d,2249,'#8c6450',4)
        gem(4750,2229,10,gold)
      }
    }
    rect(4136,2464,8,70,'#ad7e62');spool(4140,2464,31,s.transfer)
    line(4140,2534,4140,2604,'#251634',15)
    line(4140,2534,4140,2604,s.transfer?mint:gold,3)
    if(!s.transfer){
     const ready=abs(s.carX+159-4140)<258
     glow(4140,2604,ready?105:60,'#ffad5577')
     dot(4140,2604,33,'#130f28');rim(4140,2604,30,gold,4)
     gem(4140,2604,20,ready?white:gold);gem(4140,2604,10,'#af4429')
     if(ready)rim(4140,2604,42+sin(t*7)*5,'#ffd47b',3)
    }else{
     for(let j=0;j<3;j++)gem(4140,2597-(t*83+j*33)%100,5,mint)
    }
    const left=clamp((p.timerBridge-t)/3.65,0,1)
    if(left>0){rim(4140,2464,42,mint,5,-PI/2,TAU*left-PI/2);rect(4250,2250,376*left,5,gold)}
    else for(let i=0;i<7;i++)gem(4312+i*44,2250,3,'#b38f65')
  }
 }
 c.restore()
}
const tilesForTrip=()=>tiers.concat(machines.filter(m=>s[m.key]&&m.deck).map(m=>m.deck))
function rotorBall(m,time){
 const path=m.path,at=clamp(time/.31,0,path.length-1),i=min(path.length-2,Math.floor(at)),f=at-i
 const [x,y]=path[i],[u,v]=path[i+1]
 return [x+(u-x)*f,y+(v-y)*f]
}
const returnRate=.65,returnExpiry=-.18
function returningContact(m,time){
 return time>=returnExpiry&&inBatReach(...rotorBall(m,time),166)
}
// Use the first effective sample of a fresh swing, including the step that starts it.
const swingLead=7/120
function readyToHit(){
 return !p.stun&&!p.roll&&!p.grip&&!p.aim&&!p.knockdown&&(!p.swing||p.swing<.065||p.bounce)
}
function bankCue(m,f){
 return m.key==='vault'&&f?.back&&readyToHit()&&returningContact(m,f.t-returnRate*swingLead)
}
function strikeRoute(dt){
 let f=p.bank
 if(!f&&p.swing&&p.banked!==p.aid){
  for(const m of machines){
   const [x,y]=m.path[0]
   if(s[m.key]||!canHit(x,y,148))continue
   if(!bankFaces(m))continue
   p.banked=p.aid;p.bank=f={key:m.key,t:0,power:p.heavy};if(m.key!=='vault')p.charging=false
   snd('reflect');burst(x,y,gold,13);ring(x,y,mint,65);break
  }
 }
 if(!f)return
 const m=machines.find(q=>q.key===f.key)
 // A normal shot bounces back off the double lock. A charged follow-through
 // or a fresh swing at the returning ball can break it on the next pass.
 if(f.key==='vault'){
   if(!f.back&&p.heavy&&p.swing&&p.banked!==p.aid&&f.t>=.38&&abs(p.x-2326)<155&&abs(p.y-1670)<70)f.power=true
   if(f.back){
     f.t-=dt*returnRate
     const [u,v]=rotorBall(m,f.t)
     if(p.banked!==p.aid&&activeSwing()&&returningContact(m,f.t)){
       p.banked=p.aid;f.t=max(0,f.t);f.back=false;f.power=true;p.charging=false
       burst(u,v,gold,16);ring(u,v,mint,75);snd('reflect')
     }else if(f.t<returnExpiry){p.bank=null;snd('switch',.35)}
     return
   }
 }
 const prev=Math.floor(f.t/.31)
 f.t+=dt
 for(let i=prev+1;i<=Math.floor(f.t/.31)&&i<m.path.length;i++){
   const [x,y]=m.path[i],end=i===m.path.length-1
   if(end&&f.key==='vault'&&!f.power){
    p.recoilUntil=t+.46;f.back=true;f.t=.62;ring(x,y,rose,82);burst(x,y,rose,12);snd('reflect');break
   }
   snd(end?'unlock':'bell',end?.82:.56);burst(x,y,end?gold:mint,end?25:9);ring(x,y,white,end?106:52)
   if(end){
    s[m.key]=true;p.bank=null
    if(m.key==='vault')p.shutter=t+.48
    if(m.deck){
     const [a,b,w]=m.deck
     for(let j=0;j<w;j+=32)burst(a+j,b,mint,3,85)
    }
    p.lookBank={key:m.key,until:t+.65};save();break
   }
 }
}
// Recessed undercrofts frame the shafts. Brass supports stop short of walkable lips.
function drawVaults(){
 if(cx>3510)return
 c.save()
 if(cy>290){
  // Solid backs of the old viaducts terminate at the velvet proscenium.
  for(const [x,y,w] of [[1164,1232,406],[1990,1064,800],[3440,1092,160]]){
   fade(x,y,w,-132,'#0e0c20')
   for(let j=0;j<3;j++)rect(x,y-j*5,w,3,['#3e2331','#9f714b','#644347'][j])
   const n=Math.ceil(w/143)
   for(let i=0;i<n;i++){
    const a=x+w*i/n,b=x+w*(i+1)/n
    c.beginPath();c.moveTo(a,y-29);c.quadraticCurveTo((a+b)/2,y+34,b,y-29)
    c.lineWidth=9;c.strokeStyle='#431837';c.stroke()
    c.lineWidth=2;c.strokeStyle='#be8c55';c.stroke()
    line(a,y-26,a,y+9,'#cf9a60',2);gem(a,y+11,5,gold)
   }
  }
  for(const [x,y,w] of [[1270,1370,40],[3440,1090,60],[1280,1232,290]]){
   rect(x,y,w,Math.max(98,x===1280?138:710),'#0c0e22')
   for(let i=0;i<3;i++)rect(x+7+i*7,y,3,x===1280?138:710,'#503746')
  }
 }
 c.restore()
}
function bankFaces(m){
 const [x]=m.path[0]
 return p.dir===sign(m.path[1][0]-x)||!machines.some(q=>q!==m&&q.path[0][0]===x)
}
function nearSocket(m){
 const [x,y]=m.path[0]
 return p.bank?.key===m.key||inBatReach(x,y,148)&&bankFaces(m)
}
function routeArt(){
 for(const m of machines){
  const [x,y]=m.path[0],last=m.path.length-1,[u,v]=m.path[last]
  if(max(x,u)<cx-150||min(x,u)>cx+1440||max(y,v)<cy-330||min(y,v)>cy+980)continue
  const on=s[m.key],f=p.bank?.key===m.key?p.bank:null
  c.save()
  // Embossed bank plates and sockets share the same diamond insert.
  for(let i=1;i<m.path.length;i++){
   const [a,b]=m.path[i]
   if(on&&(i<last||m.key==='vault'||m.key==='matinee'))continue
   c.save();c.translate(a,b)
   c.globalAlpha=on?.32:1
   if(i===last){
    const col=on?mint:'#c78454'
    glow(0,0,61,on?'#6cffe537':'#ffbb5640')
    dot(0,0,34,'#140f25');rim(0,0,31,'#a06842',5);rim(0,0,27,'#ffe2a1',2)
    for(let k=0;k<8;k++){c.rotate(PI/4);gem(0,30,k%2?3:5,col)}
    gem(0,0,17,col);gem(0,0,12,'#252042')
    if(on)gem(0,0,8,white)
    else{
      dot(0,0,19,'#080e20')
      rim(0,0,19,nearSocket(m)?mint:'#7ba4bc',3)
      if(nearSocket(m))gem(0,0,6,mint)
    }
    if(m.key==='vault'&&!on){rim(0,0,39,rose,4);gem(0,0,8,rose)}
   }else{
    // Two facets point along the arriving and departing rays, never a flat tread.
    const bright=f&&abs(f.t-.31*i)<.11
    glow(0,0,bright?85:44,bright?'#ffeca8bb':'#41ffe338')
    for(const [l,r] of [m.path[i-1],m.path[i+1]]){
      const angle=Math.atan2(r-b,l-a)
      line(0,0,32*cos(angle),32*sin(angle),bright?white:mint,4)
    }
    c.scale(.76,1)
    gem(0,0,24,'#09102a');gem(0,0,20,bright?white:gold);gem(0,0,16,'#15405e')
    gem(0,0,11,bright?gold:mint);gem(-2,-4,5,white)
   }
   c.restore()
  }
  if(!on&&!f){
   const [a,b]=m.path[1]
   const near=nearSocket(m)
   for(let i=0;i<(near?16:4);i++){
    const k=(t*.44+i*.07)%1
    const [u,v]=rotorBall(m,.31*k*(near?last:1))
    c.globalAlpha=.76*sin(k*PI);gem(u,v,near?4:3,p.charging?gold:mint)
   }
   c.globalAlpha=1
  }
  if(f){
   for(let i=8;i>=0;i--){
     const [a,b]=rotorBall(m,max(0,f.t+(f.back?1:-1)*i*.013))
     c.globalAlpha=1-i*.104
     if(i)dot(a,b,16-i,f.back?mint:f.power?gold:mint)
     else {
       glow(a,b,66,f.power?'#ffd048bc':'#85fffea8');icon(4,a,b,46)
       if(f.power)rim(a,b,28,gold,4)
       if(f.back)rim(a,b,27,mint,3,-PI*.75,PI*.75)
     }
   }
  }
  c.restore()
 }
 for(let i=0;i<machines.length;i++){
  const [x,y]=machines[i].path[0]
  if(x<cx-80||x>cx+1360||y<cy-100||y>cy+780||machines.slice(0,i).some(m=>m.path[0][0]===x))continue
  const group=machines.filter(m=>m.path[0][0]===x)
  const live=group.some(m=>!s[m.key])&&!group.some(m=>p.bank?.key===m.key)
  rect(x-9,y+31,18,39,'#231931');rect(x-5,y+30,4,40,'#a97049')
  for(let j=0;j<3;j++){
   const w=20+j*5
   rect(x-w,y+24+j*6,2*w,6,j===1?'#704238':'#f3c884')
   rect(x-w,y+63+j*2,2*w,2,j===1?'#704238':'#f3c884')
  }
  if(live){
    glow(x,y,71,'#ffbe6787')
    dot(x,y,31,'#261932');rim(x,y,30,gold,4)
    icon(4,x,y,52)
  }else{
    dot(x,y,24,'#100e24');rim(x,y,22,'#504456',5)
    if(group.every(m=>s[m.key]))gem(x,y,8,mint)
  }
 }
}
// B10. Two independent detours share the ticket hall, never a ticket condition.
// Keep station and tram references stable for the moving-floor collision pass.
const spires=[
 [5810,-24,342,80,'spire','eaves'],
 [5150,-258,520,80,'spire','funicular'],
 [6740,-530,502,80,'spire','eastChime'],
 [6360,-812,342,80,'spire','copper'],
 [5700,-1060,472,80,'spire','aria'],
 [6900,724,360,320,'spire','echo']
]
const carRoof=[5670,-258,266,94,'spire','wire']
const chimes=[[6260,256],[7000,-530]]
const notes=[[5880,-24],[5210,-258],[7190,-530],[6670,-812],[6940,724],[5440,932],[2004,1370],[3690,950]]
const homeCar=()=>{carRoof[0]=5670;carRoof[1]=-258}
function moveCabin(dt){
 const occupied=p.ground===carRoof
 if(!occupied&&p.y>64){homeCar();p.trip=0;return}
 let dest=p.trip||0
 // Empty cars answer a call from either station, even after a missed jump.
 if(!occupied&&p.ground===spires[1])dest=p.trip=0
 if(!occupied&&p.ground===spires[2])dest=p.trip=1
 const x=carRoof[0],y=carRoof[1]
 carRoof[0]+=clamp(5670+804*dest-x,-285*dt,285*dt)
 carRoof[1]=-258-(carRoof[0]-5670)*272/804
 if(occupied){p.x+=carRoof[0]-x;p.y+=carRoof[1]-y}
}
function noteInReach(x,y){
 return x>=p.x-12&&inBatReach(x,y,126,1)
}
function canReturnNote(q){
 return !!q?.age&&!q.back&&noteInReach(q.x,q.y)&&q.swing!==p.aid
}
function noteSpeed(q){return q.hits?545:385}
// Previous swing id blocks duplicate scoring, never the invitation to start a new swing.
function noteCue(q){
 if(!q?.age||q.back||!readyToHit())return false
 const x=q.x-noteSpeed(q)*swingLead
 return noteInReach(x,surface(spires[5],x)-76)
}
function drawReturnCue(){
 if(s.arena)return
 const f=p.bank,q=p.rehearsal
 if(f?.back){
   const m=machines.find(v=>v.key===f.key)
   if(bankCue(m,f)){
     const [x,y]=rotorBall(m,f.t)
     plate(x,y,27,true,-p.dir)
   }
 }
 if(q?.age){
   const col=q.back?gold:mint
   glow(q.x,q.y,53,col+'99');line(q.x,q.y,q.x+(q.back?-38:38),q.y,col,4)
   gem(q.x,q.y,19,'#10132b');gem(q.x,q.y,15,col);gem(q.x,q.y,7,white)
   if(noteCue(q))plate(q.x,q.y,17,true,-1,-72)
 }
}
function practice(dt){
 if(s.chorus||p.x<6900||p.x>7168||p.y<600||p.y>950){
   p.rehearsal=p.missedNote=null;return
 }
 const q=p.rehearsal??={wait:.85,hits:0,age:0,back:false}
 if(q.wait>0){q.wait=max(0,q.wait-dt);return}
 if(!q.age)snd('switch',.48)
 q.age+=dt
 q.x=(q.x??7206)+(q.back?830:-noteSpeed(q))*dt
 q.y=surface(spires[5],q.x)-76
 if(canReturnNote(q)&&p.dir>0&&activeSwing()){
   q.swing=p.aid;q.back=true;p.charging=false;ring(q.x,q.y,gold,66);snd('reflect')
 }
 if(q.back&&q.x>=7206){
   q.hits++;ring(7206,760,mint,86);snd('bell')
   if(q.hits===2){
     s.chorus=true;p.rehearsal=p.missedNote=null;burst(7206,760,gold,24)
     say('安可和聲','第二幕有架勢累積時，回擊可清空一次。',2.8);save();return
   }
   Object.assign(q,{wait:.54,age:0,x:7206,back:false})
 }else if(!q.back&&q.x<max(6660,p.x-34)){
   p.missedNote={index:q.hits,until:t+.55};p.rehearsal=null;snd('switch',.25)
 }
}
function overture(dt){
 practice(dt)
 for(const [i,[x,y]] of notes.entries()){
   if(!s['note'+i]&&p.hp<s.max&&abs(p.x-x)<41&&abs(p.y-y)<63){
     s['note'+i]=true;p.hp++;ring(x,y-52,rose,62);snd('pickup');save()
   }
 }
 if(p.x<5050||p.y>396)return
 for(const [i,[x,y]] of chimes.entries()){
   if(!s.double||!canHit(x,y-74,134)||p.ground!==(i?spires[2]:upper.find(o=>o[4]==='belfry')))continue
   p.vy=-1250;p.castTime=.84;p.flightX=p.vx=((i?6530:5980)-p.x)/.88;p.ground=null;p.coy=0;p.boost=true;p.air=1
   p.charging=false;p.queue=p.swing=0;p.rep=.35
   s[i?'chimeEast':'chime']=true;ring(x,y-74,mint,164);burst(x,y-78,gold,24);snd('bell');save();return
 }
 if(p.ground===carRoof&&canHit(carRoof[0]+133,carRoof[1]-70,150)&&p.carHit!==p.aid){
   const u=carRoof[0]
   if(u===5670||u===6474){
     s.chime=true;p.trip=Number(u===5670);p.carHit=p.aid;p.charging=false
     ring(u+133,carRoof[1]-70,gold,85);snd('switch')
   }
 }
 if(!s.aria&&p.ground===spires[4]&&abs(p.x-5830)<57){
   s.aria=true;snd('ability');burst(5830,-1120,gold,32);ring(5830,-1120,mint,158)
   say('雲端序曲','第二幕開場，右上方的炮台會停機。',3);save()
 }
}
function playChorus(){
 if(!p.chorusReady)return
 const e=activeBoss()
 p.chorusReady=false;ring(p.x,p.y-64,gold,124);burst(p.x,p.y-68,mint,20);snd('bell')
 if(s.arena&&e&&!e.done&&e.state!=='broken')pressure(e,12)
 addFloat(p.x,p.y-118,'管風琴共鳴!',gold)
}
const platforms=()=>[...spires,carRoof,...tiles,...tilesForTrip().map(o=>o[1]===1670&&(o[5]==='archive'&&s.vault||o[5]==='booth'&&s.matinee)?[o[0],o[1],o[2],22,'bridge',o[5]]:o),...boothPaths(),...(s.bell?[crossing]:[]),...(s.double?[returnShelf,organKeys]:[]),...railTiles.filter((o,i)=>railOn(i))]
// Cut through one station. Heights are shared by movement, scenery and the survey map.
// A flight of shallow steps can be walked in either direction without a jump input.
const grades={
 0:[[0,279],[106,279],[212,416],[404,550],[624,550],[800,506],[1020,506]],
 1164:[[1164,550],[1250,510]],
 1990:[[1990,510],[2050,510],[2154,538],[2364,538],[2464,510]],
 2170:[[2170,246],[2250,230],[2390,230],[2480,246]],
 1670:[[1670,654],[1710,654],[1860,792],[1990,792]],
 2890:[[2890,654],[2935,654],[3055,798]],
 3055:[[3055,798],[3220,798],[3400,910],[3440,910]],
 4230:[[4230,478],[4490,478],[4740,514],[4860,514]],
 5370:[[5370,932],[5790,932],[5840,916]],
 6100:[[6100,256],[6448,256],[6654,382],[6752,382]],
 6660:[[6660,780],[6752,724],[6900,724]]
}
// Cross-sections of the buildings, in local coordinates. Leave level spaces
// for mechanisms, respawn points and the landings at either end of a stair.
const contours={
 '724:6900':[[0,0],[60,0],[156,112],[360,112]],
 '-24:5810':[[0,0],[194,0],[286,32],[342,32]],
 '-258:5150':[[0,0],[152,0],[244,26],[344,26],[420,0],[520,0]],
 '-530:6740':[[0,0],[346,0],[412,0],[502,0]],
 '-812:6360':[[0,16],[92,0],[342,0]],
 '-1060:5700':[[0,24],[72,0],[276,0],[404,24],[472,24]],
 '28:650':[[0,40],[96,0],[218,0],[280,-26],[430,-170]],
 '-166:1080':[[0,24],[82,0],[196,0],[252,-18]],
 '-178:1510':[[0,28],[116,0],[320,0],[438,30]],
 '-426:1220':[[0,-18],[80,0],[159,0],[258,32]],
 '-424:2250':[[0,38],[84,0],[222,0],[336,-30]],
 '-564:636':[[0,19],[95,0],[248,0],[296,18]],
 '-598:2710':[[0,44],[110,0],[335,0],[358,7]],
 '1370:1570':[[0,-56],[106,-56],[241,0],[482,0]],
 '1370:2560':[[0,0],[288,0],[459,-72],[578,-72],[768,0],[880,0]],
 '1670:1960':[[0,-71],[109,-71],[223,0],[515,0],[627,-71],[772,-71]],
 '2380:1310':[[0,-348],[118,-348],[258,-232],[295,-232],[464,0],[534,0],[718,120],[830,120],[948,153]],
 '2540:2420':[[0,22],[78,22],[212,-29],[295,-29],[376,0],[730,0]],
 '3090:2030':[[0,0],[95,0],[141,-18],[201,-80],[269,-143],[318,-166],[390,-166]],
 '3090:1310':[[0,-59],[71,-24],[114,0],[332,0],[393,-21],[460,-21],[527,0]],
 '2250:3970':[[0,40],[75,40],[167,0],[260,0]]
}
function surface(o,x){
 if(o[5]){
   const knots=contours[o[1]+':'+o[0]]
   if(!knots)return o[1]
   for(let i=1;i<knots.length;i++){
     const [a,b]=knots[i-1],[u,v]=knots[i]
     if(x<=o[0]+u)return o[1]+b+(v-b)*clamp((x-o[0]-a)/(u-a),0,1)
   }
   return o[1]+knots.at(-1)[1]
 }
 if(o[4]==='spikes')return o[1]
 if(o[4]==='organ'&&p?.lift)return o[1]+(950-o[1])*Math.pow(p.lift/.94,2)
 const stops=grades[o[0]]
 if(!stops||o[4]==='west'||o[4]==='bridge'||o[4]==='spikes')return o[1]
 for(let i=1;i<stops.length;i++){
   const [a,b]=stops[i-1],[u,v]=stops[i]
   if(x<=u)return b+(v-b)*clamp((x-a)/(u-a),0,1)
 }
 return stops[stops.length-1][1]
}
// Only major junctions provide a restart. Collected items and switches still save immediately.
const anchors=[[429,550],[3980,950],[5100,514],[7490,514],[2240,1670],[3390,2676]]
function restartPoint(x,y){
 if(y>2000&&x>=3150)return anchors[5]
 if(y>1180)return anchors[4]
 if(x>=7350)return anchors[3]
 if(x>=4860)return anchors[2]
 if(x>=3600||s.double&&x>=2324)return anchors[1]
 return anchors[0]
}
const stuff=[['nova',768,-564,'天幕心燈'],['reel',1540,1670,'返場發條'],['zenith',2930,-598,'晨星發條'],['heart',75,279,'不熄的心燈'],['shield',1892,792,'備用發條'],['t2',3710,568,'下半張車票'],['double',4530,950,'夢泡羽翼'],['t1',2324,230,'上半張車票'],['encore',6776,724,'返場心燈'],['crown',3835,118,'穹頂心燈']]
const wing=stuff.find(o=>o[0]==='double'),lowPass=stuff.find(o=>o[0]==='t2')
const bell=[1500,428],orbs=[[2670,433],[3815,379]]
const docks=[[3355,432],[4316,400]],reflector=[3835,195]
const organ=[4530,866]
const itemArt={nova:2,reel:8,zenith:8,crown:2,heart:2,encore:2,shield:8,t2:1,t1:1,double:3}
let muted=false,quiet=false
try{muted=localStorage.getItem(mutekey)==='1'}catch{}
function audio(){Sound.start();Sound.mute(muted)}
const snd=(name,k=1,rate=1)=>Sound.play(name,k,rate)
function addShake(v){shake=max(shake,v)}
function addFloat(x,y,txt,col=gold){floats.push({x,y,txt,col,life:.72,maxLife:.72})}
function addSlashArc(r,col,heavy,delay=0){
 slashArcs.push({ofsX:p.dir*24,ofsY:p.ground?-62:-74,dir:p.dir,r,col,t:-delay,dur:heavy?.20:.15,heavy,flip:p.chain===2&&!heavy})
}
function spawnGhost(col='#5deeff'){
 if(!Actor.snapshot)return
 const snap=Actor.snapshot(p,t)
 if(snap)ghosts.push({...snap,col,life:T.GHOST_LIFE,maxLife:T.GHOST_LIFE})
}
function zone(){return s.win?'win':s.arena?'boss':p.y>610?'pit':'city'}
function activeBoss(){return units[0]}
function spawn(x,y){
 shots=[];cut=answer=stop=arrival=shake=0;ghosts=[];floats=[];slashArcs=[]
 p={x,y,shove:0,poise:0,deflect:0,defend:false,brace:0,seal:0,repeat:0,weak:0,eject:0,lift:0,gun:1.12,miss:false,watch:0,erect:0,bulb:[0,0,0],bolt:null,aim:null,castTime:0,railTrail:0,vx:0,vy:0,recoil:0,dir:1,hp:s.max,ground:platforms().find(o=>y===surface(o,x)&&x>=o[0]&&x<=o[0]+o[2])||null,air:0,inv:.6,cd:0,roll:0,rollBuf:0,rollDodged:false,hurtRoll:0,swing:0,length:.40,atk:T.ATTACKS.atk1,atkKey:'atk1',bounce:0,charge:0,charging:false,chargePose:false,stun:0,queue:0,coy:0,hang:0,stride:0,chain:0,clash:0,clashCancel:false,clashStreak:0,lastSwingT:9,lastSwingVs:-1,swingFresh:true,buf:0,aid:0,rep:0,boost:false,wasY:y,heavy:false,poseT:0,land:0,guard:s.shield,orbs:[0,0,0],run:0,fall:0,link:0,turn:0,mid:0,flip:0,jumpHeld:false,ghostCd:0,orbTime:0}
 cx=clamp(x-485,0,W-1280);cy=clamp(y-481,-1070,2700);answer=cut=stop=flash=0;particles=[];fx=[];down={};edge={};held=0
}
function setup(data={}){
 homeCar()
 s=Object.assign({rail:false,encore:false,chart:{},seen:{},double:false,resonate:false,heart:false,shield:false,t1:false,t2:false,open:false,bell:false,organ:false,crown:false,max:3,win:false,cp:[429,550],dead:0,time:0,hint:{},clashes:0,parries:0},data)
 // Retired restart locations migrate to junctions without resetting discoveries.
 if((s.layout??0)<2&&s.cp[0]===5690){s.cp=[7490,514];s.rail=true}
 // Save migration: a completed old lesson counts as a tuned organ. Retain both ticket halves.
 s.organ=!!(s.organ||s.double||s.taught)
 delete s.taught;delete s.lesson
 if((s.layout??0)<3&&([1280,2600,3152,5520,7070,1810,2110,1480,4110,2324,4530,4397,3710,2270,1590,3988].includes(s.cp[0])||s.cp[0]===5100&&s.cp[1]===2676))s.cp=restartPoint(...s.cp)
 if(s.spark)s.transfer=true
 s.layout=3
 units=[makeUnit('boss',W-390,514,W-1200,W-80,38)]
 units[0].id=0;units[0].done=s.win;units[0].aid=-1;units[0].left=0;units[0].warn=false
 s.arena=false;spawn(...s.cp);show=0
}
function read(){try{return JSON.parse(localStorage.getItem(saveKey)||'null')}catch{return null}}
function save(){if(!debug.hidden||s.win)return;try{localStorage.setItem(saveKey,JSON.stringify({...s,arena:false}))}catch{}}
function say(a,b='',n=3){toast=a;sub=b;show=n}
function once(k,a,b,d){if(!s.hint[k]){s.hint[k]=1;say(a,b,d)}}
// Only the current, continuous encounter can keep a label on screen.
// Its lifetime belongs to the actor. Knowledge belongs to this save.
function learned(id){
 if(p.guide?.id===id)p.guide=null
 const key='control_'+id
 if(s.hint[key])return
 s.hint[key]=1;save()
}
function guide(id,duration=2.65){
 if(quiet||mode!=='play'||p.guide?.visible)return false
 if(p.guide?.id!==id){
   if(s.hint['control_'+id])return false
   learned(id)
   p.guide={id,until:clock+duration}
 }
 if(clock>=p.guide.until)return false
 p.guide.visible=true
 return true
}
function key(k){if(!ready||!k)return;audio();if(k=='tool'){toggle();return}if(k==='quiet'){quiet=!quiet;$('#quiet').checked=quiet;return}if(k=='full'){try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})}catch{}return}
if(k=='sound'){muted=!muted;Sound.mute(muted);try{localStorage.setItem(mutekey,muted?'1':'0')}catch{};return}
if(mode=='win'&&arrival<3.3)return;if(mode=='start'||mode=='win'){if(!['jump','enter','hit','retry','use'].includes(k))return;let r=read();if(mode=='win'||k=='retry'||!r)setup();else setup(r);mode='play';save();snd('save');return}
if(mode==='dead'||mode==='win'||p?.knockdown&&!['pause','enter'].includes(k))return
if(mode==='map'){
 if(['map','pause','roll','enter'].includes(k)){mode='play';down={};edge={}}
 else if(k==='jump')centerMap()
 else if(k==='target')centerMap(max(1.7,viewMap.z),true)
 else if(k==='zin'||k==='zout')zoomMap(k==='zin'?1.14:1/1.14)
 return
}
if(k==='pause'||k==='map'){
 p.guide=null
 if(mode==='play'&&k==='map'){mode='map';centerMap(1)}
 else mode=mode==='play'?'paused':'play'
 if(p.aim)p.aim.rearm=true;if(p.grip)p.grip.rearm=true
 down={};edge={};p.charging=false;p.buf=0;p.queue=0;return
}
if(mode=='paused'&&(k=='enter'||k=='jump')){mode='play';return}
if(k=='retry'){if(mode==='paused'||mode==='play')respawn(false);return}
if(mode!='play')return;edge[k]=true}
window.addEventListener('keydown',e=>{let k=keys[e.code];if(!k||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();if(!e.repeat&&!down[k]){pad=false;key(k);down[k]=true}});
window.addEventListener('keyup',e=>{delete down[keys[e.code]]});
cv.onpointerdown=()=>{if(mode!=='map')key('enter')};
window.onblur=()=>{down={};edge={};p.charging=false;if(p.aim)p.aim.rearm=true;if(p.grip)p.grip.rearm=true;if(mode=='play')mode='paused';Sound.scene(zone(),false)};
function poll(){let g;try{g=navigator.getGamepads?.()}catch{};g=g&&Array.from(g).find(Boolean);let v={};if(g){let b=i=>g.buttons[i]?.pressed;v={left:g.axes[0]<-.3||b(14),right:g.axes[0]>.3||b(15),down:g.axes[1]>.55||b(13),jump:b(0),hit:b(2)||b(6)&&!b(7)&&mode==='play',roll:b(1)||b(5),use:b(4),up:g.axes[1]<-.4||b(12),target:b(3),zin:mode==='map'&&b(7),zout:mode==='map'&&b(6),pause:b(9),map:b(8),retry:mode!=='map'&&b(6)&&b(7)};for(let k in v)if(v[k]&&!lastpad[k]){pad=true;key(k)}}lastpad=v}
const on=k=>!!(down[k]||lastpad[k]),btn=(a,b)=>pad?b:a;
function burst(x,y,col,n=14,v=260){for(let i=0;i<n;i++){let a=Math.random()*TAU,k=v*(.2+Math.random());particles.push({x,y,col,vx:cos(a)*k,vy:sin(a)*k-50,life:.27+Math.random()*.32})}}
function ring(x,y,col,size=92){fx.push({x,y,col,size,life:.32})}
function respawn(death=true){
 if(death)s.dead++
 setup({...s});mode='play';save()
}
function interrupt(){p.shove=0;p.defend=false;p.deflect=p.eject=0;p.ride=null;p.grip=null;p.charging=false;p.chargePose=false;p.charge=p.swing=p.bounce=p.roll=p.rollBuf=p.buf=p.queue=p.clash=p.link=p.orbTime=p.recoil=p.hurtRoll=0;p.clashCancel=false;p.boost=false;p.aim=null;p.castTime=0}
function hurt(dir,fall=false){
 if(p.knockdown||p.inv>0&&!fall)return
 if(!fall&&p.guard){p.guard=!!p.spare;p.spare=false;p.inv=s.arena?.62:1;if(s.arena){interrupt();p.stun=.17;p.hurtRoll=.17;p.vx=dir*250;addShake(6)}ring(p.x,p.y-55,gold);snd('switch');return}
 if(!$('#imm').checked)p.hp--
 interrupt();p.inv=s.arena?T.HURT_INVULN_ARENA:T.HURT_INVULN;p.stun=T.HURT_TIME;p.hurtRoll=fall?0:T.HURT_TIME;p.vx=dir*330;p.vy=min(p.vy,0);p.clashStreak=0;flash=.24;flashType=1;burst(p.x,p.y-52,rose,18,260);addShake(10)
 if(!fall)stop=.085
 if(s.arena&&s.spark&&!p.savedOnce&&p.hp<=0){p.hp=1;p.savedOnce=true;ring(p.x,p.y-55,gold,169);snd('ability');addFloat(p.x,p.y-125,'安可心燈護體!',gold)}
 if(fall){
   p.knockdown={age:0,dir:p.dir};p.vx=p.vy=0;p.inv=0
   edge={};snd(p.hp<=0?'death':'hurt');return
 }
 if(p.hp<=0){freeze=.62;mode='dead';snd('death');return}
 addFloat(p.x,p.y-115,'-1 血格 (Shift 受身)',rose)
 snd('hurt')
}
// Freeze the world on contact. The fade hides the camera cut to the checkpoint.
function trapTick(dt){
 const k=p.knockdown
 k.age+=dt;edge={};flash=max(0,flash-dt)
 if(k.age<.82)return
 const {hp,guard}=p
 if(hp<=0)respawn()
 else {spawn(...s.cp);p.hp=hp;p.guard=guard}
 p.wake=.19;p.justReturned=true
}
function drawKnockdown(){
 const {age,dir}=p.knockdown
 const u=clamp((age-.075)/.34,0,1),down=u*u*(3-2*u)
 const x=p.x-dir*(26*down),y=p.y-10-52*sin(PI*u)-18*down
 c.save()
 c.translate(x,y);c.rotate(-dir*down*1.47)
 if(age<.14)Actor.sprite(c,'pbat',11,0,0,dir)
 else if(u<.63)Actor.sprite(c,'pflight',8,0,0,dir)
 else Actor.sprite(c,'pflight',6,0,0,dir)
 c.restore()
 const impact=(age-.41)/.24
 if(impact>0&&impact<1)for(let i=-4;i<=4;i++){
   gem(x-dir*28+i*19*impact,y+16-28*sin(PI*impact)*abs(sin(i*17)),5*(1-impact),i%2?gold:rose)
 }
 if(age<.3)glow(p.x,p.y-38,110,'#ff385a67')
}
function checkpoint(x,y){
 if(s.cp[0]===x&&p.hp===s.max&&(!s.shield||p.guard))return
 s.cp=[x,y];p.hp=s.max;p.guard=s.shield;ring(x,y-59,mint,58);snd('save');save()
}
function heading(){return objective()[1]}
function available(id){
 return !s[id]&&(id!=='t2'||s.double&&!p.lift&&p.ground===returnShelf)&&(id!=='reel'||s.vault)&&(id!=='double'||s.organ)&&(id!=='t1'||s.double)&&(id!=='crown'||s.resonate)
}
function beginFight(){
 if(s.zenith)ring(p.x,p.y-54,gold,82)
 s.arena=true;p.radio=null;interrupt()
 const e=activeBoss()
 s.cp=[7490,514];p.hp=s.max;p.guard=!!(s.shield||s.zenith);p.spare=!!(s.shield&&s.zenith);p.poise=0;save()
 e.count=0;pose(e,'rest',s.hint.bossIntro?.62:1.45);e.dir=-1
 once('bossIntro','銀狼','「這麼晚才到？行，讓你先出招。」',1.48)
 snd('phase',.65)
}
function tuneOrgan(){
 s.organ=true;p.lift=0;p.charging=false
 ring(...organ,gold,129);burst(...organ,mint,22);snd('bell');save()
}
function takeItem(id,x,y,name){
 s[id]=true;burst(x,y-46,gold,25);ring(x,y-45,mint,102)
 if(id==='double'){
   s.cp=anchors[1];p.air=1;p.hp=s.max
   p.lift=.94;show=0
   say(name,btn('空中再按一次空白鍵','空中再按一次 A')+'。',2.7)
 }else if(id==='t1'){
   s.resonate=true
   say('車票上的星星亮了','',1.7)
 }else if(id==='zenith'){p.guard=true}
 else if(id==='reel'){p.guard=true;p.reelFlash=t+1.55}
 else if(id==='nova'||id==='heart'||id==='encore'||id==='crown'){s.max++;p.hp=s.max}
 else if(id==='shield'){p.guard=true}

 snd(id==='double'||id==='t1'?'ability':'pickup');save()
}
function activeSwing(){
 if(p.swing<=0)return false
 const age=p.length-p.swing,a=p.atk||T.ATTACKS.atk1
 return age>=a.on&&age<=max(a.off,.22)
}
function inBatReach(x,y,r=132,dir=p.dir){
 const dx=(x-p.x)*dir
 return dx>=-35&&dx<=r&&abs(p.y-y-76)<93
}
function canHit(x,y,r=132){return activeSwing()&&inBatReach(x,y,r)}
// Story beats name the destination. Alternate leads exist only while that obstacle still matters.
function objective(){
 if(s.win)return ['末班車已啟程','零點車站',W-450,514]
 if(s.arena||s.open)return ['零點的約戰','在劇院舞台迎戰銀狼',W-440,514]
 if(!s.organ&&!s.signal&&!s.t2&&p.x<=1570&&p.y<=950)return ['停擺的月台','往右走，到東邊的鈴橋打聽末班車的消息',1500,510]
 if(!s.organ)return ['沒有聲音的樂池','找到樂池深處的管風琴',organ[0],950]
 if(!s.double)return ['藏在和弦裡的羽翼','在管風琴前拾起羽翼',wing[1],wing[2]]
 if(!s.t2)return ['升起的琴管','到樂池西側最高的琴管取票',lowPass[1],lowPass[2]]
 if(!s.t1)return ['西邊的高票亭','回到西側長廊，登上票亭取票',2324,230]
 if(s.detour&&!s.rail&&!s.cleared)return s.tunnel?['懸燈之間','穿過檢修道，前往東側出口',6820,724]:['跨過斷軌','下層檢修道也通往對岸的劇院門廳',7070,514]
 if(!s.rail&&!s.cleared)return ['停轉的鐘擺','穿過鐘擺回廊，抵達東側劇院門廳',7070,514]
 return ['趕上末班車','前往東邊零點劇院的驗票口',gates,514]
}
function broadcast(id,who,before,spot,after){
 if(quiet||s.hint[id]||show>.1||p.radio)return
 s.hint[id]=1;p.radio={id,who,before,spot,after,left:3.9};save()
}
function advanceGoal(){
 const prev=s.goal
 if(s.bell||p.x>1570)s.signal=true
 if(p.x>4910&&p.x<5385&&p.y===514&&p.ground&&p.miss&&!p.stun&&!s.rail&&!s.cleared){s.detour=true;s.tunnel=false}
 if(p.x>5370&&p.x<6900&&p.y<1184&&p.y>610&&p.ground){s.tunnel=true;s.detour=true;p.miss=false}
 if(p.ground&&p.x<=5370&&p.y===514)s.tunnel=false
 if(!s.rail&&p.ground)s.cleared=p.ground[4]==='belfry'||p.ground[4]==='spire'&&p.y<300
 if(s.rail||s.cleared||s.tunnel||p.x<4850)p.miss=false
 const goal=objective()
 if(prev!==goal[0]||s.destination!==goal[2]){
  s.goal=goal[0];s.destination=goal[2]
  if(mode==='play')save()
 }
}
function story(dt){
 advanceGoal()
 if(s.time<4&&p.ground&&p.x<950&&s.destination===bell[0]&&!s.hint.departure)
   broadcast('departure','趕往零點劇院','先往右走，到','鈴橋','打聽末班車的消息。')
 const b=p.radio
 if(b){
  b.left-=dt
  if(b.left<=0||s.arena||s.win||show>0||
    b.id==='departure'&&(s.destination!==bell[0]||p.x>=bell[0]-150||quiet)||
    b.id==='alternate'&&(s.rail||s.cleared||s.tunnel||p.bolt||p.gun<=.65||p.y>553||p.x>5500||p.x<4940||p.aim||p.castTime)||
    b.id==='below'&&(p.y>570||s.organ||p.x<1900)||
    b.id==='first'&&(p.x>2740||s.organ))p.radio=null
 }
 if(s.arena||!p.ground||p.aim)return
 if(!s.organ&&p.triedHigh){
   p.triedHigh=false
   if(!s.t2&&p.ground[1]===510&&p.x>2080&&p.x<2640){
     p.shortJumps=(p.shortJumps||0)+1
     if(p.shortJumps>=2)broadcast('below','月台廣播','請拾得半張票的旅客，移步','下層樂池','。')
   }
 }
 if(!s.cleared&&!s.tunnel&&p.x>4910&&p.x<5385&&!s.rail&&p.y===514&&p.miss&&p.missedShots>=2&&!p.stun&&!p.bolt&&!p.castTime&&p.gun>.74)
   broadcast('alternate','月台廣播','鐘擺回廊暫停通行。','下層檢修道','仍有照明。')
}
function drawRadio(){
 const a=p.radio
 if(!a||quiet||mode!=='play'||show>0||s.arena||p.aim||cut)return
 c.save();c.globalAlpha=min(1,a.left*3,(3.9-a.left)*5)
 const above=a.id==='alternate'||a.id==='departure',y=above?56:615
 fade(0,above?0:720,1280,above?145:-189,'#05081aee')
 c.shadowColor='#03051a';c.shadowBlur=8
 text(a.who,640,y,16,'#aed8ec')
 c.font='600 22px "Microsoft JhengHei",sans-serif'
 let x=640-c.measureText(a.before+a.spot+a.after).width/2
 for(const [txt,fg] of [[a.before,white],[a.spot,gold],[a.after,white]]){
  text(txt,x,y+39,22,fg,'left')
  x+=c.measureText(txt).width
 }
 c.restore()
}
// Clockwork crossing. The shutter, shot and bridge share a single horizontal line.
// Raising the bridge does not deny access to the lower gallery.
function openTrack(){
 if(s.rail)return
 s.rail=true;p.erect=.8;p.bolt=null;p.gun=0
 burst(...eye,mint,29);ring(...eye,gold,126);snd('unlock');save()
}
// Green colonies share one contour for rendering and attachment. A curved pipe uses arc length.
const foam=[
 [-1,[[1990,719],[1990,510]]],
 [0,[[3330,724],[3370,679],[3420,651],[3480,637],[3550,634],[3620,644],[3684,666],[3749,670]]],
 [1,[[5370,821],[5370,514]]],
 [-1,[[6900,666],[6900,514]]],
 // Gold handrails on the six fixed walls plus the train's signal tower.
 [1,[[1614,1228],[1614,942]]],[-1,[[3390,1279],[3390,950]]],
 [1,[[2052,1508],[2052,1370]]],[-1,[[2560,1508],[2560,1370]]],
 [1,[[1354,1941],[1354,1670]]],[-1,[[3394,2585],[3394,1670]]],
 [-1,[[2420,2833],[2420,2562]]],[1,[[4020,2443],[4020,2290]]]
].map(([side,knots],id)=>{
 const spans=[]
 let len=0
 for(let i=1;i<knots.length;i++){
   const [x,y]=knots[i-1],[u,v]=knots[i],dx=u-x,dy=v-y,d=Math.hypot(dx,dy)
   spans.push({x,y,dx,dy,d,at:len});len+=d
 }
 return {side,spans,len,id}
})
function onFoam(m,d){
 const s=m.spans.find(a=>d<=a.at+a.d)||m.spans[m.spans.length-1]
 const k=clamp((d-s.at)/s.d,0,1)
 const a=s.x+k*s.dx,b=s.y+k*s.dy
 return {a,b,x:a+43*m.side,y:b+(m.side?91:124)}
}
function gripBlocked(){
 return s.arena||p.roll||p.stun||p.swing||p.aim||p.castTime||p.grip||p.noGrab||p.ride||p.knockdown
}
// A wall's standing lip is 91 units above its highest hanging pose.
function lipGrip(){
 if(!p.ground||gripBlocked())return
 for(const m of foam){
  if(!m.side)continue
  const {a,b}=onFoam(m,m.len)
  if(abs(p.y-b)<=2&&abs(p.x-a)<=48)return {index:m.id,d:m.len,lip:true}
 }
}
function nearestFoam(){
 if(gripBlocked())return
 let best,dist=1e9
 for(const m of foam){
  for(const v of m.spans){
   const start=onFoam(m,v.at)
   const projection=((p.x-start.x)*v.dx+(p.y-start.y)*v.dy)/v.d
   const d=v.at+clamp(projection,0,v.d),pt=onFoam(m,d)
   const delta=Math.hypot(p.x-pt.x,p.y-pt.y)
   if(delta<dist&&delta<(m.side?69:78)){best={index:m.id,d};dist=delta}
  }
 }
 return best
}
function takeGrip(g){
 learned('grip')
 s.hint[foam[g.index].side?'grasp':'ceiling']=1
 interrupt()
 p.ground=null;p.coy=p.vx=p.vy=0;p.queue=0
 p.grip={...g,knows:!!s.hint[foam[g.index].side?'climbed':'crossed'],fromX:p.x,fromY:p.y,age:0,lift:0}
 if(foam[g.index].side)p.dir=-foam[g.index].side
 const q=onFoam(foam[g.index],g.d)
 burst(q.a,q.b,gold,7,93);snd('bubble',.47)
}
function releaseGrip(jump=false,dir=0){
 const m=foam[p.grip.index]
 p.grip=null;p.noGrab=true;p.ground=null;p.coy=p.queue=0
 if(dir||m.side)p.dir=dir||m.side
 p.vx=(dir||m.side)*175;p.vy=jump?-865:62
 if(jump){p.rep=.14;p.mid=.16;snd('jump')}
}
function climb(dt){
 const g=p.grip,m=foam[g.index],side=Number(on('right'))-Number(on('left'))
 if(g.rearm){if(on('use'))g.rearm=false;return}
 if(!g.lift){
   if(edge.jump){releaseGrip(true,side);return}
   if(!on('use')){releaseGrip(false,side);return}
 }
 const n=m.side?Number(on('up'))-Number(on('down')):side
 const old=g.d
 if(!g.lift)g.d=clamp(old+n*219*dt,0,m.len)
 g.age+=dt
 if(n&&g.age>.3&&!g.knows){
   g.knows=true;s.hint[m.side?'climbed':'crossed']=1
   learned(m.side?'climb':'traverse')
 }
 if(!m.side&&n)p.dir=n
 const q=onFoam(m,g.d),f=min(1,g.age/.13),mix=f*f*(3-2*f)
 p.x=g.fromX+(q.x-g.fromX)*mix;p.y=g.fromY+(q.y-g.fromY)*mix
 p.stride+=abs(g.d-old)/156
 if(Math.floor(old/48)!==Math.floor(g.d/48)){
  snd('step',.34);burst(q.a,q.b,gold,3,55)
 }
 if(g.lift||m.side&&g.d>=m.len&&n>0&&mix>=1){
   g.lift=min(1,g.lift+dt/.39)
   p.y=ease(q.y,q.b,g.lift*g.lift*(3-2*g.lift))-8*sin(PI*g.lift)
   p.x=q.x-m.side*79*(1-cos(PI*g.lift))/2
   if(g.lift===1){
     p.ground=platforms().find(o=>p.x>=o[0]&&p.x<=o[0]+o[2]&&abs(q.b-surface(o,p.x))<1)
     p.grip=null;p.noGrab=true;p.land=.12;p.y=q.b;p.air=s.double?1:0
     p.vx=p.vy=0;p.dir=-m.side;snd('land',.5)
   }
 }
}
function selectGrip(descend){
 return (descend&&lipGrip())||nearestFoam()
}
function checkGrip(dt){
 if(!on('use'))p.noGrab=false
 const g=selectGrip(on('down')&&!on('up'))
 if(g&&on('use')){takeGrip(g);return}
 if(g&&!p.near)snd('bubble',.23)
 p.near=g
}
const {drawFoamSignal,drawLampSignal,drawLocalVerb,lampSignalOffset}=createStationSignals(()=>({p,s,c,t,cx,cy,mode,quiet,cut,show,pad,foam,onFoam,lipGrip,orbs,lamps,dockRange,catchable,impulse,guide}))
function gripTip(){
 const g=p.grip
 if(!g||g.lift||g.age<.45&&!g.rearm||g.age>2.85&&!g.rearm||g.knows&&!g.rearm)return
 const wall=foam[g.index].side
 if(!guide(g.rearm?'resumeGrip':wall?'climb':'traverse'))return
 const prompt=g.rearm?btn('按住 E 繼續攀附','按住 LB 繼續攀附'):
    wall?btn('W／S 攀爬　空白 跳離','左搖桿上下 攀爬　A 跳離'):btn('A／D 橫移　空白 跳離','左搖桿左右 橫移　A 跳離')
 c.save();c.shadowColor='#03091c';c.shadowBlur=7
 text(prompt,640,100,19,'#ceffeb');c.restore()
}
// A champagne cascade follows the same centreline used for grip and cornering.
function fizz(x,y,r,hot=false){
 dot(x,y,r+1.5,'#673254')
 dot(x,y,r,hot?'#fff392':'#df812f')
 dot(x+.8,y-1,r*.82,hot?'#fff8cf':'#ffd774')
 dot(x+.5,y-2,r*.61,hot?'#ffd26e':'#e49244')
 dot(x-r*.32,y-r*.39,max(1.8,r*.25),'#fffce2')
 if(r>6)rect(x+r*.36,y+r*.29,r*.26,2,'#fffbbe')
}
function coupe(x,y,facing){
 c.save();c.translate(x,y);c.scale(facing,1)
 // Bracket, foot and fluted glass, with a pair of small spill cups underneath.
 line(0,4,22,36,'#1b1529',12);line(0,4,22,36,'#ae653c',4)
 rect(-10,33,42,8,'#2f2137');rect(-6,33,38,2,gold)
 for(const [dx,dy,k] of [[-11,17,.55],[11,17,.55],[0,-3,1]]){
  c.save();c.translate(dx,dy);c.scale(k,k)
  rect(-4,8,8,25,'#432038');rect(-2,11,3,20,gold)
  for(let i=0;i<=5;i++){
   const w=21-i*3
   rect(-w-2,i*3,w*2+4,4,'#431f34');rect(-w,i*3,w*2,3,i===0?'#fff4b3':i<3?'#db8532':'#975535')
   rect(1-w,i*3,4,3,'#ffe3a1')
  }
  gem(0,12,5,gold);rect(-12,30,24,3,gold);c.restore()
 }
 glow(0,-7,43,'#ffbb475e')
 for(let i=0;i<5;i++){
  let k=(t*.56+i*.21)%1
  fizz(-8+sin(k*8+i)*10,-k*39-6,1.9+(1-k)*3)
 }
 c.restore()
}
function drawFoam(){
 for(const m of foam){
  const head=m.spans[0];if(head.x<cx-500||head.x>cx+1340||head.y<cy-110||head.y-m.len>cy+810)continue
  if((m.id===8&&!s.vault||m.id===9&&!s.matinee)&&p.y<=1670)continue
  c.save()
  if(!m.side){
    if(s.double&&p.grip?.index!==1&&p.near?.index!==1)c.globalAlpha=.22
    for(const [d,color] of [[36,'#10152c'],[30,'#9c6a45'],[26,'#291f31'],[17,'#524059'],[13,'#211e34']]){
     c.beginPath();c.lineJoin='round'
     for(const v of m.spans){c.lineTo(v.x,v.y-18);c.lineTo(v.x+v.dx,v.y+v.dy-18)}
     c.lineWidth=d;c.strokeStyle=color;c.stroke()
    }
    for(const d of [0,111,303,m.len]){
      const r=onFoam(m,d)
      if(d===111){
       line(r.a,525,r.a,r.b-18,'#201932',8);line(r.a-1,525,r.a-1,r.b-18,'#8a6756',2)
      }
      if(d===m.len){line(r.a,r.b-26,r.a,950,'#151b32',25);line(r.a-4,r.b-18,r.a-4,950,'#76604e',4);for(let h=717;h<=938;h+=65){rect(r.a-15,h,30,5,'#83604c');rect(r.a-15,h+5,30,6,'#322b3b')}}
      dot(r.a,r.b-18,24,'#211a2c');dot(r.a,r.b-18,21,'#ae7948',true)
      dot(r.a,r.b-18,9,'#654844');gem(r.a,r.b-18,6,gold)
    }
  }
  const side=m.side,near=p.grip||p.near,dx=side,dy=side?0:1
  for(const [width,color] of [[25,'#392038'],[19,'#945033'],[14,'#f19b33'],[7,'#ffe59e']]){
    c.beginPath();c.lineJoin='round';c.lineCap='round'
    for(const v of m.spans){c.lineTo(v.x,v.y);c.lineTo(v.x+v.dx,v.y+v.dy)}
    c.lineWidth=width;c.strokeStyle=color;c.stroke()
  }
  for(let d=0;d<=m.len;d+=11){
    const q=onFoam(m,d),k=sin(d*412.42+m.id*4),l=cos(d*5.23)
    const attract=near?.index===m.id?max(0,1-abs(d-near.d)/57):0
    const height=7+k*5+sin(d+t*2)*2+attract*6
    const x=q.a+dx*height,y=q.b+dy*height
    if(d%44===0)glow(x,y,51,'#ffb22c5b')
    fizz(x,y,6.6+3*l+attract*2,attract>.35)
    if(d%33===0)fizz(q.a-7*dx,q.b-7*dy,4.6+k)
  }
  for(let j=0;j<m.len/34;j++){
    const d=(j*34+t*32)%m.len,q=onFoam(m,d)
    const h=23+sin(d*.05)*7
    if(j%3)dot(q.a+dx*h,q.b+dy*h,2.7+sin(d*.08),'#fff5c5')
    else gem(q.a+dx*h,q.b+dy*h,4+cos(d*.14),'#ffdd84')
  }
  if(side)coupe(head.x+side*22,head.y+5,-side)
  else coupe(head.x-13,head.y+2,1)
  if(near?.index===m.id){
   const q=onFoam(m,near.d);glow(q.a,q.b,70,'#fff1a576')
  }
  c.restore()
 }
}
function drawGrip(){
 const g=p.grip,m=foam[g.index],q=onFoam(m,g.d),dir=-m.side||p.dir
 const x=p.x-q.x+q.a,y=p.y-q.y+q.b
 if(g.lift){
   const k=g.lift
   // The hands take weight, then the leading knee, then the soles.
   if(k<.26)Actor.reach(c,8,q.a+dir*(2+16*k),q.b-4*k,dir)
   else if(k<.5)Actor.reach(c,9,q.a+dir*(6+36*(k-.26)),q.b-2-15*(k-.26),dir)
   else if(k<.76)Actor.reach(c,10,q.a+dir*(34+40*(k-.5)),q.b-3,dir)
   else Actor.reach(c,11,q.a+dir*(23+54*(k-.76)),q.b,dir)
   return
 }
 const cycle=m.side?96:108
 const step=Math.floor(g.d*4/cycle)%4
 const phase=g.d*TAU/cycle
 glow(q.a,q.b,38,'#ffd55394')
 if(m.side){
   Actor.reach(c,step,x-dir*5,y+4+6*sin(phase*2),dir)
 }else{
   const i=(dir<0?4-step:step)%4
   Actor.reach(c,4+i,x+dir*4*sin(phase),y+5,dir)
 }
}
function catchable(){
 if(p.stun||p.roll||p.aim||p.grip||p.noGrab||!s.double)return -1
 if(p.bolt&&!p.bolt.back&&abs(p.bolt.x-p.x)<158&&abs(p.y-76-eye[1])<96)return 3
 for(let i=0;i<lamps.length;i++){
  const [x,y]=lamps[i]
  if(!p.bulb[i]&&abs(x-p.x)<128&&abs(p.y-y-75)<128)return i
 }
 return -1
}
function latch(i){
 learned('latch')
 const [x,y]=i===3?[p.bolt.x,eye[1]]:lamps[i]
 if(i===3)p.bolt=null
 interrupt();p.vx=p.vy=0;p.coy=p.air=0
 p.aim={i,x,y,age:0,face:i===3?1:p.dir}
 p.dir=p.aim.face
 snd('charge',.55);ring(x,y,mint,68)
}
function impulse(q){
 const upper=q.i===3,T=upper?1.04:.83
 const side=q.face
 const destX=upper?(side>0?6280:5090):q.x+370*side
 const destY=upper?(side>0?256:514):(lamps[q.i+side]?.[1]??(side===1?682:858))+74
 // Semi-implicit integration at 120 Hz. A small amount of steering remains during flight.
 return {vx:(destX-p.x)/T,vy:(destY-p.y)/T-1055*(T+1/120),T}
}
function fling(){
 learned('fling')
 const q=p.aim,{vx,vy,T}=impulse(q)
 if(q.i===2)relayTheatre('rig',q.x,q.y)
 if(q.i<3)p.bulb[q.i]=1.08
 else p.gun=2.4
 p.castTime=T+.12;p.flightX=p.vx=vx;p.vy=vy;p.dir=q.face;p.aim=null;p.mid=.16
 p.ground=null;p.rep=.28;p.air=0;p.coy=0;p.boost=true;p.inv=max(.24,p.inv)
 p.queue=p.buf=0
 burst(q.x,q.y,mint,17);ring(p.x,p.y-55,white,73)
 snd(q.i===3?'reflect':'bubble');snd('double',.65)
 s.hint[q.i===3?'shell':'pendulum']=1
}
function focusReturn(dt){
 const q=p.aim;q.age+=dt
 const side=Number(on('right'))-Number(on('left'))
 if(side)p.dir=q.face=side
 if(q.rearm){if(on('use'))q.rearm=false;return}
 if(!on('use'))fling()
}
function clockwork(dt){
 if(p.erect>0){
   const old=p.erect;p.erect=max(0,old-dt)
   if(Math.ceil(old/.16)!==Math.ceil(p.erect/.16))snd('switch',.43)
 }
 for(let i=0;i<3;i++)p.bulb[i]=max(0,p.bulb[i]-dt)
 if(p.y>1500||p.x<4850||p.x>gates){p.bolt=null;p.watch=0;return}
 const cliff=p.x>5055&&p.x<=5440&&p.y<=548
 if(p.ground&&cliff&&!s.rail)p.watch+=dt
 else if(p.x<5010||p.x>5690)p.watch=0
 if(p.ground&&p.x>5356&&p.x<5850&&p.y>600)s.hint.below=1
 if(!s.rail&&p.ground&&p.y===514&&p.x>=6900&&p.x<gates){
   // The exit bypass powers the same return track after either skill route.
   openTrack()
 }
 // After the bypass the emitter is in bat range. A hit drives a live shot into the lens.
 if(!s.circuit&&s.rail&&s.double&&!p.bolt&&canHit(5925,423,150)){
   p.bolt={x:5925,back:true};p.charging=false;ring(5925,423,gold,74);snd('reflect')
 }
 if(!p.aim&&!p.grip&&!s.circuit&&cliff&&s.double&&!p.bolt){
  const old=p.gun;p.gun-=dt
  if(old>.65&&p.gun<=.65)snd('warn',.68)
  if(p.gun<=0){
    p.bolt={x:5890,back:false};p.gun=1.49;snd('shot',.76)
  }
 }
 const f=p.bolt
 if(f&&!p.aim){
  f.x+=dt*(f.back?905:-459)
  if(f.back){
    if(f.x>=eye[0]-19){relayTheatre('circuit',...eye);p.bolt=null;openTrack()}
  }else if(p.dir===1&&canHit(f.x,eye[1],154)){
    f.back=true;p.charging=false;stop=.065;snd('reflect');ring(f.x,eye[1],mint,78);burst(f.x,eye[1],mint,10)
  }
 }
 if(!s.rail&&p.x>=6100&&p.x<=6450&&p.y>315&&p.y<445&&!p.inv)hurt(p.x<6240?-1:1)
 const i=catchable()
 if(i>=0&&on('use')&&!p.swing){latch(i);return}
 if(f&&!f.back&&p.bolt){
   // Once the hand is on the lip, the falling body clears the firing lane.
   const descending=p.grip?.lip&&p.grip.age<.13
   if(!descending&&abs(f.x-p.x)<28&&abs(p.y-eye[1]-63)<61&&!p.roll){
     const wasHit=!p.inv&&!p.guard&&!$('#imm').checked
     p.bolt=null;hurt(-1)
     if(wasHit){p.miss=true;p.missedShots=(p.missedShots||0)+1;if(p.missedShots>=2&&!s.hint.alternate)p.gun=4.8}
   }else if(f.x<5040){p.bolt=null}
 }
}
function corridorY(y,look){
 if(p.aim)return p.aim.i===3?min(60,cy):clamp(p.y-428,250,465)
 if(p.castTime)return p.y<520?clamp(min(y,p.y-240),-192,22):clamp(p.y-424,275,465)
 if(p.y>540&&p.y<=940&&p.ground&&!look)return clamp(p.y-424,100,465)
 if(!s.rail&&p.ground&&p.y===514&&p.x>(p.miss?4910:5010)&&p.x<5380){
   const k=p.miss?1:clamp((p.x-5010)/219,0,1)
   const dip=clamp((p.watch-.65)/.8,0,1)
   return max(y,30+k*(45+(p.miss?134:66*dip)))
 }
 return y
}
function relayTip(){
 const q=p.aim
 if(!q||!q.rearm&&(q.age<.35||q.age>2.9||s.hint.pendulum||s.hint.shell))return
 if(!guide(q.rearm?'resumeAim':'fling'))return
 const msg=q.rearm?btn('按住 E 重新瞄準','按住 LB 重新瞄準'):btn('左右選方向　鬆開 E 借力','左搖桿選方向　鬆開 LB 借力')
 c.save();c.shadowColor='#03091c';c.shadowBlur=7
 text(msg,640,p.y-cy<230?622:106,19,'#ffedc4')
 c.restore()
}
function drawClockwork(){
 const navy='#0d132e',copper='#9c6a5c',pearl='#ffefbf',ice='#abf7ff'
 const shape=(pts,fill,edge,w=2)=>{
  c.beginPath()
  for(let j=0;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1])
  c.closePath();c.fillStyle=fill;c.fill()
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
 }
 function wings(x,y,size,hue){
  for(const d of [-1,1]){
   c.save();c.translate(x,y);c.scale(size*d,size)
   for(let i=0;i<3;i++){
    const w=65-i*10,h=i*9
    shape([11,h-8,w,h-25,w-12,h-11,16,h+3],navy,copper,3)
    line(19,h-4,w-8,h-19,hue,3)
   }
   c.restore()
  }
 }
 // The relay lens is bolted to the underside of the upper balcony.
 for(const d of [-1,1]){
   line(eye[0]+d*20,346,eye[0]+d*20,507,navy,10)
   line(eye[0]+d*20,346,eye[0]+d*20,507,copper,3)
 }
 if(!s.rail){
   c.save();c.translate(6100,352);c.scale(1,-1)
   drawStone(c,0,0,350,54,'spikes',clock);c.restore()
 }
 const [x,y]=eye,col=s.circuit?mint:'#86daff'
 wings(x,y,1.16,gold)
 glow(x,y,117,s.circuit?'#4cffe881':'#38c2ffa9')
 for(const [r,f] of [[48,navy],[45,copper],[40,pearl],[37,navy]])dot(x,y,r,f)
 for(let j=0;j<12;j++){
   const a=j*PI/6+clock*.12
   gem(x+32*cos(a),y+32*sin(a),3,gold)
 }
 shape([x-32,y,x-12,y-16,x+12,y-16,x+32,y,x+12,y+16,x-12,y+16],'#194299',col,3)
 dot(x,y,14,col);gem(x,y,11,navy);gem(x,y,6,white)
 glow(x,y,36+5*sin(t*3),'#bcffffae')
 if(!s.circuit){
   const ax=5925,ay=407+sin(t*3.2)*6
   const hot=clamp(1-p.gun/.7,0,1)
   if(s.rail&&!p.bolt){
     for(let i=0;i<4;i++)gem(ax+49+((t*95+27*i)%109),441,5,mint)
   }
   wings(ax,ay-8,.85,'#e1abff')
   dot(ax,ay,35,navy);dot(ax,ay,32,'#a6789c',true)
   shape([ax-31,ay-16,ax-8,ay-29,ax+23,ay-17,ax+29,ay+7,ax,ay+29,ax-24,ay+14],'#3e305d','#ddaaba',3)
   rect(ax-21,ay-5,32,8,navy);rect(ax-19,ay-3,16,4,rose)
   line(ax,ay+12,5896,441,navy,19);line(ax,ay+9,5895,438,copper,3)
   dot(5896,441,12,navy);dot(5896,441,7,rose)
   glow(5894,441,36+hot*90,'#ff5697bf')
   if(hot>.05)dot(5894,441,11+hot*16,'#ffc7c6',true)
 }
 if(p.bolt){
   const f=p.bolt,sign=f.back?1:-1,h=f.back?mint:'#ff78bc'
   glow(f.x,y,65,h+'b9')
   for(let i=-2;i<=2;i++)line(f.x-sign*(68-abs(i)*13),y+i*8,f.x,y,h,3)
   gem(f.x,y,20,h);gem(f.x,y,14,white);gem(f.x,y,8,'#793e89')
 }
 if(p.erect){
   for(let i=0;i<9;i++)if(railOn(i)&&p.erect>.59-abs(i-4)*.16){
    const X=railTiles[i][0]+85
    glow(X,514,133,'#83ffff9c');line(X-84,515,X+84,515,white,5)
   }
 }
 for(let i=0;i<3;i++){
   const [X,Y]=lamps[i],a=sin(clock*1.65+i)*.053,h=235
   const lit=p.aim?.i===i
   c.save();c.translate(X,Y+lampSignalOffset(i));c.rotate(a)
   const rope=c.createLinearGradient(0,-h,0,-44)
   rope.addColorStop(0,'#43324300');rope.addColorStop(1,'#dea673')
   line(0,-h,0,-32,rope,3)
   for(let j=1;j<5;j++)gem(0,-37-j*20,4,copper)
   const shade=lit?pearl:ice
   if(!p.bulb[i])glow(0,0,lit?125:89,lit?'#ffe185c5':'#54f6ff9c')
   shape([-20,-26,-6,-33,0,-56,6,-33,20,-26,28,-1,16,22,0,44,-16,22,-28,-1],navy,copper,4)
   shape([-19,-23,0,-28,19,-23,24,0,10,22,0,28,-10,22,-24,0],p.bulb[i]?'#3b374a':lit?'#21b9ac':'#127b91',gold,2)
   for(let d of [-1,1]){
     line(d*21,-24,d*11,18,gold,3);line(d*11,18,0,30,copper,3)
     line(0,-37,d*27,-22,pearl,3)
   }
   if(!p.bulb[i]){
    gem(0,0,14,shade);gem(0,0,7,white)
    line(0,-19,0,19,white,2)
    if(lit)dot(0,0,41+sin(t*3)*3,'#fff1c2b3',true)
   }
   c.restore()
 }
 if(p.aim?.i===3){
   const u=p.aim,vel=impulse(u)
   line(p.x,p.y-78,u.x,u.y,'#edffdc92',3)
   glow(u.x,u.y,72,'#b3ffffb0');gem(u.x,u.y,12,white)
   for(let j=1;j<=7;j++){
     const k=j*.043
     const x=p.x+k*vel.vx,y=p.y-34+k*vel.vy+1055*k*k
     dot(x,y,j===7?6:3,'#ffffff')
   }
 }
}
// Bank to bank. The same route drives the reflection ray, the bubble and its return trip.
function dockLive(i){return s.resonate||i===1&&s.double}
function dockRange(){
 if(!p.ground||s.arena)return -1
 return docks.findIndex(([x,y],i)=>dockLive(i)&&abs(x-p.x)<=152&&abs(p.y-y-78)<16)
}
const loadTime=.54,rideTime=1.30+loadTime
function launch(i){
 interrupt()
 p.near=null;p.ride={i,x:p.x,y:p.y-66,age:0};s.hint.dock=1
 p.dir=i?-1:1;p.ground=null;p.coy=p.vx=p.vy=p.land=p.rep=0
 p.inv=0;ring(...docks[i],mint,86);snd('charge',.7)
}
function ridePoint(r,age){
 const [a,b]=docks[r.i],[x,y]=docks[1-r.i],[u,v]=reflector
 const lerp=(a,b,x,y,k)=>[ease(a,x,k),ease(b,y,k)]
 if(age<.18)return lerp(r.x,r.y,a,b,age/.18)
 age=max(.18,age-loadTime)
 if(age<.66)return lerp(a,b,u,v,(age-.18)/.48)
 if(age<1.14)return lerp(u,v,x,y,(age-.66)/.48)
 return lerp(x,y,x+(r.i?-81:81),y+12,(age-1.14)/.16)
}
function eject(){
 const r=p.ride
 if(!r)return
 learned('eject')
 const steer=Number(on('right'))-Number(on('left'))
 p.ride=null;p.eject=.94;p.air=s.double?1:0;p.queue=p.buf=p.coy=0;p.inv=.24
 p.launchDir=r.age>=.18+loadTime?p.dir:0
 p.vy=-840;p.vx=(steer||p.launchDir)*310;p.rep=.22;p.mid=.16
 s.hint.exit=1
 burst(p.x,p.y-66,white,15,190);ring(p.x,p.y-66,mint,103);snd('double')
}
function rideTick(dt){
 // Ejection takes priority over ignition and the end stop, including on the boundary tick.
 if(edge.jump){eject();return}
 const r=p.ride,old=r.age
 r.age+=dt
 const [x,y]=ridePoint(r,r.age)
 p.x=x;p.y=y+66
 if(old<.18+loadTime&&r.age>=.18+loadTime){
   snd('bubble');burst(...docks[r.i],mint,16,220)
 }
 if(old<.66+loadTime&&r.age>=.66+loadTime){
   snd('reflect',.6);ring(...reflector,white,85);burst(...reflector,mint,9)
 }
 if(r.age<rideTime)return
 p.ground=platforms().find(o=>x>=o[0]&&x<=o[0]+o[2]&&abs(surface(o,x)-p.y)<1)
 p.y=surface(p.ground,x);p.inv=.35;p.air=s.double?1:0;p.land=.12;p.ride=null
 ring(...docks[1-r.i],gold,72);snd('land',.65)
}
function explore(dt){
 if(s.arena)return
 overture(dt);strikeRoute(dt);filmPress(dt)
 if(p.elevator||p.y>1740)return
 if(s.matinee&&p.ground&&p.y===1670&&abs(p.x-3150)<120&&canHit(3150,1600)){
  p.vy=-1980;p.vx=0;p.boost=true;p.ground=null;p.coy=0;p.charging=false;p.rep=.42
  ring(3150,1632,mint,120);burst(3150,1650,gold,24);snd('bubble')
 }
 if(p.justReturned&&abs(p.x-s.cp[0])>=46)p.justReturned=false
 if(!p.justReturned&&p.ground)for(const [x,y] of anchors)if(p.y===y&&abs(p.x-x)<46)checkpoint(x,y)
 if(!s.bell&&canHit(...bell)){
   if(p.radio?.id==='departure')p.radio=null
   if(!s.organ)broadcast('first','月台廣播','末班車停駛中。最後一段訊號來自','東側樂池','。')
   s.bell=true;ring(...bell,gold,130);burst(...bell,gold);snd('bell');fx.push({bridge:true,life:.65});save()
 }
 if(!s.organ&&p.y>840&&p.y<1050&&canHit(...organ,155))tuneOrgan()
 if(s.double||s.resonate){
   const dock=docks.findIndex(([x,y],i)=>dockLive(i)&&canHit(x,y,152))
   if(dock>=0){launch(dock);return}
 }
 if(s.resonate)for(let i=0;i<orbs.length;i++){
   const [x,y]=orbs[i]
   if(p.orbs[i]<=0&&canHit(x,y,152)&&p.aid!==p.orbHit){
    s.hint.orb=1;p.orbHit=p.aid;p.orbs[i]=1.25;p.vy=-1030;p.vx=p.dir*403;p.air=1;p.ground=null;p.coy=0;p.rep=.4;p.boost=false;p.orbDir=p.dir;p.orbTime=.48;p.mid=.16;p.charging=false;p.queue=0;p.swing=0
    burst(x,y,mint,22);ring(x,y,mint,93);snd('bubble');break
   }
 }
 for(const [id,x,y,name] of stuff){
   if(available(id)&&abs(p.x-x)<(id==='crown'?70:48)&&abs(p.y-y)<(id==='crown'?54:76))takeItem(id,x,y,name)
 }
 if(s.double&&!s.t1&&p.ground&&canHit(...docks[0],152))
    once('dormant','驗票機','「票根缺失。最後一次出票地點，西側高架票亭。」',3.1)
 if(!s.open&&p.x>=gates-132&&p.y>=312&&p.y<575&&(!s.hint['locked'+Number(s.t1)+Number(s.t2)]||s.t1&&s.t2&&s.organ)){
   if(s.t1&&s.t2&&s.organ){s.open=true;ring(gates,379,gold,198);snd('unlock');save()}
   else {s.hint.missing=1;once('locked'+Number(s.t1)+Number(s.t2),'驗票員',!s.t1?'「這趟得用整張票。往西找找長廊那頭吧。」':'「另一半？剛才有人在西邊的樂池撿到過。」',3.7);save()}
 }
 if(s.open&&p.x>W-1220&&!s.win&&!s.arena)beginFight()
}
const flashLead=e=>e.red?.50:.26
// Pausing is a deliberate request for controls. Waiting in a room never triggers one.
function pauseHelp(){
 if(p.ground===carRoof)return btn('J 敲車頂鈴，駛向對岸。','X 敲車頂鈴，駛向對岸。')
 if(p.ground?.[4]==='bridge'&&p.x>6640&&p.x<6900&&p.y===514)return btn('↓ ＋ 空白可下穿到練習室，往右通往劇院。','↓ ＋ A 可下穿到練習室，往右通往劇院。')
 if(p.rehearsal&&!s.chorus)return btn('朝右按 J，連續打回兩個音符。','朝右按 X，連續打回兩個音符。')
 if(p.ground===spires[2]||p.ground?.[4]==='belfry')return btn('靠近金鐘按 J，借力飛向左上方。','靠近金鐘按 X，借力飛向左上方。')
 if(p.y>1760){
  if(p.x>=5030)return btn('揮棒剪接回「'+destination()[2]+'」。','按 X 剪接回「'+destination()[2]+'」。')
  if(p.ground?.[4]==='car'&&!s.transfer)return '經過天橋下方時，揮棒敲金色煞車鈴，接通樓上卷盤。'
  if(p.y<2600&&p.x>3590&&!s.transfer)return '天橋卷盤能把車召到正下方。回車頂敲金色煞車鈴。'
  if(p.y<2600&&p.x>3590)return '天橋的卷盤能召回列車。膠片收起前，沿左側向上折返到包廂。'
  if(p.x>=3200&&s.printed)return '敲岸邊的卷盤召車。站上車頂，朝想去的方向揮棒。'
  if(!s.negative)return '放映機少了一卷底片。西側暗房的下層還亮著紅光。'
  if(!s.printed)return '鏡片滑入兩道金線時，揮棒敲放映機。'
  return '銀幕已經亮起。到東邊的月台搭車。'
 }
 if(p.y>1518&&p.x>1900&&p.x<2740&&!s.vault)return btn('朝左按住 J，聽到蓄力聲就鬆開。也能在球彈回時補一棒。','朝左按住 X，聽到蓄力聲就鬆開。也能在球彈回時補一棒。')
 if(!s.arena&&machines.some(m=>!s[m.key]&&Math.hypot(p.x-m.path[0][0],p.y-72-m.path[0][1])<190))
   return btn('面向想點亮的菱形，按 J 把球打出去。','面向想點亮的菱形，按 X 把球打出去。')
 if(s.matinee&&p.y>1500&&p.x>2920)return btn('站在出風口揮棒，J 送你回樂池。','站在出風口揮棒，X 送你回樂池。')
 if(cut)return btn('特寫時再按 J，追加反擊。','特寫時再按 X，追加反擊。')
 if(s.arena&&activeBoss().phase===2)return btn('J 迎擊青色砲彈，留意背後的第二發。紅區鎖定後跑開或翻滾。','X 迎擊青色砲彈，留意背後的第二發。紅區鎖定後跑開或翻滾。')
 if(s.arena)return btn('E 防守 · 金光收攏時點按 E 再按 J 反擊 · 跳過紫色低掃','LB 防守 · 金光收攏時點按 LB 再按 X 反擊 · 跳過紫色低掃')
 if(s.rail&&!s.circuit&&abs(p.x-5925)<=160&&abs(p.y-514)<66)return btn('J 敲哨機，讓它朝晶眼發射。','X 敲哨機，讓它朝晶眼發射。')
 if(p.ride)return btn('飛行或充能時按空白跳出。','飛行或充能時按 A 跳出。')
 if(!s.organ&&abs(p.x-organ[0])<158&&p.y>840&&p.y<1050)return btn('J 敲響管風琴','X 敲響管風琴')
 if(dockRange()>=0)return btn('按 J 敲擊彈珠機，彈到另一端。','按 X 敲擊彈珠機，彈到另一端。')
 if(p.aim)return btn('按住 E 繼續瞄準，左右選方向，鬆開借力。','按住 LB 繼續瞄準，左右選方向，鬆開借力。')
 if(p.grip||p.near)return btn('按住 E 攀附金色夢泡，方向鍵移動，空白跳離。','按住 LB 攀附金色夢泡，左搖桿移動，A 跳離。')
 if(catchable()>=0||p.x>5350&&p.x<6900&&p.y>610)return btn('靠近懸燈或來彈按住 E，鬆開借力。','靠近懸燈或來彈按住 LB，鬆開借力。')
 if(p.x>4960&&p.x<5400&&!s.circuit)return btn('J 回擊來彈，或按住 E 後鬆開借力。','X 回擊來彈，或按住 LB 後鬆開借力。')
 return cue()||btn('迎刀時揮棒，碰刀後可跳起。按住 E 攀附金色夢泡。','迎刀時揮棒，碰刀後可跳起。按住 LB 攀附金色夢泡。')
}
function dropLesson(){
 return p.ground?.[4]==='bridge'&&(
   p.y===942||p.y===950||p.y===1670||
   p.y===510&&(((!s.organ||!s.t2)&&p.x>2802&&p.x<3110)||(s.bell&&!s.shield&&p.x>1580&&p.x<1980)))
}
function cue(){
 if(!p.ground||p.stun||p.roll||cut)return ''
 if(s.arena)return ''
 if(!s.bell&&abs(p.x-bell[0])<=132&&p.y===510)return btn('J  敲鈴','X  敲鈴')
 if(dropLesson())return btn('↓ ＋ 空白  下穿','↓ ＋ A  下穿')
 if(!s.double&&s.organ&&abs(p.x-wing[1])<270)return '拾取羽翼'
 if(s.resonate&&p.y===510&&orbs.some(([ox],i)=>i<2&&(ox-p.x)*p.dir>=-35&&(ox-p.x)*p.dir<=152&&!p.orbs[i]))return btn('J  擊球向前上方彈起','X  擊球向前上方彈起')
 return ''
}
function pose(e,name,len){e.state=name;e.timer=e.duration=len;e.hit=false;e.warn=false}
function win(e){
 e.done=true;burst(e.x,e.y-50,gold,52,470);ring(e.x,e.y-60,white,182)
 s.win=true;s.arena=false;shots=[];arrival=0;snd('win');mode='win'
 try{if(debug.hidden)localStorage.removeItem(saveKey)}catch{}
}
// Both sides accumulate strain. Bracing can survive one sequence, never wins on its own.
function pressure(e,force,injury=0){
 if(e.done||e.state==='broken'||projected(e))return
 e.h=max(0,e.h-injury);e.poise=min(100,e.poise+force);e.seal=1.5
 if(injury){
   e.stiff=e.state==='burst'?.072:.119
   // A returned projectile can land during a volley. Keep its firing hand readable.
   if(!isLinked(e)){
     e.flinch=.25;e.hitDir=sign(p.x-e.x)||e.dir;e.brace=0
   }
 }
 if(e.poise<100&&e.h>0)return
 e.flinch=e.brace=0;e.poise=100;e.left=0;e.red=e.sweep=false;e.kick=0
 shots=[];cut=answer=0
 pose(e,'broken',3.25);ring(e.x,e.y-75,gold,140);burst(e.x,e.y-80,gold,22,245);snd('break')
}
function strain(){
 // 純 Godot 風格 (2.A)：攻擊即招架，取消獨立格擋與玩家架勢失衡條
}
function raiseGuard(){
}
function defend(dt){
 for(const key of ['deflect','brace','seal','repeat','weak'])p[key]=max(0,p[key]-dt)
 p.defend=false;p.poise=0
}
function impact(e,strong=false,voice='hit',shakeAmt=null,stopAmt=null,rate=1){
 burst((p.x+e.x)*.5,p.y-61,strong?gold:white,strong?30:14,strong?350:260)
 stop=stopAmt!=null?stopAmt:(strong?.095:.05)
 addShake(shakeAmt!=null?shakeAmt:(strong?8.5:3.5))
 if(voice)snd(voice,1,rate)
}
// Act II is part of the same duel. Only discoveries cross the checkpoint.
// Neither crossing the east threshold nor merely seeing a lamp grants an assist.
function relayTheatre(key,x,y){
 if(s[key])return
 s[key]=true
 const col=key==='circuit'?mint:gold
 ring(x,y,col,133);burst(x,y,col,19);snd('ability',.72)
 save()
}
function reprise(e){
 p.chorusReady=!!s.chorus
 if(s.reel){p.reelFlash=t+1;p.spare=p.guard;p.guard=true;ring(p.x,p.y-56,gold,86);snd('switch')}
 interrupt()
 p.contact=p.blockTouch=null;p.deflect=p.repeat=p.stun=p.seal=p.weak=0;p.poise=0
 shots=[];cut=answer=0
 Object.assign(e,{phase:2,poise:0,h:30,max:30,red:false,sweep:false,count:0,kick:0,blockCount:0,
  left:0,sequence:0,restBeats:0,flinch:0,brace:0,stiff:0,round:0,dir:sign(p.x-e.x)||-1,
  lamps:[!!s.rig,!!s.rig],drones:[true,true,true,!s.aria],spent:-1,shotIndex:-1})
 pose(e,'reboot',1.18);snd('phase');ring(e.x,e.y-72,rose,144)
}
function startSalvo(e){
 e.returnKneel=false;e.round++;e.red=e.sweep=false;e.count=1;e.left=0
 e.volley=[0,1,2,3].map(i=>i^(e.round%2?0:1)).filter(i=>e.drones[i])
 e.shotIndex=-1;e.warned=-1
 // The last return flight clears before the stamp. Destroyed cannons stay down.
 if(!e.volley.length){startPress(e);return}
 pose(e,'salvo',.94+1.02*(e.volley.length-1)+1.84)
}
// The projector owns the image only. Its ground coordinate is never a hurtbox.
function projected(e){
 return e.phase===2&&(e.state==='mark'||e.state==='press'||e.state==='drop')
}
function reappear(e){
 // The projected feet preview the return point. Never spawn a blade hit inside the player.
 e.dir=sign(p.x-e.x)||e.dir
 pose(e,'recover',e.opening?(e.hitOpening?.42:.86):1.70)
 e.aid=p.aid-1
 e.seal=e.timer
 ring(e.x,502,mint,73);snd('switch',.6)
}
function drawProjection(e){
 const mark=e.state==='mark',fall=e.state==='drop'
 const elapsed=e.duration-e.timer
 const k=mark?clamp(elapsed/.25,0,1):fall?clamp(1-elapsed/.25,0,1):1
 c.save()
 rect(7620,16,1280,502,'rgba(5,4,31,'+(.44*k)+')')
 // Vanish from the shoes upwards. Reassemble only after the key has cleared.
 const visible=mark?1-clamp(elapsed/.20,0,1):fall?clamp((elapsed-.32)/.28,0,1):0
 if(visible>0){
   const edgeY=514-142*(mark?1-visible:visible)
   c.save();c.beginPath();c.rect(e.x-115,mark?369:edgeY,230,visible*145);c.clip()
   c.globalAlpha=fall?visible*.44:visible
   if(fall){
     c.beginPath()
     for(let j=0;j<35;j++)c.rect(e.x-109,373+j*4,218,2)
     c.clip()
   }
   Actor.wolf(c,{...e,state:mark?'cast':'recover'},mark?.85:0,t)
   c.restore()
   glow(e.x,edgeY,75,'#8ecbff61')
   line(e.x-61,edgeY,e.x+61,edgeY,'#7fffff',4)
   for(let j=0;j<14;j++)rect(e.x+(j*67)%111-53,edgeY-((j*43+t*159)%48),3+j%8,4,j%2?mint:'#b286ff')
 }
 c.restore()
}
function startPress(e){
 p.blockTouch=null;e.opening=false;e.hitOpening=false;e.returnKneel=false;shots=[];e.kick=e.flinch=e.brace=e.stiff=0;p.contact=null;e.walking=false;e.side=p.x<8260?0:1;e.target=e.side?8535:7985;e.fell=false
 pose(e,'mark',.68);snd('warn',.88)
}
function podiums(e){
 if(!s.arena||!s.circuit||e.phase!==2||e.state!=='salvo')return []
 const height=128*clamp(min(e.duration-e.timer,e.timer)/.45,0,1)
 return [7888,8460].map(x=>({x,w:172,y:514-height}))
}
function drone(e,i){
 const x=i%2?8844:7676,y=i<2?350:244
 const k=e.volley?.indexOf(i)??-1
 const charge=k<0||k<=e.shotIndex||e.state!=='salvo'?0:clamp((e.duration-e.timer-1.02*k-.11)/.83,0,1)
 return {x,y:y+sin(t*3+i)*6,charge}
}
function popDrone(e,i){
 if(i<0||!e.drones[i])return
 e.drones[i]=false
 const {x,y}=drone(e,i)
 burst(x,y,mint,20,230);ring(x,y,white,92);snd('break',.8)
}
function slam(e){
 e.x=clamp(p.x+(p.x<8260?132:-132),e.l,e.r);e.dir=sign(p.x-e.x)||1
 pose(e,'drop',.60);snd('heavy');snd('break',.79)
 for(const dx of [-337,-162,0,162,337])burst(e.target+dx,502,rose,10,264)
 // Check only the locked column on impact. Body position and roll invulnerability both count.
 if(abs(p.x-e.target)<=360&&!p.roll&&!p.inv){
   const before=p.hp
   hurt(sign(p.x-e.target)||1)
   e.hitOpening=e.opening&&p.hp<before
 }
 if(e.lamps[e.side]){
   e.lamps[e.side]=false;e.fell=true
   const i=e.drones.findIndex((on,n)=>on&&n%2===e.side)
   popDrone(e,i)
   ring(e.target,275,gold,160);snd('bell',.68)
 }
}
function guardFacing(){
 const e=activeBoss()
 if(projected(e))return p.dir
 if(s.arena){
   const bullet=shots.filter(f=>!f.back&&(p.x-f.x)*f.vx>=0).sort((a,b)=>abs(a.x-p.x)-abs(b.x-p.x))[0]
   if(bullet)return -sign(bullet.vx)
 }
 return sign(e.x-p.x)||p.dir
}
// Act II: break contact, then fire from the gauntlet or open a second muzzle across the stage.
function startCrossfire(e,cross){
 const left=p.x-e.l,right=e.r-p.x
 const side=(e.x<p.x?left:right)>=325?(e.x<p.x?-1:1):left>right?-1:1
 e.from=e.x;e.dest=clamp(p.x+side*442,e.l,e.r)
 e.gate=cross?clamp(p.x-side*352,e.l,e.r):null
 if(e.gate!==null&&abs(e.gate-p.x)<225)e.gate=null
 e.red=e.sweep=e.returnKneel=false;e.returns=e.clean=0;e.shotIndex=-1;e.last='crossfire'
 pose(e,'retreat',.39);snd('phase',.46)
}
function crossMuzzle(e,i){
 const gate=i===1&&e.gate!==null
 return {x:gate?e.gate:e.x+e.dir*74,y:i?466:438,dir:gate?-e.dir:e.dir}
}
const crossDelay=e=>e.gate===null?.63:.94
function crossfire(e){
 if(e.state==='retreat'){
  const k=clamp(1-e.timer/e.duration,0,1)
  e.x=ease(e.from,e.dest,k*k*(3-2*k));e.dir=sign(p.x-e.x)||e.dir
  if(e.timer<=0){pose(e,'burst',.66+crossDelay(e)+.17);snd('charge',.63)}
  return
 }
 const i=e.shotIndex+1,elapsed=e.duration-e.timer
 if(i===0&&elapsed<.4)e.dir=sign(p.x-e.x)||e.dir
 if(i===1&&!e.warn&&elapsed>.66+crossDelay(e)-.44){e.warn=true;snd('charge',.5)}
 if(i<2&&elapsed>=.66+i*crossDelay(e)){
   const m=crossMuzzle(e,i)
   shots.push({x:m.x,y:m.y,vx:m.dir*(i?595:510),life:2.6,back:false,duo:true})
   e.shotIndex=i;ring(m.x,m.y,mint,65);snd('shot')
 }
 if(e.timer<=0){
   e.returnKneel=e.clean>0&&e.returns===2
   pose(e,'recover',e.returnKneel?1.25:.54)
 }
}
function crossArt(e,u){
 if(e.state==='retreat'){
   for(let j=0;j<8;j++){
    const x=ease(e.from,e.x,j/8)
    rect(x,418+(j*21)%77,12+j*3,4,'#84eaff97')
   }
   glow(e.dest,468,80,'#83d9ed72')
   return
 }
 const i=e.shotIndex+1
 if(i>=2)return
 const m=crossMuzzle(e,i),k=clamp((u*e.duration-i*crossDelay(e))/.66,0,1)
 const x=m.x,y=m.y
 glow(x,y,43+k*55,'#43e4ff99')
 for(let j=0;j<4;j++){
   const a=t*4+j*PI/2
   gem(x+cos(a)*(39-k*18),y+sin(a)*(39-k*18),6,mint)
 }
 if(i&&e.gate!==null){
   // Connect the casting wrist to the far muzzle before it fires.
   const f=clamp((u*e.duration-.66)/.51,0,1)
   for(let j=0;j<7;j++){
     const q=clamp(f-j*.043,0,1)
     gem(ease(e.x+e.dir*68,x,q),ease(438,y,q)-115*sin(PI*q),8-j,'#9de6ffcc')
   }
   glow(e.x+e.dir*70,439,54,'#a885ffae')
   rim(x,y,41,'#b398ff',4,0,TAU)
   rim(x,y,49,mint,3,-PI/2,k*TAU-PI/2)
 }
 gem(x,y,6+14*k,white)
 for(let j=1;j<=3;j++)rect(x+m.dir*(25+16*j+12*k),y-2,9,4,mint)
}
function counterFlare(e){
 const k=clamp((e.timer+.08)/.58,0,1),x=e.x+e.dir*30,y=e.y-162
 c.save();c.translate(x,y)
 glow(0,0,112,'#220e20f6');dot(0,0,42,'#331329dd')
 rim(0,0,40,'#864329',3)
 rim(0,0,25+43*k,'#311229',8)
 rim(0,0,25+43*k,k<.3?'#fffbdc':'#ffaf27',4)
 glow(0,0,k<.3?135:78,k<.3?'#ffcf29ed':'#ffab1b8f')
 const r=25+43*k
 for(let i=0;i<4;i++){
   c.rotate(PI/2)
   line(0,-r,10,10-r,gold,4);line(0,-r,-10,10-r,gold,4)
 }
 gem(0,0,25,'#ffbf39');gem(0,0,20,k<.3?'#ffc63c':'#36162a')
 line(-74,0,74,0,'#ffdc6c',3)
 gem(0,0,14,white);line(0,-33,0,33,white,4)
 c.restore()
}
function playStage(e,dt){
 if(e.state==='blink'){
   if(!e.hit&&e.timer<e.duration/2){
     e.hit=true;burst(e.x,e.y-64,rose,11);e.x=e.dest;e.dir=sign(p.x-e.x)||e.dir
     ring(e.x,e.y-62,rose,69)
   }
   if(e.timer<=0)beginBlade(e,'overhead')
   return true
 }
 if(e.phase!==2)return false
 if(e.state==='retreat'||e.state==='burst'){
   crossfire(e)
   if(e.state==='burst')hitBoss(e)
 }else if(e.state==='reboot'){
   if(e.timer<=0){startPress(e);e.opening=true}
 }else if(e.state==='recover'&&e.opening&&e.timer<=0){
   e.opening=false;startCrossfire(e,false)
 }else if(e.state==='salvo'){
   const elapsed=e.duration-e.timer
   const index=e.shotIndex+1,at=.94+index*1.02
   if(index<e.volley.length){
     const id=e.volley[index],d=drone(e,id),side=id%2?-1:1
     if(elapsed>=at-.47&&e.warned!==index){snd('charge',.54);e.warned=index}
     if(elapsed>=at){
       e.shotIndex=index
       shots.push({source:id,x:d.x,y:448,vx:670*side,life:2.2,back:false})
       ring(d.x,448,mint,55);snd('shot',.79)
     }
   }
   // While linked the gauntlet repels contact. Return the rounds or move clear.
   hitBoss(e)
   if(e.state==='salvo'&&e.timer<=0)startPress(e)
 }else if(e.state==='mark'){
   if(e.timer<=0){pose(e,'press',1.40);e.keyDown=false;snd('charge',.56)}
 }else if(e.state==='press'){
   if(!e.keyDown&&e.timer<=1.045){e.keyDown=true;snd('keytouch',.79)}
   if(!e.warn&&e.timer<=.52){e.warn=true;snd('keyslam',.86)}
   if(e.timer<=0)slam(e)
 }else if(e.state==='drop'){
   if(e.timer<=0)reappear(e)
 }else return false
 return true
}
function stageLight(x,y,hot=false){
 c.save();c.translate(x,y)
 const col=hot?'#ff98b9':gold
 line(0,-320,0,-29,'#9a6647',4)
 for(let j=0;j<5;j++)gem(0,-44-16*j,4,col)
 glow(0,0,hot?108:74,hot?'#fb6f8b96':'#ffe59784')
 for(const d of [-1,1]){
  line(0,-35,28*d,-6,col,4);line(28*d,-6,0,39,col,4)
  line(15*d,-25,15*d,14,'#b77d61',2)
 }
 gem(0,0,19,'#212647');gem(0,0,15,mint);gem(0,0,9,white)
 gem(0,41,6,col);c.restore()
}
function stageArt(e){
 if(cx>4290&&cx<7620&&!s.arena){
   if(s.circuit){
    line(eye[0],538,7570,538,'#488f9e',5)
    for(let i=0;i<12;i++)gem(eye[0]+(t*224+i*120)%1435,538,4,mint)
    drawMarquee(c,t,[{x:7442,y:410,w:172}],[])
   }
   if(s.rig){
     stageLight(7517,266)
     for(let i=0;i<10;i++){
       const k=(i*.1+t*.35)%1
       gem(6480+k*1037,762-496*k-129*sin(k*PI),3,gold)
     }
   }
   return
 }
 if(!s.arena||e.phase!==2)return
 const press=projected(e)
 if(press)drawProjection(e)
 const drones=[]
 for(let i=0;i<4;i++)if(e.drones[i]){
   const d=drone(e,i)
   if(d.charge){
    line(d.x,d.y,d.x,448,'#6dece6a9',3)
    glow(d.x,448,56*d.charge,'#65fbe8bd')
    gem(d.x,448,12*d.charge,white)
    for(let j=0;j<4;j++)gem(d.x+(i%2?-1:1)*(18+j*15),448,3,mint)
   }
   drones.push(d)
 }
 drawMarquee(c,t,podiums(e),drones)
 if(s.aria){
   const d=drone(e,3)
   dot(d.x,d.y,26,'#14132e');rim(d.x,d.y,25,'#ae815e',3);icon(8,d.x,d.y,36)
   line(d.x-18,d.y+18,d.x+18,d.y-18,mint,4)
 }
 for(let j=0;j<2;j++){
   const smashed=e.state==='drop'&&e.fell&&e.side===j
   if(e.lamps[j]||smashed&&e.timer>.33){
     const x=j?8535:7985,hot=press&&e.side===j
     c.save()
     if(press&&!hot)c.globalAlpha=e.state==='mark'?clamp(1-(e.duration-e.timer)/.31,0,1):e.state==='drop'?clamp(1-e.timer/.45,0,1):0
     stageLight(x,195+(smashed?310*(.60-e.timer)/.27:sin(t*3+j)*5),hot)
     c.restore()
   }
 }
 if(e.state==='mark'){
   glow(e.target,510,286,'#ff3a7043')
   for(let i=0;i<36;i++)rect(e.target-360+i*20,503,16,10,'#ff6792')
   for(let i of [-1,1])line(e.target+i*359,514,e.target+i*359,141,'#ff6987a2',4)
 }else if(e.state==='press'||e.state==='drop'){
   drawStagePress(c,e.target,514,e.state==='press'?1-e.timer/1.40:1,e.state==='drop'?.60-e.timer:-1,t)
 }
 // Draw the single cut-in over backstage machinery, but behind the playable foreground.
 if(press&&e.state!=='drop')drawStageCut(c,art.keystroke,8260,e.side,e.state==='mark'?.68-e.timer:2.08-e.timer)
}
function execute(e){
 if(e.state!=='broken'||e.done)return
 learned('finish')
 show=0;impact(e,true,'counter',13,.13);p.hp=min(s.max,p.hp+1);p.inv=1;p.heavy=true;p.atkKey='charged';p.atk=T.ATTACKS.charged;p.swing=.39;p.length=.49;p.dir=sign(e.x-p.x)||1;flash=.16;flashType=0
 spawnGhost('#ffd966')
 if(e.phase===1)reprise(e);else win(e)
}
function timeToBossStrike(e){
 if(!s.arena||!e||e.done||projected(e))return 99
 if(e.state==='wind')return max(0,e.timer)+.08
 if(e.state==='strike'&&!e.hit)return max(0,e.timer-.26)
 return 99
}
function timeToShot(){
 if(!s.arena||!shots.length)return 99
 let best=99
 for(const f of shots){
   if(f.back||!f.vx)continue
   const dist=(p.x-f.x)*sign(f.vx)
   if(dist>-20)best=min(best,max(0,dist)/abs(f.vx))
 }
 return best
}
function clashWindowSec(){
 return (+$('#timing').value||90)/1000
}
function startSwing(big=false,forcedStep=0){
 learned('swing')
 p.deflect=0;p.defend=false;p.chargePose=false
 const b=activeBoss(),air=!p.ground
 let key='atk1',step=1
 if(big){
   key='charged';step=3
 }else if(air){
   key='air';step=4
 }else{
   if(forcedStep>0)step=forcedStep
   else if(p.link>0&&p.chain>=1&&p.chain<=2)step=p.chain+1
   else step=1
   // 快棒保護：銀狼快落刀或彈幕逼近時，第 3 段慢揮自動切回快棒 atk1，保證拚刀時機一致
   if(step===3&&min(timeToBossStrike(b),timeToShot())<T.FAST_CLASH_LEAD)step=1
   key=step===1?'atk1':step===2?'atk2':'atk3'
 }
 const atk=T.ATTACKS[key]
 const bAtkId=s.arena&&b?(b.atkId||0):-1
 p.swingFresh=p.lastSwingT>=T.CLASH_FRESH_GAP||p.lastSwingVs!==bAtkId
 p.lastSwingVs=bAtkId;p.lastSwingT=0
 p.atkKey=key;p.atk=atk;p.batReach=null;p.heavy=key==='charged'||key==='atk3'
 p.length=atk.dur;p.swing=atk.dur;p.aid++;p.bounce=p.clash=p.buf=0;p.clashCancel=false
 p.chain=step;p.link=key==='charged'||key==='air'?0:atk.dur+T.COMBO_KEEP
 p.swish=false;p.ghostCd=0
 // 前踏補距離（貼近銀狼時不穿模；空中揮棒保留原本水平速度）
 if(!air&&atk.lunge>0){
   const gap=s.arena&&b&&!b.done&&!projected(b)?(b.x-p.x)*p.dir:999
   if(!(gap>0&&gap<100&&abs(b.y-p.y)<90)){
     p.vx=p.dir*max(atk.lunge,abs(p.vx)*.5)
   }
 }
 // 刀光與判定開啟時間精準同步
 const arcR=key==='charged'?118:key==='atk3'?100:key==='air'?84:key==='atk2'?84:78
 const arcCol=p.heavy?'#ffd966':'#7defff'
 addSlashArc(arcR,arcCol,p.heavy,atk.on)
}
// A buffered swing may turn toward the returning outline. Damage remains
// disabled until the solid sprite and the live health bar return together.
function canFaceBoss(e){
 return abs(e.x-p.x)<T.CLASH_AUTO_FACE&&(!projected(e)||e.state==='drop'&&e.timer<=.12)
}
function startRoll(dir,wasHurt=false){
 interrupt()
 p.dir=dir||p.dir
 p.roll=T.ROLL_TIME;p.cd=T.ROLL_TIME+T.ROLL_GAP;p.inv=max(p.inv,T.ROLL_INVULN)
 p.rollDodged=false;p.vx=p.dir*T.ROLL_SPEED;p.ghostCd=0
 snd('roll',1,1.12);burst(p.x,p.y-35,mint,12,190)
 spawnGhost('#5deeff')
 if(wasHurt){
   addFloat(p.x,p.y-112,'受身翻滾!',mint)
   ring(p.x,p.y-42,mint,74)
 }
}
function move(dt){
 const a=Number(on('right'))-Number(on('left')),priorGround=p.ground,prevDir=p.dir
 const jumpNow=on('jump')
 for(let k of ['cd','inv','roll','rollBuf','hurtRoll','stun','shove','bounce','clash','swing','buf','queue','coy','hang','rep','land','link','turn','orbTime','mid','flip','ghostCd'])p[k]=max(0,p[k]-dt)
 p.lastSwingT+=dt
 p.recoil=moveToward(p.recoil,0,T.RECOIL_DECEL*dt)
 p.orbs=p.orbs.map(v=>max(0,v-dt))
 if(s.arena)defend(dt)
 if(p.ground){p.air=s.double?1:0;p.coy=T.COYOTE_TIME;p.flip=0}
 if(edge.jump)p.queue=T.INPUT_BUFFER
 if(edge.hit)p.buf=T.INPUT_BUFFER
 if(edge.roll)p.rollBuf=T.INPUT_BUFFER

 // 翻滾（支援常規翻滾、攻擊取消翻滾，以及受擊後的「受身翻滾」）
 if(p.rollBuf>0&&!p.roll&&p.cd<=0&&(!p.stun||p.hurtRoll>0)){
   startRoll(a||p.dir,p.stun>0)
 }

 const atkAge=p.swing>0?p.length-p.swing:0
 const canCancelAtk=!p.swing||p.clashCancel||p.bounce>0||atkAge>=(p.atk?.cancel??.30)

 if(!p.stun&&!p.roll){
  if(p.queue&&p.bounce){
   p.vy=-1135;p.vx=(a||p.dir)*365;p.queue=p.bounce=p.swing=p.clash=p.coy=0;p.clashCancel=false;p.boost=true;p.ground=null;p.charging=false;p.chargePose=false;p.flip=T.FLIP_TIME;ring(p.x,p.y,mint);snd('double')
  }else if(p.queue&&canCancelAtk&&((p.coy||p.air)&&!p.boost||p.boost&&p.air&&p.vy>-500)){
   p.queue=0
   if(on('down')&&['bridge','organ'].includes(p.ground?.[4])){learned('drop');p.y+=9;p.vy=185;p.coy=0;p.ground=null;p.swing=0;p.clashCancel=false}
   else{
    learned('start')
    const dbl=!p.coy
    if(dbl){
      p.air=0;p.flip=T.FLIP_TIME
      ring(p.x,p.y,mint,76);burst(p.x,p.y,mint,14,220)
      p.vy=-T.DOUBLE_JUMP_SPEED
    }else{
      // 預輸入跳躍若起跳當下已放開鍵，直接給小跳
      p.vy=-T.JUMP_SPEED*(jumpNow?1:T.JUMP_TAP_MULT)
      burst(p.x,p.y,gold,8,130)
    }
    p.coy=0;p.ground=null;p.swing=0;p.clashCancel=false;p.rep=.09;p.mid=.16;snd(dbl?'double':'jump')
   }
  }
  if(p.buf&&!p.roll&&canCancelAtk){
    let b=activeBoss()
    if(s.arena&&b.state==='broken'&&abs(p.x-b.x)<185&&abs(p.y-b.y)<135){p.buf=0;execute(b);return}
    // 空中連續揮棒不超過一輪，除非著地或拼刀取消
    const allowAir=p.ground||p.clashCancel||p.bounce>0||!p.swing||p.chain!==4
    if(allowAir){
      if(a)p.dir=a
      else if(s.arena&&shots.some(f=>!f.back&&(p.x-f.x)*f.vx>=0&&abs(f.x-p.x)<250))p.dir=guardFacing()
      else if(s.arena&&canFaceBoss(b))p.dir=sign(b.x-p.x)||p.dir
      if(s.matinee&&p.y===1670&&abs(p.x-3150)<120)p.dir=sign(3150-p.x)||p.dir
      if(!s.bell&&p.y===510&&abs(p.x-bell[0])<=132)p.dir=sign(bell[0]-p.x)||p.dir
      if(s.rail&&!s.circuit&&abs(p.x-5925)<150&&p.y===514)p.dir=sign(5925-p.x)||p.dir
      if(!s.organ&&abs(p.x-organ[0])<=155&&p.y>840&&p.y<1050)p.dir=sign(organ[0]-p.x)||p.dir
      for(const [x,y] of [...chimes,[carRoof[0]+133,carRoof[1]]])
       if(p.ground&&abs(p.x-x)<=134&&abs(p.y-y)<12)p.dir=sign(x-p.x)||p.dir
      if(p.rehearsal?.age>0&&p.y>640&&!p.rehearsal.back)p.dir=1
      const dock=dockRange()
      if(dock>=0)p.dir=sign(docks[dock][0]-p.x)||p.dir
      const forced=p.clashCancel?(p.chain===1?2:1):0
      startSwing(false,forced);p.charging=true;p.charge=0
    }
  }
  if(p.charging){
   let old=p.charge;p.charge+=dt
   if(p.charge>=T.CHARGE_POSE_TIME&&!p.swing)p.chargePose=true
   if(old<T.CHARGE_TIME&&p.charge>=T.CHARGE_TIME){snd('charge',.72,1.15);burst(p.x,p.y-92,gold,16,190)}
   if(!on('hit')){
     const full=p.charge>=T.CHARGE_TIME
     p.charging=false;p.chargePose=false;p.charge=0
     if(full&&!p.roll)startSwing(true)
   }
  }
 }
 // 揮棒音效隨連段變調
 if(p.swing&&!p.swish&&p.length-p.swing>=(p.atk?.on??.05)){
   p.swish=true
   const rate=p.atkKey==='atk2'?1.22:p.atkKey==='atk3'?.85:p.atkKey==='air'?1.15:p.atkKey==='charged'?.92:1.08
   snd(p.heavy?'heavy':'bat',1,rate)
 }
 // 比例削速小跳：放開跳躍鍵瞬間乘以 JUMP_CUT (0.45)，俐落不黏
 if(p.jumpHeld&&!jumpNow&&p.vy<0&&!p.boost&&!p.castTime&&!p.orbTime&&!p.rep){
   p.vy*=T.JUMP_CUT
 }
 p.jumpHeld=jumpNow

 if(a&&!p.castTime&&!p.roll&&!p.swing&&!p.stun&&!p.clash)p.dir=a
 if(p.dir!==prevDir)p.turn=.048

 // 水平移動：告別黏滯緩動，對標 Godot 瞬時響應 + 翻滾線性衰減 + 揮棒走位
 const speed=+$('#speed').value||T.RUN_SPEED
 if(p.roll){
   p.vx=moveToward(p.vx,0,T.ROLL_DECEL*dt)
   if(p.ghostCd<=0){p.ghostCd=T.GHOST_INTERVAL;spawnGhost('#5deeff')}
 }else if(p.stun){
   p.vx=moveToward(p.vx,0,T.ATK_DECEL*dt)
 }else if(p.swing){
   if((p.heavy||p.atkKey==='air')&&p.length-p.swing<.26&&p.ghostCd<=0){
     p.ghostCd=T.GHOST_INTERVAL
     spawnGhost(p.heavy?'#ffd966':'#7defff')
   }
   if(a){
     const top=p.ground?min(T.ATTACK_MOVE_SPEED,speed*.62):speed
     const acc=p.vx*a<top?T.ATK_ACCEL_UP:T.ATK_DECEL
     p.vx=moveToward(p.vx,a*top,acc*dt)
   }else{
     p.vx=moveToward(p.vx,0,T.ATK_DECEL*dt)
   }
 }else{
   const top=p.chargePose?min(T.CHARGE_MOVE_SPEED,speed*.55):speed
   p.vx=moveToward(p.vx,a*top,(p.ground?T.GROUND_ACCEL:T.AIR_ACCEL)*dt)
 }

 if(p.castTime>0){p.castTime=max(0,p.castTime-dt);if(p.roll||p.stun||p.ground||p.swing)p.castTime=0;else p.vx=p.flightX+a*52}
 if(p.eject&&!p.stun&&!p.roll){p.eject=max(0,p.eject-dt);if(!a)p.vx=p.launchDir*216}
 if(p.orbTime&&!p.roll&&!p.stun)p.vx=a?a*(speed+250*p.orbTime/.48):p.orbDir*403
 const oldX=p.x
 p.x=clamp(p.x+(p.vx+p.recoil)*dt,s.arena?W-1240:32,s.open?W-50:gates-70)
 // Walls are the sides of solid viaducts. Never push a falling player through a pillar.
 if(p.y>510&&p.y<1184&&oldX>=1557&&oldX<=2003)p.x=clamp(p.x,1586,1974)
 if(p.y>514&&p.y<1184&&oldX>=2777&&oldX<=4873)p.x=clamp(p.x,2807,p.y>1080&&oldX<3440?3423:4843)
 if(p.y>=1184&&p.y<=1670&&oldX>=1270&&oldX<3440)p.x=clamp(p.x,p.y>1490?1327:1586,3423)
 if(p.y>514&&p.y<1184&&oldX>=5357&&oldX<=7273)p.x=clamp(p.x,5387,p.y<640?6883:7243)
 if(p.y<0&&oldX>5050)p.x=clamp(p.x,5060,7243)
 if(p.y>506&&oldX>1032&&oldX<1153)p.x=clamp(p.x,1035,p.y>550?1149:gates-70)
 if(p.y>1670&&p.y<2060){
   if(oldX<1759)p.x=clamp(p.x,1326,1742)
   if(oldX>=2940)p.x=clamp(p.x,2956,3424)
 }
 if(p.y>=2060)p.x=clamp(p.x,1326,5340)
 if(p.y>2540&&oldX>=2258&&oldX<2420&&p.y<2710)p.x=max(2274,p.x)
 // Keep the descending player on the open side of the projection house.
 if(p.y>2562&&oldX<2420)p.x=min(p.x,2403)
 if(p.y>2540&&oldX>=3150&&oldX<3570)p.x=max(3166,p.x)
 // 非對稱重力：上升輕快 (2110)，下落加重 (2860) 不飄
 const y0=p.y,grav=p.vy<0?T.GRAVITY_UP:T.GRAVITY_FALL
 p.vy=min(T.MAX_FALL_SPEED,p.vy+dt*grav);p.y+=p.vy*dt;p.ground=null
 // 頭頂擦邊擠出 (Corner Correction ±14px)，擦到天花板邊角自動滑過
 const hitCeil=(yC,l,r)=>{
   if(y0>=yC&&p.y<yC&&p.x>=l&&p.x<r){
     if(p.x-l<=T.CORNER_NUDGE)p.x=l-1
     else if(r-p.x<=T.CORNER_NUDGE)p.x=r+1
     else{p.y=yC;p.vy=0}
   }
 }
 hitCeil(640,6884,7260)
 hitCeil(2060,1742,2956);hitCeil(2060,3424,99999)
 hitCeil(1184,1974,2807)
 hitCeil(1490,1280,1586)
 for(const o of platforms()){
   const [x,,w]=o,y=surface(o,p.x)
   const grounded=o===priorGround&&p.ground===null&&(o[4]==='organ'||abs(y0-surface(o,oldX))<.1)&&p.vy>=0
   if(p.vy>=0&&p.x>=x-12&&p.x<=x+w+12&&(grounded||y0<=y+.01&&p.y>=y)){
     if(!priorGround&&p.vy>315){p.land=abs(p.vx)>60?.08:.137;snd('land',min(1,p.vy/895));burst(p.x,y,'#d8d2b8',5,90)}
     p.ground=o;p.y=y;p.vy=0;p.boost=false;p.castTime=p.eject=0;p.flip=0
   }
 }
 // Pop-up organ stops support the feet but never form walls.
 if(s.arena&&!on('down')&&p.vy>=0){
   for(const q of podiums(activeBoss())){
     if(p.x<q.x-6||p.x>q.x+q.w+6||q.y>=513)continue
     if(priorGround?.[4]==='stop'&&priorGround[0]===q.x||y0<=q.y+3&&p.y>=q.y){
       p.y=q.y;p.vy=0;p.ground=[q.x,q.y,q.w,8,'stop'];p.boost=false;p.land=.06;p.flip=0
     }
   }
 }
 if(!s.organ&&p.x>2090&&p.x<2530&&p.y<404&&p.vy<0&&!p.ground)p.triedHigh=true
 const prev=p.stride
 p.stride+=abs(p.x-oldX)/235;p.run=clamp(p.run+(abs(p.vx)>45&&p.ground?dt*15:-dt*14),0,1)
 if(p.ground&&!p.roll&&!p.stun&&!p.swing&&Math.floor(p.stride*2)>Math.floor(prev*2))snd('step')
 if(p.y>(p.x>1270&&p.x<3440||p.y>=2000?3280:1170)||hazard.some(([x,y,w,h])=>p.x>x&&p.x<x+w&&p.y>=y+10&&p.y<y+h+90))hurt(0,true)
}
// Hold the steel-to-bat contact pose through hit-stop, then let both recover.
function bindWeapons(e){
 const d=clamp((abs(p.x-e.x)-153)/2,-15,12)
 e.flinch=e.brace=0;p.contact={id:e.id,state:'contact',x:e.x-p.dir*d,y:e.y,dir:-p.dir,px:p.x+p.dir*d,py:p.y}
}
// 1:1 對標 Godot _swing_timing：支援 CLASH_LATE 等待 + 防亂揮縮窗 + 精準拚刀
function swingTiming(e,late=0){
 if(p.swing<=0||e.aid===p.aid||p.dir!==-e.dir)return ''
 const age=p.length-p.swing,on=p.atk?.on??.05
 if(p.swingFresh&&age<on&&on-age<=T.CLASH_LATE-late)return 'wait'
 const openFor=age-on
 const win=p.swingFresh?clashWindowSec():T.CLASH_WINDOW_MASH
 if(openFor>=0&&openFor<=win){
   const perf=min(T.CLASH_PERFECT,win*.6)
   return p.swingFresh&&openFor<=perf?'perfect':'clash'
 }
 return ''
}
function clash(e,precise=false){
 const heavy=e.red,final=heavy||e.left<=1
 p.clashStreak++;const heat=min(p.clashStreak-1,4)
 p.dir=sign(e.x-p.x)||1;p.charging=false;p.chargePose=false
 p.lastSwingT=99 // 拚刀成功，下一棒重新算「看準」
 p.clashCancel=true // 拚完立刻允許接下一棒，無縫跟上連刀
 p.bounce=.26;p.clash=.15;p.swing=0;p.vx=0
 p.recoil=-p.dir*(final?T.CLASH_PUSH*.65:T.CLASH_PUSH)
 p.inv=max(p.inv,T.CLASH_INVULN)
 p.deflect=p.repeat=p.stun=p.buf=0;e.aid=p.aid;s.clashes++
 if(precise){s.hint.parry=1;s.parries++}
 slashArcs=[]
 const pitchRate=1+.06*heat
 const stopDur=final?.13:.085
 const shakeAmt=final?12:7+heat
 impact(e,precise||final,precise?'parry':'clash',shakeAmt,stopDur,pitchRate)
 if(final)snd('heavy',.75,.88)
 bindWeapons(e)
 const midX=(p.x+e.x)*.5,midY=p.y-68
 ring(midX,midY,precise?gold:mint,final?116:precise?104:74)
 burst(midX,midY,precise?gold:mint,20+heat*4,340+heat*30)
 addFloat(midX,midY-46,precise?(heavy?'完美拚刀!':'精準拚刀!'):p.clashStreak>1?'連拚 ×'+p.clashStreak:'拚刀!',precise?gold:mint)
 playChorus()
 if(!heavy&&e.left>1){
   e.left--;e.strikeWait=0;pose(e,'wind',.44)
 }else{
   pose(e,'stun',heavy?1.02:precise?.88:.68)
   e.kick=-e.dir*(final?T.CLASH_FINAL_PUSH*.42:T.CLASH_PUSH*.42)
   p.clashStreak=0
 }
 const poiseGain=(heavy&&precise?T.POSTURE_CLASH_HEAVY:precise?T.POSTURE_CLASH_PERFECT:T.POSTURE_CLASH)+heat*T.POSTURE_CLASH_STEP
 pressure(e,poiseGain)
 if(heavy&&precise){
   cut=Counter.hold;stop=0;p.contact=null;answer=0
 }
}
function triggerPerfectDodge(e){
 p.rollDodged=true;p.inv=max(p.inv,T.PERFECT_DODGE_INVULN)
 stop=.045;addShake(5)
 ring(p.x,p.y-50,mint,96);burst(p.x,p.y-52,gold,14,240)
 snd('parry',.72,1.25)
 addFloat(p.x,p.y-114,'極限閃避!',mint)
 if(e&&!e.done&&e.state!=='broken')pressure(e,T.POSTURE_DODGE)
}
// 回傳 true 表示已結算；回傳 false 表示球棒差一點點到，稍等 CLASH_LATE 再判
function swordContact(e){
 if(!e.sweep){
   const timing=swingTiming(e,e.strikeWait||0)
   if(timing==='wait')return false
   if(timing==='perfect'||timing==='clash'){clash(e,timing==='perfect');return true}
 }
 if(p.roll>0&&p.inv>0&&!p.rollDodged){
   triggerPerfectDodge(e)
   return true
 }
 if(p.inv>0)return true
 hurt(e.dir)
 return true
}
function beginBlade(e,style){
 e.atkId=(e.atkId||0)+1;e.strikeWait=0
 e.red=style==='overhead';e.sweep=style==='sweep'
 e.left=style==='pair'?2:1
 pose(e,'wind',e.red?1.00:e.sweep?.88:e.count<=1?.96:.69)
}
function nextMove(e,dist){
 e.returnKneel=false
 e.count++;e.red=e.sweep=false;e.left=1
 if(e.phase===2){
   if(e.count===1||e.count===4){startSalvo(e);return}
   if(e.count===3){startCrossfire(e,e.round%2===1);return}
 }
 const seq=e.sequence||0
 if(e.phase===1&&dist>295&&e.count>1&&e.last!=='shot'&&seq%6!==1){
   e.last='shot';pose(e,'cast',1.0);snd('charge');return
 }
 let style=e.phase===2?(e.round%2?'overhead':'sweep'):
    ['single','overhead','pair','sweep','pair','overhead'][seq%6]
 e.sequence=seq+1;e.last=style
 if(style==='overhead'){
   e.red=true;e.from=e.x
   const side=sign(p.x-e.x)||1
   const behind=p.x+side*132
   e.dest=behind>=e.l&&behind<=e.r?behind:clamp(p.x-side*132,e.l,e.r)
   pose(e,'blink',.36);snd('phase',.45);return
 }
 beginBlade(e,style)
}
function isLinked(e){return e.state==='burst'||e.state==='salvo'}
function blocks(e,dx){
 return isLinked(e)||dx*e.dir<=0&&(e.state==='rest'||e.state==='wind'||e.state==='strike')
}
// The lift is a visual anticipation only. Never award a block before contact.
function guardPose(e){
 const dx=e.x-p.x
 if(e.done||projected(e)||e.state==='broken'||e.state==='blink'||e.state==='retreat'||e.state==='reboot')return
 if(e.state==='strike'&&!e.hit||e.state==='wind'&&e.timer<=.11)return
 if(e.brace>0){
   const elapsed=.28-e.brace
   const frame=elapsed<.035?4:elapsed<.084?5:elapsed<.134?6:elapsed<.173?7:elapsed<.22?8:elapsed<.25?2:1
   return {frame,dir:e.braceDir,cannon:e.braceGun,kind:e.shoving?'push':'guard',elapsed}
 }
 if(p.stun||!p.swing||e.aid===p.aid||!blocks(e,dx)||e.state==='strike'||e.state==='wind'&&e.timer<.21)return
 const u=1-p.swing/p.length
 if(u>=.21||abs(dx)>(p.heavy?169:151)||dx*p.dir< -23||abs(p.y-e.y)>=103)return
 return {frame:1+Math.floor(3*u/.21),dir:sign(-dx)||e.dir,cannon:isLinked(e)}
}
function hitBoss(e){
 if(e.done||e.state==='broken'||projected(e)||p.swing<=0||e.aid===p.aid||p.stun)return
 const atk=p.atk||T.ATTACKS.atk1,age=p.length-p.swing,dx=e.x-p.x
 if(age<atk.on||age>atk.off||abs(dx)>atk.reach+26||dx*p.dir<-32||abs(p.y-e.y)>=114)return
 // 銀狼的刀馬上落下時讓位給拚刀，避免先結算普通命中又吃刀
 if(p.swingFresh&&!e.sweep&&timeToBossStrike(e)<=clashWindowSec())return
 if(e.state==='strike'&&!e.hit||e.state==='wind'&&e.timer<.11)return
 e.aid=p.aid
 const front=dx*e.dir<=0
 const protectedNow=blocks(e,dx)
 p.batReach=clamp(dx*p.dir-(protectedNow?39:17)-84,-12,26)
 // 蓄力重擊能直接打斷銀狼蓄勢/施法
 if(p.atkKey==='charged'&&['wind','cast'].includes(e.state)&&!isLinked(e)){
   pose(e,'stun',.62);addFloat(e.x,e.y-115,'破勢重擊!',gold)
 }
 if(protectedNow&&p.atkKey!=='charged'){
   e.flinch=e.stiff=0;e.brace=.28;e.braceDir=sign(-dx)||e.dir;e.braceGun=isLinked(e);e.blockCount++
   const wrist=e.x+e.braceDir*39
   p.blockTouch={x:wrist,y:e.y-68,dir:p.dir}
   ring(wrist,e.y-68,mint,46);burst(wrist,e.y-68,mint,10,200);snd('clash',.85,1.08);stop=.055;addShake(4)
   const linked=isLinked(e)
   if(!linked)pressure(e,min(99-e.poise,p.heavy?10:6))
   // 對標 Godot：待機被連砍時，銀狼彈開玩家並搶攻（不再造成玩家失衡硬直）
   e.shoving=linked||e.blockCount>=2
   if(e.shoving){
     e.blockCount=0
     p.recoil=-p.dir*(T.CLASH_PUSH*1.25);p.swing=0;p.clashCancel=true;p.clash=.12
     snd('clash',1,1.18);addShake(6)
     if(e.state==='rest'){
       e.dir=sign(p.x-e.x)||e.dir
       beginBlade(e,'single')
     }
   }
   return
 }
 const exposed=e.state==='recover'||e.state==='stun'||!front
 e.blockCount=0;e.brace=0
 const dmg=atk.dmg+(exposed?1:0)
 impact(e,p.heavy,p.heavy?'hit_heavy':'hit',atk.shake,atk.stop,p.heavy?.96:1.02)
 if(p.heavy)slashArcs=[]
 // 玩家後座力（往前推鍵時減半）+ 空中命中上彈
 const pushIn=(Number(on('right'))-Number(on('left')))*p.dir>0
 p.recoil=-p.dir*atk.recoil*(pushIn?.6:1)
 if(p.atkKey==='air')p.vy=min(p.vy,-T.AIR_HIT_BOUNCE)
 e.kick=p.dir*atk.push*.55
 pressure(e,atk.posture*(exposed?T.PUNISH_MULT:1),dmg)
}
function enemy(e,dt){
 if(e.done||!s.arena)return
 const dx=p.x-e.x,dy=p.y-e.y,dist=abs(dx),toward=sign(dx)||e.dir
 const walking=e.walking;e.walking=false
 for(const k of ['stiff','brace','flinch','seal'])e[k]=max(0,e[k]-dt)
 e.timer-=dt
 if(e.kick){e.x=clamp(e.x+e.kick*dt,e.l,e.r);e.kick*=Math.exp(-dt*7)}
 if(e.state==='broken'){
   if(e.timer<=0){e.poise=58;e.h=max(1,e.h);pose(e,'rest',.55)}
   return
 }
 if(playStage(e,dt))return
 if(!e.seal&&e.state!=='stun')e.poise=max(0,e.poise-dt*(2+13*e.h/e.max))
 if(e.state==='rest'){
   e.dir=toward
   if(e.timer<=0){
     if(dist>132&&(e.phase===2?e.count===1&&e.round%2===0:dist<296||e.count===0||e.last==='shot')){
       e.walking=true;e.run=walking?e.run+dt:0;e.walk+=dt*1.52
       e.x=clamp(e.x+toward*dt*266*min(1,.42+e.run*7),e.l,e.r)
     }else nextMove(e,dist)
   }
 }else if(e.state==='cast'){
   if(e.timer>.36)e.dir=toward
   if(e.timer<=0){shoot(e);pose(e,'recover',.92)}
 }else if(e.state==='wind'){
   if(e.timer>flashLead(e)){
     e.dir=toward
     if(dist>145)e.x=clamp(e.x+toward*dt*147,e.l,e.r)
   }
   if(!e.warn&&e.timer<=flashLead(e)){e.warn=true;snd(e.red?'warn_red':'warn')}
   if(e.red&&e.timer<.10&&e.warn===true){e.warn=2;snd('warn_red',1.15,.95)}
   if(e.timer<=0){pose(e,'strike',.34);snd('enemy',.68)}
 }else if(e.state==='strike'){
   if(!e.hit&&e.timer<=.26){
     const reach=e.sweep?206:e.red?194:172
     if(dist<=reach&&dx*e.dir>=-20&&dy>(e.sweep?-40:-110)&&dy<92){
       const resolved=swordContact(e)
       if(!resolved&&e.strikeWait<T.CLASH_LATE){
         e.strikeWait+=dt
       }else{
         e.hit=true
       }
     }else{
       e.hit=true
       if(e.sweep&&dy<=-40)s.hint.swept=1
     }
     if(mode!=='play'||e.state!=='strike')return
   }
   if(e.timer<=0){
     e.strikeWait=0
     if(e.left>1){e.left--;pose(e,'wind',.43)}
     else pose(e,'recover',e.red?.86:.62)
   }
 }else if(e.timer<=0){
   e.red=e.sweep=false;pose(e,'rest',.24)
 }
 if(abs(e.x-p.x)<57&&abs(p.y-e.y)<96&&!p.roll&&!p.inv){
   const away=sign(p.x-e.x)||e.dir
   p.x=clamp(e.x+57*away,W-1240,W-50)
   e.x=clamp(p.x-57*away,e.l,e.r)
 }
 hitBoss(e)
}
// Walk up to an overlook: keep both the near landing and the route below in frame.
function overlook(x){
 return 76*clamp((x-1110)/255,0,1)*clamp((3490-x)/285,0,1)
}
// At the lip of the cut, reveal the floor that curves out of the opposite
// wall. Both coordinates depend on position, so approaching from either side
// works, and a jump leaves the framing gradually without triggering a cut.
function cuttingView(x,y){
 const smooth=v=>{const u=clamp(v,0,1);return u*u*(3-2*u)}
 return smooth((x-1880)/342)*smooth((2730-x)/256)*smooth((y-2280)/210)*smooth((2930-y)/275)
}
function cuttingCameraY(goal,x,y){
 return ease(goal,Math.min(2336,y-205),cuttingView(x,y))
}
function followX(){
 const shot=p.bank?.key||(p.lookBank?.until>t?p.lookBank.key:'')
 if(p.y>1750){
  if(p.beam||p.y===2540&&p.x>2800)return 2540
  return ease(clamp(p.x-610+clamp(p.vx*.17,-55,55),1050,4200),1550,cuttingView(p.x,p.y))
 }
 if(p.y>985&&p.x<3490){
   const look=clamp((p.y-1490)/142,0,1)
   const side=shot==='vault'?-1:shot==='matinee'?1:0
   const bridge=clamp((2200-p.x)/295,0,1)*clamp((p.y-1060)/210,0,1)
   return clamp(ease(p.x-640+185*bridge,1690+side*263,look*clamp((440-abs(p.x-2326))/200,0,1)),930,2250)
 }
 if(p.y<0&&p.y>-325&&abs(p.x-1720)<288){
   const side=shot==='westStar'?-1:shot==='eastStar'?1:0
   return 1080+side*224
 }
 if(p.y<265&&p.x<3100)return clamp(p.x-640+(p.x<2520&&p.x>2080&&p.y>95?-146:0),0,2200)
 if(p.ride)return 3208
 if(p.x>4900&&p.y<=305&&!p.eject&&(p.y<60||p.castTime||p.ground?.[4]==='belfry')){
   const west=p.ground?.[4]==='belfry'||p.ground===spires[2]||p.castTime||p.vx<0||p.ground===spires[0]||p.ground===spires[3]
   return clamp(p.x-(west?786:554),4250,W-1280)
 }
 const rightBank=clamp((p.x-2800)/330,0,1)*clamp((p.y-510)/220,0,1)
 const forward=rightBank*clamp((3750-p.x)/410,0,1)*310
 const center=p.x-562+clamp(p.vx*.15,-52,52)+forward
 if(p.y>735&&p.x>=3590&&p.x<4860){
   if(s.double&&!s.t2)return 3450
   const focus=ease(3070,3600,clamp((p.x-3590)/490,0,1))
   return p.x>3940?focus:Math.max(focus,center)
 }
 if(p.x>=4850&&p.x<=7090){const weight=clamp((p.x-4850)/315,0,1)*clamp((6630-p.x)/490,0,1);return center+66*clamp(1-abs(p.x-6660)/400,0,1)+weight*(p.dir===1?209:65)+clamp((p.x-4870)/302,0,1)*clamp((5610-p.x)/205,0,1)*137}
 return clamp(center,0,W-1280)
}
function sim(dt){
 if(mode==='win'){arrival+=dt;cx=ease(cx,3920,dt*1.65);return}
 if(mode==='dead'){freeze-=dt;if(freeze<=0)respawn();return}
 if(mode==='map'){moveMap(dt);return}
 if(mode!=='play')return
 if(p.knockdown){trapTick(dt);return}
 p.wake=max(0,(p.wake||0)-dt)
 if(cut>0){
  if(edge.hit&&!answer){learned('counter');answer=Counter.follow;snd('counter')}
  if(answer>0){
   answer=max(0,answer-dt)
   if(answer===0){
    const e=units[0];cut=0
    if(e.state==='broken'){execute(e)}
    else{impact(e,true,null);pressure(e,22,7);startSwing(true);e.aid=p.aid;flash=.17;flashType=0}
   }
  }else cut=max(0,cut-dt)
  edge={};return
 }
 if(stop>0){
   // 頓幀期間照樣吃進輸入緩衝，徹底杜絕吞鍵
   if(edge.jump)p.queue=T.INPUT_BUFFER
   if(edge.hit)p.buf=T.INPUT_BUFFER
   if(edge.roll)p.rollBuf=T.INPUT_BUFFER
   shake=max(0,shake-T.SHAKE_DECAY*dt*.4)
   stop-=dt;if(stop<=0)p.contact=p.blockTouch=null;edge={};return
 }
 t+=dt;s.time+=dt;show=max(0,show-dt);flash=max(0,flash-dt);shake=max(0,shake-T.SHAKE_DECAY*dt)
 p.lift=max(0,p.lift-dt)
 rollCar(dt);moveCabin(dt)
 if(p.elevator){liftRide(dt);edge={};return}
 if(p.ride)rideTick(dt);else if(p.aim)focusReturn(dt);else if(p.grip)climb(dt);else move(dt)
 if(mode!=='play'||p.knockdown)return
 if(!p.ride&&!s.arena){checkGrip(dt);clockwork(dt)}
 if(mode!=='play')return
 if(!p.ride)explore(dt)
 for(const e of units){enemy(e,dt);if(mode!=='play')return}
 waves(dt);story(dt);visit()
 const targetX=followX()
 const look=on('down')?156:0
 let targetY=clamp(p.y-484+look,-185,465)
 if(!p.ground&&p.vy<0)targetY=min(cy,clamp(p.y-228,-192,465))
 if(!p.ground&&p.vy>=0)targetY=clamp(max(cy,p.y-470+min(112,p.vy*.17)),-185,465)
 if(p.ground&&p.ground[1]===510&&!look)targetY+=overlook(p.x)
 if(p.ground&&p.y>=790&&!look)targetY=clamp(p.y-438,350,465)
 if(p.ride)targetY=-88
 if(p.lift>0)targetY=min(targetY,345)
 if(p.ground&&p.ground[4]==='organ')targetY=clamp(p.y-418+look,150,420)
 if(p.grip)targetY=clamp(p.y-374,56,465)
 if(p.x>=4850&&p.x<=7080&&!p.grip)targetY=corridorY(targetY,look)
 if(p.x>4900&&p.y<380&&!p.ride){
   const up=clamp((380-p.y)/116,0,1)
   targetY=ease(targetY,clamp(p.y-434+look+min(105,max(0,p.vy)*.13),-1494,30),up)
 }
 if(p.x<3460&&!p.ride&&!p.eject){
   if(p.y<=285)targetY=clamp(p.y-(p.ground?428:350)+look,-1070,-60)
   if(p.y>918&&p.x>=1280)targetY=clamp(p.y-398+look,465,1206)
   if(p.y>960&&p.y<1260&&p.x<3440&&p.boost)targetY=p.y-486
   if(p.boost&&p.vy<0&&p.x>=2940&&p.y>700)targetY=p.y-520
 }
 if(p.y>1640&&!s.arena){
   const deep=clamp((p.y-1640)/160,0,1)
   const peek=p.ground&&p.y===1670&&(p.x<1758||p.x>2940)&&p.ground[4]==='bridge'
   targetY=peek?1420+look:ease(targetY,clamp(p.y-407+look+(p.vy>450?68:0),1206,2700),deep)
   if(p.boost&&p.vy<0)targetY=p.y-492
 }
 if(p.grip&&p.grip.index>=4)targetY=clamp(p.y-350,465,2700)
 if(p.ground?.[4]==='car'&&!look)targetY=2152
 if(p.y>2280&&!p.boost)targetY=cuttingCameraY(targetY,p.x,p.y)
 if(s.arena)targetY=22
 const camX=s.arena?W-1280:targetX
 cx=ease(cx,camX,dt*5.6)
 cy=ease(cy,targetY,dt*(p.boost&&p.vy<-550?10:p.ground?4.8:p.vy>350?7:3.2))
 for(const q of particles){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vy+=620*dt;q.life-=dt}
 particles=particles.filter(q=>q.life>0)
 for(const a of fx)a.life-=dt
 fx=fx.filter(a=>a.life>0)
 for(const g of ghosts)g.life-=dt
 ghosts=ghosts.filter(g=>g.life>0)
 for(const f of floats){f.y-=42*dt;f.life-=dt}
 floats=floats.filter(f=>f.life>0)
 for(const a of slashArcs)a.t+=dt
 slashArcs=slashArcs.filter(a=>a.t<a.dur)
 edge={}
}
function rect(x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function text(s,x,y,size,col=white,align='center',face='Microsoft JhengHei',bold=600){c.fillStyle=col;c.textAlign=align;c.font=bold+' '+size+'px "'+face+'",sans-serif';c.fillText(s,x,y)}
function line(x,y,X,Y,col,w=2){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function dot(x,y,r,col,stroke=false){c.beginPath();c.arc(x,y,r,0,TAU);if(stroke){c.strokeStyle=col;c.lineWidth=1.7;c.stroke()}else{c.fillStyle=col;c.fill()}}
function gem(x,y,r,col){c.save();c.translate(x,y);c.rotate(PI/4);rect(-r*.7,-r*.7,r*1.4,r*1.4,col);c.restore()}
function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');rect(x-r,y-r,2*r,2*r,g)}
function fade(x,y,w,h,col){let g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,col);g.addColorStop(1,'#04092100');rect(x,y,w,h,g)}
function board(x,y,w,h){let g=c.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#282139fa');g.addColorStop(.6,'#0b1429fa');g.addColorStop(1,'#302441fa');rect(x,y,w,h,g);for(let a of [x,x+w])for(let b of [y,y+h]){gem(a,b,5,gold);line(a,b,a+(a===x?39:-39),b,gold,2)}line(x+w*.28,y+5,x+w*.72,y+5,'#f0c38355');c.strokeStyle='#d4b67d78';c.lineWidth=1;c.strokeRect(x+.5,y+.5,w,h);gem(x,y,4,gold);gem(x+w,y+h,4,gold)}
function shoot(e){let d=e.dir;shots.push({x:e.x+76*d,y:e.y-72,vx:490*d,back:false,life:3.1});ring(e.x+76*d,e.y-72,rose);snd("shot")}
function waves(dt){
 const e=activeBoss()
 if(!s.arena||cut||projected(e)||e.state==='broken'){shots=[];return}
 for(const f of shots){
   f.x+=f.vx*dt;f.life-=dt
   if(f.life<=0)continue
   if(f.source!==undefined&&f.back){
     const d=drone(e,f.source);f.y+=(d.y-f.y)*min(1,dt*10)
     if((f.vx<0&&f.x<=d.x+18)||(f.vx>0&&f.x>=d.x-18)){
       f.life=0;popDrone(e,f.source);ring(d.x,d.y,mint,92)
     }
   }else if(f.source!==undefined&&podiums(e).some(q=>f.x>q.x-12&&f.x<q.x+q.w+12&&f.y>=q.y)){
     f.life=0;ring(f.x,f.y,mint,69);snd('clash',.42)
   }else if(f.back){
     if(f.duo){
       f.vx=sign(e.x-f.x)*abs(f.vx)
       f.y=ease(f.y,e.y-68,dt*9)
     }
     if(abs(f.x-e.x)<53){
       f.life=0
       if(f.duo){
         // Keep the next round visible and preserve the same hit pause.
         stop=.095;snd('counter',.78);burst(f.x,f.y-18,f.solid?gold:mint,7,126)
       }else{impact(e,true,'counter');burst(f.x,f.y,mint)}
       if(f.duo){
         e.returns++;if(f.solid)e.clean++
         if(e.returns===2&&e.clean>0&&(e.state==='recover'||e.state==='rest')){
           e.returnKneel=true;pose(e,'stun',1.25)
         }
       }
       pressure(e,f.duo?(f.solid?15:8):22,f.duo?(f.solid?3:2):5)
     }
   }else if(p.y>f.y-5&&p.y<f.y+120){
     const dx=f.x-p.x,front=p.dir*f.vx<0
     const returning=front&&dx*p.dir>-14&&p.swing>0&&abs(dx)<132&&p.length-p.swing<.22
     if(returning){
       const age=p.length-p.swing,on=p.atk?.on??.05
       f.solid=!f.duo||age>=on&&age<=on+.12
       const tint=f.solid?gold:'#b8bbff'
       if(f.duo&&f.solid){snd('bell',.54);p.sweet={x:f.x,y:f.y,until:t+.14}}
       playChorus();f.back=true;f.vx*=-1.65;ring(f.x,f.y,tint,f.solid?94:48);burst(f.x,f.y,tint);snd('reflect',f.solid?1:.58,f.solid?1.12:1);stop=f.solid?.07:.035;addShake(f.solid?6:3)
     }else if(abs(dx)<32){
       f.life=0
       if(p.roll>0&&p.inv>0&&!p.rollDodged)triggerPerfectDodge(e)
       else if(p.inv<=0)hurt(sign(f.vx))
     }
   }
 }
 shots=shots.filter(f=>f.life>0&&f.x>W-1300&&f.x<W)
}
function drawWaves(){if(p.sweet&&p.sweet.until>t){
 const {x,y,until}=p.sweet
 const k=clamp((until-t)/.14,0,1)
 glow(x,y,52*k,'#ffd361e8');gem(x,y,13*k,white)
 for(let i=0;i<4;i++)line(x+11*cos(i*PI/2),y+11*sin(i*PI/2),x+(13+23*k)*cos(i*PI/2),y+(13+23*k)*sin(i*PI/2),gold,3)
 }
 for(let f of shots){let col=f.back?(f.solid===false?'#b8bbff':gold):f.source!==undefined||f.duo?mint:rose;c.save();c.translate(f.x,f.y);c.scale(sign(f.vx),1);glow(0,0,85,col+'ab');for(let j=-1;j<=1;j++){line(-75,j*14,9,0,col,3);line(-21,j*25,10,0,white,2)}gem(0,0,14,col);gem(0,0,9,white);c.restore()}}
function train(x,y,alpha,scale=1){
 c.save();c.globalAlpha=alpha;c.translate(x,y);c.scale(scale,scale);c.rotate(-.065)
 if(scale===1)line(-1260,9,1460,9,'#b8d4ee63',1)
 else{
   // The elevated line ends against the nearest pier. Its dark, tapering edge is never a foothold.
   rect(-467,8,718,9,'#1d213b')
   rect(-467,17,718,2,'#927464')
   for(let n=0;n<3;n++){
     const x=-467+n*240
     c.fillStyle='#181c3899';c.beginPath();c.moveTo(x,14);c.lineTo(x,147);c.bezierCurveTo(x+20,-14,x+220,-14,x+240,147);c.lineTo(x+240,14);c.fill()
     line(x,15,x,302,'#211e3bbf',11)
     line(x+4,26,x+4,296,'#68547086',3)
     if(n===2)line(x+240,15,x+240,301,'#211e3ba0',12)
   }
 }
for(let i=0;i<4;i++){let X=-151*i;
rect(X,-45,142,45,'#171930');rect(X,-40,142,2,'#d8a378');rect(X,-8,142,2,gold);rect(X,-48,142,3,'#3c3858')
for(let j=0;j<7;j++){rect(X+7+19*j,-34,13,17,'#ffd298');rect(X+7+19*j,-34,13,4,'#fffde4');glow(X+13+19*j,-26,18,'#ffbf6178')}
for(let j of [22,119]){dot(X+j,2,6,'#080d25');dot(X+j,2,4,'#b08160',true)}}
c.fillStyle='#171930';c.beginPath();c.moveTo(137,-50);c.quadraticCurveTo(185,-54,216,-3);c.lineTo(136,0);c.fill()
c.beginPath();c.moveTo(132,-49);c.quadraticCurveTo(186,-56,217,-5);c.strokeStyle='#dcb170';c.lineWidth=3;c.stroke()
for(let i=0;i<3;i++)rect(145+11*i,-38+i*2,8,14-i,'#f7cb90')
line(141,-10,209,-10,gold,3);line(145,-16,196,-16,'#cc9262',2)
dot(196,-21,14,'#6a4143');dot(196,-21,11,gold);dot(196,-21,7,white)
glow(196,-21,67,'#ffe996d2')
line(12,-47,28,-65,'#aa9166',3);line(28,-65,45,-47,'#aa9166',3);c.restore()
}
const underCanvas=document.createElement('canvas');underCanvas.width=640;underCanvas.height=360
const underSky=underCanvas.getContext('2d')
// The original velvet stage remains around the edges. A fan of moving
// shutters reveals the city behind the dial when the console takes control.
function secondCurtain(e){
 const k=e.state==='reboot'?clamp((1-e.timer/e.duration)*1.22,0,1):1
 if(!k)return
 const open=k*k*(3-2*k),focus=projected(e)
 c.save()
 rect(0,0,1280,720,'rgba(9,8,47,'+.48*open+')')
 c.beginPath()
 for(let j=0;j<36;j++){
   const h=14*j,edge=2*Math.floor((560-Math.max(0,12-j)*15-Math.max(0,j-25)*7)*open/2)
   c.rect(640-edge,h,edge*2,14)
 }
 c.clip()
 drawSky(c,cx,cy,clock,'midnight')
 rect(0,0,1280,516,focus?'#101237f0':'#0e0d36be')
 glow(640,205,363,focus?'#2c196556':'#532cab80')
 for(const sign of [-1,1]){
   c.save();c.translate(640,0);c.scale(sign,1)
   for(let j=0;j<5;j++){
     const x=180+j*62
     line(x,0,x,130-j*15,'#765cbb70',3)
     line(x,130-j*15,x+95,225-j*15,'#765cbb70',3)
     line(x+95,225-j*15,x+95,301,'#765cbb70',3)
     gem(x+95,301,5,'#9374cdb1')
   }
   for(let j=0;j<4;j++){
     const y=202+44*j
     rect(178,y,135+33*j,3,'#9174e353');rect(310+33*j,y,6,6,'#85bafa83')
   }
   c.restore()
 }
 // Broken clock and an 8-bit calling card. Keep the lower third empty for fire lanes.
 c.save();c.translate(640,207)
 for(let i=0;i<12;i++){
   c.rotate(PI/6);rect(-3,-126,6,13,'#a194e378');rim(0,0,131,'#8a7ad580',3,0,.44)
 }
 const mask=['11000000000000011','11110000000001111','11111100000111111','01111111111111110','01111111111111110','00100111111001100','00110011110011100','00011111111111000','00001111111110000','00000110001100000','00000011111000000','00000001110000000']
 c.globalAlpha=focus?.21:.60
 mask.forEach((row,j)=>{
  const slip=k<1?Math.round(sin(j*4+t*9)*(1-open)*52):0
  for(let i=0;i<row.length;i++)if(row[i]==='1')rect((i-8)*10-5+slip,j*10-60,10,9,j<6?'#b68aff':'#729aea')
 })
 c.restore()
 for(let j=0;j<80;j++)rect(j*123%1100+90,76+((j*93+t*(9+j%17))%260),2+2*(j%3),4,'#9eb1ff54')
 c.restore()
 c.save()
 for(const side of [-1,1]){
   c.save();c.translate(640,0);c.scale(side,1)
   for(let j=0;j<36;j++){
     const x=2*Math.floor((560-Math.max(0,12-j)*15-Math.max(0,j-25)*7)*open/2)
     rect(x,14*j,6,14,k<1?'#9aebff':'#8059bd')
     rect(x+12,14*j,3,14,'#eeb48499')
   }
   c.restore()
 }
 c.restore()
}
function background(){
 const pit=clamp((cy-110)/191,0,1),opera=s.win?0:clamp((cx-6400)/820,0,1),city=clamp((cx-685)/705,0,1)
 drawSky(c,cx,cy,clock,'atrium')
 if(city)drawSky(c,cx,cy,clock,'midnight',city)
 if(opera)drawSky(c,cx,cy,clock,'opera',opera)
 if(s.arena&&activeBoss().phase===2)secondCurtain(activeBoss())
 // Looking down reveals the gallery below the street, without ghosted buildings.
 const horizon=682-cy*1.64
 if(horizon<820){
  underSky.setTransform(.5,0,0,.5,0,0);underSky.clearRect(0,0,1280,720)
  drawSky(underSky,cx,cy,clock,'submerged')
  underSky.save();underSky.globalCompositeOperation='destination-in'
  const mask=underSky.createLinearGradient(0,horizon-56,0,horizon+72)
  mask.addColorStop(0,'#0000');mask.addColorStop(1,'#000')
  underSky.fillStyle=mask;underSky.fillRect(0,0,1280,720);underSky.restore()
  c.drawImage(underCanvas,0,0,1280,720)
 }
 if(!s.win&&!s.arena&&pit<1){
   // The parked train appears through the atrium window, then beyond the last gap.
   if(cx>2620&&cx<4740){
     const a=clamp((cx-2620)/470,0,1)*clamp((4740-cx)/430,0,1)
     train(1060-(cx-2620)*.22,236-cy*.14,.9*a*(1-pit),.78)
   }
 }
 if(cx>5610&&cx<7160&&!s.win&&pit<.35)train(gates-cx-287,236-cy*.14,.88*clamp((cx-5610)/400,0,1)*clamp((7160-cx)/240,0,1),.8)
 if(!s.win&&!s.arena)rect(0,0,1280,720,'#060b2535')
 if(s.win)train(-120+arrival*525,322+sin(clock*1.5)*3,1)
}
const icon=(i,x,y,w)=>Actor.icon(c,i,x,y,w)
// A torn train ticket. In the world each piece exposes a matching serrated edge.
function passPart(id,x,y,size,center=false){
 const dir=id==='t1'?-1:1
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(size/80,size/80)
 if(center)c.translate(-dir*17,0)
 c.beginPath();c.moveTo(dir*45,-36);c.lineTo(0,-36)
 for(let j=0;j<=10;j++)c.lineTo(j%2?4:-3,j*6-30)
 c.lineTo(dir*45,36);c.closePath();c.clip()
 icon(1,0,0,80)
 for(let j=0;j<6;j++)line(-2,-18+j*6,3,-15+j*6,'#fff0c4',2)
 c.restore()
}
function journeyPass(x,y,size){
 for(const id of ['t1','t2']){
   c.save();c.globalAlpha*=s[id]?1:.21
   passPart(id,x,y,size)
   c.restore()
 }
}
// Split curtain and a Roman II match the phase label above the stage.
function encoreMark(x,y){
 rect(x-21,y-14,42,28,'#160e2b')
 for(const d of [-1,1]){
   rect(x+(d<0?-19:10),y-12,9,24,'#9d315d')
   line(x+d*18,y-11,x+d*12,y+3,'#ff8786',3)
   rect(x+d*4-2,y-8,4,16,gold)
 }
 rect(x-8,y-9,16,2,white);rect(x-8,y+7,16,2,white)
}
function relic(id,x,y){
 const col=(id==='nova'||id==='heart'||id==='encore'||id==='crown')?rose:id==='double'?mint:gold
 y-=64+6*sin(2.6*clock+x)
 if(id==='t1'||id==='t2'){
  y+=id==='t1'?15:-5
  glow(x,y,78,'#fda74fb5');glow(x,y,49,'#fdd187e4')
  passPart(id,x,y,85,true)
  for(let i=0;i<3;i++){
   const a=(clock*.45+i/3)%1
   gem(x+sin(5*a+i)*26,y+35-a*71,3*sin(PI*a),white)
  }
  return
 }
 glow(x,y,81,col+'6b')
 for(let k=0;k<4;k++){let a=clock*.96+k*PI/2;gem(x+cos(a)*48,y+sin(a)*34,3,col)}
 icon(itemArt[id],x,y,id==='double'?87:(id==='heart'||id==='encore')?46:58)
 if(id==='reel')encoreMark(x,y-49)
}
function rim(x,y,r,color,w,lo=0,hi=TAU){
 c.beginPath();c.arc(x,y,r,lo,hi);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
// A bank of keys echoes the bell at the entrance. The brass striker is at bat height.
function drawMusicBox(){
 if(cx<3020||cx>4740||cy<125)return
 const [x,y]=organ,awake=s.organ,near=abs(p.x-x)<=155&&p.y>840&&p.y<1050
 const bright=awake?mint:gold
 c.save();c.translate(x,y)
 for(let j=-5;j<=5;j++){
  const h=87+(5-abs(j))*23+sin(j*9)*15,X=j*17
  rect(X-8,-h,16,h+17,'#201629');rect(X-6,-h,12,h+7,'#744350')
  rect(X-5,-h,3,h,'#c48158');rect(X-2,-h,2,h,'#6e4b50')
  for(let k of [0,6,29])rect(X-8,-h+k,16,3,'#dfac68')
  rect(X-4,-h+15,8,9,awake?'#93f9e2':'#201530')
  if(awake)glow(X,-h+18,23+15*sin(t*6-j),'#7cffe46c')
 }
 for(let j of [-1,1]){
   rect(j*77-15,-34,30,115,'#3c2239');rect(j*77-12,-26,24,104,'#8a4947')
   rect(j*77-8,-27,5,101,gold);gem(j*77,-36,19,'#c6904a');gem(j*77,-36,11,bright)
 }
 rect(-80,-30,160,110,'#28192d');rect(-94,76,188,8,'#aa6a42')
 for(let j=0;j<15;j++){
   const n=awake&&sin(t*5+j)>.62?4:0
   rect(-75+j*10,30+n,9,22-n,n?mint:'#f7d19c')
   if(![2,6].includes(j%7))rect(-70+j*10,28,7,13,'#21192b')
 }
 rect(-86,53,172,6,'#b07a4e')
 glow(0,-8,near||awake?107:66,awake?'#60feda8a':'#ffb44599')
 dot(0,-9,38,'#24182e');rim(0,-9,36,'#cf8851',6);rim(0,-9,31,bright,2)
 icon(0,0,-8+sin(t*2)*2,48)
 for(let i=0;i<3;i++){
   const k=(t*.67+i/3)%1
   c.globalAlpha=sin(PI*k)*(awake?.88:.55)
   const a=sin(8*k+i*2)*24,b=-39-k*81
   dot(a,b,5,bright);line(a+4,b,a+4,b-14,bright,3);line(a+4,b-14,a+11,b-11,bright,3)
 }
 c.restore()
}
function spotCue(){
 if(quiet||mode!=='play'||p.radio&&p.radio.id!=='departure'||show>0||cut||p.grip||p.aim||p.stun||p.roll||s.arena)return
 let label='',x=p.x-cx,y=p.y-cy-164
 if(p.ride&&!s.hint.exit&&!s.crown&&guide('eject')){label=btn('空白  跳出','A  跳出');x=640;y=617}
 else if(p.ground&&!p.swing&&!p.near){
   if(s.time<4&&p.x<950&&!s.bell&&!s.organ&&guide('start',3.6)){
     label=btn('A／D  移動　　 空白  跳躍','左搖桿  移動　　 A  跳躍')
     x=640;y=626
   }
   else if(!s.organ&&abs(p.x-organ[0])<155&&p.y>840&&p.y<1050&&guide('swing'))label=btn('J  敲響','X  敲響')
   else if(!s.bell&&abs(p.x-bell[0])<132&&p.y===510&&guide('swing'))label=btn('J  敲鈴','X  敲鈴')
   else if(dropLesson()&&guide('drop'))label=btn('↓ ＋ 空白  下穿','↓ ＋ A  下穿')
 }
 if(!label)return
 c.save();c.font='600 17px "Microsoft JhengHei"'
 const w=c.measureText(label).width+37
 x=clamp(x,w*.5+8,1272-w*.5);y=clamp(y,112,665)
 rect(x-w/2,y-17,w,34,'#080e21eb');rect(x-w/2,y+16,w,2,gold)
 text(label,x,y+6,17,white);c.restore()
}
function drawCapsule(x,y,i){
 const lit=dockLive(i)
 c.save();c.translate(x,y);c.scale(i?-1:1,1)
 if(!lit)c.globalAlpha=.68
 const brass=lit?'#ecac56':'#a18169',shine=lit?'#ffe598':'#b8a48e'
 // Pinball pedestal and fan-shaped fairings on the two sides of a glass carriage.
 for(const side of [-1,1]){
  c.save();c.scale(side,1)
  for(let j=0;j<3;j++){
    const x=81-j*10,y=-27+j*14
    line(39,19+j*7,x,y,'#1f1635',15)
    line(39,19+j*7,x,y,brass,10)
    line(40,20+j*7,x,y,'#8b4c40',5)
    line(40,16+j*7,x-1,y-4,shine,2)
  }
  for(let j=0;j<4;j++){
   rect(7+j*3,49+j*7,33+j*3,9,'#291934')
   rect(10+j*3,50+j*7,26+j*3,4,j===1?'#9d5444':brass)
  }
  c.restore()
 }
 rect(-62,71,124,7,'#241930');rect(-56,72,112,3,shine)
 c.save();c.rotate(-.47)
 rect(35,-29,43,58,'#231837');rect(45,-23,25,46,'#6b4566')
 for(let j=0;j<3;j++){
  rect(48+j*10,-26,6,52,brass);rect(48+j*10,-23,2,46,shine)
 }
 rect(77,-19,5,38,lit?mint:'#704950')
 c.restore()
 dot(0,0,64,'#14152d');rim(0,0,58,'#84413a',9);rim(0,0,60,brass,4)
 rim(0,0,58,shine,2,3.35,5.9)
 dot(0,0,53,lit?'#75434a':'#342a43')
 rim(0,0,51,lit?'#ffe496':'#715247',3)
 if(lit){
  glow(1,-5,89,'#ffd67a86')
  rim(0,0,46,'#f7ae56',7,1.3,4.4)
  rim(0,0,46,'#ffdc78',5,5.66,7.49)
  glow(0,0,59,'#58ffebaf');icon(4,0,sin(3*t)*2,80)
 }else{gem(0,0,22,'#6e5360');gem(0,0,18,'#382c46')}
 rim(0,0,44,lit?white:'#988390',4,3.52,4.15)
 dot(-13,-44,3,shine)
 for(let j=0;j<5;j++){
  const a=.68+j*.455
  dot(58*cos(a),58*sin(a),4,'#402440')
  dot(58*cos(a),58*sin(a),2.2,lit?white:brass)
 }
 gem(0,58,13,'#291831');gem(0,58,10,brass);gem(0,58,6,lit?mint:'#734344')
 c.restore()
}
function drawPinball(){
 if(!s.resonate&&!p.ride&&p.x<3850){docks.forEach(([x,y],i)=>drawCapsule(x,y,i));return}
 c.save()
 const [x,y]=reflector,i=p.ride?.i??(p.x>x?1:0)
 const close=dockRange()>=0||p.ride
 c.globalAlpha=close?.95:.48
 for(const [a,b] of docks){
  line(a,b,x,y,'#0e253ab5',8)
  line(a,b,x,y,'#48e8cbab',4)
  line(a,b,x,y,'#deffedd8',1.6)
 }
 for(let j=0;j<6;j++){
  const a=(t*.47+j/6)%1
  const [u,v]=ridePoint({i},.18+loadTime+.96*a)
  if(abs(u-x)<35||abs(u-docks[0][0])<83||abs(u-docks[1][0])<83)continue
  glow(u,v,18,'#54ffcc8c');gem(u,v,4,'#d9fff3')
 }
 c.globalAlpha=1
 c.save();c.translate(x,y);c.rotate(.017)
 glow(0,0,70,'#37eec866')
 dot(0,0,37,'#171934');rim(0,0,34,'#cd874a',4);rim(0,0,31,gold,1.7)
 dot(0,0,26,'#2f3863')
 for(const q of [-1,1]){
  gem(0,q*34,7,gold);gem(0,q*34,4,'#954843')
  line(0,q*20,19,0,'#bb7852',3);line(0,q*20,-19,0,'#fcd287',3)
 }
 rect(-51,-7,102,14,'#160f29');rect(-48,-4,96,8,'#47eed5');rect(-45,-4,90,3,white)
 gem(-49,0,6,gold);gem(49,0,6,gold)
 c.restore()
 docks.forEach(([x,y],i)=>drawCapsule(x,y,i));c.restore()
}
function drawPassenger(){
 const r=p.ride,k=clamp(r.age/.15,0,1)*clamp((rideTime-r.age)/.15,0,1),x=p.x,y=p.y-66
 for(let j=4;j>0;j--){
  const [u,v]=ridePoint(r,max(0,r.age-j*.029))
  dot(u,v,(56-7*j)*k,'#84fbff28')
 }
 glow(x,y,111*k+1,'#51cdfc81')
 dot(x,y,66*k,'#15274bbe')
 Actor.sprite(c,'pflight',r.age<.18?0:r.age<.66+loadTime?3:r.age<1.14+loadTime?4:6,p.x,p.y,p.dir)
 if(r.age<=.18+loadTime){
   const charge=clamp((r.age-.18)/loadTime,0,1)
   rim(x,y,75,'#251832d7',8)
   for(let j=0;j<12;j++){const a=j*PI/6-PI/2;rim(x,y,75,charge*12>j?'#ffdc77':'#56476a',5,a,a+.411)}
   glow(x,y,75*charge+1,'#ffe48c6c')
 }
 if(k>.25){
   rim(x,y,65*k,'#94eafa',3);rim(x,y,62*k,white,5,3.55,4.36)
   rim(x,y,62*k,'#ffa0bb',3,4.95,5.94);rim(x,y,64*k,gold,4,.25,1.73)
   dot(x-12,y-57*k,4,white)
 }
}
// Street section through the towers. Bright caps are sampled from the same
// contour as the feet. Dark glazing is recessed behind the playable plane.
function bellStand(x,y,lit,car=false){
 const bright=lit?mint:gold
 c.save();c.translate(x,y)
 for(const side of [-1,1]){
   const a=side*56
   rect(a-5,-102,10,102,'#492b35');rect(a-2,-103,3,103,'#ba825a')
   rect(a-9,-12,18,12,'#ae754a');rect(a-8,-13,16,3,gold)
   line(a,-98,0,-134,'#885841',9);line(a,-102,0,-138,'#edb872',3)
   gem(a,-100,7,gold)
 }
 const u=abs(p.x-x)<143&&abs(p.y-y)<105
 const angle=u?sin(t*5)*.1:0
 c.translate(0,-133);c.rotate(angle)
 rect(-4,0,8,35,'#d99050');gem(0,1,10,bright)
 glow(0,59,u?108:68,lit?'#52e6d389':'#ffb248a1')
 dot(0,60,37,'#281931');rim(0,60,36,'#b5693d',6);rim(0,60,32,bright,3)
 icon(0,0,60,49)
 if(!car)for(let j=0;j<3;j++){const a=(t*.85+j/3)%1;c.globalAlpha=sin(PI*a);gem(-48-72*a,25-65*a+12*a*a,7,bright)}
 c.restore()
}
function roofline(o){
 const [x,y,w]=o
 for(let u=x;u<x+w;u+=8){
   const v=2*Math.round(surface(o,u)/2),d=min(8,x+w-u)
   rect(u,v,d,29,'#101125');rect(u,v,d,4,'#fff2ca');rect(u,v+4,d,6,'#96cadd')
   rect(u,v+10,d,9,'#394368');rect(u,v+20,d,4,'#b97c55')
   if((u-x)%72===0)rect(u,v+2,2,12,'#896658')
 }
}
function towerArt(back=false){
 if(s.arena)return
 if(cx+1280>5100&&cx<7300){
  c.save()
  if(back){
   for(const o of spires.slice(0,5)){
    const [x,y,w]=o
    if(x>cx+1300||x+w<cx-20||y>cy+736)continue
    // Broad Art Deco window bays under each parapet end at the floor beneath.
    const end=[264,510,509,-252,-24][spires.indexOf(o)]
    const left=x+36,right=x+w-36
    c.save()
    const mid=x+w/2
    // Leave the street open under the tower. The two piers stop behind
    // the grating, whose lip is painted in the foreground pass.
    if(o===spires[2]){
      const spring=278,r=174
      c.beginPath();c.rect(left-16,y-4,w-40,514-y+4)
      c.moveTo(mid-r,520);c.lineTo(mid-r,spring)
      c.arc(mid,spring,r,PI,TAU);c.lineTo(mid+r,520);c.closePath();c.clip('evenodd')
    }
    // Recess each window behind a stepped arch and shade the foot of the facade.
    const shade=c.createLinearGradient(0,y+54,0,end)
    shade.addColorStop(0,'#090e20');shade.addColorStop(.65,'#20213c');shade.addColorStop(1,'#0b0c1f')
    rect(left,y+13,right-left,end-y,shade)
    for(let k=0;k<4;k++){
     const a=left+14+k*(right-left-18)/4,b=(right-left-40)/4
     c.save()
     c.beginPath();c.arc(a+b/2,y+96,b/2,PI,TAU);c.lineTo(a+b,end);c.lineTo(a,end);c.closePath()
     c.strokeStyle='#6a4d50';c.lineWidth=7;c.stroke();c.clip()
     rect(a,y+55,b,end-y-50,'#1d2846')
     rect(a+4,y+64,b-8,end-y-61,'#111832')
     for(let j=0;j<3;j++){
      const v=a+10+j*(b-17)/3
      rect(v,y+75,4,end-y-72,j===1?'#394360':'#212f50')
     }
     for(let v=y+106;v<end-15;v+=98){
      rect(a+3,v,b-6,5,'#403550')
      if((k+v)%3===0)rect(a+9,v-28,b-18,22,'#8c575466')
     }
     c.restore()
    }
    for(const a of [left,right]){
     rect(a-9,y+30,18,end-y-22,'#101128');rect(a-4,y+30,4,end-y-22,'#564152')
     for(let j=0;j<3;j++)rect(a-15+j*3,y+46+j*8,30-6*j,5,'#936247')
    }
    if(w>400||y<-700){
     const v=y+160,r=min(88,w*.21)
     dot(mid,v,r+8,'#111126');rim(mid,v,r,'#986342',6);rim(mid,v,r-7,'#bb945d',2)
     for(let j=0;j<24;j++){
      const th=TAU*j/24,a=r-(j%2?16:28)
      line(mid+a*cos(th),v+a*sin(th),mid+(r-12)*cos(th),v+(r-12)*sin(th),'#9f7756',4)
     }
     for(const th of [3.9,5.74])line(mid,v,mid+.64*r*cos(th),v+.64*r*sin(th),'#cf9857',5)
     gem(mid,v,12,'#e4b069');gem(mid,v,6,mint)
    }
    const dim=c.createLinearGradient(0,end-min(200,(end-y)*.62),0,end)
    dim.addColorStop(0,'#060d2100');dim.addColorStop(1,'#090f26db')
    rect(left-9,y+68,right-left+18,end-y-58,dim)
    c.restore()
    if(o===spires[2]){
      const spring=278
      c.save()
      for(const [r,col,size] of [[198,'#251930',21],[202,'#976654',3],[188,'#c08c5f',5],[175,'#6e4752',12],[171,'#e4ac6c',3]]){
        rim(mid,spring,r,col,size,PI,TAU)
        for(const side of [-1,1])line(mid+side*r,spring,mid+side*r,514,col,size)
      }
      for(let j=0;j<19;j++){
        const rad=PI+j*PI/18
        gem(mid+189*cos(rad),spring+189*sin(rad),j%3?3:6,j%3?'#b67b4e':'#ffd299')
      }
      for(const side of [-1,1]){
        const a=mid+side*188
        for(const [v,h] of [[274,10],[286,5],[469,4],[485,24]])rect(a-26,v,52,h,'#996447')
        line(a,293,a,460,'#33223b',28);line(a-8,293,a-8,460,'#bd7b51',3)
        line(a+8,293,a+8,460,'#996447',3)
        for(let j=0;j<4;j++){
          const u=mid+side*(128-j*21),v=166-j*11
          line(u,v,u,v+28,'#a87759',2);gem(u,v+32,4,'#f2c07d')
        }
        c.beginPath();c.moveTo(mid,101);c.quadraticCurveTo(mid+side*26,188,mid+side*118,155)
        c.lineTo(mid+side*76,113);c.closePath();c.fillStyle='#632c46';c.fill()
        c.strokeStyle='#bd8758';c.lineWidth=3;c.stroke()
      }
      for(let j=-4;j<=4;j++){
        const a=mid+j*14,h=72-abs(j)*10
        rect(a-6,106-h,12,h,'#492c48');rect(a-3,108-h,5,h-2,'#a97355')
        rect(a-6,106-h,12,4,'#e1aa6f')
      }
      dot(mid,109,25,'#1a1930');rim(mid,109,24,'#b37856',4)
      for(let j=-2;j<=2;j++)rect(mid-12+(j+2)*5,101,4,16,j%2?'#8d6b61':'#efd197')
      c.restore()
    }
    for(let u=x;u<x+w;u+=4){
      const v=surface(o,u),d=min(u-x,x+w-u)
      rect(u,v,4,36+min(32,d),'#15172c')
      if(d%40===0)rect(u,v+26,2,16,'#ac7755')
    }
    for(let u=x+30;u<x+w-26;u+=48){
      const v=surface(o,u)
      line(u,v,u,v-33,'#472b3b',6);gem(u,v-33,5,'#e4ab67')
      if(u+48<x+w-26)line(u,v-30,u+48,surface(o,u+48)-30,'#996046',3)
    }
    roofline(o)
   }
   // The cable spans the gap even when the car is on the opposite bank.
   for(const h of [0,13]){
    line(5500,-504+h,6902,-918+h,'#080e24',7)
    line(5500,-506+h,6902,-920+h,'#b38561',2)
   }
   for(const [x,y] of [[5500,-258],[6902,-530]]){
    const top=x<6000?-504:-918
    for(const side of [-1,1]){
     line(x,top,x+side*42,y,'#151629',19);line(x,top,x+side*42,y,'#89604f',4)
    }
    dot(x,top,26,'#1a1b34');rim(x,top,23,'#cd9668',5);gem(x,top,12,s.chime?mint:gold)
   }
   // The cable is behind the upper walkway. Only the stone rim is walkable.
   roofline(spires[3])
   const [x,y,w]=carRoof,m=x+w/2,top=-504-(m-5500)*414/1402
   for(const a of [-1,1]){
    line(m+a*106,y,m+a*15,top,'#171426',10);line(m+a*106,y,m+a*15,top,'#b37848',3)
    dot(m+a*15,top,12,'#412335');rim(m+a*15,top,11,gold,3)
   }
   rect(x+6,y+16,w-12,96,'#130f23');rect(x+14,y+26,w-28,73,'#853745')
   for(let i=0;i<7;i++){
    rect(x+22+i*33,y+31,26,42,'#321f38')
    rect(x+25+i*33,y+34,20,35,s.chime?'#f6ac56':'#687187')
    rect(x+25+i*33,y+34,20,9,s.chime?'#fff1ba':'#93afc7')
   }
   rect(x+10,y+88,w-20,4,gold);gem(m,y+90,11,mint);roofline(carRoof)
   bellStand(m,y,!!s.chime,true)
   if(!s.aria){
    glow(5830,-1134,126,'#fbb640bc');icon(8,5830,-1134,89)
    rim(5830,-1134,55,gold,4)
   }
   c.restore();return
  }
  for(const [i,[x,y]] of chimes.entries())if(y>cy&&y<cy+870)bellStand(x,y,i?s.chimeEast:s.chime)
  // A cutaway under the ticket counter. Its mouth stays visible from the bridge.
  if(cy+720>550){
   rect(6900,546,372,564,'#080c20')
   for(let j=0;j<6;j++){
    const x=6900+j*58
    rect(x,566,52,280,'#1b203c')
    for(let k=0;k<3;k++){
     const a=x+k*15+6,v=584+Math.round(46*(1+cos(j+.22*k)))
     rect(a,v,12,836-v,'#534055');rect(a+3,v,3,836-v,'#917260');rect(a,v,12,5,'#bc885c')
    }
   }
   for(let x=6900;x<7260;x+=4){
    const h=surface(spires[5],x)
    rect(x,h,4,1120-h,'#090d20')
   }
   roofline(spires[5])
   if(!p.rehearsal&&!s.chorus)for(let j=0;j<8;j++){
    const k=(t*1.6+j*.125)%1
    gem(6862-34*sin(k*PI),545+k*150,3+3*sin(PI*k),s.chorus?'#756573':mint)
   }
   const q=p.rehearsal
   rect(7174,693,68,143,'#251b34')
   for(let i=0;i<2;i++){
     const x=7192+30*i,miss=p.missedNote?.until>t&&p.missedNote.index===i
     gem(x,706,13,'#0b1127')
     if(miss){
       for(const d of [-1,1])line(x-d*8,698,x+d*8,714,rose,5)
     }else{
       const lit=s.chorus||q?.hits>i
       gem(x,706,11,lit?gold:'#91829b')
       gem(x,706,6,lit?white:'#281c33')
     }
   }
   dot(7206,760,40,'#130f22');rim(7206,760,37,'#ce8956',5)
   // A loudspeaker with two unlit beats faces the player.
   rim(7206,760,26,s.chorus?gold:mint,4)
   dot(7206,760,18,'#070b21')
   if(!s.chorus){
     for(let j=0;j<4;j++)rect(7189+j*6,756-j*4,6,9+j*8,q?.wait?mint:'#33819b')
     for(let j=0;j<2;j++){
       const r=12+((t*24+12*j)%24)
       rim(7186,760,r,mint,3,PI-.62,PI+.62)
     }
   }
   if(s.chorus){gem(7206,760,14,gold);gem(7206,760,8,white)}
   else if(q?.wait){
     const span=q.hits?.54:.85
     rim(7206,760,31,white,4,-PI/2,-PI/2+TAU*(1-q.wait/span))
   }
   if(q?.wait)glow(7206,760,80*(1-q.wait),'#78e9eac4')

  }
  c.restore()
 }
 if(back)return
 for(const [i,[x,y]] of notes.entries()){
   if(s['note'+i]||x<cx||x>cx+1280||y<cy||y>cy+800)continue
   const v=y-51+5*sin(t*3+i),hot=p.hp<s.max
   c.save();c.globalAlpha=hot?1:.57
   if(hot){
     const k=sin(t*5+i)
     glow(x,v-8,59+k*9,'#ff8599ad')
     rect(x+12,v-6,14,4,white);rect(x+17,v-11,4,14,white)
   }
   glow(x,v,46,'#ff85998c');dot(x-5,v,8,rose);rect(x,v-26,4,26,rose);rect(x,v-26,13,6,rose)
   rect(x-8,v-4,6,3,white);c.restore()
 }
}
// One physical vocabulary across the station. Brass striking plate, recessed
// receiver, cyan moving linkage. The grip silhouette never carries a bat.
function plate(x,y,r,near,dir=1,offsetY=0){
 c.save();c.translate(x,y);c.scale(dir,1)
 const beat=.5+.5*sin(t*5)
 for(const side of [-1,1]){
  c.save();c.scale(1,side)
  rim(0,0,r+4,'#25132a',9,.22,1.16)
  rim(0,0,r+4,near?'#fff6bc':'#dc8c42',5,.22,1.16)
  for(let j=0;j<3;j++)rect(-r-6,3+j*6,8,4,j===1?gold:'#a76242')
  c.restore()
 }
 if(near){
  const u=r+22+6*beat
  c.translate(0,offsetY)
  glow(u,0,45,'#fbb64670')
  // A short bat rocks towards the contact notch, with no HUD or button label.
  c.translate(u,0);c.rotate(.24+.4*beat)
  line(-8,15,7,-16,'#181126',12)
  line(-8,15,7,-16,gold,5);line(0,0,7,-16,white,9);line(-11,14,-5,17,gold,4)
  gem(-13,-12,4+3*beat,white)
 }
 c.restore()
}
function circuitPath(points,live=false,phase=t*.64%1){
 let total=0
 const lengths=[]
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[x,y]=points[i]
  total+=Math.hypot(x-a,y-b);lengths.push(total)
  line(a,b,x,y,'#15152cb0',6);line(a,b,x,y,live?'#76e6d7ab':'#f0b45f8f',2)
 }
 for(let i=0;i<4;i++){
  const d=phase*total-i*10
  if(d<=0)continue
  const j=lengths.findIndex(n=>n>=d)
  if(j<0)continue
  const [a,b]=points[j],[x,y]=points[j+1],start=lengths[j-1]||0,k=(d-start)/(lengths[j]-start)
  gem(ease(a,x,k),ease(b,y,k),7-i*1.25,i?live?mint:gold:white)
 }
}
function coupling(x,y,dir,live){
 c.save();c.translate(x,y);c.scale(dir,1)
 rect(-15,-1,16,39,'#25182b');rect(-14,4,12,6,'#b57447')
 for(let j=0;j<3;j++){
  rect(-16+5*j,9+j*9,23-5*j,8,'#794d40')
  rect(-16+5*j,9+j*9,23-5*j,3,live?mint:'#d79053')
 }
 c.restore()
}
function machineSignals(){
 if(s.arena)return
 const near=(x,y,d=132)=>inBatReach(x,y,d,sign(x-p.x)||1)
 const show=(x,y,r,ready=true)=>plate(x,y,r,ready,p.x<x?1:-1)
 if(cx<2050&&cy<580){
  const [x,y]=bell
  coupling(1570,510,1,s.bell);coupling(1990,510,-1,s.bell)
  if(!s.bell){
    const hot=near(x,y)
    if(hot)circuitPath([[x+18,y+21],[1548,467],[1559,526]])
    show(x,y,32,hot)
  }else gem(1558,530,6,mint)
 }
 if(!s.organ&&cx<4670&&cx+1280>4370&&cy>110){
   show(...organ,36,near(...organ,155))
 }
 for(const m of machines){
   const [x,y]=m.path[0],[u,v]=m.path.at(-1)
   if(max(x,u)<cx-60||min(x,u)>cx+1340||min(y,v)>cy+810||max(y,v)<cy-320)continue
   const hot=inBatReach(x,y,148)&&bankFaces(m)
   if(m.deck){
     const [a,b,w]=m.deck
     coupling(a,b,1,s[m.key]);coupling(a+w,b,-1,s[m.key])
     const edge=abs(a-u)<abs(a+w-u)?a:a+w
     if(!s[m.key]&&(hot||p.bank?.key===m.key)||p.lookBank?.key===m.key&&t<p.lookBank.until)
       circuitPath([[u,v+27],[u,b+18],[edge,b+18]],!!s[m.key])
   }
   if(p.lookBank?.key===m.key&&p.lookBank.until>t&&m.deck){
     const [a,b,w]=m.deck,k=clamp(1-(p.lookBank.until-t)/.65,0,1)
     const start=abs(a-u)<abs(a+w-u)?a:a+w
     const pos=start+(start===a?1:-1)*w*k
     glow(pos,b,75,'#8cffdf9c');gem(pos,b,10,white)
   }
   if(s[m.key]||p.bank)continue
   if(hot){
     for(let i=1;i<m.path.length;i++){
       const [a,b]=m.path[i-1],[h,k]=m.path[i]
       line(a,b,h,k,'#ecbd793d',3)
     }
     if(m.key==='vault'){
       // Two jaws stay closed until a charged hit or a second strike.
       for(const side of [-1,1]){
        const xx=u+side*(p.charge>.44?56:41)
        line(xx,v-25,xx,v+25,gold,6);line(xx,v,xx-side*12,v,gold,6)
       }
     }
   }
 }
 const pads=new Set()
 for(const m of machines){
  const [x,y]=m.path[0]
  if(s[m.key]||p.bank||pads.has(x)||x<cx-90||x>cx+1370||y<cy-40||y>cy+750)continue
  const aim=machines.some(q=>q.path[0][0]===x&&!s[q.key]&&bankFaces(q))
  pads.add(x);show(x,y,29,inBatReach(x,y,148)&&aim)
 }
 if(s.double&&!p.ride)for(const [i,[x,y]] of docks.entries())if(dockLive(i))show(x,y,65,near(x,y,152))
 if(s.resonate)for(const [i,[x,y]] of orbs.entries())if(p.orbs[i]<=0)show(x,y,32,inBatReach(x,y,152))
 if(p.x>=4850&&p.x<=7360){
   // The mouth of the rehearsal room lights in sequence from the opening
   // in the grating to the return socket. Nothing at the gate is a switch.
   if(!s.chorus&&!p.rehearsal&&p.x>6380&&p.y>=470&&p.y<=870&&p.x<7140){
    circuitPath([[6798,533],[6818,560],[6818,612],[6864,660],[6930,673],[7000,740],[7168,760]],true,t*.54%1)
   }
   if(!s.circuit&&s.rail&&s.double&&!p.bolt)show(5925,407,32,inBatReach(5925,423,150)||near(5925,423,149)&&p.y===514)
   if(!s.rail&&p.y<=550){
    coupling(5370,514,1,false);coupling(6900,514,-1,false)
    circuitPath([[6135,482],[6135,500],[6135,528]],!!p.bolt?.back)
   }
   if(!s.circuit&&p.bolt&&!p.bolt.back&&p.dir===1&&inBatReach(p.bolt.x,441,154))show(p.bolt.x,441,22,true)
   for(const [x,y] of chimes){
    if(y<cy||y>cy+900)continue
    const hot=!!p.ground&&abs(p.y-y)<10&&abs(p.x-x)<135&&s.double
    show(x,y-73,39,hot)
    if(hot){
     const dest=y>0?5980:6530
     for(let j=0;j<13;j++){
       const k=(j+(t*3)%1)*.065
       gem(p.x+(dest-p.x)*k/.88,p.y-52-1250*k+1055*k*k,4,mint)
     }
    }
   }
   const [x,y]=carRoof
   if(y>cy-85&&y<cy+835&&(x===5670||x===6474)){
    show(x+133,y-73,38,p.ground===carRoof)
    if(p.ground===carRoof)circuitPath([[x+133,y-134],[x+133,y-240],[x+133+(x===5670?250:-250),y-240+(x===5670?-74:74)]],true)
   }
   
 }
 if(cy>940&&cx<5300){
   const list=[]
   if(s.matinee)list.push([3150,1600])
   if(s.negative)list.push([1500,3018])
   if(!s.printed){list.push([3060,2456])}
   else {
     list.push([3480,2600],[4970,2600],[5160,2600],[4140,2464])
     if(!s.transfer&&abs(s.carX+159-4140)<258)list.push([4140,2604])
     if(s.transfer&&near(4140,2464))circuitPath([[4140,2426],[4140,2270],[4250,2270]])
     if(p.ground?.[4]==='car'&&(s.transfer||!near(4140,2604,164)))plate(s.carX+159,2722,19,true,p.dir)
   }
   for(const [x,y] of list)if(x>=cx-60&&x<=cx+1340&&y>cy-60&&y<=cy+780)
     show(x,y,33,inBatReach(x,y,x===4140&&y===2604?164:132)&&
       (x===3150?p.y===1670&&abs(p.x-x)<120:x===3060?p.y===2540:x===1500?p.ground?.[5]==='darkroom':
        y===2464?p.ground?.[5]==='catwalk':p.y===2676&&!!p.ground&&(p.ground[4]==='car')===(x===4140)))
 }
}
function track(){
 // Only destinations light up. Bare steps leave the approach to the player.
 for(const [x,y] of anchors){
  if(x<cx-95||x>cx+1360||y<cy||y>cy+832)continue
  const lit=s.cp[0]===x&&s.cp[1]===y
  c.save()
  glow(x,y-52,lit?85:48,lit?'#61efffb3':'#859ddf32')
  rect(x-22,y-7,44,7,'#604439');rect(x-19,y-8,38,3,'#eaa157')
  c.globalAlpha=lit?1:.74;icon(7,x,y-48,50)
  if(lit){glow(x,y-46,20,'#98ffffaa');gem(x,y-46,5,white)}
  c.restore()
 }
 for(const [id,x,y]of stuff)if(!s[id]&&(id!=='reel'||s.vault)&&(id!=='double'||s.organ)&&(id!=='crown'||s.resonate)){
   if(id==='t2'){
     // The ticket is pinned inside the west wind chest until the pipes rise.
     const seat=s.double?surface(returnShelf,x):950
     relic(id,x,seat)
     if(!s.double||p.lift){
      for(const d of [-1,1]){
       line(x+d*54,seat,x+d*54,seat-108,'#93634b',7)
       line(x+d*54,seat-108,x,seat-132,gold,4)
       line(x+d*29,seat-19,x+d*29,seat-111,'#916050',4)
      }
      rim(x,seat-26,14,rose,4);gem(x,seat-26,6,gold)
     }
   }else relic(id,x,y)
 }
 if(cx<1740){
  const [x,y]=bell
  line(x-54,508,x-54,y-51,'#211932',8);line(x-53,y-52,x,y-52,gold,3)
  line(x,y-52,x,y-33,gold,2)
  c.save();c.translate(x,y-32);c.rotate(s.bell?0:sin(clock*3)*.115)
  if(s.bell)c.globalAlpha=.52;else glow(0,32,85,'#ffb75666')
  icon(0,0,32,66);c.restore()
  if(!s.bell){
    const a=Math.pow(max(0,cos(clock*3)),8)
    c.save();c.globalAlpha=a;glow(x+14,y+10,27,'#ffda8bbf')
    gem(x+14,y+10,5,white);line(x+2,y+10,x+26,y+10,gold,2);line(x+14,y-2,x+14,y+22,gold,2);c.restore()
  }
 }
 if(s.double&&cx>2020&&cx<4480)drawPinball()
 if(s.resonate){
  orbs.forEach(([x,y],i)=>{
    if(p.orbs[i]>.35)return
    const v=1-p.orbs[i]/.35
    c.save();c.globalAlpha=v;glow(x,y,94,'#54ffeb67')
    const near=abs(p.x-x)<195&&abs(p.y-y-76)<124
    const bob=y+sin(clock*2+i)*6
    icon(4,x,bob,65)
    for(const d of [-1,1]){
      for(let j=0;j<3;j++){
        const h=bob+j*7-9,reach=55-j*6+(near?8:0)
        line(x+d*24,h,x+d*reach,h-15,near?white:mint,4)
      }
    }
    if(near){
      // Sample the launch, rather than drawing a second collectible.
      for(let k=0;k<8;k++){
        const dt=.106+((t*.92+k*.044)%.352)
        gem(p.x+p.dir*403*dt,p.y-63-1030*dt+1055*dt*dt,3+k*.28,mint)
      }
    }
    c.restore()
  })
 }
 drawMusicBox()
 if(cx+1390>gates)gate()
}
function gate(){
 const x=gates
 for(let k of [-1,1]){
 rect(x+k*88-10,227,20,287,'#252237');rect(x+k*88-2,227,4,287,gold)
 for(let y of [233,258,467,495])rect(x+k*88-14,y,28,7,'#b18764')
 }
 if(!s.open){
  rect(x-78,222,157,292,'#13152dee')
  for(let i=-3;i<=3;i++)line(x+i*21,222,x+i*21,513,'#936b52',3)
  dot(x,368,61,'#14162b');dot(x,368,61,gold,true)
  journeyPass(x,368,88)
 }
 for(let side of [-1,1]){
  for(let j=0;j<3;j++)line(x+side*32,182+j*11,x+side*(114-12*j),156+j*17,'#c99361',5)
 }
 dot(x,182,74,'#111530');dot(x,182,74,'#e4b06d',true);dot(x,182,68,'#8c6133',true)
 icon(8,x,174,110)
 if(s.open)glow(x,364,162,'#ffe9b22f')
}
function reactionPose(e){
 const guard=guardPose(e)
 if(guard)return guard
 if(e.flinch>0&&['rest','recover','stun','cast'].includes(e.state)){
   return {kind:'hit',elapsed:.25-e.flinch,dir:e.hitDir}
 }
}
function drawEnemy(e){
 if(p.contact?.id===e.id){Actor.wolf(c,p.contact,0,t);return}
 if(e.done||projected(e)||!s.open&&!s.arena)return
 const {x,y,state,dir}=e,u=clamp(1-e.timer/e.duration,0,1)
 if(state==='blink'){
   glow(e.dest,447,67,'#ff315a8a');line(e.dest-6,450,e.dest+6,396,rose,3)
 }
 if(state==='cast'){
  const n=min(1,u*1.85),v=8+24*u,X=x+dir*(42+n*34),Y=y-39-33*n
  glow(X,Y,v*2,'#f356a575');dot(X,Y,v,rose,true)
  for(let i=0;i<4;i++)gem(X+cos(i*PI/2+t*7)*v,Y+sin(i*PI/2+t*7)*v,4,white)
 }
 const reaction=reactionPose(e)
 if(e.sweep&&(state==='wind'||state==='strike')){
   const r=state==='strike'?172:65+115*u
   c.save();c.translate(x,y-9);c.scale(dir,1)
   const sweep=c.createLinearGradient(0,0,r,0)
   sweep.addColorStop(0,'#aa5bcc16');sweep.addColorStop(.85,'#df83ffaf');sweep.addColorStop(1,'#f3c3ff36')
   rect(0,-20,r,21,sweep);line(0,-3,r,-3,'#f1abff',3)
   if(e.timer<.52||state==='strike'){
     const j=-18-6*sin(t*10)
     line(r-12,j,r,j-11,white,3);line(r,j-11,r+12,j,white,3)
   }
   c.restore()
 }
 c.save()
 if(e.sweep&&state==='strike')c.translate(0,8*sin(u*PI))
 if(state==='reboot')c.globalAlpha=.69
 if(e.stiff>.051)c.filter='brightness(1.65)'
 if(state==='burst'||state==='retreat')crossArt(e,u)
 const role=state==='broken'?'stun':state==='retreat'?'blink':state==='salvo'||state==='burst'?'cast':state
 if(reaction)Actor.react(c,e,reaction,t)
 else if(state==='recover'&&e.last==='crossfire'&&!e.returnKneel&&shots.some(f=>f.duo&&!f.back))Actor.wolf(c,{...e,state:'cast'},.96,t)
 else if(e.opening&&state==='recover'||e.returnKneel&&(state==='recover'||state==='stun'))Actor.wolf(c,{...e,state:'broken'},.1+u*.89,t)
 else Actor.wolf(c,role===state?e:{...e,state:role},role==='stun'&&state==='broken'?.56:u,t)
 c.restore()
 if(e.red&&(state==='wind'&&e.timer<=flashLead(e)||state==='strike'&&!e.hit))counterFlare(e)
 else if(state==='wind'){
  const col=e.sweep?'#df93fb':white
  if(e.timer<=flashLead(e)){
    const p=clamp((flashLead(e)-e.timer)/.09,0,1),X=x+dir*26,Y=y-130
    glow(X,Y,80,col+'76')
    line(X-39*p,Y,X+39*p,Y,col,3);line(X,Y-24*p,X,Y+24*p,col,3)
    gem(X,Y,4+6*p,white)
    if(e.red)dot(X,Y,15,rose,true)
  }
 }
}
function hero(){
 if(p.knockdown){drawKnockdown();return}
 c.save()
 if(p.inv>.05&&!p.roll&&p.inv<1.25)c.globalAlpha=.87+.12*cos(t*34)
 if(p.ground){c.fillStyle='#0c0c28bb';c.beginPath();c.ellipse(p.x,p.y,41,5,0,0,TAU);c.fill()}
 if(p.guard)glow(p.x,p.y-65,87,'#f8d87642')
 if(p.charging&&p.charge>.45)glow(p.x,p.y-95,61,'#ffde71ab')
 if(p.ride)drawPassenger()
 else if(p.grip)drawGrip()
 else if(p.aim){Actor.sprite(c,'pbat',3,p.x,p.y,p.dir)}
 else if(p.blockTouch&&stop>0){
  const q=p.blockTouch
  Actor.sprite(c,'pbat',6,p.x+q.dir*p.batReach,p.y,q.dir)
  glow(q.x,q.y,41,'#affffff0');gem(q.x,q.y,8,white)
  for(let n=0;n<6;n++){let a=n*PI/3+.3;line(q.x,q.y,q.x+25*cos(a),q.y+25*sin(a),mint,2)}
 }
 else if(p.contact){
  const q=p.contact,x=(q.x+q.px)*.5,y=(q.y+q.py)*.5-66
  Actor.sprite(c,'pbat',6,q.px+6*p.dir,q.py,p.dir)
  glow(x,y,63,'#ffffa8cb');gem(x,y,9,white)
  for(let j=0;j<11;j++){
   let r=(j%2?47:26)*(1.24-stop*5),a=j*2.4
   line(x+cos(a)*4,y+sin(a)*4,x+cos(a)*r,y+sin(a)*r,j%3?gold:white,2)
  }
 }else if(p.shove>0){
   // The bat folds back first. Skid on the heels, then plant a foot.
   const age=p.shoveLength-p.shove
   if(age<.048)Actor.sprite(c,'pbat',6,p.x+p.dir*(6+age*240),p.y,p.dir)
   else if(age<.088)Actor.sprite(c,'pbat',10,p.x+10*p.dir,p.y,p.dir)
   else if(age<.143)Actor.sprite(c,'pflight',5,p.x,p.y-2,p.dir)
   else Actor.sprite(c,'pbat',p.shove>.045?8:9,p.x,p.y,p.dir)
 }else if((p.defend||p.deflect)&&!p.stun&&!p.roll&&!p.clash){
   const k=p.brace>0?1:0
   Actor.sprite(c,'pbat',p.deflect>.125?2:10,p.x-p.dir*k*5,p.y+k*3,p.dir)
   c.save();c.translate(p.x,p.y-61);c.scale(p.dir,1)
   rim(-6,0,68,p.deflect?'#ffe6a5':'#abdeff9a',p.deflect?4:2,-.76,.75)
   if(p.deflect){gem(43,-43,6,white);glow(44,-42,53,'#97faff87')}
   c.restore()
 }else if(p.weak>0)Actor.sprite(c,'pbat',p.weak>.59?11:8,p.x,p.y,p.dir)
 else Actor.player(c,p,t)
 c.restore()
}
const drawOrder=o=>o[1]===3090?3:o[5]==='balcony2'||(o[1]===1370||o[1]<100)&&o[4]!=='bridge'?-1+o[1]/2000:['balcony','canopy','arcade'].includes(o[4])?0:o[4]==='floor'?1:2
function scene(){
 c=world;c.setTransform(0.5,0,0,.5,0,0);c.imageSmoothingEnabled=false
 background()
 const sx=shake>0?Math.round((Math.random()*2-1)*shake):0
 const sy=shake>0?Math.round((Math.random()*2-1)*shake):0
 c.save();c.translate(-2*Math.round((cx+sx)/2),-2*Math.round((cy+sy)/2))
 drawGallery(c,cx,cy,clock);drawVaults();drawCinema(c,cx,cy,clock,s);drawWings(c,cx,cy,s)
 towerArt(true)
 for(const o of [...platforms().sort((a,b)=>drawOrder(a)-drawOrder(b)),...hazard.map(h=>[...h,'spikes'])]){
   const [x,y,w,h]=o
   if(x>cx+1520||x+w<cx-80||y>cy+1210||y+(y<100?1200:o[5]?944:h+330)<cy)continue
   if(o[4]==='car'||o[4]==='spire')continue
   const trim=o[1]===1670&&o[4]==='floor'&&o[5]!=='screen'
   if(trim){c.save();c.beginPath();c.rect(x-28,1390,w+56,670);c.clip()}
   const ceiling=o[0]===1990&&o[4]==='floor'||o[0]===1164&&o[4]==='floor'
   if(ceiling){c.save();c.beginPath();c.rect(x-28,y-420,w+56,(x===1164?1370:1064)-y+420);c.clip()}
   const rising=p.lift&&o[4]==='organ'
   if(rising){c.save();c.beginPath();c.rect(x-48,y-52,w+96,950-y+52);c.clip();c.translate(0,(950-y)*Math.pow(p.lift/.94,2))}
   if(!drawSection(c,o,o[4]==='organ'?o=>o[1]:surface))drawStone(c,...o,clock)
   if(rising||ceiling)c.restore()
   if(trim)c.restore()
 }
 hallSection(c,cx,cy)
 towerArt()
 drawFoam();track();routeArt()
 studioArt()
 if(cx+1280>4860&&cx<7100)drawClockwork()
 machineSignals();stageArt(activeBoss())
 for(const e of units)if(abs(e.x-cx-640)<850)drawEnemy(e)
 if(Actor.drawGhosts&&ghosts.length)Actor.drawGhosts(c,ghosts)
 drawWaves();hero();drawReturnCue()
 // 輕量外圍能量拖尾弧（配合手繪像素刀光關鍵幀，增強速度感不遮擋主畫面）
 for(const a of slashArcs){
   if(a.t<0)continue
   const u=clamp(a.t/a.dur,0,1),e=1-(1-u)**3
   c.save();c.translate(p.x+a.ofsX,p.y+a.ofsY);c.scale(a.dir,a.flip?-1:1)
   c.rotate(-.55+e*1.45);c.globalAlpha=(1-u*u)*.52
   for(let j=0;j<3;j++){
     c.beginPath();c.arc(0,0,a.r-j*5,-1.18+j*.18,.22);c.lineWidth=j?(a.heavy?4:2.5):(a.heavy?2.5:1.5)
     c.strokeStyle=j?a.col+'55':'#fffef0';c.stroke()
   }
   c.restore()
 }
 if(!s.arena&&!p.knockdown){drawFoamSignal();if(cx+1280>4860&&cx<7100)drawLampSignal()}
 for(const q of fx){
   if(q.bridge){
     const v=1-q.life/.65,at=crossing[0]+v*crossing[2]
     c.globalAlpha=sin(PI*v)
     glow(at,crossing[1],89,'#abfffecf');gem(at,crossing[1],8,white)
     for(let j=1;j<8;j++)gem(at-j*16,crossing[1]-8-16*sin(j*.63),3,mint)
   }else{c.globalAlpha=q.life/.32;dot(q.x,q.y,q.size*(1-q.life/.32),q.col,true)}
 }
 for(const q of particles){c.globalAlpha=min(1,q.life*3);line(q.x,q.y,q.x-q.vx*.034,q.y-q.vy*.034,q.col,3)}
 for(const f of floats){
   c.save();c.globalAlpha=clamp(f.life/.28,0,1)
   c.shadowBlur=6;c.shadowColor='#07091f'
   text(f.txt,f.x,f.y,19,f.col);c.restore()
 }
 c.restore();c=screen;c.imageSmoothingEnabled=false;c.drawImage(screenBuffer,0,0,1280,720)
 if(p.knockdown||p.wake){
   const a=p.wake?p.wake/.19:clamp((p.knockdown.age-.61)/.18,0,1)
   rect(0,0,1280,720,'rgba(4,6,19,'+a+')')
 }
 if(p.elevator){const k=p.elevator.time;c.globalAlpha=clamp(min(k/.455,(1.15-k)/.53),0,1);rect(0,0,1280,720,'#080c1a');text('回程　／　'+p.elevator.stop[2],640,364,27,gold);c.globalAlpha=1}
 if(flash)rect(0,0,1280,720,flashType?'rgba(180,0,50,'+flash*.68+')':'rgba(255,235,153,'+flash+')')
}
function strainBar(x,y,w,value,who,mine){
 const col=value>=75?rose:mine?'#7edffd':gold
 const half=(w-6)/2,r=half*clamp(value/100,0,1)
 rect(x-w/2,y-6,w,13,'#100e20df')
 rect(x-half,y-3,2*half,7,'#393244')
 if(r)rect(x-r,y-3,2*r,7,col)
 for(let s of [-1,1])for(let d of [.5,.75,1])rect(x+s*d*half,y-5,2,10,'#15142bbe')
 gem(x,y,7,'#131626');gem(x,y,4,col)
 text(who,x-w*.5-14,y+6,16,col,'right')
}
function duelHUD(e){
 const broken=e.state==='broken'
 text(e.phase===2?'銀狼　Ⅱ　舞台劫持':'星核獵手　銀狼　Ⅰ',640,39,22,white)
 rect(390,53,500,9,'#050919')
 rect(392,55,496,5,'#3d273f');rect(392,55,496*e.h/e.max,5,projected(e)?'#8da6cb':'#d47b95')
 if(projected(e))for(let j=0;j<496;j+=13)line(392+j,60,396+j,55,'#101831b8',3)
 strainBar(640,78,384,e.poise,broken?'破勢':'架勢',false)
 if(cut||mode!=='play')return
 if(broken){
   const x=clamp(e.x-cx,85,1195),y=e.y-cy-153
   glow(x,y,55,'#ff475da8');gem(x,y,15,'#a02a44');gem(x,y,9,'#ffe198')
   rect(x-41,y+24,82,4,'#43273f');rect(x-41,y+24,82*e.timer/e.duration,4,gold)
   if(guide('finish'))text(btn('靠近按 J / K 處決','靠近按 X 處決'),x,y-27,18,white)
 }else if(!show&&e.state==='wind'&&!e.sweep&&!e.red&&e.count<=1&&!s.hint.parry&&guide('guard'))
   text(btn('銀狼落刀時按 J / K 揮棒拚刀　Shift 翻滾','銀狼落刀時按 X 揮棒拚刀　B / RB 翻滾'),640,618,18,'#f9e4ba')
 else if(!show&&e.sweep&&e.state==='wind'&&!s.hint.swept&&guide('sweep'))
   text(btn('空白　跳過低掃','A　跳過低掃'),640,618,18,'#f3b4ff')
}
function hud(){
 if(p.guide)p.guide.visible=false
 fade(0,0,1280,108,'#04081ceb')
 for(let i=0;i<s.max;i++){
  const x=53+i*34
  gem(x,44,14,gold);gem(x,44,11,i<p.hp?'#ef8e47':'#141632')
  if(i<p.hp)gem(x-2,42,6,'#fff3b7')
 }
 if(s.spark&&!p.savedOnce)icon(2,54+s.max*34+(p.spare?56:p.guard?28:0),44,27)
 if(p.guard)icon(8,56+s.max*34,44,27)
 if(p.spare)icon(8,84+s.max*34,44,27)
 if(s.reel){
   const slot=56+s.max*34,lit=p.reelFlash>t
   if(!s.arena||activeBoss().phase===1){
     const x=slot+(p.spare?56:p.guard?28:0)+(s.spark&&!p.savedOnce?28:0)+21
     if(lit)glow(x,44,58,'#fccc84d4')
     encoreMark(x,44)
   }else if(lit&&p.guard){
     const x=slot+(p.spare?28:0)
     rim(x,44,17+9*(1-(p.reelFlash-t)),gold,3)
   }
 }
 if(s.t1||s.t2||s.double){journeyPass(53,82,43);text((+s.t1+ +s.t2)+' / 2',80,89,17,white,'left')}
 if(s.double)icon(3,162,82,42)
 if(s.resonate)icon(4,209,82,24)
 if(s.arena)duelHUD(activeBoss())
 drawRadio()
 if(!cut&&!quiet&&mode==='play'&&!p.radio&&!show){if(p.grip)gripTip();else if(p.aim)relayTip()}
 if(!cut){
  if(show>0&&(!quiet||toast==='銀狼')){
   c.save();c.globalAlpha=min(1,show*2.3)
   if(!sub){c.shadowBlur=7;c.shadowColor='#060c26';text(toast,640,s.arena?134:132,26,gold)}
   else{
    const w=max(343,sub.length*19+62,toast.length*27+54)
    board(640-w/2,toast?578:614,w,toast?88:52)
    if(toast)text(toast,640,614,23,gold)
    text(sub,640,647,18)
   }
   c.restore()
  }
 }else cutIn()
 drawLocalVerb();spotCue()
 if(!p.guide?.visible)p.guide=null
}
function cutIn(){
 Counter.draw(c,cut,answer,p.x>activeBoss().x?-1:1)
 text(answer?'追 擊':'完 美 彈 反',640,43,32,gold)
 if(!answer){
    const x=529,y=606
    glow(x,y,67,'#ffab35aa');dot(x,y,27,'#251729');rim(x,y,30,gold,4,-PI/2,TAU*cut/Counter.hold-PI/2)
    text(btn('J','X'),x,y+1,29,white)
    text('追加反擊',649,y+1,29,gold)
    rect(578,632,145*cut/Counter.hold,4,gold)
 }
}
function title(){
 c.save();drawSky(c,0,0,clock,'midnight')
 drawStone(c,625,597,670,52,'ledge',clock)
 c.save();c.translate(0,197);c.scale(2,2)
 Actor.sprite(c,'pbat',2,392,200,1,true)
 Actor.wolf(c,{state:'recover',dir:-1,x:550,y:200,type:'boss'},.74,clock,true)
 c.restore()
 let g=c.createLinearGradient(0,0,900,0);g.addColorStop(0,'#060b21df');g.addColorStop(.57,'#0b102776');g.addColorStop(1,'#090e2100');rect(0,0,1000,720,g);fade(0,720,1280,-175,'#040518e3');
text('P E N A C O N Y     ✦     N O C T U R N E',92,129,16,gold,'left','Georgia',400);line(92,152,542,152,'#dba86290',1);gem(548,152,5,gold);
c.shadowBlur=14;c.shadowColor='#030217';text('夢境末班車',85,246,85,white,'left','PMingLiU',700);c.shadowBlur=0;text('匹諾康尼   ／   克勞克影視樂園',94,300,24,gold,'left');
let resume=!!read();c.globalAlpha=.87+sin(clock*2)*.13;rect(92,365,273,58,'#ffe6aa');text((resume?'繼續旅程':'踏入夢境')+'    '+btn('ENTER  ›','A  ›'),229,403,21,'#1b1730');c.globalAlpha=1;if(resume)text(btn('R  新旅程','LT + RT  新旅程'),389,401,18,white,'left');
text(btn('Esc  暫停並查看操作','☰  暫停並查看操作'),90,665,17,white,'left');text('崩壞：星穹鐵道　同人創作　／　DEMO',1195,665,14,'#dfd7cc','right');c.restore()}
// Exploration records actual landings, separately from landmarks glimpsed across a gap.
// Each footprint belongs to one gallery, so a visit upstairs never fills the floor below.
const rooms=[
 ['foyer','影城大門',0,1080,550,'atrium'],
 ['loft','報時閣',32,192,279,'atrium'],
 ['bell','鈴橋',1080,1990,510,'midnight'],
 ['well','發條井',1570,1990,870,'submerged'],
 ['hall','長廊',1990,2790,510,'midnight'],
 ['high','高架票亭',2130,2530,230,'midnight'],
 ['grate','樂池棧橋',2790,3470,510,'midnight'],
 ['lower','樂池西岸',2790,3490,881,'submerged'],
 ['stage','沉眠樂池',3550,4860,950,'submerged'],
 ['bubble','夢泡斷橋',4150,4785,478,'midnight'],
 ['clock','鐘擺回廊',4860,5370,514,'midnight'],
 ['pend','檢修道',5370,5840,932,'submerged'],
 ['roof','鐘樓頂層',6100,6752,290,'midnight'],
 ['lamp','懸燈廊',6610,6900,724,'submerged'],
 ['gate','劇院門廳',6900,7680,514,'opera'],
 ['final','零點劇院',7680,W,514,'opera'],
 ['skylight','飛艇棧道',610,1340,-30,'atrium'],
 ['lens','黃銅星盤',1480,2100,-160,'midnight'],
 ['crownWest','西天幕',605,1490,-502,'midnight'],
 ['crownEast','東天幕',2170,3090,-504,'midnight'],
 ['reelW','西卷盤',1520,2052,1300,'submerged'],
 ['film','膠片橋',2052,2560,1330,'midnight'],
 ['reelE','東卷盤',2560,3440,1300,'submerged'],
 ['screen','放映區入口',1960,2732,1650,'submerged'],
 ['archive','底片庫',1250,1758,1670,'opera'],
 ['booth','放映機房',2940,3500,1670,'opera'],...cellars,
 ['eaves','夜風迴廊',5810,6152,-24,'midnight'],
 ['funicular','西纜站',5150,5670,-258,'atrium'],
 ['wire','越夜纜車',5670,6740,-394,'atrium'],
 ['eastChime','東報時台',6740,7242,-530,'midnight'],
 ['copper','風琴尖頂',6360,6702,-812,'opera'],
 ['aria','雲端鐘冠',5700,6172,-1060,'opera'],
 ['echo','安可練習室',6900,7260,836,'submerged']
]
const roomName=id=>rooms.find(r=>r[0]===id)?.[1]||'零點車站'
function footRoom(){
 if(!p.ground&&p.y>1720&&p.y<2240){
   if(p.x<1759)return 'hatch'
   if(p.x>=2940&&p.x<3440)return 'shaft'
 }
 if(p.ground?.[5]==='red'&&p.x>=1860)return 'cutting'
 if(!p.ground)return null
 const x=p.x,y=p.ground[1]
 if(p.ground[5])return p.ground[5]
 if(p.ground[4]==='belfry')return 'roof'
 if(p.ground[4]==='east'&&x>6000)return 'lamp'
 if(y===514&&x>=5370&&x<6900)return null
 if(x<1080)return x<192?'loft':'foyer'
 if(x<1990)return y>510?'well':'bell'
 if(x<2790)return y<510?'high':'hall'
 if(x<3530)return y>510?'lower':'grate'
 if(x<4860)return y>510?'stage':'bubble'
 if(x<5370)return 'clock'
 if(x<6900)return y<=400?'roof':x<6200?'pend':'lamp'
 return x<7680?'gate':'final'
}
function visit(){
 let changed=false
 const k=footRoom()
 if(k){s.room=k;if(!s.chart[k]){s.chart[k]=1;changed=true}}
 for(const [id,x,y] of stuff){
  if(!s.seen[id]&&!s[id]&&(id!=='reel'||s.vault)&&(id!=='double'||s.organ)&&(id!=='crown'||s.resonate)&&x>cx+30&&x<cx+1250&&y>cy+85&&y<cy+750){
   s.seen[id]=1;changed=true
  }
 }
 for(const [i,[x,y]] of notes.entries())if(!s.seen['note'+i]&&x>cx+24&&x<cx+1256&&y>cy+80&&y<cy+722){
   s.seen['note'+i]=1;changed=true
 }
 if(changed)save()
}
const viewMap={z:1,x:640,y:358}
const mapX=x=>72+1136*x/W,mapY=y=>242+y*(y<0?.074:.101)
function constrainMap(){
 const v=viewMap
 v.x=clamp(v.x,640/v.z,1280-640/v.z)
 v.y=clamp(v.y,361-270*(1-1/v.z),361+270*(1-1/v.z))
}
function centerMap(z=viewMap.z,target=false){
 const [, ,x,y]=objective()
 viewMap.z=z;viewMap.x=mapX(target?x:p.x);viewMap.y=mapY(target?y:p.y)-24
 constrainMap()
}
function zoomMap(k){
 const v=viewMap,last=v.z
 v.z=clamp(v.z*k,1,3.2)
 if(last===1&&v.z>1)centerMap(v.z)
 constrainMap()
}
function moveMap(dt){
 if(mode!=='map')return
 const v=viewMap
 const dir=k=>on(k)?1:0
 if(on('zin')||on('zout'))zoomMap(Math.exp(dt*1.65*(dir('zin')-dir('zout'))))
 v.x+=(dir('right')-dir('left'))*dt*620/v.z
 v.y+=(dir('down')-dir('up'))*dt*450/v.z
 constrainMap()
}
cv.addEventListener('wheel',e=>{if(mode==='map'){e.preventDefault();zoomMap(e.deltaY<0?1.25:.8)}},{passive:false})
cv.addEventListener('pointermove',e=>{
 if(mode!=='map'||!(e.buttons&1))return
 viewMap.x-=e.movementX*1280/cv.clientWidth/viewMap.z;viewMap.y-=e.movementY*720/cv.clientHeight/viewMap.z;constrainMap()
})
// A large star is the tracked destination or a distant payoff. A drum marks
// an unfinished interaction. Small prizes stay hidden until seen.
const detours=[
 ['high',2205,160,()=>s.liftStar],
 ['reelW',1996,1302,()=>s.film],
 ['projector',3060,2456,()=>s.printed],
 ['lens',1720,-250,()=>s.westStar&&s.eastStar],
 ['screen',2326,1598,()=>s.vault&&s.matinee],
 ['catwalk',4140,2464,()=>s.transfer],
 ['clock',5925,441,()=>s.circuit],
 ['pend',6480,762,()=>s.rig],
 ['roof',6260,256,()=>s.chime],
 ['funicular',5803,-258,()=>s.chart.eastChime],
 ['eastChime',7000,-530,()=>s.chimeEast],
 ['echo',7190,836,()=>s.chorus]
]
function chartClues(X,Y,z,shown){
 for(const [id,x,y,done] of detours){
   if(done()||!shown.has(id)&&!s.chart[id])continue
   const u=X(x),v=Y(y)-10*z
   dot(u,v,9,'#15122d');rim(u,v,8,'#77f8e5',2.5);dot(u,v,3,mint)
 }
 if(!s.aria&&(s.chime||s.chart.roof||s.chart.copper)){
   const u=X(5830),v=Y(-1060)-7
   glow(u,v,36,'#cf7135aa');gem(u,v,14,gold);gem(u,v,9,'#452441');icon(8,u,v,14)
 }
 for(const [i,[x,y]] of notes.entries())if(s.seen['note'+i]&&!s['note'+i]){
   const u=X(x),v=Y(y)-4*z
   dot(u,v,4,rose);line(u+3,v,u+3,v-9,rose,2)
 }
}
function mapUI(){
 const [name,goal,tx,ty]=objective()
 const n=rooms.filter(r=>s.chart[r[0]]).length
 const percent=Math.round(n/rooms.length*100)
 const z=viewMap.z,X=x=>640+(mapX(x)-viewMap.x)*z,Y=y=>361+(mapY(y)-viewMap.y)*z
 c.save();rect(0,0,1280,720,'#080e20')
 c.globalAlpha=.06;c.drawImage(art.midnight,0,0,1280,720);c.globalAlpha=1
 fade(0,720,1280,-652,'#060a18')
 glow(620,340,634,'#14294e85')
 for(let i=0;i<105;i++)gem((i*419+17)%1280,(i*77+35)%660,1+i%4*.25,'#e7ddc34d')
 
 c.save();c.beginPath();c.rect(0,122,1280,463);c.clip()
 const inks={atrium:'#efb87c',midnight:'#8aacff',submerged:'#4dd7c7',opera:'#ed94ac'}
 // Dashed tunnels disclose only directions. Side chambers are hidden before their junction is known.
 const links=[[0,1],[0,2],[2,3],[3,4],[2,4],[4,5],[4,6],[6,7],[7,8],[8,6],[6,9],[9,10],[10,12],[10,11],[11,13],[13,14],[12,14],[14,15],[1,16],[16,17],[17,5],[17,18],[17,19],[3,20],[7,22],[20,21],[21,22],[20,23],[22,23],[23,24],[23,25],[24,26],[25,27],[26,28],[27,32],[28,29],[29,30],[29,31],[30,31],[29,32],[31,32],[32,33],[33,34],[34,35],[34,36],[36,37],[12,38],[38,39],[39,40],[40,41],[41,42],[42,43],[13,44]]
 const here=footRoom()||s.room||'foyer'
 const shown=new Set(['foyer',here]),spine=new Set(['foyer','bell','hall','grate','lower','stage','high','bubble','clock','gate','final'])
 const target=rooms.find(([id,,x,end,y])=>tx>=x&&tx<=end&&abs(y-ty)<104)
 if(target)shown.add(target[0])
 for(const [i,j] of links){
   const l=rooms[i][0],r=rooms[j][0]
   if(s.chart[l]||l===here)shown.add(r)
   if(s.chart[r]||r===here)shown.add(l)
 }
 const visible=([id])=>s.chart[id]||shown.has(id)
 if(s.chart.arrival||s.express){
   const [x,y]=destination(),a=X(5190),b=Y(2670)-13*z
   c.save();c.strokeStyle='#f1c57d';c.lineWidth=2;c.setLineDash([6,6])
   c.beginPath();c.moveTo(a,b);c.lineTo(a,Y(y)+15);c.lineTo(X(x),Y(y)+15);c.lineTo(X(x),Y(y));c.stroke();c.restore()
   if(z<1.5)text('回程',a+15,b-50,15,gold,'left')
 }
 for(const [l,r] of links){
  const a=rooms[l],b=rooms[r];if(!visible(a)||!visible(b)||!s.chart[a[0]]&&!s.chart[b[0]]&&here!==a[0]&&here!==b[0])continue
  const u=X((a[2]+a[3])/2),v=Y(a[4])-9*z,h=X((b[2]+b[3])/2),j=Y(b[4])-9*z
  const tint=s.chart[a[0]]&&s.chart[b[0]]?'#6dc5d0':'#65718a'
  c.beginPath();c.moveTo(u,v)
  if(abs(j-v)>25*z){const m=(h+u)*.5;c.lineTo(m,v);c.lineTo(m,j)}
  c.lineTo(h,j);c.lineWidth=9*z;c.strokeStyle='#141e32';c.stroke()
  c.setLineDash([4*z,4*z]);c.strokeStyle=tint;c.lineWidth=1.6*z;c.stroke();c.setLineDash([])
 }
 if(s.detour&&!s.tunnel&&!s.rail&&!s.cleared&&s.t1&&s.t2){const x=X(5548),y=Y(932)-24;dot(x,y,10,'#6ed6d3',true);text('檢修道',x,y+51,15,'#95e4e4')}
 if(s.rail){line(X(5350),Y(514),X(6940),Y(514),mint,3);line(X(5350),Y(514)-6,X(6940),Y(514)-6,'#81d9ce6f',3)}
 for(const room of rooms){
  if(!visible(room))continue
  const [id,label,x,end,y,artKey]=room,m=X(x)+2,n=X(end)-2,floor=Y(y),w=n-m
  const hit=s.chart[id],tint=hit?inks[artKey]:'#7e8899',h=z*(w/z>113?29:w/z>72?25:21)
  if(n<0||m>1280)continue
  c.save();c.globalAlpha=id===here||spine.has(id)||target?.[0]===id?1:hit?.70:.56
  drawDistrict(c,room,hit,tint,art[artKey],m,n,floor,h,z)
  c.restore()
 }
 // Accurate footholds appear in the detailed view. Never expose undiscovered loot.
 if(z>1.45)for(const o of platforms()){
  const [x,y,w]=o
  const near=rooms.find(r=>x+w/2>=r[2]&&x+w/2<=r[3]&&abs(r[4]-y)<155&&s.chart[r[0]])
  if(near){c.beginPath();c.moveTo(X(x),Y(surface(o,x)));for(let u=x+14;u<x+w;u+=14)c.lineTo(X(u),Y(surface(o,u)));c.lineTo(X(x+w),Y(surface(o,x+w)));c.strokeStyle='#fff0c5';c.lineWidth=3;c.stroke()}
 }
 for(const [x,y] of anchors)if(z>1.45&&s.cp[0]===x)icon(7,X(x),Y(y)-21,25)
 for(const [id,x,y] of stuff){
  if(z<1.45&&!id.startsWith('t')||!s.seen[id]||s[id]||abs(p.x-x)<120&&abs(p.y-y)<95)continue
  if(id==='t1'||id==='t2')passPart(id,X(x),Y(y)-19,31,true)
  else icon(itemArt[id],X(x),Y(y)-16,23)
 }
 chartClues(X,Y,z,shown)
 const places=[['影城大門',560,550,'foyer'],['沉眠樂池',4080,950,'stage'],['零點劇院',8260,514,'final'],['放映區入口',2330,1670,'screen'],['底片架',1550,3090,'darkroom']]
 for(const [label,x,y,id] of places)if(s.chart[id]&&z<1.5)text(label,X(x),Y(y)+18,13,'#b3c6dc')
 const px=X(p.x),py=Y(p.y)-16
 let gx=clamp(X(tx),28,1252),gy=clamp(Y(ty)-14,156,550)
 if(abs(px-gx)<32&&abs(py-gy)<42)gy-=36
 glow(gx,gy,54,'#eead54bd');dot(gx,gy,18+sin(clock*3)*2,gold,true)
 gem(gx,gy,13,gold);gem(gx,gy,7,'#623819');gem(gx,gy,4,white)
 glow(px,py,47,'#66faffb5');dot(px,py,10,'#0e253e');dot(px,py,10,mint,true);dot(px,py,6,white)
 c.restore()
 rect(0,0,1280,122,'#080d1de8')
 text('匹諾康尼　／　站區圖',57,44,16,gold,'left')
 const atBridge=p.ground?.[4]==='bridge'&&p.y===514&&p.x>=5370&&p.x<=6900
 text(atBridge?'鐘擺棧橋':roomName(footRoom()||s.room),55,89,32,white,'left')
 text('探索　'+n+' / '+rooms.length,1136,51,17,'#b6cbdc','right')
 text('區域',1136,82,17,'#b6cbdc','right')
 dot(1189,63,34,'#3c4357',true)
 c.beginPath();c.arc(1189,63,34,-PI/2,-PI/2+TAU*n/rooms.length);c.strokeStyle=mint;c.lineWidth=3;c.stroke()
 text(percent+'%',1189,69,16,white)
 gem(640,27,4,gold);line(510,27,621,27,'#edcd845b');line(659,27,770,27,'#edcd845b')
 text(name,640,63,24,gold);text(goal,640,94,18)
 line(54,121,1226,121,'#b6996980')
 line(54,586,1226,586,'#b699694d')
 dot(66,620,6,mint);text('所在位置',84,626,16,white,'left')
 gem(207,620,9,gold);text('大目標',224,626,16,white,'left')
 rim(326,620,7,mint,2);dot(326,620,3,mint);text('支線機關',345,626,16,white,'left')
 dot(448,623,4,rose);line(451,623,451,612,rose,2);text('補血',463,626,16,white,'left')
 const supports=[s.circuit&&'琴管擋炮',s.rig&&'吊燈可震落',s.aria&&'第二幕右上停炮',s.chorus&&'第二幕回擊清架勢',s.spark&&'續命']
 text(supports.filter(Boolean).join('　'),1116,626,15,gold,'right')
 if(s.shield||s.zenith||s.reel){
   const shields=Number(!!s.shield)+Number(!!s.zenith)
   text('決戰開場護盾 × '+shields+(s.reel?'　換幕補一層，最多兩層':''),640,654,16,mint)
 }
 text(Math.round(z*100)+' %',1223,626,17,gold,'right')
 text(btn('方向鍵  移動　　 滾輪或 ＋／－  縮放　　 空白  定位自己　　 G  定位目標　　 Tab  返回','左搖桿  移動　　 LT／RT  縮放　　 A  定位自己　　 Y  定位目標　　 B  返回'),640,682,17,'#dcdfe9')
 c.restore()
}
function overlay(){if(mode=='start'){title();return}if(mode=='map'){mapUI();return}hud();
if(mode=='paused'||mode=='win'){let w=mode=='win';if(w&&arrival<3.3){text('末班車　出發',640,175,32,gold);return}rect(0,0,1280,720,'#06091acf');board(304,117,672,478);text(w?'終曲　／　列車啟程':'旅程暫停',640,194,36,gold);
let a=w?['「再開一局？這次換我選地圖。」','銀狼點了幾下螢幕，車票上的「停駛」變成了「準點」。','拚刀 '+s.clashes+' 次　　完美彈反 '+s.parries+' 次　　重試 '+s.dead+' 次','旅程時間　'+Math.floor(s.time/60)+' 分 '+Math.floor(s.time%60)+' 秒',btn('Enter  開始新旅程','A  開始新旅程')]:
[btn('A D  移動　 空白  跳躍　 Shift  翻滾　 J  揮棒','搖桿  移動　 A  跳躍　 B  翻滾　 X  揮棒'),pauseHelp(),'按住攻擊後鬆開出重擊。對方架勢滿時，靠近揮棒終結。',btn('Tab  地圖　F  全螢幕　V  聲音　F2  測試台　F3  探索提示','View  地圖　　　按兩側扳機重試'),btn('R  回到定錨，保留已獲得的物品與能力','LT + RT  回到定錨，保留已獲得的物品與能力'),btn('Esc  返回','☰  返回')];a.forEach((v,i)=>text(v,640,260+i*53,19,i==a.length-1?gold:white))}
if(mode=='dead')rect(0,0,1280,720,'rgba(2,5,18,'+(.76-freeze)+')')}
function foldTools(fold){
 debug.classList.toggle('folded',fold)
 $('#fold').textContent=fold?'展開測試台':'收起'
}
function toggle(){
 if(debug.hidden){
  secret=structuredClone({s,p,units,mode,cx,cy,t,shots,cut,answer,arrival,freeze,stop,tram:[...carRoof]})
  secret.surface=p.ground
  foldTools(false);debug.hidden=false;mode='play';show=0
 }else{
  debug.hidden=true;({s,p,units,mode,cx,cy,t,shots,cut,answer,arrival,freeze,stop}=secret);Object.assign(carRoof,secret.tram);p.ground=secret.surface;secret=null
  $('#speed').value=T.RUN_SPEED;$('#timing').value=Math.round(T.CLASH_WINDOW*1000);$('#imm').checked=$('#slow').checked=false
  flash=show=shake=0;edge={};down={};fx=[];particles=[];ghosts=[];floats=[];slashArcs=[]
 }
}
$('#quiet').onchange=ev=>{quiet=ev.target.checked}
debug.onclick=ev=>{
 if(ev.target.id==='fold'){foldTools(!debug.classList.contains('folded'));cv.focus();return}
 const k=ev.target.dataset.go;if(!k)return
 const pt={foyer10:[6660,514],cable10:[5780,-258],echo10:[6940,724],chime10:[6900,-530],cutaway:[2236,2380],grille:[1698,1670],lab:[1810,2380],neg:[2110,3090],project:[2960,2540],cinema:[3620,2676],vip:[4100,2534],terminal:[5050,2676],skyline:[2324,230],lens:[1640,-178],film:[1870,1370],screen:[2220,1670],start:[429,550],hall:[1410,510],fork:[2615,510],foam:[1914,792],arch:[3300,798],deep:[3152,798],organ:[4410,950],wing:[4475,950],orbs:[2565,510],pinball:[3250,510],relay:[5210,514],lights:[5635,932],cross:[6240,256],boss:[W-1170,514]}[k]
 if(pt){
  const post=k.endsWith('10')||['skyline','lens','orbs','pinball','relay','lights','cross','boss'].includes(k)
  if(k==='cutaway')pt[1]=surface(studio.find(o=>o[5]==='red'),pt[0])
  if(k==='arch')pt[1]=surface(lower.find(o=>o[4]==='ramp'),pt[0])
  setup({layout:3,cp:pt,organ:k==='wing'||post,bell:k!=='start'&&k!=='hall'&&k!=='foam',double:post,t1:post,t2:post,resonate:post,open:k==='boss',rail:k==='boss'})
  if(k.endsWith('10')){
    s.rail=true;s.chime=k==='cable10'||k==='chime10'
    spawn(...pt)
    if(k==='chime10')moveCabin(4)
  }
  if(k==='grille'){s.vault=s.reel=s.film=true;s.hint.control_drop=1;spawn(...pt)}
  if(pt[1]>1800){s.vault=s.matinee=true;s.negative=['project','cinema','terminal','vip'].includes(k);if(['cinema','terminal','vip'].includes(k)){s.printed=true;s.carX=s.carGoal=3570;spawn(...pt)}}
  foldTools(true);cx=followX();cy=clamp(p.y-(p.y>950?398:428)+(p.y===510?overlook(p.x):0),-1070,2700)
  if(k==='foyer10')cy=30
  if(k==='grille')cy=1420
  if(k==='cutaway')cy=cuttingCameraY(p.y-407,p.x,p.y)
  mode='play'
 }
 if(['late','armed','ult','read','flank'].includes(k)){
   const aid=k==='armed'
   setup({cp:[8140,514],organ:true,bell:true,double:true,t1:true,t2:true,resonate:true,open:true,rail:true,circuit:aid,rig:aid})
   mode='play';cx=W-1280;cy=22;beginFight();show=0
   const e=activeBoss()
   if(k==='read'){
    e.x=p.x+145;e.count=1;e.sequence=1;nextMove(e,145)
   }else{
    reprise(e)
    if(k==='ult'){startSalvo(e);startPress(e)}
    if(k==='flank'){e.round=1;e.count=3;startCrossfire(e,true)}
   }
   foldTools(true)
 }
 if(k==='rail'){openTrack()}
 if(k==='again'){setup();mode='play'}
 if(k==='heal')p.hp=s.max
 if(k==='pass'){s.organ=s.double=s.t1=s.t2=s.resonate=true}
 if(k==='dbl')s.organ=s.double=true
 cv.focus()
}
setup();let last=performance.now(),acc=0;
function tick(v){
 const d=min(.066,(v-last)/1000);last=v;clock+=d
 if(!ready){
   if(!Object.values(art).every(i=>i.naturalWidth)){requestAnimationFrame(tick);return}
   Actor.ready();ready=true
 }
 poll();Sound.scene(zone(),mode==='play' || mode==='win'&&arrival<3.3)
 acc+=d*($('#slow').checked?.5:1)
 while(acc>=1/120){sim(1/120);acc-=1/120}
 if(mode!=='start'&&mode!=='map')scene()
 overlay()
 if(!debug.hidden)$('output').textContent='x '+Math.round(p.x)+'   y '+Math.round(p.y)+'   hp '+p.hp+' / '+s.max+'\n拚刀 '+s.clashes+'　招式 '+(p.swing?p.atkKey:'idle')+'　震屏 '+shake.toFixed(1)+'\n速度 '+$('#speed').value+'   拚刀窗 '+$('#timing').value+'ms\n'+units.map(e=>e.done?'×':e.phase+' · '+e.state).join('  ')+'  '+(s.circuit?'琴管 ':'')+(s.rig?'吊燈':'')+'\n'+heading()
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
})();
