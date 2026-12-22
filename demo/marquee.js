// Stage machinery, drawn before the actors. One local cell is two world units.
function drawMarquee(c,t,risers,drones){
  'use strict'
  const {min,max,round,floor,sin,PI}=Math
  const ink='#100d25',shell='#342541',dark='#5a3740',brass='#9f613d',gold='#de9c52',cream='#ffe094',lit='#fff3c6'
  const blue='#57bcee',ice='#98efff',pale='#edffff'
  function bar(x,y,w,h,color){
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function mirror(x,draw){
    c.save()
    c.translate(x,0)
    c.scale(-1,1)
    draw()
    c.restore()
  }
  function lens(x,y,r,color){
    for(let v=0;v<r;v++){
      const n=r-v-1
      bar(x-n,y+v,2*n+1,1,color)
      if(v)bar(x-n,y-v,2*n+1,1,color)
    }
  }
  function halo(x,y,r,hue){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,hue+'89')
    g.addColorStop(.55,hue+'33')
    g.addColorStop(1,hue+'00')
    bar(x-r,y-r,r*2,r*2,g)
  }
  // Each rank has a burnished lip, a recessed mouth and a dark brass foot.
  function tube(x,y,w,bottom){
    const h=bottom-y
    bar(x-1,y,w+2,h,ink)
    bar(x,y,w,h,dark)
    bar(x+1,y,w-2,h,brass)
    bar(x+1,y,2,h,gold)
    bar(x+2,y,1,h,'#f4b767')
    bar(x+w-2,y,1,h,'#693b31')
    bar(x-1,y,w+2,2,brass)
    bar(x,y,w,1,cream)
    bar(x,y+2,w,1,dark)
    const mouth=round(w*.31)
    bar(x+mouth,y+4,w-mouth*2,5,ink)
    bar(x+mouth,y+4,w-mouth*2,1,'#261731')
    bar(x+mouth,y+9,w-mouth*2,1,cream)
    bar(x+mouth+1,y+10,max(1,w-mouth*2-2),1,brass)
    bar(x,bottom-7,w,1,dark)
    bar(x,bottom-6,w,1,gold)
  }
  function shield(h,phase){
    const span=h-5
    if(span<4)return
    // The reflecting edge follows the side of the cover. No field above the floor lip.
    c.save()
    c.globalAlpha*=min(1,(span-3)/13)
    const pulse=.5+.5*sin(3*t+phase)
    for(let v=0;v<span;v++){
      const f=v/(span-1),curve=sin(PI*f)
      const width=1+round(5*curve)
      const flash=(v+t*13+phase*2)%17
      bar(-width,4+v,width+1,1,'#3274db51')
      bar(-width+1,4+v,1,1,'#74ddff73')
      bar(-width,4+v,1,1,flash<2?ice:curve>.45?'#6ad7ffc3':'#6acafc92')
    }
    const v=4+round(.55*span)
    halo(-3,v,7+round(pulse*2),'#3b97ff')
    bar(0,v-4,2,9,ink)
    bar(0,v-3,1,7,blue)
    lens(1,v,3,'#2967a5');lens(1,v,2,ice)
    bar(1,v,1,1,pale)
    c.restore()
  }
  function organ(r){
    const x=round(r.x/2),y=round(min(514,r.y)/2),w=round(r.w/2)
    const h=257-y,center=floor(w/2)
    c.save()
    c.translate(x,y)
    if(h<1){
      // Stowed flush with the boards.
      bar(1,0,w-2,1,gold);bar(2,1,w-4,1,brass)
      for(const a of [3,center-2,w-6])bar(a,0,3,1,lit)
      c.restore()
      return
    }
    c.save()
    c.beginPath();c.rect(0,0,w,h);c.clip()
    bar(0,0,w,66,ink)
    bar(2,4,w-4,58,shell)
    bar(4,8,w-8,54,'#18152e')
    function flank(){
      for(let u=0;u<8;u++){
        bar(8+u*4,6,4,12-u,'#4d2d3b')
        bar(8+u*4,17-u,4,1,brass)
      }
      tube(center-39,22,6,62)
      tube(center-31,18,6,62)
      tube(center-23,14,7,62)
      tube(center-14,10,8,62)
      // Console side stile and brass fan on the face of the sound box.
      bar(1,5,3,55,dark);bar(1,5,1,55,gold)
      for(let i=0;i<12;i++){
        const u=3+3*i,v=31+2*i
        bar(u,v,3,33-2*i,'#211934')
        bar(u,v,4,1,'#b87a4b');bar(u,v+2,4,1,dark)
        bar(u,v+5,4,1,'#815042')
        if(i%2===0)bar(u+1,v+9,1,22-2*i,'#483042')
      }
      bar(0,55,8,9,ink);bar(1,56,6,6,brass)
      bar(2,56,2,6,gold)
      lens(4,49,3,brass);lens(4,49,1,cream)
    }
    flank();mirror(w,flank)
    tube(center-5,8,10,61)
    for(let i=0;i<4;i++){
      bar(center+5+i*3,48-i,4,1,gold)
      bar(center-9-i*3,48-i,4,1,gold)
    }
    lens(center,50,8,ink);lens(center,50,7,gold);lens(center,50,6,shell)
    lens(center,50,4,'#276797');lens(center,50,2,ice);bar(center,50,1,1,pale)
    bar(0,60,w,4,ink);bar(2,60,w-4,1,brass);bar(1,61,w-2,1,gold)
    // Single, flat, uninterrupted band aligned to the collision surface.
    bar(0,0,w,7,ink);bar(0,1,w,3,'#8c553a');bar(1,2,w-2,1,gold)
    bar(0,0,w,1,lit);bar(0,4,w,1,'#513042');bar(2,5,w-4,1,brass)
    for(const a of [1,w-8]){
      bar(a,1,7,3,dark);bar(a+1,1,5,2,blue);bar(a+2,1,3,1,pale)
    }
    for(let j=1;j<5;j++)bar(round(w*j/5),1,1,2,dark)
    c.restore()
    shield(h,x*.007);mirror(w,()=>shield(h,x*.007))
    c.restore()
  }
  function drone(d){
    const charge=min(1,max(0,d.charge||0)),energized=charge>.76
    const bright=charge>.92,drawn=floor(charge*5)
    const x=round(d.x/2),y=round(d.y/2)
    c.save()
    c.translate(x,y)
    const lift=round((1+sin(t*4+x))*.5+charge*2)
    function wing(){
      // The vanes open on charge, framing a progressively brighter bore.
      for(let j=0;j<3;j++){
        const u=8+2*j,v=-4-j-lift
        bar(u,v,3,5,ink)
        bar(u,v+1,3,1,'#c599c7')
        bar(u,v+2,3,2,'#694782')
      }
      bar(13,-6-lift,2,4,ink);bar(14,-5-lift,1,2,gold)
      bar(8,1,5,3,ink);bar(9,2,3,1,'#ad73a7')
      bar(11,3,3,2,ink);bar(11,3,2,1,brass)
      bar(7,-5,4,11,ink);bar(8,-4,2,8,'#584671')
      bar(9,-4,1,6,'#af86aa')
    }
    wing();mirror(0,wing)
    // Recessed lower fin and the concentric octagonal casing.
    bar(-4,5,8,4,ink);bar(-2,9,4,2,ink);bar(-2,8,4,1,gold)
    function bezel(r,color){
      const k=Math.ceil(.44*r)
      bar(-r,-r+k,2*r,2*(r-k),color)
      for(let j=0;j<k;j++){
        const u=r-k+j
        bar(-u,-r+j,u*2,1,color);bar(-u,r-1-j,u*2,1,color)
      }
    }
    bezel(9,ink);bezel(8,'#795071');bezel(7,'#3c2f56')
    bar(-4,-9,8,1,'#f2c2ca');bar(-2,-10,4,1,gold)
    bar(-4,-7,8,1,brass);bar(-4,6,8,1,'#976780')
    for(let j=0;j<5;j++){
      const u=j*2-4
      const col=j<drawn?'#87fff9':'#48385c'
      bar(-8,u,2,1,col);bar(6,u,2,1,col)
    }
    bezel(6,ink);bezel(5,energized?'#59cce9':'#335674');bezel(4,'#152440')
    if(charge>.04)halo(0,0,6+round(charge*12),'#3bebff')
    const size=2+round(charge*3)
    lens(0,0,size,energized?ice:blue)
    lens(0,0,size-1,bright?pale:'#2e6a99')
    if(charge>.3)bar(-1,-1,2,2,pale)
    if(energized){
      const u=round((1-charge)*24)+5
      for(const sign of [-1,1]){
        bar(sign*u,-1,1,2,pale)
        bar(-1,sign*u,2,1,ice)
      }
      if(bright){bar(-8,0,17,1,ice);bar(-3,0,7,1,pale)}
    }
    c.restore()
  }
  c.save();c.scale(2,2)
  for(const r of risers)organ(r)
  for(const d of drones)drone(d)
  c.restore()
}
