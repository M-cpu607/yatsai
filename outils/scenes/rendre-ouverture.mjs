// Calcule l'ouverture : out/intro.mp4, out/intro.jpg (première image) et
// out/intro-points.json (où est la tête du joueur, pour poser le halo).
import { chromium } from 'playwright'; import { execFileSync } from 'node:child_process'; import http from 'node:http'; import fs from 'node:fs';
const srv=http.createServer((q,s)=>{const f='.'+decodeURIComponent(q.url.split('?')[0]);try{s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});s.end(fs.readFileSync(f));}catch{s.end();}}).listen(0);
const nav=await chromium.launch({executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
fs.rmSync('images',{recursive:true,force:true});fs.mkdirSync('images');fs.mkdirSync('out',{recursive:true});
// La boucle commence AVANT le début de la scène, sur le joueur seul : le halo
// se pose sur lui à cet instant, et c'est lui qui déclenche la première onde.
const AVANT=1.1;
const IPS=30,pts=[];let n=0,i=0;
await Promise.all([0,1,2].map(async()=>{const p=await(await nav.newContext()).newPage();p.on('pageerror',e=>console.log(e.message));
 await p.goto(`http://127.0.0.1:${srv.address().port}/ouverture.html`);await p.waitForFunction('window.pret',null,{timeout:60000});n=Math.round(await p.evaluate('D')*IPS);
 while(i<n){const k=i++;const[j,q]=await p.evaluate(t=>jpeg(t),k/IPS-AVANT);fs.writeFileSync(`images/${String(k).padStart(4,'0')}.jpg`,Buffer.from(j,'base64'));if(k%2===0)pts[k/2]=[+q[0].toFixed(4),+q[1].toFixed(4)];}}));
await nav.close();srv.close();
execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(IPS),'-i','images/%04d.jpg','-c:v','libx264','-preset','slow','-crf','27','-pix_fmt','yuv420p','-movflags','+faststart','out/intro.mp4']);
fs.copyFileSync('images/0000.jpg','out/intro.jpg');fs.writeFileSync('out/intro-points.json',JSON.stringify({pas:2/IPS,onde:AVANT,rythme:2.2,points:pts}));console.log(n,'images',fs.statSync('out/intro.mp4').size);
