// Two distant scenery plates. One texel is two world units, as in the main renderer.
// Keep the brass tarnished here. Only the playable gallery has ivory ledges.
const drawGallery=(()=>{
 const night='#101432',ink='#10112c',gilt='#906d60',bronze='#56404b',blue='#323965'
 const plates=[
   {x:120,y:-1050,w:1440,h:615,paint:observatory},
   {x:1272,y:939,w:1068,h:548,paint:cinema}
 ]
 function make({w,h,paint}){
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const g=canvas.getContext('2d')
   function gradient(x,y,u,v,...inks){
     const f=g.createLinearGradient(x,y,u,v)
     inks.forEach((color,i)=>f.addColorStop(i/(inks.length-1),color))
     return f
   }
   function rect(x,y,a,b,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),a,b)}
   function shape(pts,fill,stroke,size=1){
     g.beginPath()
     for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
     if(fill){g.closePath();g.fillStyle=fill;g.fill()}
     if(stroke){g.strokeStyle=stroke;g.lineWidth=size;g.stroke()}
   }
   function oval(x,y,a,b,col,line=0,angle=0){
     g.beginPath();g.ellipse(x,y,a,b,angle,0,Math.PI*2)
     if(line){g.strokeStyle=col;g.lineWidth=line;g.stroke()}
     else {g.fillStyle=col;g.fill()}
   }
   function halo(x,y,a,b,col){
     g.save();g.translate(x,y);g.scale(a,b)
     const f=g.createRadialGradient(0,0,0,0,0,1)
     f.addColorStop(0,col);f.addColorStop(1,col.slice(0,7)+'00')
     rect(-1,-1,2,2,f);g.restore()
   }
   function local(x,y,k,paint){
     g.save();g.translate(x,y);g.scale(k,k);paint();g.restore()
   }
   paint({rect,shape,gradient,oval,halo,local,g,w,h})
   // Let the regular sky show through at shafts and at the edge of either view.
   g.globalCompositeOperation='destination-in'
   for(const [x,y] of [[w,0],[0,h]]){
     const mask=g.createLinearGradient(0,0,x,y),a=x ? .085 : .16
     mask.addColorStop(0,'#0000');mask.addColorStop(a,'#000')
     mask.addColorStop(1-a,'#000');mask.addColorStop(1,'#0000')
     rect(0,0,w,h,mask)
   }
   return canvas
 }
 function observatory({rect,shape,gradient,oval,halo,local,g,w,h}){
   rect(0,0,w,h,gradient(0,0,0,h,'#0d1235e0','#18143ccd','#513051a4','#231b48b8'))
   halo(710,220,610,365,'#5645a677')
   // Deep sky and the copper ribs of the dome.
   for(let i=1;i<=420;i++){
     const x=(71*i+Math.floor(51*Math.sin(i*7)))%w,y=(i*193+Math.floor(73*Math.cos(i)))%465
     rect(x,y,1,1,i%6?'#acaeef61':'#dfbd9779')
   }
   for(let i=0;i<5;i++)oval(760,690,917+i*32,627+i*9,i%2?'#c9847b39':'#8388bf39',1,-.082)
   for(const x of [144,435,1090,1340]){
     local(x,366,1,()=>{
       for(let j=0;j<3;j++){
         const n=15+j*16,d=j*55
         shape([-n,h,-n,92+d,-n+7,78+d,-n+7,18+d,0,d-6,n-7,18+d,n-7,78+d,n,92+d,n,h],
           gradient(-n,0,n,0,blue,night,'#212852'), '#413c62')
         rect(-n+8,d+24,2,47,'#b8937563')
       }
       shape([0,-76,-2,-12,-7,1,0,14,7,1,2,-12],blue,gilt)
       for(let j=0;j<12;j++)rect(-27+j*5,224-j%3*12,2,8,'#be7b6f45')
     })
   }
   function airship(){
     shape([-64,3,-88,-16,-79,-15,-42,-5,-42,8,-93,19,-82,5],night,gilt)
     shape([-33,10,-18,30,11,30,20,11],night,bronze,2)
     oval(0,0,72,19,gradient(0,-19,0,19,'#89708a','#474774','#181936','#332849'))
     for(const v of [3,10,18])oval(0,0,72,v,'#af876c88',1)
     for(let i=-54;i<60;i+=19){
       let d=Math.sqrt(1-(i/72)**2)*18
       shape([i,-d,i+3,0,i,d],null,bronze)
     }
     for(let i=-16;i<=8;i+=4)rect(i,24,2,2,'#af8366')
     shape([-31,17,-90,36,-126,35,-88,37],bronze)
     shape([73,0,98,-1,73,2],gilt)
   }
   local(301,231,1.24,()=>{g.rotate(-.12);airship()})
   local(1167,156,.65,()=>{g.scale(-1,1);g.rotate(.08);airship()})
   // Armillary sphere with an inclined meridian, graduated equator and geared stand.
   local(766,296,1,()=>{
     const trim=gradient(-190,0,170,0,'#422e49','#87625c','#ab8463','#574255','#855d5d')
     halo(0,0,295,295,'#7265b183')
     for(let i=-2;i<=2;i++)shape([-92,355,i*14-5,216,i*14,182,i*14+5,216,92,355],
       '#211c39',bronze,2)
     oval(0,0,193,193,ink,12)
     oval(0,0,193,193,trim,7)
     for(const r of [201,190,185,176])oval(0,0,r,r,bronze,1.5)
     for(let i=0;i<120;i++){
       g.rotate(Math.PI/60)
       rect(0,179,i%5?1:2,i%5?5:10,i%5?'#746076':'#b4896c')
       if(!(i%15))shape([-7,193,0,216,7,193,0,175],night,gilt,2)
     }
     g.rotate(.43)
     for(const r of [22,79,140])oval(0,0,r,162,'#a77e795f',1)
     for(const r of [-96,-44,8,60,112])oval(0,r,Math.sqrt(162**2-r**2),12,'#b8998d48',1)
     for(const [a,b,q] of [[105,167,0],[172,50,.18],[234,62,-.84]]){
       oval(0,0,a,b,ink,7,q);oval(0,0,a,b,trim,4,q)
       oval(0,0,a+5,b+5,'#9d788983',1,q)
     }
     rect(-2,-236,4,470,bronze)
     for(const k of [-1,1])local(0,k*213,1,()=>{
       shape([0,-29,7,0,0,29,-7,0],ink,gilt,2)
       oval(0,0,5,5,gilt)
     })
     halo(0,0,148,148,'#d2996f65')
     oval(0,0,55,55,gradient(0,-55,0,55,'#b99173','#7d5472','#393361','#282348'))
     for(let i=0;i<22;i++){
       const y=i*5-53,r=Math.sqrt(55**2-y*y)
       rect(-r,y,Math.floor(2*r),2,'#2d21553f')
     }
     oval(0,0,59,59,gilt,1);oval(0,0,65,65,bronze,1)
     oval(-113,126,15,15,'#3f3c69');oval(-113,126,15,15,gilt,2)
   })
 }
 function cinema({g,w,h,gradient,rect}){
   // The reel and its beam recede together behind the complete auditorium.
   g.imageSmoothingEnabled=false;g.drawImage(scenic('foyer'),0,0,w,h)
   rect(0,0,w,h,gradient(0,0,0,h,'#08132f8c','#07133052','#0c163549','#070d20ae'))
   g.globalCompositeOperation='destination-in'
   rect(0,0,w,h,gradient(0,0,w,0,'#0000','#000','#000','#000','#000','#000','#000','#000','#000','#000','#0000'))
   const veil=g.createLinearGradient(0,0,0,h)
   for(const [i,a] of [[0,0],[.13,1],[.76,1],[1,0]])veil.addColorStop(i,'rgba(0,0,0,'+a+')')
   rect(0,0,w,h,veil)
 }
 return function drawGallery(c,cx,cy,t){
   for(const layer of plates){
     const {x,y,w,h}=layer
     // Horizontal parallax only. The blend boundaries stay anchored to the floor breaks.
     const drift=2*Math.round((cx+640-x-w)*(layer.paint===cinema?.077:.052))
     if(cx+1280<=x+drift||cx>=x+drift+w*2||cy+720<=y||cy>=y+h*2)continue
     if(!layer.image)layer.image=make(layer)
     c.drawImage(layer.image,x+drift,y,2*w,2*h)
   }
 }
})()
