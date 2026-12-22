// node build.cjs — no external packages.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const read=(p,enc='utf8')=>fs.readFileSync(path.join(__dirname,p),enc)
let html=read('index.html').replace(/<script src="([\w.-]+\.js)"><\/script>/g,(_,name)=>{
 const code=read(name)
 new vm.Script(code,{filename:name})
 return '<script>'+code.replace(/([a-zA-Z0-9_]+\.webp)/g,f=>'data:image/webp;base64,'+read(f,'base64')).replace(/\.\.\/code\/project\/assets\/sprites\/(?:stelle|sw)_cu_[0-3]\.png/g,f=>'data:image/png;base64,'+read(f,'base64'))+'</script>'
})
if(/src=/.test(html.replace(/<script>[\s\S]*?<\/script>/g,'')))throw Error('unpacked references')
fs.writeFileSync(path.join(__dirname,'..','夢境末班車.html'),html)
console.log('bytes',Buffer.byteLength(html),'packed textures',html.split('data:image/webp;').length-1)
