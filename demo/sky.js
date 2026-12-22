// All artwork is embedded by build.cjs for file:// and offline use.
const art=Object.fromEntries([['climb','climb.webp'],['pwalk','pwalk.webp'],['pbat','pbat.webp'],['pflight','pflight.webp'],['wblade','wblade.webp'],['wstep','wstep.webp'],['wgun','wgun.webp'],['relics','relics.webp'],['keystroke','keystroke.webp'],['midnight','midnight.webp'],['submerged','submerged.webp'],['opera','opera.webp'],['atrium','atrium.webp'],['park','park.webp'],['foyer','foyer.webp'],['arch','arch.webp']].map(([k,url])=>{const i=new Image();i.src=url;return [k,i]}))
// One low-resolution plate per backdrop. Quantize in material ramps before
// parallax so the edges never crawl relative to the architecture.
const scenicCache=new Map()
function scenic(key){
 if(scenicCache.has(key))return scenicCache.get(key)
 const image=art[key],map=document.createElement('canvas')
 map.width=key==='foyer'?534:key==='park'?360:416
 map.height=key==='foyer'?274:key==='park'?180:234
 const g=map.getContext('2d')
 g.imageSmoothingQuality='high';g.drawImage(image,0,0,map.width,map.height)
 const field=g.getImageData(0,0,map.width,map.height),data=field.data
 const ramps=[
   ['0a1026','121e3b','1c3055','28436b','365785','4c70a0','678bb9','88abcc','acd2df','dceee8'],
   ['130f29','281d38','402b49','694055','98545a','b07563','d39974','f2bf82','ffdf9e','fff1cb'],
   ['101529','1b233d','2e374e','43516a','5b6984','7a87a1','9fa9bc','bcc9d4','d6dee3','eef1e6'],
   ['0a1527','0c2339','16384b','1b505e','246a7b','398899','52a9ba','84c7c6','a4e3db','d8f6db'],
   ['151128','261b40','392852','53396b','70508a','956ca7','ad84bf','c69ad5','e6bdde','f9deeb']
 ].map(row=>row.map(hex=>parseInt(hex,16)))
 for(let i=0;i<data.length;i+=4){
   const r=data[i],v=data[i+1],b=data[i+2],l=(r*3+v*6+b)/10
   const ramp=r>v+9&&r>b-6?1:v>r+12&&v>b-18?3:b>v+13&&r>v+5?4:b>r+32?0:2
   const rgb=ramps[ramp][Math.min(9,Math.floor((l+3)/26))]
   data[i]=rgb>>16;data[i+1]=(rgb>>8)&255;data[i+2]=rgb&255
 }
 g.putImageData(field,0,0);scenicCache.set(key,map);return map
}
function drawSky(c,x,y,t,zone,weight=1){
 if(weight<=0)return
 c.save();c.globalAlpha*=weight
 const img=scenic(zone),off=zone==='opera'?198:zone==='submerged'?Math.max(0,Math.min(384,(x-1400)*.148)):zone==='atrium'?x*.23:x*.078
 c.imageSmoothingEnabled=false
 if(zone==='atrium'&&y>-410){
   c.drawImage(scenic('park'),-2*Math.round(x*.10),-2*Math.round(19+y*.045),1440,720)
   if(y< -165){c.save();c.globalAlpha*=(-165-y)/245;c.drawImage(img,0,0,1440,720);c.restore()}
 }else c.drawImage(img,-2*Math.round(Math.min(192,off/2)),-2*Math.round(Math.max(0,Math.min(108,19+y*.105))),1664,936)
 const g=c.createLinearGradient(0,0,0,720)
 g.addColorStop(0,zone==='atrium'?'#13194141':'#10133461');g.addColorStop(.29,'#0a0e2936');g.addColorStop(.62,zone==='atrium'?'#08183170':'#0c103398');g.addColorStop(1,'#060921eb')
 c.fillStyle=g;c.fillRect(0,0,1280,720)
 const base=c.globalAlpha
 for(let i=0;i<43;i++){
 const X=Math.round((i*257.7-x*.36+Math.sin(t*.58+i)*15+5440)%1360-40),Y=Math.round(760-((i*178.11+t*(6+i%17)+y*.32)%800))
 c.globalAlpha=base*(.37+.22*Math.cos(t+i));c.fillStyle=zone==='submerged'?'#a3fff9':'#ffe1a3'
 if(i%5===0&&zone==='submerged'){c.beginPath();c.arc(X,Y,7+i%12,0,Math.PI*2);c.strokeStyle='#abf3ff80';c.lineWidth=2;c.stroke();c.fillRect(X-4,Y-6-i%12,4,2)}
 else {c.fillRect(X,Y,2,2);if(i%4===1){c.fillRect(X-4,Y,10,2);c.fillRect(X,Y-4,2,10)}}
 }
 c.restore()
}
