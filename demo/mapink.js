// Side elevations in local percent coordinates. Each pair traces the top and
// bottom of one connected space, left to right. The live map owns all exits,
// footholds and fog. These silhouettes never add doors or collectible markers.
const drawDistrict=(()=>{
 const flat=[0,0,100,0]
 const bridge=[[0,66,14,66,18,56,81,56,86,66,100,66],[0,0,14,0,21,13,79,13,86,0,100,0]]
 const well=[[0,48,21,48,21,85,32,85,32,100,75,100,75,65,100,65],[0,19,24,19,24,0,76,0,76,9,100,9]]
 const theatre=[[0,57,10,57,13,73,18,73,22,87,32,87,38,100,62,100,68,87,78,87,82,73,87,73,90,57,100,57],flat]
 const stairs=[[0,57,30,57,46,83,59,83,65,100,100,100],[0,0,43,0,64,29,100,29]]
 const gallery=[[0,54,19,54,25,75,66,75,76,55,100,55],flat]
 const profiles={
  foyer:[[0,87,14,87,20,100,33,100,41,68,64,68,70,80,84,80,89,69,100,69],[0,28,20,28,37,0,57,0,74,10,100,10]],
  loft:[[0,47,30,47,41,77,52,77,60,99,83,99,92,77,100,77],[0,18,16,18,16,0,94,0,100,17]],
  bell:[[0,57,20,57,25,80,39,80,43,100,51,100,54,54,100,54],[0,0,58,0,60,14,95,14,100,0]],
  well,hall:[[0,61,23,61,33,49,50,49,57,67,100,67],[0,10,11,10,22,0,48,0,60,10,100,10]],
  high:[[0,53,13,53,15,81,35,81,40,100,62,100,68,81,87,81,90,53,100,53],[0,0,22,9,78,9,100,0]],
  grate:[[0,54,48,54,53,87,88,87,92,63,100,63],[0,12,43,12,51,0,100,0]],
  lower:[[0,59,15,59,15,100,34,100,40,78,79,78,86,53,100,53],[0,14,32,14,67,0,100,0]],
  stage:[[0,51,26,51,33,88,37,88,37,70,51,70,56,79,68,79,74,100,90,100,100,69],flat],
  bubble:[[0,89,36,89,48,59,100,59],[0,20,42,20,87,0,100,0]],
  clock:[[0,65,28,65,28,88,38,88,42,100,61,100,65,88,75,88,75,55,100,55],flat],
  pend:[[0,96,38,96,38,73,67,73,77,59,100,59],[0,9,28,9,28,0,100,0]],
  roof:[[0,100,48,100,87,59,100,59],[0,29,46,29,84,0,100,0]],
  lamp:[[0,61,27,61,40,100,100,100],[0,0,44,12,100,12]],
  gate:[[0,55,34,55,39,88,57,88,61,74,71,74,74,54,100,54],flat],
  final:theatre,skylight:stairs,
  lens:[[0,54,14,54,22,75,36,98,61,98,74,76,83,55,100,55],[0,9,22,9,38,0,67,0,82,12,100,12]],
  crownWest:[[0,99,28,99,35,85,50,85,69,60,100,60],[0,23,34,23,38,12,67,12,70,0,100,0]],
  crownEast:stairs,reelW:well,film:bridge,
  reelE:[[0,53,25,53,32,97,49,97,56,74,89,74,95,52,100,52],flat],
  screen:[[0,88,19,88,28,64,69,64,77,88,100,88],[0,16,22,16,22,0,78,0,78,16,100,16]],
  archive:[[0,65,10,65,22,89,44,89,59,57,100,57],[0,21,16,0,100,0]],
  booth:[[0,56,28,56,30,90,44,90,44,100,66,100,66,72,100,72],flat]
 }
 function elevation([id,name]){
  if(profiles[id])return profiles[id]
  if(/井|塔|梯|垂|豎|風口/.test(name))return well
  if(/橋|棧道|索道/.test(name))return bridge
  if(/廳|幕|院|殿/.test(name))return theatre
  if(/坡|階|台/.test(name))return stairs
  return gallery
 }
 return function drawDistrict(c,room,hit,tint,img,m,n,floor,h,z){
  const w=n-m
  if(w<=0||h<=0)return
  const [roof,base]=elevation(room)
  const x=u=>Math.round(w*u/100),y=v=>-Math.round(h*v/100)
  const edge=(pts,reverse=false)=>{
   const len=pts.length
   for(let i=0;i<len;i+=2){
    const j=reverse?len-2-i:i
    c.lineTo(x(pts[j]),y(pts[j+1]))
   }
  }
  c.save()
  c.translate(Math.round(m),Math.round(floor))
  c.lineJoin='bevel'
  c.beginPath();edge(roof);edge(base,true);c.closePath()
  c.fillStyle=hit?'#132035':'#171d2b';c.fill()
  c.strokeStyle=hit?tint:'#6a778c';c.lineWidth=hit?2.4:1.6;c.stroke()
  c.save()
  c.clip()
  if(hit){
   // Crop to the room's aspect ratio, preserving clock faces and round windows.
   if(img&&img.naturalWidth){
    const iw=img.naturalWidth,ih=img.naturalHeight,k=Math.max(w/iw,h/ih)
    c.globalAlpha=.83;c.imageSmoothingEnabled=false
    c.drawImage(img,(iw-w/k)*.5,(ih-h/k)*.44,w/k,h/k,0,-h,w,h)
    c.globalAlpha=1
   }
   const ink=c.createLinearGradient(0,-h,0,0)
   ink.addColorStop(0,'#070e28b8')
   ink.addColorStop(.64,tint+'4d')
   ink.addColorStop(1,'#081228db')
   c.fillStyle=ink;c.fillRect(0,-h,w,h)
   // Fine copper reveals belong to the architectural map, never the walk path.
   if(z>1.35){
    c.translate(0,2*z);c.beginPath();edge(roof)
    c.lineWidth=1;c.strokeStyle='#fff4b987';c.stroke()
   }
  }else{
   c.strokeStyle='#8991a328';c.lineWidth=1
   c.beginPath()
   for(let j=0;j<w+h;j+=7*z){c.moveTo(j,0);c.lineTo(j-h,-h)}
   c.stroke()
  }
  c.restore()
  if(hit){
   c.beginPath();edge(base)
   c.strokeStyle=tint;c.lineWidth=2.3;c.stroke()
  }
  c.restore()
 }
})()
