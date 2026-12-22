// Canvas port of hsr_closeup_rig.gd and the split panel in hsr_boss_battle.gd.
// Only the game's cut/answer timers drive the shot, including pause and slow motion.
const Counter=(()=>{
 const hold=1.25,follow=.90
 const {sin,cos,PI,min,max}=Math
 const unit=x=>max(0,min(1,x)),out=x=>1-(1-unit(x))**4
 // Foot registrations from sprite_anchors.json. Use the same ready gate as the cast.
 function frame(src,ax,ay){
   const img=new Image()
   img.src=src
   return {img,ax,ay}
 }
 const stelle=[
   frame('../code/project/assets/sprites/stelle_cu_0.png',118,325),
   frame('../code/project/assets/sprites/stelle_cu_1.png',110,352),
   frame('../code/project/assets/sprites/stelle_cu_2.png',177,253),
   frame('../code/project/assets/sprites/stelle_cu_3.png',129,280)
 ]
 const wolf=[
   frame('../code/project/assets/sprites/sw_cu_0.png',164,286),
   frame('../code/project/assets/sprites/sw_cu_1.png',205,317),
   frame('../code/project/assets/sprites/sw_cu_2.png',135,394),
   frame('../code/project/assets/sprites/sw_cu_3.png',163,334.7)
 ]
 stelle.forEach(({img},i)=>art['stelle_cu_'+i]=img)
 wolf.forEach(({img},i)=>art['sw_cu_'+i]=img)
 function pose(c,{img,ax,ay},x,y,scale,trail=0){
   c.save();c.translate(x,y);c.scale(scale,scale)
   const a=c.globalAlpha
   for(let i=3;i>0&&trail>0;i--){
     c.globalAlpha=a*trail*(4-i)*.09
     c.drawImage(img,-ax-i*32,-ay)
   }
   c.globalAlpha=a;c.drawImage(img,-ax,-ay);c.restore()
 }
 function stroke(c,x,y,u,v,color,w){
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
   c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 function spark(c,x,y,progress,size=1){
   const q=unit(progress)
   c.save();c.translate(x,y);c.scale(size,size);c.globalCompositeOperation='lighter'
   c.globalAlpha*=1-q
   const light=c.createRadialGradient(0,0,1,0,0,148)
   light.addColorStop(0,'#fffceb');light.addColorStop(.35,'#ffb43f99');light.addColorStop(1,'#ff793400')
   c.fillStyle=light;c.fillRect(-150,-150,300,300)
   for(let i=0;i<38;i++){
     c.rotate(2.4)
     const d=(65+23*(i%9))*q
     stroke(c,d,0,d+12+45*(i%4),0,i%3?'#ffd486':'#81faff',i%4+1)
   }
   c.rotate(.7*q)
   for(let i=0;i<4;i++){
     c.rotate(PI/2)
     c.beginPath();c.moveTo(-18,0);c.lineTo(0,167);c.lineTo(18,0)
     c.fillStyle='#fff9de';c.fill()
   }
   c.restore()
 }
 function stage(c,q,attack){
   const clash=!attack&&q<.34
   const recoil=attack?1:out((q-.34)/.66*1.45)
   const dash=attack?out(q/.42):0
   const push=clash?out(q/.34):1-recoil
   const zoom=1+.29*push+.11*dash
   c.save();c.translate(640,315);c.scale(zoom,zoom)
   c.rotate(-.042+.108*push+.087*dash);c.translate(-640-62*dash,-315)
   c.drawImage(scenic('opera'),-70-dash*60,-65,1470,830)
   c.fillStyle='#100a3266';c.fillRect(-70,-65,1470,830)
   c.fillStyle='#15132bd9';c.fillRect(0,505,1280,180)
   for(let i=-8;i<=8;i++)stroke(c,640+i*82,505,640+i*177,628,'#dda14a68',2)
   for(const y of [505,510,528,558,604])stroke(c,0,y,1280,y,'#ffdc8a80',2)
   for(let i=0;i<32;i++){
     const y=85+(i*173)%460,x=(i*331+1500-830*q)%1400
     stroke(c,x,y,x-80-120*push,y+8,'#d4eaff35',i%4+1)
   }
   if(clash){
     // The first slash enters from above. Move the camera into the locked blades.
     const tremor=sin(q*240)*(q<.20?4:1.5)
     const entry=q<.11
     if(entry)pose(c,wolf[0],785-tremor,354,.93)
     else pose(c,wolf[1],831-tremor,572,1.35)
     pose(c,stelle[0],547+tremor,entry?755:690,1.35)
     spark(c,636,entry?333:268,q/.52,entry?.72:1)
   }else if(!attack){
     const rt=(q-.34)/.66
     pose(c,wolf[2],807+104*recoil,549,1.13,unit(1-rt/.42))
     pose(c,stelle[1],489-72*recoil,541,1.25)
     spark(c,636,268,.65+rt*1.8)
   }else{
     const flight=unit((q-.24)/.76)
     pose(c,wolf[q<.26?2:3],911+104*flight,549-103*sin(flight*PI*.75),1.13)
     pose(c,stelle[q<.22?2:3],417+218*dash,541,1.25,q>=.12&&q<.42*.92?1:0)
     if(q>=.22)spark(c,899,342,(q-.22)/.34)
   }
   c.restore()
 }
 function panel(c,q,attack){
   c.save()
   c.beginPath();c.moveTo(118,74);c.lineTo(1178,56);c.lineTo(1134,562);c.lineTo(76,560);c.closePath()
   c.strokeStyle='#08031f';c.lineWidth=23;c.stroke()
   c.strokeStyle='#ffdc8a';c.lineWidth=10;c.stroke()
   c.clip();stage(c,q,attack)
   c.restore()
 }
 function draw(c,cut,answer,dir){
   const attack=answer>0,q=unit(1-(attack?answer/follow:cut/hold))
   const split=attack?unit((q-.34)/.58):0
   const opacity=attack?unit((1-split)/.42):unit((1-q)/(.66*.18))
   c.save();c.globalAlpha*=opacity;c.imageSmoothingEnabled=false
   c.fillStyle='#070623b9';c.fillRect(0,0,1280,720)
   if(dir<0){c.translate(1280,0);c.scale(-1,1)}
   if(!split)panel(c,q,attack)
   else for(const side of [-1,1]){
     c.save();c.translate(side*split*75,side*split*144)
     c.beginPath();c.moveTo(0,415);c.lineTo(1280,255)
     c.lineTo(1280,360+side*450);c.lineTo(0,360+side*450);c.closePath()
     c.clip();panel(c,q,attack);stroke(c,0,415,1280,255,'#fff3b8',6);c.restore()
   }
   if(attack&&q>=.18&&q<.85){
     c.globalAlpha*=unit(sin((q-.18)/.67*PI)*1.35)
     c.globalCompositeOperation='lighter'
     stroke(c,0,415,1280,255,'#ffa22650',29)
     stroke(c,0,415,1280,255,'#ffc454bb',12)
     stroke(c,0,415,1280,255,'#fff8e4',4)
   }
   c.restore()
 }
 return {hold,follow,draw}
})()
