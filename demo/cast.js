// Sprite sheets use distinct hip, sole, and wrist registrations per frame.
// Art sampling happens once at load. Physics, trails and transitions use the same two-unit pixel grid.
const Actor=(()=>{
const boxes={"pwalk":[[46,19,165,199],[240,27,388,198],[456,29,618,198],[675,29,837,199],[28,237,193,406],[237,236,390,411],[461,234,603,412],[678,232,823,412],[26,449,196,620],[241,450,393,629],[460,449,605,630],[677,447,829,629]],"pflight":[[32,42,189,203],[250,44,388,203],[456,21,596,198],[673,19,814,164],[43,238,176,404],[245,243,395,413],[469,255,602,414],[673,231,802,414],[46,486,179,617],[254,473,392,605],[452,502,601,617],[657,449,855,609]],"pbat":[[28,17,182,204],[264,18,409,204],[464,17,603,204],[678,5,807,204],[38,222,168,418],[241,236,385,416],[444,239,635,416],[672,239,828,418],[46,471,169,640],[252,452,382,636],[467,444,598,634],[660,447,838,633]],"wstep":[[63,10,187,205],[264,21,408,206],[476,54,635,205],[674,35,851,205],[35,237,207,415],[251,238,415,415],[462,239,628,415],[680,231,845,415],[14,443,200,631],[255,448,408,631],[470,454,596,631],[660,474,827,631]],"wblade":[[64,16,187,202],[265,32,406,202],[477,29,611,202],[691,8,839,202],[48,218,183,417],[226,239,412,417],[415,245,627,417],[659,254,831,417],[19,482,193,634],[236,468,396,634],[449,461,605,634],[666,456,818,634]],"wgun":[[54,7,176,203],[258,7,393,202],[472,7,608,203],[679,8,825,202],[36,224,176,418],[259,222,408,418],[468,224,608,418],[686,224,825,418],[26,439,179,634],[216,448,397,629],[438,478,638,623],[679,440,833,634]],"relics":[[13,5,195,197],[211,36,422,186],[445,6,590,198],[5,217,216,381],[238,204,386,387],[440,212,613,392],[42,390,206,609],[254,390,370,609],[433,393,598,611]]}
const axes={
 pwalk:[124,344,558,776,114,330,544,769,112,330,546,769],
 pflight:[126,331,543,756,118,330,551,753,128,327,554,714],
 pbat:[138,329,536,747,104,324,509,752,107,338,535,756],
 wstep:[102,327,547,760,112,322,540,755,98,324,540,764],
 wblade:[101,315,524,742,108,331,535,753,107,333,554,756],
 wgun:[113,333,555,766,114,334,550,765,119,324,552,771]
}
const joint={
 wstep:[[143,150,45],[364,151,44],[586,150,29],[800,125,36],[154,330,26],[360,340,25],[580,335,25],[791,326,29],[81,548,145],[378,566,58],[508,582,120],[722,612,167]],
 wblade:[[135,147,41],[359,155,34],[550,130,-46],[755,52,-26],[96,254,-21],[283,341,144],[485,341,180],[724,375,151],[90,607,162],[311,587,153],[514,574,213],[722,574,221]],
 wgun:[[83,143,131],[292,118,157],[503,98,205],[712,89,180],[72,302,180],[289,304,204],[503,311,192],[714,331,208],[80,517,213],[281,530,187],[501,582,162],[731,560,141]]
}
// Register the climbing sheet to palms (last frame to soles), not to the bat.
boxes.climb=[[99,14,306,350],[451,19,654,341],[812,22,1026,349],[1175,0,1381,350],[101,367,284,692],[412,366,634,693],[789,367,1026,702],[1170,364,1368,682],[94,736,300,1074],[438,720,659,1049],[781,729,1025,1025],[1167,718,1378,1032]]
const palms=[[280,75],[629,97],[997,52],[1354,65],[198,390],[576,392],[945,396],[1286,388],[265,846],[612,857],[971,934],[1290,1020]]
function reach(c,i,x,y,dir){
 const f=bank.climb[i],box=boxes.climb[i],pt=palms[i]
 c.save();c.translate(snap(x),snap(y));c.scale(dir*2,2)
 c.imageSmoothingEnabled=false
 c.drawImage(f.cv,-Math.round((pt[0]-box[0])*.182),-Math.round((pt[1]-box[1])*.182))
 c.restore()
}
const bank={}
function ready(){
 if(bank.pwalk)return
 for(const [sheet,srcs] of Object.entries(boxes)){
   const scale=sheet==='climb'?.182:sheet==='relics'?.23:sheet[0]==='p'?.338:.304
   bank[sheet]=srcs.map(([x,y,X,Y],i)=>{
    const cv=document.createElement('canvas'),w=cv.width=Math.round((X-x)*scale),h=cv.height=Math.round((Y-y)*scale)
    const g=cv.getContext('2d')
    g.imageSmoothingQuality='low';g.drawImage(art[sheet],x,y,X-x,Y-y,0,0,w,h)
    try{
     const px=g.getImageData(0,0,w,h),d=px.data
     for(let j=0;j<d.length;j+=4){
      d[j+3]=d[j+3]<156?0:255
      for(let q=0;q<3;q++)d[j+q]=Math.round((d[j+q]-8)*1.085/12)*12
     }
     g.putImageData(px,0,0)
    }catch{} // A browser may deny canvas readback on loose file:// assets.
    const close=document.createElement('canvas')
    close.width=w*2;close.height=h*2
    const ink=close.getContext('2d')
    ink.drawImage(art[sheet],x,y,X-x,Y-y,0,0,w*2,h*2)
    // The adjacent crouch in the packed sheet reaches the lower border of the forward strike.
    if(sheet==='wblade'&&i===6){ink.clearRect(0,h*1.38,16,h);g.clearRect(0,Math.floor(h*.69),8,h)}
    const root=axes[sheet]?.[i]||x+(X-x)/2
    const hand=joint[sheet]?.[i]
    return {cv,close,h,w,ox:Math.round((root-x)*scale),grip:hand&&[Math.round((hand[0]-root)*scale),Math.round((hand[1]-Y)*scale),hand[2]*Math.PI/180]}
   })
 }
}
function icon(c,i,x,y,w){
 const f=bank.relics[i],h=2*Math.round(w*f.h/(2*f.w))
 c.save();c.imageSmoothingEnabled=false;c.drawImage(w>=70?f.close:f.cv,Math.round(x-w/2),Math.round(y-h/2),w,h);c.restore()
}
const seq=(a,u)=>a[Math.min(a.length-1,Math.max(0,Math.floor(u*a.length)))]
const snap=n=>Math.round(n/2)*2
function sprite(c,key,i,x,y,dir,detail=false){
 let f=bank[key][i]
 c.save();c.translate(snap(x),snap(y));c.scale(2*dir,2);c.imageSmoothingEnabled=false
 c.drawImage(detail?f.close:f.cv,-f.ox,-f.h,f.w,f.h)
 c.restore()
}
// One bracer: the blade retracts into the blue pivot before the barrel jaws slide apart.
function gauntlet(c,f,m,t,fire){
 const [x,y,a]=f.grip
 c.save();c.translate(x,y);c.rotate(a)
 const plate=(path,col)=>{c.fillStyle=col;c.beginPath();for(let i=0;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);c.closePath();c.fill()}
 const bar=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const edge='#101334',indigo='#434589',lit='#bbbdff',aqua='#99ffff'
 const L=Math.round(29-18*Math.min(1,m*1.65))
 plate([-8,-5,6,-6,L,-3,L+3,0,L,3,4,6,-7,4],edge)
 plate([2,-4,L,-2,L+2,0,L,2,3,4],indigo)
 plate([4,-2,L+1,0,5,2],aqua)
 const ext=Math.max(0,(m-.36)/.64)
 for(const d of [1,-1]){
   c.save();c.scale(1,d)
   const r=Math.round(ext*4),len=11+Math.round(ext*14)
   plate([-9,0,-9,5,-3,6+r,len-2,5+r,len,2,len,0],edge)
   plate([-8,2,-5,5,-2,5+r,len-3,4+r,len-1,2,9,1],indigo)
   bar(5,2+r,len-7,1,lit);bar(7,1,len-8,1,aqua)
   c.restore()
 }
 plate([-7,-4,-17,-10,-11,-2,-6,1],edge)
 plate([-7,-4,-15,-9,-11,-3,-7,0],'#f8f7ff')
 plate([-12,-6,-9,-2,-6,0,-9,-4],lit)
 plate([-8,-3,-6,-6,6,-6,10,-2,5,5,-6,5],edge)
 plate([-7,-3,-5,-5,5,-5,8,-3,4,4,-5,4],'#7771bc')
 plate([-6,-2,-5,-4,5,-4,7,-3,1,-2],lit)
 plate([5,0,9,-1,L,-1,L+1,0,5,3],'#577de0')
 bar(-5,-3,10,6,edge);bar(-3,-5,6,10,edge);bar(-4,-4,8,8,edge)
 bar(-3,-3,6,6,'#424074');bar(-2,-4,4,1,'#a4a0e8');bar(-4,-2,1,4,lit)
 for(let j=0;j<4;j++){
   c.save();c.rotate(j*Math.PI/2);plate([0,-1,2,-3,3,-1,1,0],j%2?'#a3afff':'#ede7ff');c.restore()
 }
 bar(-1,-1,2,2,aqua)
 if(m>.6){const tip=10+Math.round(ext*14);bar(tip-3,-5,4,10,edge);bar(tip-1,-4,2,8,aqua);if(fire)plate([24,0,30,-7,29,-2,42,0,29,2,30,7],'#e3fffa')}
 c.restore()
}
// Pose samples are registered at the soles. The new forearm rotates around the
// gripping hand while the shoulder recoils and the front leg takes the load.
function react(c,e,g,t){
 const drive=g.kind==='push'&&g.elapsed>=.048&&g.elapsed<.19
 if(g.kind==='hit'||g.kind==='push'&&g.elapsed>0&&!drive){
   // The closed stance, the exposed chest and the extended arm have different
   // silhouettes. Offsets are footwork only, never a second damaging attack.
   const push=g.kind==='push',u=g.elapsed,side=-g.dir
   const [key,i,step,lift]=push?
     (u<.048?['wblade',10,0,0]:u<.23?['wblade',10,-6,0]:['wblade',11,-2,0]):
     (u<.04?['wstep',8,3,-1]:u<.105?['wstep',8,6,-3]:
      u<.165?['wstep',9,4,0]:u<.21?['wstep',10,2,0]:['wstep',1,0,0])
   const f=bank[key][i]
   c.save();c.translate(snap(e.x),snap(e.y));c.scale(side*2,2);c.translate(step,lift)
   c.drawImage(f.cv,-f.ox,-f.h)
   gauntlet(c,f,g.cannon?Math.min(.63,u*2):0,t,false)
   c.restore()
   return
 }
 const side=-g.dir,low=g.cannon
 const [sheet,i,dx,angle]=drive?
   ['wgun',9,g.elapsed<.076?-7:g.elapsed<.158?-15:-11,257]:[
  ['wgun',0,0,125],['wgun',1,0,166],['wgun',2,-1,202],
  ['wgun',4,0,234],['wgun',4,0,251],['wgun',4,0,249],
  ['wgun',4,0,247],['wgun',6,0,240],['wgun',7,0,210]
 ][g.frame]
 const f=bank[sheet][i],[x,y]=f.grip
 c.save();c.translate(snap(e.x),snap(e.y));c.scale(2*side,2)
 c.translate(dx,0)
 // Replace the extended barrel past the wrist, leaving the hand and the cuffs visible.
 c.save();c.beginPath();c.rect(-f.ox,-f.h,f.w,f.h)
 c.rect(-f.ox-1,y-12,Math.max(1,f.ox+x-2),23);c.clip('evenodd')
 c.drawImage(f.cv,-f.ox,-f.h)
 c.restore()
 const m=low&&!drive?Math.min(.82,.28+Math.abs(g.frame-5)*.17):.05
 gauntlet(c,{grip:[x,y,angle*Math.PI/180]},m,t,false)
 if(g.frame>=3&&g.frame<=7){
  c.translate(x,y);c.rotate((angle-270)*Math.PI/180)
  c.fillStyle='#1b1741';c.fillRect(-7,-21,6,32)
  c.fillStyle='#8881dd';c.fillRect(-6,-21,3,30)
  c.fillStyle=g.frame===5?'#fffbd3':'#a4fcff';c.fillRect(-7,-21,2,28)
 }
 c.restore()
}
function wolf(c,e,u,t,detail=false){
 const a=e.state
 let k='wstep',i=0,y=0,X=0,m=0,alpha=1
 if(a==='contact'){k='wgun';i=9}
 else if(a==='broken'){if(u<.08)i=seq([8,9,10,11],u/.08);else{k='wgun';i=u<.975?10:11}}
 else if(a==='stun'){i=seq([8,8,9,10,10,10,10,10,9,1],u)}
 else if(a==='blink'){i=e.hit?1:2;alpha=Math.abs(2*u-1)}
 else if(a==='cast'){k='wgun';i=seq([0,1,1,2,2,3,3,4,4,4,4,4],u);m=Math.min(1,u*2.1)}
 else if(a==='recover'&&e.duration===.92){k='wgun';i=seq([5,5,6,6,7,7,8,1,0,0],u);m=Math.min(1,2.1*(1-u))}
 else if(a==='wind'){
   k='wblade';i=seq([0,1,1,2,2,3,3,3,4,4,4,4],u)
   X=Math.round(7*u)
 }else if(a==='strike'){
   k='wblade';i=seq([4,5,6,6,6,7,7,8,8,8],u);X=-Math.round(17*Math.sin(u*Math.PI))
 }else if(a==='recover'){
   k='wblade';i=seq([8,8,9,9,10,10,11,11,1,0],u)
 }else if(e.walking){
   i=e.run<.13?seq([1,2,3],e.run/.13):seq([4,5,6,7],e.walk%1)
   y=i===4||i===6?-4:0
 }else if(e.stiff>.01)i=9
 else y=Math.round(Math.sin(t*3.4))*2
 const side=-e.dir,f=bank[k][i]
 c.save();c.globalAlpha*=alpha
 c.translate(snap(e.x+side*X),snap(e.y+y));c.scale(2*side,2);c.imageSmoothingEnabled=false
 c.drawImage(detail?f.close:f.cv,-f.ox,-f.h,f.w,f.h)
 gauntlet(c,f,m,t,a==='recover'&&e.duration===.92&&u<.11)
 if(!detail&&a==='strike'&&u>.07&&u<.71){
   c.globalAlpha*=Math.min(1,(.71-u)*3)
   c.translate(-4,-31);c.rotate(-1.2*Math.max(0,u-.26))
   for(let j=0;j<5;j++){c.beginPath();c.arc(0,0,(e.type==='lesson'?66:79)-j*2,Math.PI,Math.PI+1.6-.2*j);c.lineWidth=j?2:1;c.strokeStyle=j?(e.red?'#ff286c44':'#675dff52'):'#e9fffb';c.stroke()}
 }
 c.restore()
}
function player(c,p,t,detail=false){
 let key='pwalk',i=0,dx=0,dy=0
 const u=p.swing?1-p.swing/p.length:0,air=!p.ground
 if(p.stun){key='pbat';i=seq([11,11,11,11,10,1],1-p.stun/.24)}
 else if(p.roll){
   key='pflight';const a=1-p.roll/.32
   i=seq([0,8,8,9,9,9,9,10,10,6,7],a)
   if(i===9){c.save();c.translate(snap(p.x),snap(p.y-46));c.rotate((a-.45)*7.8*p.dir);sprite(c,key,i,0,46,p.dir);c.restore();return}
 }else if(p.clash){key='pbat';i=seq([10,10,10,10,2,1],1-p.clash/.215);dx=-Math.round(p.clash*25)}
 else if(p.swing){
   key='pbat'
   if(air&&u>.11&&u<.81){key='pflight';i=seq([2,11,11,11,11,11,4,5],(u-.11)/.7);dy=-10}
   else if(p.heavy)i=seq([4,4,3,3,6,6,6,7,7,8,8,8,9,9,1,0],u)
   else if(p.chain===2)i=seq([1,5,7,6,6,6,2,3,3,2,1,0],u)
   else i=seq([1,2,3,6,6,6,7,7,5,1,1,0],u)
   if(i===6||i===11)dx=p.heavy?22:10
   if(p.batReach!=null&&u<.36){
     i=air?11:6
     dx=p.batReach+(dx-p.batReach)*Math.max(0,(u-.29)/.07)
   }
 }else if(p.charging){key='pbat';i=seq([1,2,3,4],(p.charge-.34)*6)}
 else if(air){
   key='pflight'
   if(p.vy<-190)i=seq([0,1,2],(.16-p.mid)*7.8)
   else i=p.vy<85?3:p.vy<420?4:5
   dy=i===3?-14:i===4?-6:0
 }else if(p.land){key='pflight';i=p.land>.055?6:7}
 else if(p.run<1)i=seq([0,1,2,3],p.run)
 else {i=seq([4,5,6,7,8,9,10,11],p.stride%1);dy=i===4||i===8?-4:0}
 if(i===0&&key==='pwalk')dy=2*Math.round(Math.sin(t*2.7))
 sprite(c,key,i,p.x+p.dir*dx,p.y+dy,p.dir,detail)
 if(!detail&&u>=.16&&u<.68){
   c.save();c.translate(p.x,p.y-(air?80:66));c.scale(p.dir,p.chain===2&&!p.heavy?-1:1)
   c.rotate(Math.max(0,u-.38)*2.6);c.globalAlpha*=Math.min(1,(.68-u)*3.2)
   const r=p.heavy?144:118
   for(let j=0;j<7;j++){
    c.beginPath();c.arc(0,0,r-j*4,-1.6+j*.21,0);c.lineWidth=j?4:2
    c.strokeStyle=j?(p.heavy?'#fdb04443':'#85dbff3e'):'#fffdda';c.stroke()
   }
   c.restore()
 }
}
return {ready,player,wolf,react,icon,sprite,reach}
})()
