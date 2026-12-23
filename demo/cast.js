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
    return {cv,close,h,w,ox:Math.round((root-x)*scale),oy:h,grip:hand&&[Math.round((hand[0]-root)*scale),Math.round((hand[1]-Y)*scale),hand[2]*Math.PI/180]}
   })
 }
 loadHeroKeyframes()
 buildInbetweens()
}
// 載入原 Godot 專案手繪高品質關鍵幀（三段攻擊、空中斜斬、金焰蓄力、架棒拚刀、受擊、4 幀手繪翻滾）
// 統一按 0.55x 對齊至 Web 角色身高與同一 12 色階硬邊像素風格，與 pwalk/pflight 無縫融合。
function loadHeroKeyframes(){
 bank.kf={}
 if(typeof HERO_KF==='undefined')return
 for(const [k,m] of Object.entries(HERO_KF)){
  const img=art['kf_'+k]
  if(!img||!img.naturalWidth)continue
  const sc=m.scale||.55
  const w=Math.max(1,Math.round(img.naturalWidth*sc))
  const h=Math.max(1,Math.round(img.naturalHeight*sc))
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const g=cv.getContext('2d');g.imageSmoothingQuality='low'
  g.drawImage(img,0,0,w,h)
  try{
   const px=g.getImageData(0,0,w,h),d=px.data
   for(let j=0;j<d.length;j+=4){
    if(d[j+3]<110){d[j+3]=0;continue}
    d[j+3]=255
    for(let q=0;q<3;q++)d[j+q]=Math.min(255,Math.max(0,Math.round((d[j+q]-4)*1.04/12)*12))
   }
   g.putImageData(px,0,0)
  }catch{}
  const close=document.createElement('canvas');close.width=w*2;close.height=h*2
  const cg=close.getContext('2d');cg.imageSmoothingEnabled=false;cg.drawImage(img,0,0,w*2,h*2)
  bank.kf[k]={cv,close,w,h,ox:Math.round(m.ox*sc),oy:Math.round(m.oy*sc)}
 }
}
// 像素級分帶運動變形中間幀生成器（Segmented Pixel-Morph In-Betweener）：
// 1. 對頭/肩/軀幹/大腿/腳部逐行計算質心運動場 (shiftX[y], shiftY)
// 2. 將前幀前推 t、後幀回拉 1-t 並進行預乘融合
// 3. 採用硬邊像素 Alpha 閾值 + 12 色階量化，徹底告別模糊鬼影與重影，實現 24-30fps 絲滑像素動畫。
function buildInbetweens(){
 const make=(w,h,ox,oy,drawFn)=>{
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const g=cv.getContext('2d');g.imageSmoothingEnabled=false
  drawFn(g,w,h,ox,oy)
  return {cv,close:cv,w,h,ox,oy}
 }
 // 繞身體質心旋轉，並嚴格保持 oy 錨點鎖定在腳底/質心高度（零上下跳動）
 const rotFrame=(src,angle,centerFrac=.46,shiftX=0,shiftY=0)=>{
  const pad=24,w=src.w+pad*2,h=src.h+pad*2
  const cx=src.ox+pad,cy=pad+Math.round((src.oy??src.h)*centerFrac)
  const oy=pad+(src.oy??src.h)
  return make(w,h,cx,oy,(g)=>{
   g.save();g.translate(cx+shiftX,cy+shiftY);g.rotate(angle)
   g.drawImage(src.cv,-src.ox,-Math.round((src.oy??src.h)*centerFrac))
   g.restore()
  })
 }
 // 真正的像素級分帶變形插值中間幀
 const morphFrame=(A,B,t=.5)=>{
  if(!A)return B
  if(!B)return A
  const aOx=A.ox,aOy=A.oy??A.h,bOx=B.ox,bOy=B.oy??B.h
  const left=Math.max(aOx,bOx)+4,right=Math.max(A.w-aOx,B.w-bOx)+4
  const top=Math.max(aOy,bOy)+4,bot=Math.max(A.h-aOy,B.h-bOy)+4
  const w=left+right,h=top+bot,ox=left,oy=top
  // 將 A、B 繪製到同錨點臨時畫布以便逐行計算質心位移
  const cA=document.createElement('canvas'),cB=document.createElement('canvas')
  cA.width=cB.width=w;cA.height=cB.height=h
  const gA=cA.getContext('2d'),gB=cB.getContext('2d')
  gA.imageSmoothingEnabled=gB.imageSmoothingEnabled=false
  gA.drawImage(A.cv,ox-aOx,oy-aOy)
  gB.drawImage(B.cv,ox-bOx,oy-bOy)
  let dA,dB
  try{
   dA=gA.getImageData(0,0,w,h).data
   dB=gB.getImageData(0,0,w,h).data
  }catch{
   // 若受瀏覽器 file:// 讀取限制，安全退回平滑雙幀偏移混合
   return make(w,h,ox,oy,(g)=>{
    g.globalAlpha=1-t*.45;g.drawImage(A.cv,ox-aOx,oy-aOy)
    g.globalAlpha=t;g.drawImage(B.cv,ox-bOx,oy-bOy)
   })
  }
  // 計算逐行水平質心位移與整體垂直質心位移
  const rawDx=new Float32Array(h)
  let sumYA=0,cntA=0,sumYB=0,cntB=0
  for(let y=0;y<h;y++){
   let sA=0,nA=0,sB=0,nB=0
   for(let x=0;x<w;x++){
    const idx=(y*w+x)*4
    if(dA[idx+3]>128){sA+=x;nA++;sumYA+=y;cntA++}
    if(dB[idx+3]>128){sB+=x;nB++;sumYB+=y;cntB++}
   }
   rawDx[y]=(nA>1&&nB>1)?Math.max(-9,Math.min(9,sB/nB-sA/nA)):0
  }
  const shiftY=(cntA>4&&cntB>4)?Math.max(-5,Math.min(5,sumYB/cntB-sumYA/cntA)):0
  // 對逐行水平位移做 5 行平滑，讓頭/軀幹/衣擺/雙腿各自流暢變形無斷層
  const shiftX=new Float32Array(h)
  for(let y=0;y<h;y++){
   let acc=0,wt=0
   for(let k=-2;k<=2;k++){
    const yy=y+k
    if(yy>=0&&yy<h){const ww=3-Math.abs(k);acc+=rawDx[yy]*ww;wt+=ww}
   }
   shiftX[y]=acc/wt
  }
  const out=document.createElement('canvas');out.width=w;out.height=h
  const gOut=out.getContext('2d'),imgOut=gOut.createImageData(w,h),o=imgOut.data
  const wA=1-t,wB=t
  const sample=(data,fx,fy)=>{
   const x=Math.round(fx),y=Math.round(fy)
   if(x<0||x>=w||y<0||y>=h)return null
   const idx=(y*w+x)*4
   return data[idx+3]>120?[data[idx],data[idx+1],data[idx+2],data[idx+3]]:null
  }
  for(let y=0;y<h;y++){
   const sx=shiftX[y]
   for(let x=0;x<w;x++){
    const pA=sample(dA,x-sx*t,y-shiftY*t)
    const pB=sample(dB,x+sx*(1-t),y+shiftY*(1-t))
    if(!pA&&!pB)continue
    const idx=(y*w+x)*4
    if(pA&&pB){
     o[idx]  =Math.round((pA[0]*wA+pB[0]*wB)/12)*12
     o[idx+1]=Math.round((pA[1]*wA+pB[1]*wB)/12)*12
     o[idx+2]=Math.round((pA[2]*wA+pB[2]*wB)/12)*12
     o[idx+3]=255
    }else if(pA&&wA>=.46){
     o[idx]=pA[0];o[idx+1]=pA[1];o[idx+2]=pA[2];o[idx+3]=255
    }else if(pB&&wB>=.46){
     o[idx]=pB[0];o[idx+1]=pB[1];o[idx+2]=pB[2];o[idx+3]=255
    }
   }
  }
  gOut.putImageData(imgOut,0,0)
  return {cv:out,close:out,w,h,ox,oy}
 }
 // 將關鍵幀陣列倍幀平滑化（每兩張相鄰關鍵幀中間自動插入指定張數的像素變形幀）
 const expand=(frames,subs=1,loop=false)=>{
  const res=[]
  const n=loop?frames.length:frames.length-1
  for(let i=0;i<n;i++){
   const a=frames[i],b=frames[(i+1)%frames.length]
   res.push(a)
   for(let s=1;s<=subs;s++)res.push(morphFrame(a,b,s/(subs+1)))
  }
  if(!loop&&frames.length)res.push(frames[frames.length-1])
  return res
 }
 const squashFrame=(src,sx,sy)=>{
  const rw=Math.max(1,Math.round(src.w*sx)),rh=Math.max(1,Math.round(src.h*sy))
  const pad=6,w=rw+pad*2,h=rh+pad*2
  const ox=Math.round(src.ox*sx)+pad,oy=h-pad
  return make(w,h,ox,oy,(g)=>{g.drawImage(src.cv,pad,oy-rh,rw,rh)})
 }
 const pf=bank.pflight,pb=bank.pbat,pw=bank.pwalk,kf=bank.kf||{}
 // 校準跳躍最高點/回落幀的質心高度
 pf[3].oy=pf[3].h+4
 pf[4].oy=pf[4].h+2
 const windup=kf.windup||pb[3]
 const atk1Kf=kf.atk1||pb[6]
 const atk2Kf=kf.atk2||pb[6]
 const atk3Kf=kf.atk3||pb[6]
 const airKf=kf.airAtk||pf[11]
 const chgKf=kf.charge||pb[4]
 const grdKf=kf.guard||pb[10]
 const hrtKf=kf.hurt||pb[11]
 const r0=kf.roll0||pf[8],r1=kf.roll1||pf[9],r2=kf.roll2||pf[9],r3=kf.roll3||pf[10]

 bank.pib={
  // 1. 16 幀 30fps 超絲滑奔跑循環（原本 8 幀逐對插入像素變形中間幀）
  runLoop:expand([pw[4],pw[5],pw[6],pw[7],pw[8],pw[9],pw[10],pw[11]],1,true),
  // 2. 7 幀絲滑起跑加速 & 剎車過渡
  runStart:expand([pw[0],pw[1],pw[2],pw[3]],1,false),
  runStop:[morphFrame(pw[2],pw[1],.5),pw[1],morphFrame(pw[1],pw[0],.5)],
  // 3. 11 幀跳躍/滯空/下落拋物線（消除空中硬切）
  jumpRise:expand([pf[0],pf[1],pf[2]],1,false),
  jumpApex:[morphFrame(pf[2],pf[3],.5),pf[3],morphFrame(pf[3],pf[4],.5)],
  jumpFall:[pf[4],morphFrame(pf[4],pf[5],.5),pf[5]],
  landSeq:[squashFrame(pf[6],1.05,.95),pf[6],morphFrame(pf[6],pf[7],.5),pf[7],morphFrame(pf[7],pw[0],.5)],
  // 4. 12 幀疾風環繞 360° 二段跳空翻（以手繪帶青藍氣流的 roll2/roll1 為核）
  flip:Array.from({length:12},(_,i)=>rotFrame(i%3===0?r1:r2,(i/12)*Math.PI*2,.50,0,-6)),
  // 5. 12 幀手繪驅動地面翻滾（roll0 → roll1 → roll2 → roll3 → pf[7]，每段插雙中間幀）
  roll:[
   r0,morphFrame(r0,r1,.36),morphFrame(r0,r1,.70),
   r1,morphFrame(r1,r2,.36),morphFrame(r1,r2,.70),
   r2,morphFrame(r2,r3,.36),morphFrame(r2,r3,.70),
   r3,morphFrame(r3,pf[7],.5),pf[7]
  ],
  // 6. 全面換血的 5 招絲滑連段（原 Godot 手繪刀光關鍵幀 + 像素變形中間幀，首尾咬合）
  // atk1: 起步 → 高舉蓄勢 → 青藍橫揮爆發 → 低位隨揮（銜接 atk2 低位！）
  atk1Wind:[pb[1],morphFrame(pb[1],windup,.5),windup],
  atk1Hit:[morphFrame(windup,atk1Kf,.46),atk1Kf,atk1Kf,morphFrame(atk1Kf,pb[7],.32)],
  atk1Rec:[morphFrame(atk1Kf,pb[7],.68),pb[7],morphFrame(pb[7],pb[9],.5),pb[9],morphFrame(pb[9],pb[1],.5),pb[1]],
  // atk2: 承接低位 → 反手下擺 → 青金上挑爆發 → 高位收勢（銜接 atk3 高位！）
  atk2Wind:[pb[9],morphFrame(pb[9],pb[7],.5),pb[7]],
  atk2Hit:[morphFrame(pb[7],atk2Kf,.46),atk2Kf,atk2Kf,morphFrame(atk2Kf,pb[2],.32)],
  atk2Rec:[morphFrame(atk2Kf,pb[2],.68),pb[2],morphFrame(pb[2],pb[3],.5),pb[3],morphFrame(pb[3],pb[1],.5),pb[1]],
  // atk3: 承接高位 → 蓄勢後仰 → 金白爆裂重劈 → 低蹲緩衝收招
  atk3Wind:[pb[3],morphFrame(pb[3],windup,.5),windup,morphFrame(windup,chgKf,.42)],
  atk3Hit:[morphFrame(windup,atk3Kf,.44),atk3Kf,atk3Kf,morphFrame(atk3Kf,pb[8],.28)],
  atk3Rec:[morphFrame(atk3Kf,pb[8],.66),pb[8],morphFrame(pb[8],pb[9],.5),pb[9],morphFrame(pb[9],pb[1],.5),pb[1]],
  // charged: 金焰蓄力滿 → 全力壓劈 → 爆裂貫通 → 低蹲定格起身
  chgWind:[chgKf,squashFrame(chgKf,1.05,.95),morphFrame(chgKf,atk3Kf,.42)],
  chgHit:[atk3Kf,atk3Kf,morphFrame(atk3Kf,pb[8],.25),morphFrame(atk3Kf,pb[8],.55)],
  chgRec:[pb[8],pb[8],morphFrame(pb[8],pb[9],.5),pb[9],morphFrame(pb[9],pb[1],.5),pb[1]],
  // air: 凌厲空中斜下劈（9 幀完整起手→爆發→收招回落）
  airWind:[pf[2],morphFrame(pf[2],windup,.45)],
  airHit:[morphFrame(pf[2],airKf,.46),airKf,airKf,morphFrame(airKf,pf[4],.32)],
  airRec:[morphFrame(airKf,pf[4],.68),pf[4],morphFrame(pf[4],pf[5],.5),pf[5]],
  // 蓄力姿勢（1→2→3→金焰蓄滿）
  chargeBuild:expand([pb[1],pb[2],windup,chgKf],1,false),
  chargeFull:[chgKf,squashFrame(chgKf,1.03,.97)],
  // 拚刀角力（手繪雙手架棒 + 平滑回位）
  clashSeq:[grdKf,grdKf,morphFrame(grdKf,pb[10],.45),pb[10],morphFrame(pb[10],pb[2],.5),pb[2],pb[1]],
  // 受擊後仰（手繪受擊 + 穩住重心）
  hurtSeq:[hrtKf,hrtKf,hrtKf,morphFrame(hrtKf,pb[10],.45),pb[10],morphFrame(pb[10],pb[1],.5),pb[1]]
 }
}
const tintCache=new WeakMap()
function getTinted(frame,col){
 let map=tintCache.get(frame)
 if(!map){map=new Map();tintCache.set(frame,map)}
 if(map.has(col))return map.get(col)
 const cv=document.createElement('canvas');cv.width=frame.w;cv.height=frame.h
 const g=cv.getContext('2d');g.imageSmoothingEnabled=false
 g.drawImage(frame.cv,0,0)
 g.globalCompositeOperation='source-atop'
 g.fillStyle=col;g.fillRect(0,0,frame.w,frame.h)
 map.set(col,cv)
 return cv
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
function drawFrame(c,f,x,y,dir,detail=false){
 const oy=f.oy??f.h
 c.save();c.translate(snap(x),snap(y));c.scale(2*dir,2);c.imageSmoothingEnabled=false
 c.drawImage(detail?f.close:f.cv,-f.ox,-oy,f.w,f.h)
 c.restore()
}
// 根據時間區間平滑取樣序列，並為揮棒提供連續前傾位移（無階躍閃現）
function smoothLunge(u,peakAt,maxDx){
 if(u<=0||u>=1)return 0
 const s=u<peakAt?Math.sin((u/peakAt)*Math.PI*.5):Math.cos(((u-peakAt)/(1-peakAt))*Math.PI*.5)
 return Math.round(maxDx*Math.max(0,s))
}
function resolvePlayerPose(p,t){
 const u=p.swing&&p.length?Math.max(0,Math.min(1,1-p.swing/p.length)):0
 const age=p.swing&&p.length?Math.max(0,p.length-p.swing):0
 const atk=p.atk||{on:.05,off:.16}
 const air=!p.ground
 const ib=bank.pib,kf=bank.kf||{}
 let f=null,dx=0,dy=0

 if(p.stun){
   const d=p.hurtRoll>0?.34:.24
   const k=1-Math.max(0,Math.min(1,p.stun/d))
   f=seq(ib.hurtSeq,k)
   dx=-Math.round(Math.sin(k*Math.PI)*7)
 }else if(p.roll){
   const a=Math.max(0,Math.min(1,1-p.roll/(Tuning?.ROLL_TIME||.28)))
   f=seq(ib.roll,a)
 }else if(p.clash){
   const k=1-Math.max(0,Math.min(1,p.clash/.15))
   f=seq(ib.clashSeq,k)
   dx=-Math.round((1-k)*10)
 }else if(p.swing){
   const key=p.atkKey||(p.heavy?'charged':air?'air':'atk1')
   const windU=Math.max(0,Math.min(1,age/Math.max(.01,atk.on)))
   const actU=Math.max(0,Math.min(1,(age-atk.on)/Math.max(.02,atk.off-atk.on)))
   const recU=Math.max(0,Math.min(1,(age-atk.off)/Math.max(.02,p.length-atk.off)))
   if(key==='air'){
     f=age<atk.on?seq(ib.airWind,windU):age<=atk.off?seq(ib.airHit,actU):seq(ib.airRec,recU)
     dx=smoothLunge(u,.30,8);dy=-3
   }else if(key==='charged'){
     f=age<atk.on?seq(ib.chgWind,windU):age<=atk.off?seq(ib.chgHit,actU):seq(ib.chgRec,recU)
     dx=smoothLunge(u,.30,14)
   }else if(key==='atk3'){
     f=age<atk.on?seq(ib.atk3Wind,windU):age<=atk.off?seq(ib.atk3Hit,actU):seq(ib.atk3Rec,recU)
     dx=smoothLunge(u,.32,12)
   }else if(key==='atk2'){
     f=age<atk.on?seq(ib.atk2Wind,windU):age<=atk.off?seq(ib.atk2Hit,actU):seq(ib.atk2Rec,recU)
     dx=smoothLunge(u,.28,9)
   }else{
     f=age<atk.on?seq(ib.atk1Wind,windU):age<=atk.off?seq(ib.atk1Hit,actU):seq(ib.atk1Rec,recU)
     dx=smoothLunge(u,.26,8)
   }
   if(p.batReach!=null&&u<.36){
     f=key==='air'?(kf.airAtk||bank.pflight[11]):key==='atk2'?(kf.atk2||bank.pbat[6]):(key==='atk3'||key==='charged')?(kf.atk3||bank.pbat[6]):(kf.atk1||bank.pbat[6])
     dx=p.batReach+(dx-p.batReach)*Math.max(0,(u-.29)/.07)
   }
 }else if(p.chargePose||p.charging&&p.charge>=.16){
   const ratio=Math.min(1,(p.charge-.16)/Math.max(.01,(Tuning?.CHARGE_TIME||.45)-.16))
   f=ratio>=1?ib.chargeFull[Math.floor(t*16)%ib.chargeFull.length]:seq(ib.chargeBuild,ratio)
   if(ratio>=1)dx=Math.round(Math.sin(t*44)*1.2)
 }else if(air){
   if(p.flip>0){
     const fl=1-Math.max(0,Math.min(1,p.flip/(Tuning?.FLIP_TIME||.34)))
     f=seq(ib.flip,fl)
   }else if(p.vy<-200){
     // 5 幀絲滑上升段
     const r=Math.max(0,Math.min(1,1-p.mid/.16))
     f=seq(ib.jumpRise,r)
   }else if(p.vy<160){
     // 3 幀絲滑滯空頂點過渡（-200 ~ +160 連續映射，零硬切！）
     f=seq(ib.jumpApex,(p.vy+200)/360)
   }else{
     // 3 幀絲滑下落加速過渡
     f=seq(ib.jumpFall,Math.min(1,(p.vy-160)/420))
   }
 }else if(p.land>0&&Math.abs(p.vx)<110){
   f=seq(ib.landSeq,1-Math.max(0,Math.min(1,p.land/.137)))
 }else if(p.turn>0&&Math.abs(p.vx)>80){
   f=ib.runStop[1]
 }else if(Math.abs(p.vx)>45){
   if(p.run<.85){
     f=seq(ib.runStart,p.run/.85)
   }else{
     const idx=Math.floor(((p.stride%1)+1)%1*ib.runLoop.length)
     f=ib.runLoop[idx]
     // 16 幀循環連續重心起伏：落地壓低、蹬地抬升
     dy=Math.round(-Math.sin((idx/ib.runLoop.length)*Math.PI*4)*1.4)
   }
 }else if(p.run>.18){
   f=seq(ib.runStop,1-Math.min(1,p.run/.85))
 }else{
   f=bank.pwalk[0]
   dy=Math.sin(t*2.8)>.35?1:0
 }
 return {f,x:p.x+p.dir*dx,y:p.y+dy,dir:p.dir}
}
function snapshot(p,t){
 if(!bank.pib)return null
 return resolvePlayerPose(p,t)
}
function drawGhosts(c,list){
 for(const g of list){
  if(!g.f)continue
  const oy=g.f.oy??g.f.h
  const a=Math.max(0,Math.min(1,g.life/g.maxLife))*.52
  const tinted=getTinted(g.f,g.col||'#5deeff')
  c.save();c.globalAlpha*=a
  c.translate(snap(g.x),snap(g.y));c.scale(2*g.dir,2);c.imageSmoothingEnabled=false
  c.drawImage(tinted,-g.f.ox,-oy,g.f.w,g.f.h)
  c.restore()
 }
}
function player(c,p,t,detail=false){
 const pose=resolvePlayerPose(p,t)
 drawFrame(c,pose.f,pose.x,pose.y,pose.dir,detail)
}
return {ready,player,wolf,react,icon,sprite,reach,snapshot,drawGhosts}
})()
