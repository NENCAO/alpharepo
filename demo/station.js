// A section through the same station at street, gallery and service level.
// The lit travertine lip follows the collision contour. Interior arches are set back in shadow.
const drawSection=(()=>{
 const cache=new Map()
 function build(o,height){
  const [X,Y,W,,kind]=o,deck=kind==='floor',stage=deck&&X===3600
  const y=x=>height(o,X+x)-Y
  const pad=44,top=stage||X===0?490:366,cv=document.createElement('canvas')
  cv.width=W+pad*2;cv.height=top+(Y<100?1200:Y>=1370?944:deck?860:520)
  const c=cv.getContext('2d');c.translate(pad,top);c.imageSmoothingEnabled=false
  let seed=X+507
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const tint=(a,b,d,e,...colors)=>{let g=c.createLinearGradient(a,b,d,e);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g}
  const ink='#090d23',night='#111934',brass='#956244',gold='#efbd79',milk='#fff0c2'
  const metal=(x,w)=>tint(x,0,x+w,0,'#30202c','#c48952','#f5c580','#614237','#311e37','#c68a53','#301e2e')
  const fill=(x,v,w,h,f)=>{c.fillStyle=f;c.fillRect(x,v,w,h)}
  function path(p,f=null,s=null,w=2){
   c.beginPath()
   for(let i=0;i<p.length;i++){const [a,b,d,e]=p[i];if(d!=null)c.quadraticCurveTo(a,b,d,e);else if(i)c.lineTo(a,b);else c.moveTo(a,b)}
   if(f){c.closePath();c.fillStyle=f;c.fill()}
   if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
  }
  function line(x,b,u,d,k,l=2){path([[x,b],[u,d]],null,k,l)}
  function stone(x,b,r,h,f,s){path([[x,b-h],[x+r,b],[x,b+h],[x-r,b]],f,s)}
  function glow(x,b,r,col){
   const g=c.createRadialGradient(x,b,0,x,b,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
   fill(x-r,b-r,2*r,2*r,g)
  }
  function disc(x,b,r,f,s,w=2){
   c.beginPath();c.arc(x,b,r,0,Math.PI*2)
   if(f){c.fillStyle=f;c.fill()}
   if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}
  }
  // Recessed behind the brass fascia, with no bright horizontal tread.
  function fan(x,b,r,edge,core){
   c.save();c.translate(x,b)
   for(let d of [-1,1]){
    c.save();c.scale(d,1)
    for(let i=0;i<6;i++){
     const l=r*(1-i*.112),h=r*(.56+i*.082)
     path([[0,0],[l*.24,-h*.72,l,-h],[l*.89,-h*.82],[l*.24,-h*.53,0,0]],core,edge,1.4)
    }
    c.restore()
   }
   stone(0,-r*.57,r*.068,r*.53,edge);c.restore()
  }
  function foliage(a,b,v,pit){
   const colors=pit?['#0d172b','#132843','#1e4054','#376275']:['#0e1026','#23243d','#46344d','#624165']
   for(let i=0;i<(b-a)*.7;i++){
    const x=a+rnd()*(b-a),z=v===null?y(x):v,h=(.4+Math.sin((x-a)*Math.PI/(b-a)))*rnd()*25
    const d=(rnd()-.5)*28
    path([[x-3,z],[x-9,z-h*.61,x+d,z-h],[x+d*.64+6,z-h*.6,x+2,z]],colors[i%4])
    if(i%6===1)for(let j=0;j<4;j++)stone(x+d+rnd()*9,z-h+rnd()*7,2+rnd()*2,3,pit?'#568998':'#996087')
   }
  }
  // Low-opacity side drapes frame the silhouettes. The folds end above the floor.
  function curtain(x,v,h,w,dir){
   c.save();c.translate(x,v);c.scale(dir,1)
   for(let i=0;i<9;i++){
    const n=i/9,a=w*(1-n),u=w*(.22-n*.13),b=h*(.96-rnd()*.07)
    const swath=[[a,0],[a*.91,h*.27,u,h*.69],[u*1.19,h*.80,u*1.65,b],[u*.45,b-9],[0,h*.67],[0,0]]
    path(swath,tint(0,0,a,b*.28,'#10132b','#241633',i%2?'#6b2949':'#4c2040','#25132e'))
    path([[a-3,0],[a*.82,h*.32,u,h*.69],[u*1.19,h*.80,u*1.65,b]],null,i?'#93506454':'#c98672',i?2:3)
   }
   for(let j=0;j<3;j++)path([[0,h*.65+j*5],[w*.09,h*.69+j*5,w*.24,h*.649+j*5]],null,j===1?'#c18a58':'#583345',3)
   line(w*.18,h*.69,w*.22,h*.78,'#976649');stone(w*.22,h*.79,5,13,'#996542')
   c.restore()
  }
  // On the lower stair, the small spill cups are visibly fed by a built-in fountain.
  // The animated glass in drawFoam seats in its socket at world (3317,765).
  function fountain(){
   const x=3317-X,v=765-Y,base=y(x)
   c.save();c.translate(x,v)
   const h=base-v
   glow(0,6,95,'#f796371d')
   for(const d of [-1,1]){
    c.save();c.scale(d,1)
    for(const [w,k] of [[13,ink],[8,'#906143'],[3,'#df9856']]){
     path([[0,10],[56,13,30,49],[12,73,15,h+9]],null,k,w)
    }
    path([[6,27],[25,25,21,42],[17,50,11,51]],null,'#e2ad68')
    stone(33,38,5,11,'#915331',gold)
    c.restore()
   }
   fill(-13,7,26,h-5,metal(-13,26))
   for(let i=0;i<3;i++){
    const w=21-i*3
    fill(-w,i*5,w*2,5,metal(-w,w*2))
   }
   path([[-11,17],[11,17],[6,h-24],[0,h-15],[-7,h-24]],'#342039',brass)
   stone(0,h*.45,7,22,'#b76030','#e59844')
   line(-2,28,-2,h*.57,'#ffcd6c',3)
   for(let j=0;j<4;j++){
    const w=14+j*5
    fill(-w,h-24+j*7,2*w,8,metal(-w,2*w))
   }
   c.restore()
  }
  function vine(x,v,length,pit=false){
   const bg=pit?'#112639':'#23223d'
   for(let i=0;i<10;i++){
    const u=x+rnd()*52-26,h=length*(.25+.75*rnd()),k=rnd()*16-8
    path([[u,v],[u+k,v+h*.48,u-k*.5,v+h]],null,bg,4)
    for(let j=0;j<h-2;j+=6){
     const a=u+Math.sin(j/h*4)*k*.5,sz=(1-j/h)*7+3
     stone(a+(j%12?4:-4),v+j,sz*.56,sz,pit?['#192739','#1a3542','#204056'][i%3]:['#2e2249','#594572','#825684','#442f60'][i%4])
    }
   }
  }
  function pier(x,a,b,w){
    fill(x-w/2,a,w,b-a,tint(x-w/2,0,x+w/2,0,'#0c1025','#443648','#25203a','#16132c','#0b0d1f'))
    for(let i=-2;i<=2;i++)line(x+i*w/6,a+6,x+i*w/6,b-5,i===-2?'#926d52':'#423244',2)
    for(let [v,k,h] of [[a,1.55,7],[a+8,1.35,9],[a+23,1.13,3],[b-35,1.12,6],[b-23,1.26,12],[b-9,1.54,9]]){
     fill(x-w*k/2,v,w*k,h,metal(x-w*k/2,w*k))
    }
    stone(x,a+25,w*.23,w*.67,night,brass);stone(x,a+25,3,9,gold)
  }
  function bay(a,b,u,v,glass=false){
    const w=u-a,h=v-b,r=Math.min(.48*w,h*.61)
    const arch=(inset,drop)=>[[a+inset,v],[a+inset,b+r],[a+inset,b+drop,(a+u)/2,b+drop],[u-inset,b+drop,u-inset,b+r],[u-inset,v]]
    path(arch(0,0),tint(0,b,0,v,glass?'#244457':'#141633','#090e24',ink),'#47364a',9)
    path(arch(6,4),null,'#90654c',2)
    path(arch(12,10),null,'#553747',3)
    if(glass){
      c.save();path(arch(15,15),tint(0,b,0,v,'#233353','#244962','#1f2a48','#101631'));c.clip()
      for(let j=a+18;j<u;j+=15){
       fill(j,b,3,h,ink)
       for(let k=b+26;k<v;k+=26)fill(j+4,k,9,22,rnd()>.8?'#ffca812d':'#5baac516')
      }
      for(let d of [-1,1])for(let j=0;j<6;j++){
        const mid=(u+a)/2
        path([[mid,v],[mid+d*j*w*.1,b+h*.6,mid+d*j*w*.1,b]],null,'#b783566d',2)
      }
      c.restore()
    }
    stone((u+a)/2,b+10,10,22,night,brass);stone((u+a)/2,b+7,5,12,'#e4a663')
  }
  function brace(x,v,dir,w,h){
   c.save();c.translate(x,v);c.scale(dir,1)
   const edge=[[0,0],[w,0],[w-9,21],[w*.14,29,10,h],[0,h]]
   path(edge,tint(0,0,0,h,'#28233c','#100e25','#080c25'),brass,3)
   for(let i=1;i<4;i++)path([[3,h-i*11],[w*.15,24-i*3,w-i*25,12]],null,i===1?gold:'#664545',2)
   for(let i=1;i<7;i++)line(5,8,w*.51-i*w*.06,15+i*i*1.4,'#704d47')
   c.restore()
  }
  function pipes(a,b,v,h,n){
   const w=(b-a)/n
   for(let j=0;j<n;j++){
    const x=a+w*j,f=h*(1-.4*Math.sin(Math.PI*j/(n-1)))-rnd()*23
    fill(x,v-f,w-2,f,tint(x,0,x+w,0,'#11152a','#554153','#ad8353','#614443','#191a33'))
    fill(x,v-f,w,4,'#cc904f');fill(x,v-f+8,w,5,'#342231')
    fill(x+w*.25,v-f+18,w*.5,f*.08,ink)
    fill(x,v-30,w,3,brass)
   }
  }
  function rail(a,b){
   const n=Math.max(2,Math.round((b-a)/59)),step=(b-a)/n
   for(let j=0;j<=n;j++){
    const u=a+j*step,v=y(u)
    fill(u-3,v-37,6,39,ink);stone(u,v-38,5,8,'#584153','#b28b69')
    if(!j)continue
    const left=u-step
    for(let i=0;i<3;i++)line(left,y(left)-32+i*3,u,v-32+i*3,[brass,ink,ink][i])
    for(let i=1;i<4;i++){
     const x=left+step*i/4,a=y(left)*(1-i/4)+v*i/4
     line(x,a-30,x,y(x),ink,3)
     if(i===2)stone(x,a-20,6,10,'#352944','#92674f')
    }
   }
  }
  function light(x){
    const v=y(x),t=v-125
    fill(x-4,t,8,128,metal(x-4,8));fill(x-9,v-14,18,14,metal(x-9,18))
    stone(x,t+23,7,16,ink,'#c69152')
    glow(x,t-5,96,'#ff9d4858')
    path([[x-17,t-21],[x,t-31],[x+17,t-21],[x+9,t+9],[x-9,t+9]],tint(0,t-27,0,t+11,'#ffbe5e','#fff7c9','#f1af67'),brass,4)
    for(let s of [-1,1])line(x+s*9,t-25,x+s*4,t+7,brass,2)
    path([[x-21,t-20],[x-12,t-30],[x,t-36],[x+12,t-30],[x+21,t-20]],night,brass)
    stone(x,t-35,4,11,gold);glow(x,t-6,39,'#fff3ba8c')
  }
  // The sunken opera opens onto a pipe gallery, backlit by a stained-glass moon.
  // Its backdrop has no straight gilt edges; all lit treads below use surface().
  function orchestra(){
   const mid=685
   c.save()
   c.beginPath();c.moveTo(150,0);c.lineTo(150,-114)
   c.quadraticCurveTo(200,-416,mid,-426)
   c.quadraticCurveTo(W-14,-448,W-10,-102);c.lineTo(W-10,0);c.closePath();c.clip()
   fill(110,-454,W,454,tint(0,-420,0,0,'#10152ccb','#14334bc4','#12203ada','#070e24e6'))
   for(const d of [-1,1]){
    c.save();c.translate(mid,0);c.scale(d,1)
    for(let j=0;j<23;j++){
     const x=156+j*16,h=188+Math.abs(Math.cos(j*.18+.5))*137+j*4
     fill(x,-h,15,h,tint(x,0,x+15,0,'#131c32','#364451','#736051','#383441','#151a2b'))
     fill(x,-h,15,3,'#9f7654');fill(x+3,-h+17,9,12,'#1f1830')
     fill(x,-h+31,14,3,'#876745')
    }
    for(let k=0;k<3;k++){
     const b=156+k*120
     path([[b,-8],[b,-202],[b+65,-227,b+116,-372],[b+116,0]],'#111530ba','#916044',3)
     for(let i=0;i<4;i++){
      const start=-225-i*6
      path([[b,start],[b+65,start-16,b+116,start-144]],null,i%2?'#28293e':'#965d4b',3)
      stone(b+23+i*17,-195-i*14,3,9,'#926249')
     }
     pier(b+116,-341,-32,16)
    }
    c.restore()
   }
   glow(mid,-264,260,'#2eb5b557')
   c.save();c.translate(mid,-264)
   for(const [r,f,w] of [[175,'#101930',7],[163,'#50394b',3],[150,'#16233c',9],[139,'#24607a',3]])disc(0,0,r,f,'#bc8752',w)
   for(let j=0;j<40;j++){
    c.save();c.rotate(j*Math.PI/20)
    const tone=['#2f5967','#317485','#356179','#3d7481','#375570'][j%5]
    path([[0,-31],[j%2?3:12,-104],[0,-135],[-7,-108]],tone,'#152c44')
    line(0,-142,0,j%5===0?-167:-151,j%5?'#946948':'#ce9856',j%5?2:4)
    if(!(j%5))stone(0,-160,6,14,'#503447','#c48d52')
    c.restore()
   }
   for(let j=0;j<8;j++){
    c.save();c.rotate(j*Math.PI/4)
    path([[0,-54],[49,-102,0,-132],[-49,-102,0,-54]],'#19395687','#a27a56',3)
    stone(0,-101,6,19,'#397286','#c69256');c.restore()
   }
   disc(0,0,58,'#172e4a','#b78150',4);disc(0,0,48,null,'#977450')
   c.beginPath();c.arc(0,0,39,.01,5.42)
   c.quadraticCurveTo(-18,29,39,0);c.fillStyle='#d3ab76';c.fill()
   glow(-17,0,63,'#d6a46a4f')
   c.restore()
   // Leave quiet space behind the duel, keeping the glow at shoulder height dim.
   fill(110,-435,W,435,tint(0,-435,0,0,'#04132987','#06132933','#0a142aa9','#04081dcf'))
   for(let i=0;i<3;i++){
    const u=mid-41+i*36
    path([[u,-413],[u+13,-413],[u-220+i*93,0],[u-358+i*102,0]],tint(0,-404,0,0,'#c3ecf209','#8adde725','#6bceef03'))
   }
   c.restore()
   for(let i=0;i<4;i++){
    const v=i*9
    path([[178,-66],[198,-435+v,mid,-442+v],[1167,-444+v,W-32,-205]],null,['#0b1326','#674459','#17182b','#a0724b'][i],[28,8,11,3][i])
   }
   // Clip the drapes against the arch so the side curtains do not end in midair.
   c.save()
   c.beginPath();c.moveTo(178,0);c.lineTo(178,-66)
   c.quadraticCurveTo(198,-435,mid,-442);c.quadraticCurveTo(1167,-444,W-32,-205)
   c.lineTo(W-32,0);c.closePath();c.clip()
   curtain(188,-427,467,238,1);curtain(W-29,-419,447,208,-1)
   c.restore()
   const hooks=[[279,-299],[471,-398],[685,-429],[916,-411],[1114,-340]]
   for(let i=0;i<hooks.length-1;i++){
    const [x,h]=hooks[i],[end,b]=hooks[i+1],m=(x+end)/2,d=(h+b)/2+147
    path([[x,h],[m,d,end,b],[end,b+24],[m,d+35,x,h+24]],'#3c1d3b','#634055')
    path([[x,h+19],[m,d+29,end,b+19]],null,'#b37956',3)
    const bottom=(h+b+2*d)/4+28
    line(m,bottom,m,bottom+15,'#845841',2);stone(m,bottom+20,4,10,'#b47c55')
   }
   for(const [x,v] of hooks)disc(x,v,6,'#693746','#b47c55',3)
   for(let i=0;i<97;i++)fill(230+rnd()*936,-386+rnd()*274,2+i%3,2,rnd()<.66?'#7bb9c561':'#dbb47264')
   glow(104,-64,136,'#2494bc37');glow(930,-56,192,'#7885b348')
   fill(0,-157,W,157,tint(0,-157,0,0,'#05071a00','#0e13297a'))
   for(let x=45;x<W-40;x+=100){
    for(let i=-1;i<=1;i++)path([[x+i*14,-6],[x+i*16,-44,x+i*38,-53]],null,'#2f3143',3)
    stone(x,-23,4,10,'#936749')
   }
   foliage(0,52,null,true);foliage(189,270,null,true);foliage(W-129,W,null,true)
   // Velvet apron and gilt footlights are attached below the only ground plane.
   fill(0,0,W,342,'#070b1c')
   for(let i=0;i<6;i++){
    const w=W/6,x=i*w
    path([[x,0],[x+w,0],[x+w,24],[x+w*.5,133,x,24]],tint(0,0,0,87,'#170f28','#622139','#28142d'),'#885546',3)
    for(let j=0;j<4;j++)path([[x+7,3+j*5],[x+w*.5,68+j*12,x+w-7,3+j*5]],null,j===3?'#cd9156':'#9e52694c',3)
    for(let u=18;u<w-12;u+=20){
     const v=30+Math.sin(u/w*Math.PI)*45
     line(x+u,v,x+u,v+11,'#906848',2);stone(x+u,v+12,2,4,'#af7a56')
    }
    fan(x+w/2,58,30,'#d79c60','#422937')
    for(let j=0;j<13;j++)fill(x+j*16,133+Math.abs(j-6)*10,12,139,tint(x+j*16,0,x+j*16+12,0,'#101027','#302538','#0d1222'))
   }
   for(let i=0;i<=6;i++)pier(Math.max(14,Math.min(W-14,i*W/6)),16,241,26)
   for(let i=0;i<3;i++)line(0,20+i*5,W,20+i*5,i===1?'#784944':'#25162e',3)
   for(let x=32;x<W;x+=29){
    disc(x,25,5,ink,brass)
    if(Math.floor(x/29)%3){disc(x,25,2.7,'#ffc984');glow(x,25,15,'#fdb46970')}
   }
   fill(0,90,W,250,tint(0,90,0,331,'#06081a00','#07091be8','#060719'))
  }
  // The long platforms are the promenades and stair flights above the vaults.
  // A section is either a continuous foundation, the return of a stair,
  // a window bay or the roof of a machine. Nothing hangs from an isolated bracket.
  // The section's footprint includes its side returns. The long editing ramp spans
  // the store as a single vault, while the neighbouring booth is solid to the floor.
  function interior(){
    const tag=o[5],loft=Y===1370,screen=tag==='screen',red=tag==='red',tower=tag==='balcony2',train=tag==='catwalk'
    const open=loft||red||screen
    const bottom=loft?300:screen?886:red?710:tower||train||tag==='projector'?920:740
    const edge=[]
    for(let i=0;i<=W;i+=2)edge.push([i,y(i)])
    c.save()
    const cut=loft?[[W,bottom],[W-46,bottom],[W-46,63,W*.52,63],[34,63,34,bottom],[0,bottom]]:
      red?[[W,bottom],[W-99,bottom],[W-99,206,W*.53,201],[84,168,84,bottom],[0,bottom]]:
      screen?[[W,bottom],[W-76,bottom],[W-76,134,W*.5,134],[76,134,76,bottom],[0,bottom]]:
      [[W,bottom],[0,bottom]]
    if(red){
      curtain(W-68,156,402,279,-1)
      curtain(67,134,461,183,1)
    }
    if(screen)curtain(70,76,425,252,1)
    path([...edge,...cut],ink,'#060c20',6);c.clip()
    fill(0,-390,W,bottom+390,tint(0,red?-320:-60,0,bottom,'#4a6079','#1c2b47','#0c142b','#070d1f'))
    if(open){
      const mid=W*.5
      const apex=loft?63:red?201:134
      const spring=loft?bottom:red?680:629
      for(const side of [-1,1]){
        const inset=loft?48:red?101:78
        for(let i=0;i<4;i++){
          const x=mid+side*(mid-inset+7*i)
          path([[mid,apex-6*i],[x,apex-6*i,x,spring],[x,bottom]],null,['#090f28','#4e4451','#967356','#1a2137'][i],i===2?3:6)
        }
      }
      if(!loft){
        fan(mid,apex-8,74,'#9b7756','#313048')
        stone(mid,apex-36,11,22,'#e9a56c',ink)
        for(const side of [-1,1]){
          const x=mid+side*W*.335
          const v=y(x)+110
          disc(x,v,43,ink,'#795d4d',4)
          disc(x,v,36,'#27203b','#b88f65',2)
          for(let j=0;j<12;j++){
            let k=j*Math.PI/6
            line(x+Math.cos(k)*15,v+Math.sin(k)*15,x+Math.cos(k)*34,v+Math.sin(k)*34,'#85604b',4)
          }
          stone(x,v,10,16,'#f4c885')
          glow(x,v,80,'#ef7b3038')
        }
      }
    }
    if(red||screen){
      c.save()
      c.globalAlpha=.20
      c.drawImage(scenic('foyer'),0,0,202,197,0,red?-353:-75,W,red?760:534)
      c.restore()
      for(let x=115;x<W-114;x+=54){
        const v=y(x)
        const end=red?185:118
        if(v+66<end)fill(x,v+50,3,end-v-58,'#ab896037')
      }
    }
    if(!open&&Y!==3090){
      const n=Math.max(1,Math.round(W/280)),step=W/n
      for(let j=0;j<n;j++){
        const u=j*step
        bay(u+15,60,u+step-15,bottom+32,!train)
        pier(u+8,22,bottom+28,20)
      }
    }
    if(tag==='projector')fill(0,280,W,640,tint(0,280,0,796,'#080a1b00','#080a1b'))
    if(Y===3090){
      // The pit is cut into the same marble plinth as the cinema's lens wall.
      // Brass conduits curve around the recess instead of ending at the floor.
      fill(0,-160,W,900,'#0a1228')
      for(let j=0;j<3;j++){
        const u=W*(j+.5)/3,v=y(u)
        bay(u-W/6+6,v+60,u+W/6-6,v+442,false)
      }
      for(let x=0;x<W;x+=2){
        const v=y(x)
        fill(x,v,2,74,'#131a32')
        fill(x,v+44,2,17,'#312537')
        fill(x,v+47,2,4,'#82564c')
        if(x%16<6)fill(x,v+51,2,5,'#ab7b57')
      }
      fill(0,0,W,740,tint(0,0,0,240,'#090b1e00','#080a1b'))
    }
    if(open){
      for(const dir of [0,1]){
        const x=dir?W-20:20
        pier(x,y(x)+12,loft&&dir===(X===1570?1:0)?231:bottom+5,34)
        if(red||screen)pier(x+(dir?-37:37),y(x)+26,bottom+5,26)
      }
    }
    // Fluted stone, a dark tread shadow and tiny brass studs, all following the slope.
    for(let i=0;i<W;i+=2){
      const top=y(i)
      fill(i,top,2,41,'#121e39')
      fill(i,top+16,2,13,red?'#57303c':'#2d4265')
      fill(i,top+30,2,3,'#907352')
      if(i%52===8)fill(i,top+20,4,5,'#c69056')
    }
    c.restore()
    if(Y===3090){
      // A continuous wash of light is strongest at the foot of the climb.
      if(tag==='negative'){
        const v=y(W)
        path([[W,v-242],[W,v],[W-330,v+98]],tint(W,v,W-245,v-24,'#53eafa38','#19394a00'))
        glow(W-74,v-15,167,'#3cd8d64a')
        for(let j=0;j<4;j++){
          const u=W-84-j*34,k=y(u)
          path([[u,k+12],[W-45,k-10-j*14,W-11,v-98-j*54]],null,'#101e34',12)
          path([[u,k+12],[W-45,k-10-j*14,W-11,v-98-j*54]],null,'#927153',3)
        }
        foliage(126,235,null,true);foliage(W-95,W-8,null,true)
      }else{
        glow(158,-48,200,'#e460363d')
        foliage(8,95,null,false);foliage(289,409,null,false)
      }
    }
    if(red||loft||screen){
      const b=51
      const side=red?1:X===1570?-1:1
      const u=side===1?W-22:22
      // The underside flares into the column like a proscenium wing.
      c.save()
      c.globalAlpha=.81
      if(red){
        glow(W-110,277,128,'#cb4d2730')
      }
      if(loft)curtain(u-side*12,b-18,149,Math.min(W*.41,193),-side)

      c.restore()
      for(const x of (red?[.16,.37,.74]:loft?[.2,.75]:[.14,.62,.86])){
        const i=W*x
        vine(i,y(i)+34,52+61*rnd(),!red)
      }
      if(red){foliage(122,254,null,false);foliage(708,790,null,false)}
    }
    if(red||screen){
      for(let x=30;x<W-20;x+=90){
        const top=y(x)
        fill(x-4,top-47,8,47,'#171529');fill(x-1,top-46,2,46,'#89664e')
        if(x>45){
          const l=x-90
          path([[l,y(l)-43],[l+41,(y(l)+top)/2-16,x,top-43]],null,'#662431',7)
        }
        disc(x,top-45,5,'#b88d59')
      }
    }
    if(red){
      for(const x of [102,679]){
        const b=y(x)
        fill(x-4,b-133,8,133,'#190f23')
        glow(x,b-137,113,'#f24d3063')
        path([[x-20,b-148],[x+20,b-148],[x+11,b-109],[x-11,b-109]],'#e66f48','#20132a',6)
        fill(x-4,b-143,8,26,'#ffd181')
        path([[x-23,b-149],[x,b-166],[x+23,b-149]],'#3e2938','#956445',3)
      }
    }
  }
  function rooftops(){
    const low=Y===28,h=568-Y
    const rim=[]
    for(let x=0;x<W;x+=4)rim.push([x,y(x)])
    // One vaulted stair over the street. Its feet meet the pavement, leaving the plaza open.
    if(low||X===1080){
      const left=low?0:430
      c.save()
      const spring=x=>564-Math.sqrt(Math.max(0,1-((x-341)/306)**2))*501-Y
      const foot=[]
      for(let x=W;x>=0;x-=2)foot.push([x,spring(x+left)])
      path([...rim,[W,y(W)],...foot],ink);c.clip()
      fill(0,-185,W,h+200,tint(0,-140,0,h,'#1b2742','#101629','#06091b'))
      for(let x=0;x<W;x+=2){
        const v=spring(x+left)
        fill(x,y(x),2,26,'#37435a')
        fill(x,y(x)+23,2,3,'#b07a52')
        fill(x,v-15,2,13,'#2b273e');fill(x,v-14,2,2,'#956142')
      }
      for(const x of low?[16]:[W-16])pier(x,y(x)+26,564-Y,30)
      c.restore();return
    }
    // Terraced tower fronts continue to street level, even during a camera pan.
    c.save()
    if(Y<-300){
     const left=X===636||X===1220||X===2710
     const cap=left?[[W,45],[43,53,43,278],[43,580],[0,580]]:[[W,580],[W-43,580],[W-43,58,0,45]]
     path([...rim,[W,y(W)],...cap],ink)
     pier(left?21:W-21,35,580,33)
     for(let x=0;x<W;x+=2)fill(x,y(x),2,42,tint(0,0,0,50,'#584052','#171c35'))
     c.restore();return
    }
    const base=[[W,h-44],[W-27,h-44],[W-27,334,W*.5,334],[39,334,39,h-45],[0,h-45]]
    path([...rim,[W,y(W)],...base],ink,'#0c1021',4);c.clip()
    fill(0,-70,W,h+70,tint(0,-70,0,h,'#362b40','#162447','#0c1128'))
    const r=Math.min(103,W*.31),m=W/2,b=r+61
    c.drawImage(scenic('foyer'),5,15,141,167,0,0,W,W*1.35)
    fill(0,0,W,h,tint(0,0,0,W,'#110e206b','#0b1630bd','#0c142df2'))
    for(const d of [-1,1]){
      const a=m+d*(m-23)
      pier(a,20,h,29)
      for(let k=0;k<4;k++)fill(a-d*(26+k*6),46+k*17,3,h,'#725c52')
    }
    {
      disc(m,b,r+14,'#10132a','#705449',5)
      disc(m,b,r+4,'#14182e','#c79d6a',3)
      disc(m,b,r-4,tint(m,b-r,m,b+r,'#ffe2a1','#b67864','#5a3551'))
      for(let k=0;k<16;k++){
        const q=k*Math.PI/8
        line(m,b,m+(r-2)*Math.cos(q),b+(r-2)*Math.sin(q),'#301e36',4)
      }
      disc(m,b,r*.72,'#241f3c','#553444',3)
      disc(m,b,r*.65,'#38223e','#906b5f',2)
      line(m,b,m+r*.32,b-r*.42,'#dcab6d',6)
      line(m,b,m-r*.39,b-r*.14,'#dcab6d',4)
      stone(m,b,10,16,'#ffd886')
      glow(m,b,r*1.3,'#ff9a571d')
      fan(m,b+r+95,108,'#865b45','#31223b')
    }
    for(let x=0;x<W;x+=2){
      fill(x,y(x),2,38,'#13152b');fill(x,y(x)+17,2,14,'#4a3041')
      fill(x,y(x)+28,2,3,'#ae7e5c')
    }
    fill(0,Math.max(45,-Y),W,h,tint(0,Math.max(45,-Y),0,h,'#0c142b22','#0b1631f4'))
    c.restore()
  }
  function stairwell(){
    const h=X===1670?288:296
    c.save()
    const lip=[]
    for(let x=0;x<=W;x++)lip.push([x,y(x)])
    path([...lip,[W,h],[0,h]],'#0e1832');c.clip()
    for(let i=0;i<W;i+=76){
      bay(i+6,y(i+33)+32,i+70,h+28,true)
      fill(i,y(i),4,h,'#856449')
    }
    for(let x=0;x<W;x+=2){
      const v=y(x)
      fill(x,v,2,32,'#281b30');fill(x,v+23,2,3,'#9b7054')
    }
    c.restore()
    for(let x=16;x<W;x+=68){
      const v=y(x)
      fill(x-3,v-46,6,46,'#312039')
      disc(x,v-46,4,'#d29e5f')
      if(x>16)line(x-68,y(x-68)-46,x,v-46,'#835249',5)
    }
  }
  function stonework(){
   const tag=o[5],ledge=kind==='west'||kind==='east',west=kind==='west'
   const garden=Y<0||Y===28
   const hall=Y===1516,shaft=tag==='hatch'||tag==='shaft'||tag==='reelW'||tag==='reelE'
   const deep=Y>=2244
   const upper=kind==='balcony'
   const column=west?18:W-18
   const thick=deck?720:upper?290:241
   const L=y(0),R=y(W),m=W*.5
   const border=[]
   for(let i=0;i<W;i+=6)border.push([i,y(i)+4])
   border.push([W,R+4])
   c.save()
   let base
   if(deck&&Y===510){
     const b=X===1164?850:554
     base=[[W,b],[W-54,b],[W-54,361,W*.5,361],[54,361,54,b],[0,b]]
   }else if(deck)base=[[W,thick],[0,thick]]
   else if(upper)base=[[W,58],[W-26,74],[W-26,266],[0,266]]
   else if(hall)base=west?[[W,61],[W-32,76],[W*.75,81,W*.58,162],[74,176],[73,110],[0,21]]:
      [[W,24],[W-45,93],[W-67,170],[W*.4,160],[W*.32,76,28,70],[0,58]]
   else if(ledge){
     const run=shaft?39:deep?64:82
     base=west?[[W,R+32],[W-20,R+47],[run+32,L+52,run,thick],[0,thick]]:
       [[W,thick],[W-run,thick],[W-run-32,R+52,20,L+47],[0,L+32]]
   }else base=[[W,thick],[0,thick]]
   path([...border,...base],ink,'#070e24',5);c.clip()
   fill(-4,-156,W+8,thick+166,tint(0,-52,0,thick,'#414d6b','#202e49','#101e37','#080f26'))
   if(deck||upper||garden||hall){
     const n=deck?Math.max(1,Math.round(W/320)):1
     for(let j=0;j<n;j++){
       const w=W/n,x=(j+.5)*w,v=upper?123:hall?114:Math.max(y(x)+128,110)
       const r=upper?76:hall?41:Math.min(88,w*.32)
       fill(x-w/2+3,-48,w-6,thick+48,tint(x-w/2,0,x+w/2,0,'#0a1328','#2c4060','#243758','#0c1833'))
       for(const d of [-1,1]){
         const x0=x+d*(w/2-22)
         fill(x0-17,-52,35,thick+52,tint(x0-16,0,x0+16,0,'#162441','#475d7c','#334968','#182640'))
         for(let k=-2;k<=2;k++)fill(x0+6*k,-52,2,thick+52,'#2c405f')
         fill(x0-19,v+28,39,6,metal(x0-17,33))
       }
       const on=upper||(!hall&&!garden&&j%3===1)
       // Reuse the actual distant foyer palette in the near masonry. Crop only
       // architectural bays, and keep the stair stringer continuous above them.
       const base=Math.max(y(x)+24,-12)
       if(hall){
         const center=west?92:W-92
         c.drawImage(scenic('foyer'),43,17,20,169,center-31,-10,64,185)
         fill(0,0,W,176,'#07153263')
       }else if(upper){
         c.drawImage(scenic('park'),43,89,80,48,0,34,W,191)
         fill(0,34,W,215,tint(0,34,0,238,'#13193192','#14183122','#11193491'))
       }else if(deck){
         const src=scenic('foyer')
         if(Y===1670&&tag==='screen'){
           c.drawImage(src,172,16,191,178,0,4,W,445)
           fill(0,0,W,472,'#0b14317e')
           break
         }
         if(Y>=2600||X===1990){
           c.drawImage(src,0,0,207,188,j*w,-14,w+1,322)
         }else if(on){
           c.drawImage(src,42,0,164,185,j*w,-12,w+1,352)
         }else{
           c.drawImage(src,394,13,132,176,j*w,-12,w+1,366)
         }
         fill(j*w,-63,w+1,464,tint(0,-75,0,377,'#0b183330','#08143176','#040d21e6'))
       }
     }
   }
   if(deck||hall||garden||shaft||upper){
     for(let i=0;i<W;i+=2){
       const first=y(i),drop=upper?49:hall?27:deck?32:20
       fill(i,first,2,drop+18,tint(0,first,0,first+drop+18,'#213657','#10203e','#070f2800'))
       fill(i,first+drop,2,2,'#9d8163')
       if(deck&&Y<700&&i%72<6)fill(i,first+drop-11,2,6,'#e6c082')
     }
   }
   if(!deck&&!upper){
     const rolling=tag==='cutting'||tag==='negative'||tag==='catwalk'
     if(rolling){
       const x=west?43:W-43
       disc(x,86,55,'#14223c','#6b6c75',4)
       disc(x,86,43,'#917653','#414765',6)
       for(let i=0;i<5;i++)disc(x+28*Math.cos(i*1.257),86+28*Math.sin(i*1.257),9,'#182239')
       disc(x,86,11,ink,brass,3)
     }else if(!hall){
       const d=west?1:-1,u=column
       fill(u-21,-70,42,thick+70,tint(u-21,0,u+21,0,'#142647','#4a6384','#253854','#101c39'))
       for(let j=-2;j<=2;j++)fill(u+7*j,-70,2,thick+70,'#182845')
       for(let j=0;j<3;j++)path([[u+d*(16+6*j),thick-26],[u+d*36,39+j*3,west?W:0,(west?R:L)+34+j*4]],null,j===2?'#897055':'#101a30',j===2?2:6)
     }
   }
   if(!deck){
     const wt=upper?60:31
     for(let i=0;i<W;i+=2){
       const v=y(i)
       fill(i,v,2,wt,tint(0,v,0,v+wt,'#405473','#243758','#15233e'))
       fill(i,v+wt-6,2,3,'#a98255')
       if(upper)fill(i,v+wt-2,2,8,'#ffdc9d')
     }
   }
   fill(0,deck?125:thick*.52,W,thick,tint(0,deck?125:thick*.52,0,thick,'#060e2300','#070e22e0'))
   c.restore()
   if(upper){
     for(let j=0;j<9;j++){const x=17+j*32;fill(x,50,15,5,'#fff3b8');glow(x+6,56,27,'#ffae503d')}
   }
   if(deck&&X===0){light(68);light(846)}
   if(deck&&X===1990){light(61);light(720)}
   if((deck||shaft||garden||tag==='projector')&&Y!==1670){
     // Velvet ropes slope between stanchions. No horizontal line above the playable surface.
     const count=Math.max(2,Math.round(W/114))
     for(let j=0;j<=count;j++){
       const x=13+(W-26)*j/count,v=y(x)
       fill(x-2,v-42,4,42,'#17213c');fill(x,v-38,2,34,'#8b765b');disc(x,v-42,5,'#b09060')
       if(j){
         const l=x-(W-26)/count
         path([[l,y(l)-36],[(x+l)/2,(y(l)+v)/2-4,x,v-36]],null,'#391c36',6)
         path([[l,y(l)-37],[(x+l)/2,(y(l)+v)/2-5,x,v-37]],null,'#883951',3)
       }
     }
   }
  }
  if(stage){
   orchestra()
  }else if(kind==='stair'){
   stairwell()
  }else if(Y<100){
   rooftops()
  }else if(Y===1370||['red','projector','screen','catwalk','balcony2','boarding','arrival','darkroom','negative'].includes(o[5])){
   interior()
  }else if(deck||kind==='balcony'||kind==='west'||kind==='east'||o[5]){
   if(X===0){
     // Retaining wall under the entire descent, no cropped shop or free-standing shelf.
     c.save()
     const steps=[]
     for(let x=0;x<=W;x+=2)steps.push([x,y(x)])
     path([...steps,[W,750],[0,750]],ink);c.clip()
     fill(0,-310,W,1040,tint(0,-240,0,220,'#314260','#141f39','#060919'))
     for(const [a,b,h] of [[-38,173,-130],[203,376,40],[409,682,90],[708,1008,40]])bay(a,h,b,414,false)
     for(let x=0;x<W;x+=2){
      const v=y(x)
      fill(x,v,2,51,tint(0,v,0,v+50,'#586484','#273453','#101730'))
      fill(x,v+39,2,3,'#835344');fill(x,v+47,2,2,'#ac7c54')
     }
     fill(0,42,W,286,tint(0,42,0,285,'#06091800','#040719'))
     c.restore()
     light(181);light(846)
     foliage(4,45,null,true);foliage(570,642,null,true);foliage(892,990,null,true)
     for(let a=94;a<900;a+=96){
       const b=a+96
       line(a,y(a),a,y(a)-37,brass,4);disc(a,y(a)-39,4,gold)
       path([[a,y(a)-36],[a+48,(y(a)+y(b))/2,b,y(b)-36]],null,'#70354b',4)
     }
   }else stonework()
  }else if(kind==='canopy'){
   fill(15,20,W-30,294,'#19162a')
   bay(19,38,W-19,326,true)
   for(const x of [36,W-36])pier(x,20,316,38)
   for(let i=0;i<5;i++)path([[8+i*W*.19,20],[28+i*W*.19,65,W*.19+i*W*.19,26]],null,'#a56b47',5)
   for(const x of [62,W-62]){line(x,38,x,127,'#ae8558');stone(x,130,7,18,'#ffd086');glow(x,130,53,'#ff9c536c')}
   // A winged booking window repeats the torn pass's motif on the way back.
   curtain(55,37,215,66,1);curtain(W-55,37,215,66,-1)
   const m=W/2
   glow(m,120,107,'#da925122')
   fan(m,164,80,'#ba7850','#402e3d')
   disc(m,119,36,'#291d30','#b5885e',4)
   disc(m,119,30,'#573b45','#d9974a',2)
   c.save();c.translate(m,119);c.rotate(-.33)
   path([[-20,-12],[20,-12],[20,-4],[12,0,20,5],[20,12],[-20,12],[-20,5],[-13,0,-20,-4]],'#996045','#f1c581',3)
   line(8,-10,8,10,'#4e3743',2);stone(-4,0,4,7,'#f7d187');c.restore()
   rail(16,W-16);vine(20,19,79);vine(W-20,19,93)
   foliage(22,85,null,false);foliage(W-86,W-12,null,false)
  }else if(kind==='arcade'){
   const base=Y===510?440:472
   const v=y(W)+19
   if(X!==4230){
    c.save();c.globalAlpha=.41;bay(21,v+5,W-22,base,false);c.restore()
    c.save();c.globalAlpha=.84;c.drawImage(art.arch,5,80,770,363,0,v,W,W*.46);c.restore()
    pier(26,14,base,33);pier(W-28,v,base,39)
   }else{
    // Cantilevered from the eastern theater column, leaving the proscenium open.
    brace(W,v-3,-1,W,182)
    pier(W-18,v,base,32)
    for(let x=32;x<W-16;x+=42){
     const b=v+16+Math.pow(x/W,4)*91
     stone(x,b,5,10,'#ad7544');line(x,b+8,x,b+20,'#714948')
    }
   }
   for(let i=0;i<W;i++)fill(i,y(i)+7,1,v-y(i)-6,night)
   for(let i=0;i<4;i++)vine(22+rnd()*(W-44),v+12,24+rnd()*39,true)
   rail(20,W-19)
   if(W>450){light(142);foliage(W-147,W-26,null,false)}
  }else if(kind==='belfry'){
   // A single continuous pitched roof with an undercroft for the relay.
   const v=y(W)
   for(let i=0;i<W;i+=2)fill(i,y(i),2,Math.max(45,v+26-y(i)),tint(0,0,0,179,'#17132c','#372641','#171530'))
   for(let j=0;j<5;j++)bay(10+j*91,20,91+j*91,170,true)
   for(let i=0;i<2;i++)pier(20+i*383,14,173,29)
   for(let j=0;j<3;j++)line(0,147+j*5,W,147+j*5,j===0?brass:night,5)
   for(let x of [58,381,W-17]){
    pier(x,153,275,29);brace(x,158,x>W-50?-1:1,139,96)
    line(x,271,x,322,'#6a5154',3);stone(x,334,7,15,brass)
   }
   rail(16,W-17)
   for(const x of [34,350]){line(x,-20,x,-86,brass,4);stone(x,-87,9,24,night,brass);stone(x,-87,4,13,gold)}
   for(let j=0;j<4;j++)vine(130+rnd()*423,160,30+rnd()*45)
  }else if(kind==='ramp'){
   for(let i=0;i<W;i+=2)fill(i,y(i),2,157-y(i),tint(0,10,0,156,'#46354b','#172037'))
   for(let i=0;i<3;i++)bay(19+i*73,29,81+i*73,154,true)
   pier(12,12,154,21);rail(18,W-10);vine(W-40,135,65,true)
   foliage(2,63,null,true);fountain()
  }else if(kind==='organ'){
   // Raised banks of pipes are the return path. Their tops follow the live colliders.
   const base=950-Y,r=W/2
   fill(17,8,W-34,base-8,tint(0,0,0,base,'#1d1528','#0f1329','#0b102866'))
   pipes(22,W-22,base,Math.max(92,base-8),13)
   fill(14,22,W-28,base-22,tint(0,22,0,base,'#070e1f17','#060e245e','#090c20ba'))
   for(let x of [15,W-15])pier(x,10,base,19)
   for(let x of [0,W])brace(x,13,x? -1:1,r*.87,88)
   fan(r,70,56,'#b28450','#321a31')
   disc(r,34,19,'#161635','#d99f60',3)
   stone(r,34,6,11,'#86ceb7');glow(r,34,34,'#84eec866')
   rail(11,W-11)
  }
  // Lit top planes follow precisely the same contour as the feet.
  for(let x=0;x<W;){
   const slope=y(x+2)!==y(x)
   const dx=Math.min(W-x,slope?10:2)
   const v=2*Math.round(y(x+dx/2)/2)
   fill(x,v,dx,19,'#101a33');fill(x,v+2,dx,10,'#425d80')
   fill(x,v+2,dx,5,slope&&Y<940?'#bc6366':'#9fb6cc');fill(x,v,dx,3,'#ffedc5')
   fill(x,v+12,dx,2,'#ac865b')
   if(slope||!(x%80)){fill(x,v+3,2,8,'#5c6879')}
   x+=dx
  }
  return {cv,pad,top}
 }
 return function(c,o,height){
   const [x,y,w,h,k]=o
   if(k==='bridge'||k==='spikes'||k==='floor'&&x===6900)return false
   const id=[x,y,w,h,k,o[5]].join(':')
   if(!cache.has(id))cache.set(id,build(o,height))
   const {cv,pad,top}=cache.get(id)
   c.drawImage(cv,x-pad,y-top)
   return true
 }
})()
// Continuous architecture in world space. The backdrop drifts, these load-bearing
// piers line up with the collision silhouettes on both sides of the shot.
function drawWings(c,cx,cy,s){
 c.save()
 const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h)}
 const seen=(x,y,w,h)=>x<cx+1280&&y<cy+720&&x+w>cx&&y+h>cy
 function lantern(x,y,r,col){
   const glow=c.createRadialGradient(x,y,0,x,y,r)
   glow.addColorStop(0,col);glow.addColorStop(1,'#24305200')
   rect(x-r,y-r,r*2,r*2,glow)
 }
 function post(x,top,bottom,w){
   if(!seen(x-w,top,2*w,bottom-top))return
   const g=c.createLinearGradient(x-w/2,0,x+w/2,0)
   for(const [u,k] of [[0,'#070b1e'],[.14,'#243153'],[.48,'#121d3a'],[.89,'#2c3d5d'],[1,'#080c1e']])g.addColorStop(u,k)
   rect(x-w/2,top,w,bottom-top,g)
   c.save();c.globalAlpha=.38
   for(let v=top;v<bottom;v+=316){
     const h=Math.min(316,bottom-v)
     c.drawImage(scenic('foyer'),174,8,30,148*h/316,x-w/2,v,w,h)
   }
   c.restore()
   for(const d of [-1,1]){
     rect(x+d*w*.42,top,3,bottom-top,'#534f56')
     rect(x+d*w*.30,top,2,bottom-top,'#394356')
   }
   for(let y=top+24;y<bottom-38;y+=282){
     rect(x-.6*w,y,w*1.2,8,'#2d2136');rect(x-.61*w,y,w*1.22,2,'#866050')
     for(let i=0;i<6;i++)rect(x-i,y+4*i,2*i+1,4,'#6a6051')
   }
 }
 // Cool skylight in the outer shafts. Only the open shafts carry light downwards.
 if(seen(1164,800,1626,530)){
   for(const [x,w,v] of [[1164,406,1370],[1990,800,1064]]){
     const g=c.createLinearGradient(0,705,0,v)
     g.addColorStop(0,'#161d3799');g.addColorStop(1,'#070b1cec')
     rect(x,705,w,v-705,g)
     c.save();c.globalAlpha=.55
     c.drawImage(scenic('foyer'),220,10,150,185,x,v-388,w,388)
     c.restore()
   }
 }
 if(seen(890,1160,420,2010)){
   c.save()
   const wall=c.createLinearGradient(890,0,1310,0)
   wall.addColorStop(0,'#080d1c');wall.addColorStop(.86,'#142442');wall.addColorStop(1,'#080e28')
   rect(890,1220,420,2200,wall)
   c.globalAlpha=.51
   for(let i=0;i<4;i++)c.drawImage(scenic('foyer'),9,6,147,190,895,1220+i*523,404,523)
   c.restore()
   post(1263,1200,3320,90)
 }
 if(cy>0&&cy<2650){
   c.save();c.globalAlpha=Math.min(1,cy/280,(2650-cy)/220);rect(cx,cy,1280,720,'#0a19354a');c.restore()
 }
 for(const [x,y,w,h] of [[1578,-178,84,1112],
   [1456,-422,38,1014],[2508,-424,62,944],[2827,-580,80,1088],[663,-550,48,623],
   [1590,506,56,455],[1960,506,65,455],[2810,516,90,440],[6700,269,70,544],
   [1321,1668,66,723],[3431,1668,64,1009],[4000,2290,58,386],[4825,2250,62,426]]){
   post(x,y,y+h,w)
 }
 function planter(x,y,w,h){
   if(!seen(x,y-80,w,h+80))return
   const g=c.createLinearGradient(x,0,x+w,0)
   g.addColorStop(0,'#101b38');g.addColorStop(.55,'#455977');g.addColorStop(1,'#15223e')
   rect(x,y,w,h,g)
   // Planter flutes and hydrangeas share the café's reflected blue skylight.
   for(let i=3;i<w;i+=8)rect(x+i,y,3,h,'#91aace24')
   rect(x,y,w,4,'#8b795e')
   c.save()
   c.beginPath();c.moveTo(x,y)
   for(let j=0;j<=16;j++)c.lineTo(x+j*w/16,y-6-(.6+Math.sin(j*1.72)*.21+Math.sin(j*.58)*.19)*42*Math.sin(j*Math.PI/16))
   c.lineTo(x+w,y);c.clip()
   c.drawImage(scenic('park'),214,107,38,13,x,y-46,w,46)
   c.restore()
 }
 planter(45,363,163,56);planter(805,456,204,60)
 planter(2724,434,58,76);planter(3130,438,280,74)
 planter(6140,178,267,79)

 // Carve shafts into a single facade. Dark side returns, never a bright line
 // across the opening. A common run of columns joins each pair of floors.

 for(const [x,y,b,w] of [[1544,930,1370,136],[3446,940,1670,106],
   [1280,1300,3300,74],[1786,1666,2380,66],[2921,1666,2540,62],[3462,1620,2676,78]])post(x,y,b,w)
 // A band of light follows the film chute down and around its foot. There is
 // no bright horizontal stroke on the back wall for the eye to mistake for a path.
 if(seen(2000,2450,496,654)){
   const f=c.createLinearGradient(0,2490,0,3030)
   f.addColorStop(0,'#28324e00');f.addColorStop(.6,'#29748277');f.addColorStop(1,'#3a8f9450')
   c.beginPath();c.moveTo(2246,2486);c.lineTo(2440,2486);c.lineTo(2430,3000);c.lineTo(1960,3144);c.closePath()
   c.fillStyle=f;c.fill()
   lantern(2300,2920,174,'#62ffdc40')
   lantern(1490,3000,206,'#fa95343a')
 }
 // A continuous return wall is visible behind each climbable seam.
 for(const [x,y,b,w] of [[1592,942,1340,48],[3415,950,1370,50],[2030,1370,1602,42],[2582,1370,1602,40],[1332,1668,2032,44],[3416,1668,2680,44],[3999,2290,2534,48]]){
   post(x,y,b,w)
 }
 for(const [x,on] of [[1310,s.vault],[2940,s.matinee]]){
   if(!on||!seen(x,1520,506,894))continue
   const end=x===1310?1758:3440
   const X=x===1310?1430:3045
   const beam=c.createLinearGradient(0,1665,0,2110)
   beam.addColorStop(0,'#6ae0dd26');beam.addColorStop(.65,'#31799822');beam.addColorStop(1,'#0b173000')
   rect(x,1671,end-x,439,beam)
   for(const k of [x+21,end-25]){
     rect(k-6,1665,12,573,'#090f21');rect(k-4,1665,3,573,'#4f5d6a')
     for(let n=0;n<566;n+=28)rect(k-6,1678+n,11,3,'#3c414d')
   }
   lantern(X,1807,173,'#4ae9d667')
   lantern(end-113,1940,107,'#ef964837')
 }
 c.restore()
}
// Dark cut faces track the solid sides of the projection hall. The arch ends
// above the archive, leaving clearance for the reward and the return route.
function hallSection(c,cx,cy){
 if(cy<180||cy>3320||cx>=3440)return
 c.save()
 const outline=new Path2D()
 outline.moveTo(0,948);outline.lineTo(1570,948);outline.lineTo(1570,1370)
 outline.quadraticCurveTo(1310,1370,1310,1520);outline.lineTo(1310,3500);outline.lineTo(0,3500);outline.closePath()
 c.clip(outline)
 const g=c.createLinearGradient(0,948,0,1196)
 g.addColorStop(0,'#04061300');g.addColorStop(1,'#030513')
 c.fillStyle=g;c.fillRect(0,948,1570,2600)
 const f=c.createLinearGradient(1270,0,1570,0)
 f.addColorStop(0,'#04061600');f.addColorStop(1,'#121931')
 c.fillStyle=f;c.fillRect(1270,1195,300,330)
 c.strokeStyle='#1a2038';c.lineWidth=44;c.stroke(outline)
 c.strokeStyle='#644435';c.lineWidth=7;c.stroke(outline)
 c.restore()
}
