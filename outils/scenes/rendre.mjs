import { chromium } from 'playwright'; import { spawn, execFileSync } from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs';
const srv=http.createServer((q,s)=>{const f='.'+decodeURIComponent(q.url.split('?')[0]);try{s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});s.end(fs.readFileSync(f));}catch{s.end();}}).listen(0);const port=srv.address().port;
const seul=process.argv[3]; const nav=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
fs.mkdirSync('out',{recursive:true});
await Promise.all(process.argv[2].split(',').map(async s=>{const p=await nav.newPage();p.on('pageerror',e=>console.log(s,e.message));p.on('console',m=>m.type()==='error'&&console.log(s,m.text().slice(0,200)));
 await p.goto(`http://127.0.0.1:${port}/scene.html?s=${s}`);await p.waitForFunction('window.pret',null,{timeout:60000});
 if(seul){const[j]=await p.evaluate(t=>jpeg(t),Number(seul));fs.writeFileSync(`out/${s}.jpg`,Buffer.from(j,'base64'));return;}
 const n=6*30,pts=[];const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart',`out/${s}.mp4`]);
 for(let i=0;i<n;i++){const[j,q]=await p.evaluate(t=>jpeg(t),i/30);if(i%2===0)pts.push({t:+(i/30).toFixed(3),x:+q[0].toFixed(4),y:+q[1].toFixed(4)});if(!ff.stdin.write(Buffer.from(j,'base64')))await new Promise(r=>ff.stdin.once('drain',r));if(i===40)fs.writeFileSync(`out/${s}.jpg`,Buffer.from(j,'base64'));}
 ff.stdin.end();await new Promise(r=>ff.on('close',r));fs.writeFileSync(`out/${s}.json`,JSON.stringify(pts));}));
await nav.close();srv.close();
