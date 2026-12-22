// Below the projection booth. One cached scenery pixel spans two world units.
// Keep the brass in shadow and the screen rim curved to distinguish it from a landing.
const drawCinema=(()=>{
 const X=800,Y=1750,W=2560,H=962,PI=Math.PI
 const ink='#0a1023',brass='#74574a',trim='#a8815b'
 const screenX=1810,screenY=390
 let backdrop,trainDark,trainLit
 function canvas(w,h){
   const a=document.createElement('canvas')
   a.width=w;a.height=h
   return a
 }
 function brushes(g){
   function rect(x,y,w,h,fill){
     g.fillStyle=fill;g.fillRect(Math.round(x),Math.round(y),w,h)
   }
   function grad(x,y,u,v,...colors){
     const f=g.createLinearGradient(x,y,u,v)
     colors.forEach((color,i)=>f.addColorStop(i/(colors.length-1),color))
     return f
   }
   function path(vertices,fill,stroke,size=1){
     g.beginPath()
     for(let i=0;i<vertices.length;i+=2)g.lineTo(vertices[i],vertices[i+1])
     if(fill){g.closePath();g.fillStyle=fill;g.fill()}
     if(stroke){g.strokeStyle=stroke;g.lineWidth=size;g.stroke()}
   }
   function ring(x,y,r,color,l=0){
     g.beginPath();g.arc(x,y,r,0,PI*2)
     if(l){g.lineWidth=l;g.strokeStyle=color;g.stroke()}
     else{g.fillStyle=color;g.fill()}
   }
   function fog(x,y,r,color){
     const f=g.createRadialGradient(x,y,0,x,y,r)
     f.addColorStop(0,color);f.addColorStop(1,color.slice(0,7)+'00')
     rect(x-r,y-r,r*2,r*2,f)
   }
   return {rect,grad,path,ring,fog}
 }
 function arch(g){
   g.beginPath()
   g.moveTo(-256,-109)
   g.bezierCurveTo(-192,-196,192,-196,256,-109)
   g.lineTo(256,103)
   g.quadraticCurveTo(0,138,-256,103)
   g.closePath()
 }
 function paint(){
   const a=canvas(W,H),g=a.getContext('2d')
   const {rect,grad,path,ring,fog}=brushes(g)
   rect(0,0,W,H,grad(0,0,W,0,'#0c1126','#39162a','#241833','#111d34','#10263a','#091125'))
   fog(490,312,477,'#c835383c');fog(1210,260,540,'#9864915a');fog(1860,390,575,'#29939f65')
   // Three ranks of embossed columns and distant gas-lit windows.
   for(let k=0;k<3;k++){
     const w=56+k*54
     for(let i=0;i*w<W+w;i++){
       const x=i*w-(k%2)*57,r=8+k*7,d=200+115*k+Math.round(46*Math.cos(i*2.69+k))
       rect(x-r,0,r*2,H,['#0b0d2480','#16112788','#090c1cb0'][k])
       for(let n=0;n<3;n++)rect(x-r+n*4,0,1,H,n===2?'#1c1634':'#bd926330')
       for(const sign of [-1,1]){
         path([x,d,x+sign*r,d-r*.2,x+sign*w*.51,d-w*.66,x+sign*w*.51,d-w*.57,x,d+28],ink,brass)
         for(let n=0;n<4;n++)path([x+sign*(n*3),d+34,x+sign*(n*3),d+69-n*8],null,'#c089603e')
       }
       for(let n=0;n<8;n++)rect(x+w*.31+n%3*5,d+68+Math.floor(n/3)*15,2,8,n%3?'#c9895b30':'#db936049')
     }
   }
   rect(0,0,W,H,grad(0,0,0,H,'#09091ca6','#26143113','#12183430','#080d2391'))
   // Safelights with fluted housings in the western darkroom. Hanging strips
   // end at different heights, never forming a row of bright horizontal bars.
   for(const [x,y,r] of [[290,412,26],[531,277,45],[751,395,23]]){
     fog(x,y+32,r*6,'#e8463e48')
     path([x-r*.66,y,x+r*.66,y,x+r*3.8,y+335,x-r*3.8,y+335],grad(0,y,0,y+335,'#d8433c46','#fe6c4500'))
     rect(x-3,0,6,y,ink);rect(x-3,0,1,y,brass)
     path([x-6,y-r*1.3,x+6,y-r*1.3,x+r,y,x-r,y],ink,brass,2)
     for(let i=-2;i<=2;i++)path([x+i*2,y-r*1.13,x+i*r*.34,y],null,brass)
     ring(x,y,r*.5,'#c65242')
     rect(x-r,y-5,2*r,8,'#2f1a2f');rect(x-r,y-5,2*r,1,trim)
     for(let i=-1;i<=1;i++)rect(x+i*r*.28,y,2,Math.round(r*.43),ink)
     fog(x,y+4,r*2,'#f9662b52')
   }
   for(let i=0;i<13;i++){
     g.save();g.translate(164+i*55+(i===7?29:0),50+(i*71)%130);g.rotate(Math.cos(i)*.095)
     const n=4+(i*7)%9
     rect(-2,-180,4,180,ink);rect(-11,-3,22,6,brass)
     rect(-14,0,28,n*29,'#110e2299')
     for(let j=0;j<n;j++){
       const y=j*29
       rect(-10,y+2,20,25,'#bc4e412c')
       for(let q=0;q<5;q++)for(const x of [-13,11])rect(x,y+q*6+1,2,3,'#ca97744f')
       ring(2,y+12,5,'#15112999');rect(-5,y+19,10,5,'#170f25aa')
     }
     g.restore()
   }
   // Countdown leader inside a giant film drum. The numeral is part of the film.
   g.save();g.translate(1085,318)
   fog(0,0,378,'#c38e6347')
   ring(0,0,165,ink)
   for(let i=0;i<88;i++){
     g.rotate(PI/44);rect(-3,-176,6,16,'#25182c');rect(-2,-174,4,4,brass)
     rect(-1,-152,2,i%4?6:12,i%4?brass:trim)
   }
   for(const r of [164,158,141,136])ring(0,0,r,brass,r%2?4:2)
   ring(0,0,130,grad(0,-130,0,130,'#373047','#876359','#4e3947'))
   g.beginPath();g.moveTo(0,0);g.arc(0,0,129,-PI/2,PI*.18);g.fillStyle='#15142b65';g.fill()
   for(const r of [112,102])ring(0,0,r,'#c79f7164',2)
   rect(-130,-1,260,2,'#33263f');rect(-1,-130,2,260,'#33263f')
   path([-43,-45,-30,-66,28,-66,44,-52,44,-10,-20,46,45,46,45,65,-44,65,-44,42,21,-18,21,-40,13,-47,-16,-47,-23,-39,-23,-27,-43,-27],ink)
   for(let j=0;j<175;j++)rect(Math.sin(j*29)*110,Math.cos(j*19)*88,1,1+j%4,'#150d2444')
   g.restore()
   // A torn loop curls down from the drum towards the screening room.
   for(let i=0;i<59;i++){
     const angle=i*.091,x=1175+95*Math.sin(angle),y=390+i*7
     g.save();g.translate(x,y);g.rotate(-Math.atan(1.235*Math.cos(angle)))
     rect(-13,0,26,13,ink);rect(-10,1,20,11,'#62415185')
     rect(-12,2,1,4,brass);rect(11,2,1,4,brass)
     g.restore()
   }
   // Old proscenium and a moonlit skyline on the print.
   g.save();g.translate(screenX,screenY)
   for(const [scale,color,width] of [[1.16,ink,9],[1.11,brass,3],[1.06,ink,12],[1.03,trim,1]]){
     g.save();g.scale(scale,scale);arch(g);g.strokeStyle=color;g.lineWidth=width;g.stroke();g.restore()
   }
   g.save();arch(g);g.clip()
   rect(-262,-180,524,320,grad(0,-172,0,111,'#10203e','#305269','#41717b','#192942'))
   fog(98,-67,124,'#7edbcf6a');ring(98,-67,39,'#97c5bd')
   for(let i=0;i<131;i++)rect((i*89)%520-260,(i*97)%141-165,1+i%2,1,'#d3c88e6b')
   for(let i=-12;i<=12;i++){
     const x=i*22,w=14+i%6,y=-23+Math.round(29*Math.sin(i*3.6))
     path([x-w,99,x-w,y+20,x-w*.5,y+13,x-w*.5,y,x,y-14,x+w*.5,y,x+w*.5,y+13,x+w,y+20,x+w,99],'#18304998')
     for(let j=0;j<14;j++)rect(x-4+j%3*3,y+6+Math.floor(j/3)*9,1,4,'#d6a96850')
   }
   for(let i=-160;i<=127;i+=4)rect(-260,i,520,1,'#151c3436')
   g.restore()
   for(const side of [-1,1]){
     g.save();g.scale(side,1)
     for(let j=0;j<8;j++){
       const x=248+j*8
       path([x,-440,x+17,-440,x+17,424,x,424,x-4,37,x-15,-88],grad(x-6,0,x+15,0,'#0d1029','#473048','#19172e'))
       rect(x,0,2,15,brass)
     }
     path([6,-198,295,-287,295,-66,246,-55,194,-70,147,-91,78,-126,6,-163],'#261b34')
     for(let i=0;i<11;i++){
       path([6,-198,295,-287,295,-105+i*5,246,-91+i*4,194,-100+i*3,147,-111+i*2,78,-146+i,6,-177],i%2?'#321f38':'#281e35',i===10?trim:'#694251')
     }
     g.restore()
   }
   g.restore()
   // Broken reflections across the pool at the bottom.
   rect(0,590,W,365,grad(0,590,0,920,'#040f2600','#142a44bc','#0b1226'))
   for(let j=0;j<820;j++){
     const x=(j*661)%W,y=616+(j*73)%267
     rect(x,y,3+j%31,1+j%2,x<800?'#e47d5b24':'#66aacc27')
   }
   g.globalCompositeOperation='destination-in'
   for(const [dx,dy] of [[W,0],[0,H]]){
     const f=g.createLinearGradient(0,0,dx,dy),n=dx?.145:.17
     f.addColorStop(0,'#0000');f.addColorStop(n,'#000')
     f.addColorStop(1-n,'#000');f.addColorStop(1,'#0000')
     rect(0,0,W,H,f)
   }
   return a
 }
 function train(lit){
   const a=canvas(404,112),g=a.getContext('2d'),{rect,path,ring,fog}=brushes(g)
   for(let i=0;i<4;i++){
     const x=i*86+8
     rect(x,37,82,37,ink);rect(x-3,67,89,5,ink)
     rect(x+2,35,77,3,brass);rect(x,69,79,1,brass)
     for(const k of [15,65]){ring(x+k,76,7,ink);ring(x+k,76,4,brass,1)}
     for(let j=0;j<7;j++){
       const u=x+j*10+7
       rect(u,43,7,15,lit?'#efc688':'#466370')
       rect(u,47,7,1,ink)
       if(lit)fog(u+3,52,13,'#f09f3942')
     }
   }
   path([332,36,353,42,366,56,378,65,386,73,332,73],ink,brass)
   path([337,42,349,46,360,56,337,56],lit?'#eab46d':'#476a75')
   if(lit)fog(375,65,28,'#facc7199')
   return a
 }
 return function drawCinema(c,cx,cy,t,s){
   if(cy+720<=Y||cy>=Y+2*H||cx+1280<=X-172||cx>=X+W*2+172)return
   if(!backdrop){backdrop=paint();trainLit=train(true);trainDark=train(false)}
   const x=X+2*Math.round((cx+640-X-W)*.034)
   c.save();c.translate(x,Y);c.scale(2,2);c.imageSmoothingEnabled=false
   c.drawImage(backdrop,0,0)
   if(cx+1280>x+2*(screenX-540)&&cx<x+2*(screenX+300)){
     c.translate(screenX,screenY)
     c.save();arch(c);c.clip()
     c.rotate(-.083)
     const run=s.printed
     if(run){
       const lead=Math.round((t*54)%466)-435
       for(let i=-1;i<=1;i++)c.drawImage(trainLit,lead+i*466,-24)
     }else c.drawImage(trainDark,-189,-24)
     c.restore()
     if(run){
       const {path,grad}=brushes(c)
       c.globalAlpha=.9+.07*Math.sin(19*t)
       path([-591,66,234,-105,234,98],grad(-591,66,234,0,'#bde7f061','#b6e4ce1f','#abcce335'))
       path([-591,66,118,-9,118,10],null,'#dce7db1a')
     }
   }
   c.restore()
 }
})()
