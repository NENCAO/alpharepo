// Draw-only cues. World art uses two screen units per pixel. Text stays at native resolution.
function createStationSignals(read){
  'use strict'
  const {sin,cos,PI,abs,min,max,round}=Math
  const px=v=>2*round(v/2),unit=v=>max(0,min(1,v)),ink='#0b1128',gold='#ffcf76',pearl='#fff9d9',aqua='#8af9ed'
  const sprites={
    hand:[
      '     .#       ','  .# ## .#    ','  ## ## ## .# ','  ## ## ## ## ',
      '  ## ## ## ## ','  ############','o  ########## ','## ########## ',
      ' ###########o ','  #########o  ','   o######o   ','   ========   ',
      '   +++oo+++   '
    ],
    fist:[
      '  .# .# .#   ','  ## ## ## .#','  ## ## ## ##','  oo oo oo oo',
      ' ###########o',' ####oooo###o','  #######o#o ','   o######o  ',
      '   ========  ','   +++oo+++  '
    ],
    bat:[
      '        ##.','       .###','      .###o','     .###o ','    .###o  ',
      '    ###o   ','   ##o     ','  #o       ',' +o        ','+o         ',' o         '
    ],
    lamp:[
      '    #    ','   o#o   ','  o   o  ',' o  .  o ','o  .#.  o',
      'o .###. o',' o .#. o ','  o . o  ','   o#o   ','    o    ','    .    '
    ]
  }
  function icon(c,which,x,y,size,accent){
    const pic=sprites[which],palette={'#':pearl,'.':'#fff','o':accent,'+':'#bc743d','=':'#6b3f31'}
    const a=round(x-pic[0].length*size/2),b=round(y-pic.length*size/2)
    for(const border of [1,0])for(let j=0;j<pic.length;j++)for(let i=0;i<pic[j].length;i++){
      const tone=palette[pic[j][i]]
      if(!tone)continue
      c.fillStyle=border?ink:tone
      c.fillRect(a+i*size-border*size,b+j*size-border*size,size*(1+2*border),size*(1+2*border))
    }
  }
  function aura(c,x,y,r,rgb){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,rgb+'99');g.addColorStop(1,rgb+'00')
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
  }
  function bead(c,x,y,color,r=3){
    const a=px(x),b=px(y)
    c.fillStyle=color;c.fillRect(a-r,b-1,2*r,2);c.fillRect(a-1,b-r,2,2*r)
    if(r>=4){c.fillStyle=pearl;c.fillRect(a-2,b-2,4,4)}
  }
  // Open fingers belong to the contact point, never to a free-floating prompt.
  function grasp(c,x,y,t,held,flip=1){
    c.save()
    c.translate(px(x),px(y+(held?0:3*sin(6*t))))
    c.scale(flip,1)
    aura(c,0,0,34,held?'#52ffdb':'#fbb450')
    icon(c,held?'fist':'hand',0,0,2,held?aqua:gold)
    c.restore()
  }
  function drawFoamSignal(){
    const {p,c,t,foam,onFoam,lipGrip,catchable}=read()
    const g=p.grip||p.near||lipGrip()
    if(!g||p.ride||p.aim||p.noGrab||g.lift||p.stun||p.roll||p.swing||p.castTime)return
    if(!p.grip&&g.lip&&catchable()===3)return
    const m=foam[g.index],wall=!!m.side,side=m.side||p.dir
    const q=onFoam(m,g.lip&&!p.grip?m.len-28:g.d)
    c.save()
    if(!p.grip){
      grasp(c,q.a+(wall?side*6:0),q.b,t,false,side)
    }else{
      // Only a secured grip lights the path. Follow the actual knots, including ceilings.
      for(const dir of [-1,1]){
        const span=min(124,dir>0?m.len-g.d:g.d)
        if(span<18)continue
        for(let j=0;j<5;j++){
          const u=(t*.91+j*.052)%1,r=onFoam(m,g.d+dir*span*u)
          c.globalAlpha=sin(u*PI)*(.35+.16*j)
          bead(c,r.a+m.side*15,r.b+(wall?0:15),aqua,j===4?6:3)
        }
      }
      c.globalAlpha=1
      if(g.age<.44)grasp(c,q.a,q.b,t,true,side)
    }
    c.restore()
  }
  // Keep the lantern's mechanical motion and its light pulse on the same visual clock.
  let active=-1,since=0,last=-1
  function lampState(v){
    const {p,t,catchable,lamps}=v
    const i=p.aim?p.aim.i:catchable()
    const index=i>=0&&i<lamps.length?i:-1
    if(active!==index||t<last||t-last>.24){active=index;since=t}
    last=t
    return {i:index,phase:(t-since)%1.54}
  }
  function lampSignalOffset(index){
    const v=read(),{i,phase}=lampState(v),cd=v.p.bulb[index]
    if(cd>0)return px(-10*sin(24*(1.08-cd))*unit((cd-.77)/.31))
    if(index!==i)return 0
    if(v.p.aim)return px(9+2*sin(v.t*5))
    return px(phase<.2?10*sin(PI*.5*phase/.2):phase<.5?10*cos(PI*(phase-.2)/.18)*unit((.5-phase)/.3):0)
  }
  function drawLampSignal(){
    const v=read(),{p,c,lamps,impulse,t}=v,{i,phase}=lampState(v)
    if(i<0||p.swing)return
    const [a,b]=lamps[i],face=p.aim?.face||p.dir||1,y=b+lampSignalOffset(i)
    const {vx,vy,T}=impulse({i,x:a,y:b,face})
    const next=lamps[i+face],aiming=!!p.aim
    // Match the launch integrator's 120 Hz gravity. Sample the body centre in flight.
    const sample=u=>{
      const dt=T*u
      return [p.x+vx*dt,
        p.y-74+dt*(vy+1055*(dt+1/120))]
    }
    c.save()
    if(!aiming){
      grasp(c,a,y,t,false,face)
      c.restore();return
    }
    const handX=p.x+22*face,handY=p.y-74
    c.strokeStyle='#86fff5';c.lineWidth=3
    c.beginPath();c.moveTo(handX,handY);c.lineTo(a,y);c.stroke()
    grasp(c,a,y,t,true,face)
    for(let j=0;j<6;j++){
      const f=(t*1.2+j/6)%1
      c.globalAlpha=sin(f*PI)*.94
      bead(c,handX+(a-handX)*f,handY+(y-handY)*f+7*sin(f*PI),gold,3)
    }
    // The bright drop leaves a short wake. Only a held lantern shows the full arc.
    const u=unit((phase-.12)/.83)
    for(let k=1;k<16;k++){
      const [x,h]=sample(k/16)
      c.globalAlpha=.82+.17*sin(k*.6-t*6)
      if(k%3===0)aura(c,x,h,18,'#32dcea')
      bead(c,x,h,k%3?aqua:pearl,k%3?4:7)
    }
    for(let j=6;j>=0;j--){
      const f=u-j*.021
      if(f<=0||f>=1)continue
      const [x,h]=sample(f)
      c.globalAlpha=(1-j/8)*unit((1-f)*9)
      if(!j)aura(c,x,h,28,'#8affff')
      bead(c,x,h,j?aqua:pearl,7-j)
    }
    if(phase>1.02&&phase<1.43){
      const [x,h]=next||sample(1),f=(phase-1.02)/.41
      c.globalAlpha=sin(f*PI)*.8
      aura(c,x,h,48,'#8fffe7')
      for(let j=0;j<8;j++){
        const d=PI*j/4,r=(next?29:8)+15*f
        bead(c,x+cos(d)*r,h+sin(d)*r,pearl,4)
      }
    }
    c.restore()
  }
  function drawLocalVerb(){
    const {p,s,c,cx,cy,mode,quiet,cut,show,pad,orbs,lamps,dockRange,catchable,guide}=read()
    if(quiet||mode!=='play'||cut||show||p.radio||s.arena||s.lesson||p.stun||p.roll||
      p.ride||p.aim||p.grip||p.swing||p.charging||p.noGrab)return
    const h=s.hint,i=catchable()
    let action,art='bat',held=false,accent=gold
    if(p.near&&!(p.near.index===1?h.ceiling:h.grasp)){action='攀附';art='hand';held=true}
    else if(i>=0&&i<lamps.length&&!h.pendulum){action='牽引';art='lamp';held=true;accent=aqua}
    else if(!h.dock&&dockRange()>=0)action='敲擊'
    else if(!h.orb&&s.resonate&&orbs.some(([x,y],j)=>{
      const dx=(x-p.x)*p.dir
      return !p.orbs[j]&&dx>=-35&&dx<=152&&abs(p.y-y-76)<93
    })){action='借力';accent=aqua}
    if(!action||!guide(art==='lamp'?'latch':art==='hand'?'grip':'swing'))return
    // Keep the label clear of the actor, the glint on the hand and the upper-left HUD.
    const key=held?(pad?'LB':'E'):(pad?'X':'J'),u=round(p.x-cx),v=round(p.y-cy)
    const w=held?152:109
    const y=v>268?v-164:v+44
    const x=max(12,min(1268-w,round(u-w/2)))
    c.save();c.translate(x,y)
    c.fillStyle='#060f22ea'
    c.beginPath();c.moveTo(0,-10);c.lineTo(7,-17);c.lineTo(w-6,-17);c.lineTo(w,-11)
    c.lineTo(w,10);c.lineTo(w-7,17);c.lineTo(6,17);c.lineTo(0,11);c.closePath()
    c.fill();c.strokeStyle=accent+'a0';c.lineWidth=1;c.stroke()
    icon(c,art,17,0,1,accent)
    c.textAlign='center';c.textBaseline='middle'
    c.font='600 15px "Microsoft JhengHei",sans-serif'
    if(held){c.fillStyle=pearl;c.fillText('按住',48,1)}
    const middle=held?85:44,kw=key==='LB'?31:24
    c.fillStyle=accent;c.fillRect(middle-kw/2,-11,kw,22)
    c.fillStyle=ink;c.font='bold 15px Arial,sans-serif';c.fillText(key,middle,1)
    c.font='bold 17px "Microsoft JhengHei",sans-serif';c.fillStyle=pearl;c.fillText(action,w-27,1)
    c.restore()
  }
  return {drawFoamSignal,drawLampSignal,drawLocalVerb,lampSignalOffset}
}
