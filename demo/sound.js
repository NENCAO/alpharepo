// Local instruments and Foley. The score uses audio time so frame pacing cannot change pitch.
const Sound = (() => {
  let ac, out, music, fx, sfxDry, room, air, white, duck, compressor
  let zone='city', playing=false, muted=false, next=0, pulse=0, foot=1
  const last=new Map(), samples=new Map(), rand=(a,b)=>a+(b-a)*Math.random(), pitch=n=>440*2**((n-69)/12)
  let decoded=false
  function decodeBank(){
    if(!ac||decoded||typeof SFX_BANK==='undefined')return
    decoded=true
    for(const [name,b64] of Object.entries(SFX_BANK)){
      try{
        const bin=atob(b64), bytes=new Uint8Array(bin.length)
        for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
        ac.decodeAudioData(bytes.buffer.slice(0),buf=>samples.set(name,buf),()=>{})
      }catch{}
    }
  }
  // 1:1 對標 Godot _play_sfx(nm, vol_db, pitch)：支援 dB 音量、變調與多層疊音
  function playSample(name,volDb=0,rate=1,delay=0,pan=0,intensity=1){
    const buf=samples.get(name)
    if(!ac||!buf)return false
    const src=ac.createBufferSource()
    src.buffer=buf
    src.playbackRate.value=Math.max(.45,Math.min(2.2,rate))
    const g=ac.createGain()
    const lin=Math.pow(10,volDb/20)*Math.min(1.4,intensity)*.88
    g.gain.value=lin
    src.connect(g)
    if(pan&&ac.createStereoPanner){
      const p=ac.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(sfxDry||fx)
    }else g.connect(sfxDry||fx)
    src.start(ac.currentTime+.002+delay)
    return true
  }
  const note=(gain,time,duration,hz,vol,end=hz,pan=0,attack=.004,kind='sine')=>{
    const osc=ac.createOscillator()
    osc.type=kind
    osc.frequency.setValueAtTime(hz,time)
    if(hz!==end)osc.frequency.exponentialRampToValueAtTime(end,time+duration*.83)
    envelope(osc,osc,gain,time,duration,vol,pan,attack)
    return osc
  }
  function channel(to,volume=1) {
    const n=ac.createGain()
    n.gain.value=volume
    n.connect(to)
    return n
  }
  function envelope(source,node,bus,at,len,level,pan,attack) {
    const n=ac.createGain()
    n.gain.setValueAtTime(0,at)
    n.gain.linearRampToValueAtTime(level,at+attack)
    n.gain.exponentialRampToValueAtTime(.00001,at+len)
    n.gain.linearRampToValueAtTime(0,at+len+.003)
    node.connect(n)
    if(pan && ac.createStereoPanner) {
      const p=ac.createStereoPanner()
      p.pan.value=pan
      n.connect(p);p.connect(bus)
    }else n.connect(bus)
    if(source.buffer)source.start(at,rand(0,.75))
    else source.start(at)
    source.stop(at+len+.005)
  }
  function hiss(bus,at,len,hz,end,vol,pan=0,attack=.002,q=.78) {
    const n=ac.createBufferSource(),filter=ac.createBiquadFilter()
    n.buffer=white
    n.loop=true
    filter.type='bandpass'
    filter.Q.value=q
    filter.frequency.setValueAtTime(hz,at)
    filter.frequency.exponentialRampToValueAtTime(end,at+len*.72)
    n.connect(filter)
    envelope(n,filter,bus,at,len,vol,pan,attack)
  }
  function start(){
    try{
      if(!ac){
        const Context=window.AudioContext||window.webkitAudioContext
        if(!Context)return
        ac=new Context({latencyHint:'interactive'})
        out=channel(ac.destination,muted?0:.88)
        compressor=ac.createDynamicsCompressor()
        compressor.threshold.value=-12
        compressor.knee.value=8
        compressor.ratio.value=6
        compressor.attack.value=.002
        compressor.release.value=.16
        // Extremely short transients can slip past the compressor during a simultaneous break.
        const limit=ac.createWaveShaper()
        limit.curve=Float32Array.from({length:2049},(_,i)=>{
          const x=i/1024-1
          return Math.abs(x)<.72 ? x : Math.sign(x)*(.72+.25*Math.tanh((Math.abs(x)-.72)/.25))
        })
        compressor.connect(limit);limit.connect(out)
        duck=channel(compressor)
        music=channel(duck,0)
        fx=channel(compressor)
        sfxDry=channel(compressor,1.0)
        // Short, diffuse reflections with a little more space in the submerged orchestra pit.
        const ir=ac.createBuffer(2,Math.floor(ac.sampleRate*1.48),ac.sampleRate)
        for(let i=0;i<2;i++){
          const d=ir.getChannelData(i)
          let prev=0
          for(let j=0;j<d.length;j++){
            const t=j/ac.sampleRate
            prev=.58*prev+.42*rand(-1,1)
            if(t>.018)d[j]=prev*Math.exp(-t*5.2)
          }
        }
        const con=ac.createConvolver(),cut=ac.createBiquadFilter()
        con.buffer=ir
        cut.type='highpass';cut.frequency.value=220
        room=channel(compressor,.26)
        con.connect(cut);cut.connect(room)
        music.connect(con);fx.connect(con)
        // 原版真實戰鬥音效只送極少量空間殘響，保持金屬斬擊清脆不發悶
        const sfxVerb=channel(con,.14)
        sfxDry.connect(sfxVerb)
        white=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
        const d=white.getChannelData(0)
        for(let i=0;i<d.length;i++)d[i]=rand(-1,1)
        air=ac.createBiquadFilter();air.type='lowpass';air.frequency.value=6100;air.connect(music)
        next=ac.currentTime+.04
        music.gain.value=playing ? (zone==='win'?.29:.54) : 0
        room.gain.value=zone==='pit'?.52:.25
        air.frequency.value=zone==='pit'?1650:6100
        decodeBank()
      }
      if(ac.state==='suspended'||ac.state==='interrupted')ac.resume().catch(()=>{})
      decodeBank()
    }catch{ac?.close?.().catch(()=>{});ac=out=null}
  }
  function mute(v){
    muted=!!v
    if(out)out.gain.setTargetAtTime(muted?0:.88,ac.currentTime,.008)
  }
  function lowerBed(t,depth,duration){
    duck.gain.cancelScheduledValues(t)
    duck.gain.setTargetAtTime(depth,t,.012)
    duck.gain.setTargetAtTime(1,t+duration,.125)
  }
  // Two eight-bar progressions. The same upper notes recur in both halves of the station.
  const promenade=[
    [38,53,57,60,64],[43,53,59,62,64],[36,52,55,59,62],[33,52,55,60,64],
    [34,50,53,57,60],[41,52,55,57,60],[40,50,55,59,62],[33,49,55,58,64]
  ]
  const duel=[
    [38,53,57,60,64],[38,53,57,60,65],[34,53,57,60,62],[36,52,55,59,62],
    [38,53,57,60,64],[41,53,57,60,67],[43,53,58,62,65],[33,55,58,61,64]
  ]
  const lead=[[76,0,0,74,72,0,69,0],[0,0,71,0,74,0,0,0],[67,0,0,0,0,71,74,0],[72,0,0,0,0,0,0,0],
    [77,0,76,0,72,0,0,69],[0,0,67,0,69,0,72,0],[71,0,0,67,0,0,65,0],[64,0,0,0,0,0,0,0]]
  function keys(t,midi,vol,pan,len) {
    const hz=pitch(midi)
    // Hammer transient, a pair of slowly beating tines and an inharmonic upper partial.
    note(air,t,len,hz,vol,hz,pan,.013)
    note(air,t+.003,len*.88,hz*1.002,vol*.56,hz*1.002,-pan,.019)
    note(air,t,len*.41,hz*2.014,vol*.29,hz*2,pan,.003)
    note(air,t,.22,hz*4.16,vol*.095,hz*4.12,pan,.002)
  }
  function pluck(t,n,v) {
    const f=pitch(n)
    note(air,t,1.15,f*1.018,v,f,-.1,.012)
    note(air,t,.78,f*2,v*.43,f*2,-.1,.008)
    note(air,t,.33,f*3,v*.26,f*3,-.1,.003)
    hiss(air,t,.095,1300,460,v*.3,-.1)
  }
  function score(at,i){
    const hot=zone==='boss',spar=zone==='lesson',deep=zone==='pit',action=hot||spar
    const beat=60/(hot?126:spar?99:deep?66:85)
    const bar=(i>>3)%8,j=i%8,chord=(action?duel:promenade)[bar],b=chord[0]
    const t=at+(i%2?beat*(hot?.018:.084):0)
    if(!j){
      pluck(t,b,deep?.102:.14)
      for(let k=1;k<=4;k++)keys(t+k*.019,chord[k],.032,(k-2.4)*.21,beat*(hot?2.5:5.1))
      if(!action){
        hiss(air,t,beat*7,deep?330:880,deep?145:420,.047,bar%2?.45:-.45,.73)
        note(air,t,beat*6,pitch(chord[2]),.026,pitch(chord[2])*.996,.4,.61)
      }
    }
    if(j===4&&!deep)pluck(t,b+7,.112)
    if(action&&(j===3||j===7))pluck(t,j===3?b+12:duel[(bar+1)%8][0]+1,.084)
    if(!action&&lead[bar][j]&&(!deep||j%2===0))keys(t,lead[bar][j],.046,.32,deep?3.5:1.7)
    if(action&&(j===3||j===6||hot&&j===1)){
      keys(t,chord[2]+12,.032,.27,.78)
      keys(t+.016,chord[4]+(j===3?0:12),.021,-.21,.56)
    }
    if(deep){
      if(j===3||j===6)note(air,t,.22,420+j*44,.024,790+j*73,j===3?-.61:.57,.034)
    }else{
      if(j===2||j===6){
        hiss(air,t,.31,3200,900,hot?.112:.058,.26,.014)
        note(air,t,.19,202,action?.054:.026,142,.26)
      }
      if(action&&(j===0||j===4||hot&&j===5))note(air,t,.31,124,.19,39)
      if(j%2===0||action)hiss(air,t,j===7?.25:.105,7300,4900,action?.034:.018,-.41)
    }
    return beat*.5
  }
  function scene(where,active){
    const changed=where!==zone||playing!==!!active
    zone=where;playing=!!active
    if(!ac)return
    const now=ac.currentTime
    if(changed){
      music.gain.setTargetAtTime(playing?(zone==='win'?.29:.54):0,now,.085)
      room.gain.setTargetAtTime(zone==='pit'?.52:.25,now,.3)
      air.frequency.setTargetAtTime(zone==='pit'?1650:6100,now,.28)
      next=now+.04;pulse=zone==='win'?16:0
    }
    if(!playing||muted||ac.state!=='running')return
    if(next<now-.05)next=now+.02
    while(next<now+.13)next+=score(Math.max(next,now+.005),pulse++)
  }
  function play(name,intensity=1,rate=1){
    if(!ac||muted||!(intensity>0))return
    const t=ac.currentTime+.003
    const gap=name==='step'?.105:name==='warn'?.12:.042
    if(t-(last.get(name)??-1)<gap)return
    last.set(name,t)
    const v=Math.min(1.35,intensity),r=rand(.94,1.06)*Math.max(.65,Math.min(1.65,rate))
    const tone=(f,d,a,end=f,delay=0,pan=0,attack=.003)=>note(fx,t+delay,d,f,a*v,end,pan,attack)
    const wind=(f,g,d,a,delay=0,attack=.003,pan=0,q=.75)=>hiss(fx,t+delay,d,f,g,a*v,pan,attack,q)
    const impact=(a,p=1)=>{
      wind(2350,470,.13,.34*a)
      wind(640,120,.29,.4*a,.007)
      tone(161*p,.19,.23*a,46*p)
      tone(81*p,.32,.16*a,39*p,.019)
    }
    const ring=(p,a,len)=>{
      ;[1,1.483,2.232,3.067,4.91].forEach((k,i)=>{
        const hz=p*k
        tone(hz,len/(1+i*.37),a*[1,.6,.42,.25,.13][i],hz*.997,i*.001,(i%2?1:-1)*.23)
      })
    }
    const motif=(ns,pace=.092,gain=.071)=>{
      ns.forEach((n,i)=>{
        let f=pitch(n),when=i*pace,pan=-.27+.54*i/ns.length
        tone(f,.92,gain,f,when,pan,.008)
        tone(2.01*f,.4,gain*.32,2*f,when,pan,.005)
        tone(3.71*f,.19,gain*.095,3.7*f,when,pan)
      })
    }
    const r0=Math.max(.55,Math.min(1.85,rate))
    const jit=rand(.96,1.04)
    switch(name){
      case 'step':
        foot=-foot
        wind(1940*r,670,.092,.116,0,.002,foot*.14)
        tone(187*r,.084,.076,92,0,foot*.14)
        wind(4800,1200,.08,.049,.038,.002,foot*.18)
        break
      case 'jump':
        if(!playSample('slash_light',-7.5,1.42*r0*jit,0,0,v)){
          wind(550,1740,.23,.152,0,.025);tone(118,.104,.088,75)
        }
        break
      case 'land':
        if(!playSample('panel_slam',-8.5,.86*jit,0,0,v)){
          impact(.46,1.15);wind(2600,520,.14,.104,.047)
        }
        break
      case 'roll':
        if(!playSample('slash_light',-2.5,1.20*r0*jit,0,0,v)){
          wind(1750,260,.23,.22,0,.04,-.18);tone(121,.15,.112,57,.102)
        }
        break
      case 'bat':
        if(!playSample('slash_light',-1.8,r0*jit,0,0,v)){
          wind(485*r,2650,.119,.16,0,.034,-.32);wind(2820,270,.22,.29,.049,.017,.3)
        }
        break
      case 'heavy':
        if(playSample('clash_metal',.5,.92*r0*jit,0,0,v)){
          playSample('slash_light',-1.5,.82*r0,0,0,v)
        }else{
          wind(1780,270,.34,.46,.049,.017,.3);tone(204,.17,.112,61,.046,0,.021)
        }
        break
      case 'charge':
        if(!playSample('panel_slam',-1.5,1.38*r0,0,0,v)){
          wind(260,2810,.53,.173,0,.28);tone(211,.47,.047,744,0,0,.31)
        }
        break
      case 'hit':
        if(!playSample('guard_clink',-1.2,r0*jit,0,0,v)){
          impact(.94,r);ring(431*r,.067,.29)
        }
        break
      case 'hit_heavy':
        if(!playSample('clash_metal',-.2,r0*jit,0,0,v)){
          impact(1.15,r);ring(360*r,.09,.35)
        }
        break
      case 'hurt':
        lowerBed(t,.47,.14)
        if(playSample('clash_metal',.6,.80*jit,0,0,v)){
          playSample('panel_slam',-2.5,.75,0,0,v)
        }else{
          impact(1.1,.75);wind(4200,230,.32,.22);tone(278,.21,.104,81)
        }
        break
      case 'clash':
        lowerBed(t,.52,.13)
        if(!playSample('zzz_light_parry',.8,r0,0,0,v)){
          impact(.92,Math.min(1.25,rate));ring(673*r,.133,.66)
        }
        break
      case 'parry':
        lowerBed(t,.18,.38)
        if(!playSample('zzz_parry_clang',1.6,r0,0,0,v)){
          impact(.92,1.1);ring(881*r,.133,1.29);motif([81,88,93],.047,.056)
        }
        break
      case 'counter':
        lowerBed(t,.20,.30)
        if(playSample('counter_slice',1.8,r0,0,0,v)){
          playSample('zzz_parry_clang',.4,.92,0,0,v)
        }else{
          impact(1.18,.87);ring(523,.13,.97);wind(5400,250,.4,.23,.01)
        }
        break
      case 'warn':
        lowerBed(t,.65,.11)
        if(!playSample('zzz_telegraph_flash',-4.5,1.32*r0,0,0,v)){
          wind(860,3800,.17,.113,0,.047);tone(608,.17,.082,796)
        }
        break
      case 'warn_red':
        lowerBed(t,.45,.18)
        if(!playSample('zzz_telegraph_flash',-1.2,.82*r0,0,0,v)){
          wind(860,3800,.17,.14,0,.047);tone(480,.2,.11,640)
        }
        break
      case 'enemy':
        if(!playSample('slash_light',-.8,.95*r0*jit,0,0,v)){
          wind(3770,471,.22,.222,.01,.018,-.28);tone(789,.134,.046,175)
        }
        break
      case 'shot':
        if(!playSample('slash_light',-3.5,1.72*jit,0,0,v)){
          wind(4200,750,.21,.18);tone(1220,.294,.083,117,.01)
        }
        break
      case 'reflect':
        if(!playSample('zzz_light_parry',-1.0,1.22*r0,0,0,v)){
          ring(775,.105,.48);tone(548,.17,.077,1460)
        }
        break
      case 'break':
        lowerBed(t,.30,.32)
        if(playSample('zzz_parry_clang',1.4,.78,0,0,v)){
          playSample('panel_slam',1.2,.72,.015,0,v)
        }else{
          impact(.94,.8);ring(322,.121,.92)
        }
        break
      case 'pickup':
        playSample('zzz_light_parry',-4.0,1.42,0,0,v)
        motif([76,81,88],.062)
        break
      case 'ability':
        lowerBed(t,.5,.37)
        playSample('zzz_parry_clang',-2.0,1.25,0,0,v)
        motif([62,69,74,76,81,84,88],.087,.078)
        break
      case 'save':
        playSample('guard_clink',-4.0,1.35,0,0,v)
        motif([62,69,76],.15,.058)
        break
      case 'unlock':
        playSample('sf6_di_brush',-1.5,.92,0,0,v)
        playSample('panel_slam',-2.0,.90,.03,0,v)
        motif([57,64,69,72],.112)
        break
      case 'win':
        lowerBed(t,.21,.84)
        playSample('zzz_parry_clang',.5,1.0,0,0,v)
        motif([50,57,62,66,69,73,76,81],.137,.112)
        break
      case 'double':
        if(!playSample('slash_light',-4.0,1.65*jit,0,0,v)){
          wind(360,2400,.39,.184,0,.025);motif([74,81],.055,.046)
        }
        break
      case 'bubble':
        tone(308*r,.18,.09,1080,0,.14,.02);tone(548,.16,.048,1450,.063,-.26,.018)
        break
      case 'bell':
        wind(1800,820,.085,.13);ring(659.26,.106,1.65)
        tone(988,.87,.065,985,.16,.36);tone(1318,1.21,.057,1317,.32,.56)
        break
      case 'keytouch':
        if(!playSample('panel_slam',-1.5,1.35,0,0,v)){
          tone(739.99,.060,.071);tone(1108.73,.08,.055,1108.73,.055)
        }
        break
      case 'keyslam':
        if(playSample('sf6_di_brush',1.2,.70,0,0,v)){
          playSample('panel_slam',1.8,.62,.02,0,v)
        }else{
          wind(3300,700,.082,.12);tone(247,.13,.098,116)
        }
        break
      case 'switch':
        if(!playSample('guard_clink',-2.5,1.22*jit,0,0,v)){
          wind(2910,680,.1,.24);tone(422,.076,.098,181)
        }
        break
      case 'death':
        lowerBed(t,.18,.49)
        playSample('clash_metal',1.2,.62,0,0,v)
        playSample('panel_slam',.8,.58,.03,0,v)
        break
      case 'phase':
        lowerBed(t,.33,.24)
        if(!playSample('sf6_di_brush',-1.5,.88*r0,0,0,v)){
          wind(110,2680,.45,.18,0,.22);motif([74,69,65,62],.067)
        }
        break
    }
  }
  return {start,mute,scene,play,playSample,sampleCount:()=>samples.size}
})()
