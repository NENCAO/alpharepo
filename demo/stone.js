// Opera-house stonework. Only the straight gilt cornice is a landing edge.
const drawStone = (() => {
  const cache = new Map();
  const ink='#101222', gold='#c49354', lit='#fff1bc', bronze='#694036';
  function paint(w,h,k,seed,zone) {
    const floor=k==='floor', spikes=k==='spikes', bridge=k==='bridge';
    const top=floor?242:16, pad=floor?70:12;
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(w+pad*2); canvas.height=Math.ceil(top+h+(spikes&&zone!=='soffit'?178:12));
    const c=canvas.getContext('2d');
    c.translate(pad,top);
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
    const grad=(x,y,u,v,...stops)=>{
      const g=c.createLinearGradient(x,y,u,v);
      stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
    };
    const rect=(x,y,a,b,f)=>{c.fillStyle=f;c.fillRect(x,y,a,b)};
    const path=(p,f,s,l=1)=>{
      c.beginPath();p.forEach(([x,y,a,b],i)=>a===undefined?i?c.lineTo(x,y):c.moveTo(x,y):c.quadraticCurveTo(x,y,a,b));
      if(f){c.closePath();c.fillStyle=f;c.fill()}
      if(s){c.strokeStyle=s;c.lineWidth=l;c.stroke()}
    };
    const line=(x,y,u,v,s,l)=>path([[x,y],[u,v]],null,s,l);
    const gem=(x,y,a,b,f,s)=>path([[x,y-b],[x+a,y],[x,y+b],[x-a,y]],f,s);
    const glow=(x,y,r,col)=>{
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,'rgba(255,161,71,0)');rect(x-r,y-r,2*r,2*r,g)
    };
    const brass=(x,a)=>grad(x,0,x+a,0,'#48303a','#c38b54','#ffe0a0','#996040','#674235','#e5ad66','#312036');
    if(spikes) {
      // Shards rise out of an exposed mechanism, never a rectangular pillar.
      if(zone!=='soffit'){
        const n=Math.ceil(w/158),span=w/n
        for(let k=0;k<n;k++){
          const x=span*(k+.5),r=span*.48,v=h+11
          for(let d of [-1,1])path([[x,h+20],[x+d*span*.49,h+23],[x+d*span*.51,h+124]],null,'#111c33',18)
          for(const [s,f] of [[r+5,'#0b1029'],[r,'#5d4856'],[r-6,'#141a31'],[r*.72,'#754155'],[r*.65,'#18172c']]){
            c.beginPath();c.arc(x,v,s,0,2*Math.PI);c.fillStyle=f;c.fill()
          }
          for(let i=0;i<8;i++){
            const a=i*Math.PI/4
            line(x,v,x+r*.66*Math.sin(a),v+r*.66*Math.cos(a),'#52334b',6)
          }
          gem(x,v,14,14,'#301a32','#844059')
          glow(x,h-19,r,'#dc36593d')
        }
      }
      path([[0,h-13],[w*.25,h+12,w*.55,h-10],[w*.74,h-18,w,h-10]],null,'#24152f',18)
      for(let row=0;row<2;row++){
       const curl=x=>h*(.59+.15*row+.14*Math.sin(x*.044+row*2.61)+.084*Math.cos(x*.092+row))
       for(const [thick,tone,dy] of [[22,'#1a0c23',5],[16,'#4a112c',1],[9,'#88203e',-2],[3,'#cd4660',-5]]){
         const trail=[]
         for(let x=3;x<w;x+=4)trail.push([x,curl(x)+dy])
         path(trail,null,tone,thick)
       }
       for(let x=5;x<w-2;x+=14+rand()*12){
        const y=curl(x),d=(rand()-.5)*19,tip=Math.max(0,y-13-rand()*14),u=x+d
        path([[x-5,y],[x-4,y-7,u,tip],[x+8,y-9,x+5,y+2]],'#9c2746','#db5571',1.5)
        line(u,tip,x-1,tip+(y-tip)*.55,'#f6a28f',2)
        if(rand()>.6)path([[x+5,y+4],[x-9,y+11,x-6,y+18],[x+8,y+13]],'#460e36','#ba4363')
       }
      }
      const n=Math.round(w/24)
      for(let i=0;i<n;i++){
        const x=(i+.5)*w/n,v=rand()*8,b=h*(.56+rand()*.22),d=Math.sin(i*.87)*10
        path([[x-12,b],[x-2,v+21,x+d,v],[x+9+d*.6,v+12,x+9,b]],'#c92b4f','#641735',3)
        path([[x-6,b-9],[x+1,v+16,x+d,v],[x+8+d*.5,v+12,x+5,b-3]],'#ff7c72')
        path([[x-1,v+19],[x+d,v],[x+7+d*.7,v+12,x-1,v+19]],'#ffedc4')
        glow(x+d,v+4,19,'#f94c696a')
      }
      return {canvas,pad,top};
    }
    function lamp(x) {
      c.save();c.translate(x,0);
      rect(-4,-129,8,129,brass(-4,8));
      for(const [y,a,b] of [[-128,7,5],[-117,5,2],[-62,7,6],[-51,5,2],[-30,8,16],[-15,10,12],[-5,14,5]])rect(-a,y,2*a,b,brass(-a,2*a));
      for(let side of [-1,1]){
        c.save();c.scale(side,1);
        path([[4,-84],[6,-105,19,-114],[7,-113,4,-124]],ink,gold);
        line(12,-109,12,-90,gold);
        gem(12,-88,2,5,'#e7aa63');
        c.restore()
      }
      glow(0,-148,89,'#ffb54685');
      path([[-21,-160],[0,-173],[21,-160],[10,-129],[-10,-129]],grad(0,-172,0,-129,lit,'#fff8d9','#ffba61'),bronze,3);
      for(let a of [-18,-8,8,18])line(a,-160,a*.45,-129,'#966044',1.8);
      for(let a of [-24,-14,0,14,24])path([[a,-158],[a*.65,-174-Math.abs(a)*-.2],[0,-181],[0,-161]],ink,gold);
      gem(0,-181,4,11,gold);
      rect(-22,-161,44,3,brass(-22,44));
      rect(-13,-131,26,4,brass(-13,26));
      glow(0,-147,36,'#fff3a9bd');
      c.restore()
    }
    function bouquet(x) {
      for(let i=0;i<82;i++){
        const a=x+(rand()-.5)*102,b=a+(rand()-.5)*30;
        const y=-rand()*(39-Math.abs(x-a)*.53);
        path([[a,2],[a-5,y/2,b,y],[a+6,y*.55,a,2]],['#110f2b','#233453','#2f4558','#446068'][i%4]);
        if(i%3===1){
          for(let j=0;j<6;j++)gem(b+rand()*7-3,y-rand()*7,1+rand()*2,2+rand()*2,['#8e61a6','#c083c6','#665199','#614189','#e6acbd','#422e66'][j]);
        }
      }
    }
    if(floor){
      const start=44, count=Math.max(1,Math.round((w-start*2)/130)), bay=(w-2*start)/count;
      c.save(); c.globalAlpha=.83;
      for(let i=0;i<count;i++){
        const x=start+i*bay;
        rect(x,-45,bay,5,ink);rect(x,-45,bay,1,'#9a7960');
        for(let j=0;j<8;j++){
          const a=x+bay*(j+.5)/8;
          rect(a,-41,2,44,ink);
          path([[a,-28],[a+bay/16,-47,a+bay/8,-28]],null,ink,1.3)
        }
        for(const side of [-1,1]){
          const a=x+bay/2;
          for(let j=0;j<3;j++)path([[a,-5],[a+side*(j*6+3),-35,a+side*(13+j*13),-40]],null,'#a07651',1.4);
        }
        gem(x+bay/2,-31,4,10,'#66505a','#d8aa63')
      }
      for(let i=0;i<=count;i++){
        const x=start+i*bay;
        rect(x-4,-50,8,52,ink);rect(x-6,-49,12,3,gold);
        gem(x,-51,4,6,'#443554','#9c7148');
        if(zone==='street'){
          if(i%3===0&&!(w===1020&&i===3))lamp(x);
          if((i+1)%3!==0)bouquet(x);
        }else if(zone==='pit'){
          if(i%3===0){
            glow(x,-57,45,'#40cbd852');
            gem(x,-57,5,11,'#73c2c2','#458088');gem(x,-58,2,6,'#c4ffe7');
          }
          if(i===0||i===count||i%3===1)for(let j=0;j<23;j++){
            const l=x+(rand()-.5)*68,h=8+rand()*(i===0||i===count?70:30),r=rand()*18-9
            path([[l-3,0],[l+r,-h*.62,l-r,-h],[l+r+5,-h*.62,l+2,0]],['#115263','#0a3146','#1c4b66','#30757a'][j%4]);
            if(j%6===0)gem(l-r,-h,2,4,'#72c5b2')
          }
        }else{
          if(i===0||i===count)lamp(x)
          else if(i%2===1){
            glow(x,-55,31,'#ffe1a069');gem(x,-55,4,7,'#ffe6b5');
            for(const d of [-1,1]){
              path([[x+d*4,-45],[x+d*bay*.63,-13,x+d*bay,-42],[x+d*bay,-37],[x+d*bay*.53,11,x+d*4,-32]],'#5b193d','#a06361')
            }
          }
        }
      }
      c.restore();
    }
    if(floor){
      let n=Math.max(1,Math.round(w/456)),d=w/n
      rect(0,0,w,h,grad(0,0,0,210,'#141028','#080919'))
      for(let i=0;i<n;i++)c.drawImage(art.arch,5,80,770,363,i*d,0,d+.3,d*.46)
      rect(0,15,w,h,grad(0,15,0,225,'#070c202e','#0a0c2599','#070919fa'))
      rect(0,0,w,3,'#fff0c2');rect(0,3,w,5,'#dfb480')
      rect(0,11,w,2,'#c88a53');rect(0,16,w,2,'#775243')
      for(let x=0;x<w;x+=56)rect(x,3,2,7,'#644039')
      return {canvas,pad,top}
    }
    if(!bridge){
      c.save()
      path([[0,0],[w,0],[w-8,26],[w*.7,24,w*.54,h-13],[w*.5,h],[w*.46,h-13],[w*.3,24,8,26]],ink,gold,2);c.clip()
      c.drawImage(art.arch,5,80,770,163,0,0,w,h)
      rect(0,0,w,h,grad(0,0,0,h,'#080c2200','#100e2850'))
      c.restore();gem(w*.5,h-9,4,8,'#fff6b8',gold);glow(w*.5,h-9,15,'#ffaa48be')
      return {canvas,pad,top}
    }
    // Perforated lift grille, illuminated at its ends, open between the ribs.
    rect(0,0,w,21,'#111c2bba')
    for(let x=0;x<w-11;x+=18){
      rect(x,4,10,10,'#38576a')
      line(x,5,x+8,13,'#729ca3',2)
    }
    rect(0,0,w,4,'#92e8e5');rect(0,16,w,3,'#61799a')
    for(let x=4;x<w;x+=73)rect(x,1,5,18,'#ad9165')
    for(let x of [0,w-18]){
      rect(x,0,18,25,'#21314d');rect(x,1,18,4,'#fff0b6')
      rect(x+5,6,8,10,'#68e7e9');glow(x+9,10,22,'#5ccfdb61')
    }
    return {canvas,pad,top}
  }
  return function(c,x,y,w,h,kind,t) {
    if(w<=0||h<=0)return;
    const full=h;h=Math.min(h,350);
    const zone=kind==='spikes'&&x===0&&y===0?'soffit':y>=790?'pit':x>=4860?'opera':'street';
    const id=[kind,w,h,zone].join(':');
    let img=cache.get(id);
    if(!img){
      img=paint(w,h,kind,Math.floor(w*3721+h),zone);
      cache.set(id,img)
    }
    c.drawImage(img.canvas,x-img.pad,y-img.top);
    if(kind==='floor'&&full>h){
      c.save();c.fillStyle='#080818';c.fillRect(x,y+h-1,w,full-h+1);c.restore();
    }
  };
})();
