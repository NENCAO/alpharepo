// Draw in the stage pass before the actors. One unit here is one pixel on the 640 x 360 buffer.
// The caller owns the lock, damage frame and interruption. No timers or particles outlive this call.
function drawStagePress(c,x,floor,progress,after,t){
  if(after>=.6)return
  const clamp=a=>Math.min(1,Math.max(0,a))
  const ease=(a,b,z)=>{const k=clamp((z-a)/(b-a));return k*k*(3-2*k)}
  const wind=after<0,p=clamp(progress),time=Number.isFinite(t)?t:0
  const ink='#0c0b26',plum='#482956',ice='#a4f6ff',hot='#ff649f',pearl='#fff1e9'
  const box=(a,b,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(a),Math.round(b),Math.round(w),Math.round(h))}
  function shape(pts,f,s,w=1){
    c.beginPath();c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    if(f){c.closePath();c.fillStyle=f;c.fill()}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke()}
  }
  function ramp(a,b,...colors){
    const g=c.createLinearGradient(0,a,0,b)
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
  }
  // The same broken diamond is engraved on the small key and on its full-size projection.
  function mark(a,b,k,col){
    c.save();c.translate(a,b);c.scale(k,k)
    for(const d of [-1,1]){
      c.save();c.scale(d,1)
      shape([1,-7,5,-7,12,0,6,6,2,6,8,0],col)
      box(13,-1,5,2,col);box(20,-1,2,2,col)
      c.restore()
    }
    shape([0,-4,4,0,0,4,-4,0],col);c.restore()
  }
  // The illuminated edge stays at the locked width for the entire warning, including startup.
  function footprint(){
    const pulse=wind?(.5+.5*Math.cos((1-p)*10*Math.PI)):.5
    const k=wind?1:1-ease(.01,.23,after)
    if(k<=0)return
    c.save();c.globalAlpha*=k
    box(-180,-177,360,179,ramp(-177,0,'#45155300','#6a1b6822','#bd1d654a','#ff347d88'))
    box(-180,-6,360,10,ink)
    box(-180,-5,360,8,'#a11f60')
    for(let i=-177;i<176;i+=10)shape([i,-5,i+5,-5,i,-1,i-3,-1],'#ff81a2')
    box(-180,0,360,2,pearl)
    const rush=Math.round(180*p)
    box(-rush,-8,rush*2,2,'#ffbfd6')
    for(const d of [-1,1]){
      c.save();c.scale(d,1)
      box(178,-122,2,122,ramp(-122,0,'#ec337300','#ff629d','#fff0c8'))
      box(173,-54,2,54,ramp(-54,0,'#ff749600','#ff78a2'))
      for(let j=0;j<3;j++){
        const b=-41+j*9+Math.round(2*pulse)
        shape([161,b,167,b,172,b+5,167,b+10,161,b+10,166,b+5],j===2?pearl:hot)
      }
      box(160,-11,20,3,'#ffb7b0')
      c.restore()
    }
    // Falling light strokes stay inside the damaging half of the theater.
    for(let j=0;j<29;j++){
      const y=-164+((j*193+Math.floor(time*110))%151)
      const a=-170+(j*89)%339
      box(a,y,1,4+j%10,j%3?'#f571aa63':'#ffe5c38c')
    }
    c.restore()
  }
  function cap(){
    if(wind&&p<.92)return
    const drop=clamp((p-.92)/.08)
    const y=wind?Math.round(-258*(1-drop*drop)):0
    const vanish=wind?0:ease(.065,.27,after)
    if(vanish===1)return
    c.save()
    c.translate(0,y)
    c.globalAlpha*=(1-vanish)*(wind?.57:.93)
    const outline=[-180,0,-180,-22,-154,-65,-136,-87,136,-87,154,-65,180,-22,180,0]
    shape(outline,wind?'#1c082c':ramp(-86,0,'#993f99','#482562','#241536'),wind?plum:hot,2)
    if(!wind){
      shape([-158,-51,-135,-84,135,-84,158,-51],ramp(-84,-51,'#5f368b','#b64988'),'#f7abf0',2)
      mark(0,-67,2,pearl)
      box(-175,-19,350,3,hot);box(-178,-5,356,5,pearl)
      for(const d of [-1,1]){
        c.save();c.scale(d,1)
        shape([156,-48,173,-21,163,-21,141,-48],'#aa699c')
        for(let i=0;i<7;i++)box(60+i*11,-12,6,3,'#e44d94')
        c.restore()
      }
    }
    c.restore()
  }
  function impact(){
    if(wind)return
    c.save();c.globalAlpha*=1-ease(.08,.58,after)
    const a=after/.6
    for(let j=0;j<45;j++){
      const start=(j*137)%344-172
      const u=Math.max(-177,Math.min(177,start+(j%2?1:-1)*(12+(j*43)%60)*a))
      const b=-(64+(j*57)%354)*a*(1-a)
      const col=[ice,hot,pearl,'#ae72ff'][j%4]
      box(u,b,2+j%3,2+j%5,col)
      if(j%4===1)box(u-3,b+7,2,2,hot)
    }
    c.globalAlpha*=1-ease(.02,.14,after)
    box(-180,-43,360,43,ramp(-43,0,'#ff65ce00','#ff91d496','#fff8fb'))
    for(let i=-178;i<172;i+=12){
      const z=12+Math.abs(i*73)%41
      shape([i,0,i+1,-z,i+8,0],i%3?pearl:ice)
    }
    c.restore()
  }
  c.save()
  c.translate(x,floor);c.scale(2,2)
  c.beginPath();c.rect(-180,-246,360,260);c.clip()
  footprint()
  cap();impact()
  c.restore()
}
// Project one small frame over the proscenium. The top and bottom of each
// source row are trimmed independently so adjacent poses never bleed in.
let consoleFrames
function prepareKeys(sheet){
  const strip=document.createElement('canvas')
  strip.width=176;strip.height=114
  const g=strip.getContext('2d')
  g.imageSmoothingQuality='high'
  for(const [i,y] of [4,346,683].entries())g.drawImage(sheet,0,y,1536,328,0,i*38,176,38)
  const pic=g.getImageData(0,0,176,114),v=pic.data
  for(let i=0;i<v.length;i+=4){
    for(let k=0;k<3;k++)v[i+k]=17*Math.round((v[i+k]-4)/17)
  }
  g.putImageData(pic,0,0)
  return strip
}
function drawStageCut(c,atlas,x,side,elapsed){
  if(elapsed<=.11||elapsed>=1.975)return
  consoleFrames??=prepareKeys(atlas)
  const clamp=k=>Math.min(1,Math.max(0,k))
  const ease=k=>{const a=clamp(k);return a*a*(3-2*a)}
  const a=ease((elapsed-.11)/.21)*(1-ease((elapsed-1.84)/.135))
  const pose=elapsed<1.035?0:elapsed<1.56?1:2
  const open=3*Math.round(19*a)
  if(!open)return
  c.save()
  c.translate(x,244);c.scale(side?2:-2,2)
  c.imageSmoothingEnabled=false
  const box=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
  // A stepped silhouette and three beats, all on the same pixel grid as the art.
  const chassis='#12112b',trim=pose===2?'#ee55aa':'#8366cc'
  for(const d of [-1,1]){
    c.save();c.scale(d,d)
    box(-264,-open-6,528,6,chassis)
    box(-270,-open,6,2*open,chassis)
    box(-267,-open,3,2*open,trim)
    box(-264,-open-3,528,3,trim)
    box(-246,-open-3,51,3,'#adbbff')
    box(-195,-open-3,15,3,'#ff77ae')
    if(open>26){
      for(let j=0;j<3;j++){
        const l=j<=pose?9:3
        box(-270-l,-14+j*12,l,6,j<=pose?'#89faff':'#8366cc')
      }
    }
    c.restore()
  }
  c.save();c.beginPath();c.rect(-264,-open,528,open*2);c.clip()
  c.drawImage(consoleFrames,0,pose*38,176,38,-264,-57,528,114)
  // Reflected light turns on with the depressed key. The head keeps its silhouette.
  if(pose===2&&elapsed<1.78){
    const d=clamp((elapsed-1.56)/.22)
    c.globalAlpha=.67*(1-d)
    for(let j=0;j<4;j++)box(99-j*18,47-j*6,90+j*27,3,'#fff2ce')
    const distance=3*Math.round(16*d)
    for(let j=-1;j<=1;j+=2){
      box(139+j*(46+distance),18-distance*.5,6,6,'#fdf4bd')
      box(139+j*(30+distance),9-distance*.7,9,3,'#fac5ff')
    }
  }
  c.restore()
  c.restore()
}
