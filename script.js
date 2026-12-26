const menu = document.querySelector('.menu');
const nav = document.getElementById('navlinks');
menu.addEventListener('click', () => {
  const expanded = menu.getAttribute('aria-expanded') === 'true';
  menu.setAttribute('aria-expanded', String(!expanded));
  menu.setAttribute('aria-label', expanded ? 'Open menu' : 'Close menu');
  nav.classList.toggle('open', !expanded);
});
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('open');
  menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-label', 'Open menu');
}));
document.getElementById('year').textContent = new Date().getFullYear();

// Theme preference stays local to this browser.
const themeToggle = document.querySelector('.theme-toggle');
const themeIcon = themeToggle.querySelector('.theme-icon');
const themeText = themeToggle.querySelector('.theme-text');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const systemTheme = window.matchMedia('(prefers-color-scheme: light)');
let savedTheme = null;
try { savedTheme = localStorage.getItem('portfolio-theme'); } catch {}
let light = savedTheme ? savedTheme === 'light' : systemTheme.matches;
function setTheme(value, persist = false) {
  light = value;
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  themeToggle.setAttribute('aria-pressed', String(light));
  themeToggle.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  themeIcon.textContent = light ? '☾' : '☀';
  themeText.textContent = light ? 'Dark mode' : 'Light mode';
  if (persist) {
    try { localStorage.setItem('portfolio-theme', light ? 'light' : 'dark'); } catch {}
  }
  if (reduced.matches && typeof renderStill === 'function') renderStill();
}
themeToggle.addEventListener('click', () => setTheme(!light, true));

// Four clusters only. Home shows the full cloud, without a dedicated cluster.
const clusters = [
  { id:'projects', yaw:0.65, pitch:0.34, color:[192,154,105] },
  { id:'about', yaw:2.25, pitch:-0.26, color:[132,172,146] },
  { id:'skills', yaw:3.80, pitch:0.29, color:[126,158,191] },
  { id:'education', yaw:5.35, pitch:-0.32, color:[181,124,103] }
];
const sectionIds = ['home', ...clusters.map(c => c.id)];
const sections = sectionIds.map(id => document.getElementById(id));
const navLinks = [...nav.querySelectorAll('a')];
let active = 'home';
let scrollTarget = 0;
function updateSection() {
  const mid = window.innerHeight * 0.45;
  let current = 'home';
  for (const section of sections) {
    if (section && section.getBoundingClientRect().top <= mid) current = section.id;
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) current = 'education';
  if (window.scrollY < 20) current = 'home';
  active = current;
  scrollTarget = active === 'home' ? 0 : 1;
  navLinks.forEach(a => {
    if (a.hash === '#' + active) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  });
  if (reduced.matches && typeof renderStill === 'function') renderStill();
}
window.addEventListener('scroll', updateSection, {passive:true});
window.addEventListener('resize', updateSection, {passive:true});

// Canvas uses a seeded Fibonacci sphere and four irregular, denser point clusters.
const canvas = document.getElementById('ambient-sphere');
const ctx = canvas.getContext('2d');
let w=0,h=0,dpr=1,frame=0, lastTime=0, yaw=0.1,pitch=0.12,focus=0, pointerX=0,pointerY=0, px=0,py=0;
let seed=11829;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function spherical(a,b,r=1){ return {x:r*Math.sin(a)*Math.cos(b), y:r*Math.sin(b), z:r*Math.cos(a)*Math.cos(b)}; }
const points=[];
const N=1120;
const golden=Math.PI*(3-Math.sqrt(5));
for(let i=0;i<N;i++){
  const v=1-2*(i+.5)/N, phi=Math.acos(v), angle=i*golden;
  const r=0.98+(rand()-.5)*.07 + .025*Math.sin(angle*3)*Math.sin(phi*5);
  points.push({x:Math.sin(phi)*Math.sin(angle)*r,y:v*r,z:Math.sin(phi)*Math.cos(angle)*r,cluster:-1,size:.65+rand()*.7,alpha:.48+rand()*.52});
}
clusters.forEach((c,k)=>{
  for(let i=0;i<140;i++){
    const t=rand()*Math.PI*2, dist=Math.sqrt(rand())*.28;
    const a=c.yaw+Math.cos(t)*dist/Math.cos(c.pitch), b=c.pitch+Math.sin(t)*dist;
    const p=spherical(a,b,.99+(rand()-.5)*.13);
    points.push({...p,cluster:k,size:.7+rand()*.85,alpha:.5+rand()*.5});
  }
});
function resize() {
  if(!ctx) return;
  w=window.innerWidth; h=window.innerHeight;
  dpr=Math.min(window.devicePixelRatio||1,2);
  canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
function shortAngle(delta){return Math.atan2(Math.sin(delta),Math.cos(delta));}
function render(t, still=false){
  if(!ctx) return;
  const dt=lastTime?Math.min((t-lastTime)/1000,.05):.016; lastTime=t;
  const selected=clusters.findIndex(c=>c.id===active);
  const softness=still?1:1-Math.exp(-dt*2.4);
  if(selected<0){
    if(!still)yaw+=dt*.055;
    pitch+=(.09-pitch)*softness;
  }else{
    yaw+=shortAngle(-clusters[selected].yaw-yaw)*softness;
    pitch+=(clusters[selected].pitch-pitch)*softness;
  }
  focus+=(scrollTarget-focus)*softness;
  px+=(pointerX-px)*softness; py+=(pointerY-py)*softness;
  const rotY=yaw+(still?0:px*.08), rotX=pitch+(still?0:py*.06);
  const sy=Math.sin(rotY),cy=Math.cos(rotY),sx=Math.sin(rotX),cx=Math.cos(rotX);
  const breathe=still?1:1+.012*Math.sin(t*.00065);
  const radius=Math.min(w*.37,h*.47,450)*(1+focus*.038)*breathe;
  const centerX=w/2+(still?0:px*8), centerY=h/2+(still?0:py*6);
  ctx.clearRect(0,0,w,h);
  const base=light?[77,105,87]:[164,197,174];
  for(const p of points){
    const x=p.x*cy+p.z*sy, z0=-p.x*sy+p.z*cy;
    const y=p.y*cx-z0*sx, z=p.y*sx+z0*cx;
    const depth=(z+1.12)/2.24;
    let color=base, a=(light?.10:.13)*p.alpha*(.32+.68*depth);
    if(p.cluster>=0){
      color=clusters[p.cluster].color;
      const isFocus=p.cluster===selected;
      a=(isFocus?.27:.10)*p.alpha*(.27+.73*depth);
    }
    const perspective=1+z*.16;
    ctx.beginPath();
    ctx.fillStyle='rgba('+color.join(',')+','+Math.max(0,a).toFixed(3)+')';
    ctx.arc(centerX+x*radius*perspective,centerY+y*radius*perspective,p.size*(.55+.4*depth),0,Math.PI*2);
    ctx.fill();
  }
}
function animate(t){render(t);frame=requestAnimationFrame(animate);}
function renderStill(){if(!ctx)return;resize();render(performance.now(),true);}
function start(){
  if(!ctx)return;
  cancelAnimationFrame(frame);
  if(reduced.matches)renderStill();else{lastTime=0;frame=requestAnimationFrame(animate);}
}
window.addEventListener('resize',()=>{resize();if(reduced.matches)renderStill();},{passive:true});
window.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||reduced.matches)return;
  pointerX=(e.clientX/w-.5)*2;pointerY=(e.clientY/h-.5)*2;
},{passive:true});
document.addEventListener('pointerleave',()=>{pointerX=0;pointerY=0;});
reduced.addEventListener('change',start);
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAnimationFrame(frame);else start();});
resize();
setTheme(light);
updateSection();
start();
