(() => {
  'use strict';
  const root = document.documentElement;
  const canvas = document.getElementById('feature-space');
  const ctx = canvas.getContext('2d', {alpha:true});
  const dot = document.getElementById('hex-cursor-dot');
  const brackets = document.getElementById('hex-cursor-brackets');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const sectionIds = ['home','projects','about','skills','education'];
  const sections = sectionIds.map(id=>document.getElementById(id));
  const navLinks = [...document.querySelectorAll('.navlinks a')];
  const groups = [
    {angle:0,lat:.22,dark:[255,209,102],light:[181,128,32]},
    {angle:Math.PI/2,lat:-.17,dark:[105,230,166],light:[37,138,87]},
    {angle:Math.PI,lat:.11,dark:[118,184,255],light:[52,120,189]},
    {angle:Math.PI*1.5,lat:-.09,dark:[255,152,118],light:[184,90,57]}
  ];
  let seed=84;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return(seed+.5)/4294967296};
  const gaussian=()=>Math.max(-2.5,Math.min(2.5,Math.sqrt(-2*Math.log(rand()))*Math.cos(2*Math.PI*rand())));
  const points=[];
  // 4 contiguous, irregular clusters. Their world coordinates never change.
  for(let k=0;k<groups.length;k++){
    const g=groups[k];
    for(let i=0;i<205;i++){
      const a=g.angle+gaussian()*.60;
      const b=Math.max(-1.49,Math.min(1.49,g.lat+gaussian()*.75));
      const d=1+.065*Math.sin(a*3+.5)*Math.cos(b*2)+.045*Math.cos(a*2-b*3)+.025*Math.sin(b*5+a);
      const r=(.42+1.12*Math.pow(rand(),.43))*d+gaussian()*.04;
      points.push({k,x:Math.sin(a)*Math.cos(b)*r*1.02,y:Math.sin(b)*r+.04*Math.sin(a*2),z:Math.cos(a)*Math.cos(b)*r,size:.65+rand()*1.08,base:.25+rand()*.4,lit:0});
    }
  }
  let w=1,h=1,active=0,flight=null,cam={angle:0,zoom:7.1},orbit={x:0,y:0};
  let mouse={x:0,y:0,px:0,py:0,active:false},cursor={x:0,y:0,spread:0,visible:false,hover:false,down:false,initialized:false};
  let raf=0,scrollDirty=true,lastTime=0;
  const groupBrightness=groups.map(()=>1);
  let textRects=[],textDirty=true;
  const textNodes=[...document.querySelectorAll('main h1,main h2,main h3,main p,main .eyebrow,main .role,main .category,main .tag,main .focusrow,main .editorbar,main pre,main .editorfooter,main .foot span')];
  // Cache actual text line rectangles rather than querying DOM per particle.
  function refreshTextRects(){
    textRects=[];
    for(const el of textNodes){
      const bounds=el.getBoundingClientRect();
      if(bounds.bottom<0||bounds.top>h)continue;
      const range=document.createRange();range.selectNodeContents(el);
      for(const r of range.getClientRects())if(r.width&&r.height&&r.bottom>=0&&r.top<=h){
        textRects.push({l:r.left-5,r:r.right+5,t:r.top-3,b:r.bottom+3});
      }
    }
    textDirty=false;
  }
  function textDim(x,y){
    for(const r of textRects)if(x>=r.l&&x<=r.r&&y>=r.t&&y<=r.b)return .40;
    return 1;
  }
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=x=>x*x*(3-2*x);
  function resize(){
    w=window.innerWidth;h=window.innerHeight;
    if(ctx){const d=Math.min(devicePixelRatio||1,1.75);canvas.width=Math.floor(w*d);canvas.height=Math.floor(h*d);ctx.setTransform(d,0,0,d,0,0);}
    scrollDirty=true;textDirty=true;requestFrame();
  }
  function sectionAtScroll(){
    const probe=window.innerHeight*.48;
    let next=0;
    for(let i=0;i<sections.length;i++)if(sections[i]&&sections[i].getBoundingClientRect().top<=probe)next=i;
    if(window.scrollY>20&&window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-12)next=sections.length-1;
    return next;
  }
  function transition(i,t){
    active=i;
    const goal=i===0?cam.angle:-groups[i-1].angle;
    const delta=((goal-cam.angle+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
    const end={angle:cam.angle+delta,zoom:i===0?7.1:6.6};
    navLinks.forEach(a=>{const chosen=a.hash==='#'+sectionIds[i];a.classList.toggle('active',chosen);if(chosen)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
    if(reduced.matches){cam=end;flight=null;return;}
    flight={from:{...cam},end,start:t,duration:1550};
  }
  function updateCamera(t,dt){
    if(scrollDirty){scrollDirty=false;const next=sectionAtScroll();if(next!==active)transition(next,t);}
    if(flight){
      const u=Math.min(1,Math.max(0,(t-flight.start)/flight.duration)),e=ease(u);
      cam.angle=lerp(flight.from.angle,flight.end.angle,e);
      // Rotation and modest breathing zoom use the same continuous envelope.
      cam.zoom=lerp(flight.from.zoom,flight.end.zoom,e)+.34*Math.sin(Math.PI*u)**2;
      if(u>=1){cam={...flight.end};flight=null;}
    }else if(active===0&&!reduced.matches){
      // At Home, the entire sphere slowly orbits; there is no Home cluster.
      cam.angle=(cam.angle+dt*.000046)%(2*Math.PI);
      cam.zoom=7.1+.055*Math.sin(t*.00056);
    }
    const lag=1-Math.exp(-dt/180);
    orbit.x=lerp(orbit.x,mouse.x,lag);orbit.y=lerp(orbit.y,mouse.y,lag);
    // Ease the illumination change separately from the camera.
    const blend=reduced.matches?1:1-Math.exp(-dt/450);
    for(let k=0;k<groups.length;k++){
      const goal=active===0?1:k===active-1?1.28:.82;
      groupBrightness[k]=lerp(groupBrightness[k],goal,blend);
    }
  }
  function draw(t,dt){
    if(!ctx)return;
    if(textDirty)refreshTextRects();
    const yaw=cam.angle+(reduced.matches?0:orbit.x*.045+Math.sin(t*.00038)*.024);
    const pitch=.13+(reduced.matches?0:orbit.y*.042);
    const cyaw=Math.cos(yaw),syaw=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const focal=Math.min(w*1.43,h*1.94),cx=w*.5,cy=h*.50,light=root.dataset.theme==='light';
    const limit=w<600?420:points.length;
    const projected=[];
    // Stable sampling on small screens, evenly distributed across clusters.
    for(let i=0;i<points.length;i++){
      if(limit<points.length&&i%2!==0)continue;
      const p=points[i],x=p.x*cyaw+p.z*syaw,z=p.z*cyaw-p.x*syaw;
      const y=p.y*cp-z*sp,zz=z*cp+p.y*sp,depth=cam.zoom-zz;
      projected.push({p,z:zz,x:cx+x*focal/depth,y:cy+y*focal/depth,depth});
    }
    // Eight nearest projected points, with bounded distance and smooth recovery.
    const nearest=[];
    if(mouse.active&&fine.matches&&!reduced.matches){
      const radius=38;
      for(const q of projected){
        const dx=q.x-mouse.px,dy=q.y-mouse.py,d2=dx*dx+dy*dy;
        if(d2>=radius*radius)continue;
        if(nearest.length===8&&d2>=nearest[7].d2)continue;
        let j=nearest.length;
        while(j>0&&nearest[j-1].d2>d2)j--;
        nearest.splice(j,0,{p:q.p,d2});
        if(nearest.length>8)nearest.pop();
      }
    }
    const highlighted=new Map(nearest.map(n=>[n.p,(1-Math.sqrt(n.d2)/38)**1.35]));
    const rise=1-Math.exp(-dt/90),fall=1-Math.exp(-dt/210);
    ctx.clearRect(0,0,w,h);
    projected.sort((a,b)=>a.z-b.z);
    for(const q of projected){
      const p=q.p;p.lit=lerp(p.lit,highlighted.get(p)||0,highlighted.has(p)?rise:fall);
      if(q.x<-5||q.x>w+5||q.y<-5||q.y>h+5)continue;
      const depthLight=.42+.58*Math.max(0,Math.min(1,(q.z+1.5)/3));
      // Base opacity was .43/.49; multiply by 1.5. Preserve every particle radius.
      const base=p.base*depthLight*groupBrightness[p.k]*(light?.645:.735);
      const alpha=Math.min(.86,(base+p.lit*.39)*textDim(q.x,q.y));
      const r=Math.min(2.9,Math.max(.65,p.size*6.8/q.depth))+p.lit*.18;
      const rgb=light?groups[p.k].light:groups[p.k].dark;
      ctx.fillStyle='rgba('+rgb.join(',')+','+alpha+')';
      // Very faint glow, limited to brighter foreground particles for performance.
      ctx.shadowBlur=!light&&alpha>.30?2:0;
      ctx.shadowColor=!light&&alpha>.30?'rgba('+rgb.join(',')+',0.24)':'transparent';
      ctx.beginPath();ctx.arc(q.x,q.y,r,0,Math.PI*2);ctx.fill();
    }
  }
  function setCursorVisible(value){
    value=!!value&&fine.matches;
    cursor.visible=value;
    root.classList.toggle('hex-pointer-active',value);
    dot.style.opacity=value?'1':'0';brackets.style.opacity=value?'0.83':'0';
  }
  function cursorFrame(dt){
    if(!cursor.visible)return;
    const lag=reduced.matches?1:1-Math.exp(-dt/65);
    cursor.x=lerp(cursor.x,mouse.px,lag);cursor.y=lerp(cursor.y,mouse.py,lag);
    cursor.spread=lerp(cursor.spread,cursor.down?-4:cursor.hover?7:0,reduced.matches?1:1-Math.exp(-dt/95));
    dot.style.transform='translate3d('+(mouse.px-2)+'px,'+(mouse.py-2)+'px,0)';
    brackets.style.transform='translate3d('+(cursor.x-14)+'px,'+(cursor.y-12)+'px,0)';
    brackets.firstElementChild.style.transform='translateX('+(-cursor.spread/2)+'px)';
    brackets.lastElementChild.style.transform='translateX('+(cursor.spread/2)+'px)';
  }
  function classify(target){
    const interactive=target instanceof Element&&target.closest('a,button,summary,[role="button"],input,textarea');
    cursor.hover=!!interactive;
  }
  function pointerMove(e){
    if(e.pointerType==='touch'||!fine.matches)return;
    mouse.active=true;mouse.px=e.clientX;mouse.py=e.clientY;
    mouse.x=Math.max(-1,Math.min(1,e.clientX/w*2-1));
    mouse.y=Math.max(-1,Math.min(1,e.clientY/h*2-1));
    classify(e.target);
    if(!cursor.initialized||!cursor.visible){cursor.x=mouse.px;cursor.y=mouse.py;cursor.initialized=true;}
    setCursorVisible(true);
    cursorFrame(16);
    requestFrame();
  }
  function resetPointer(){mouse.active=false;mouse.x=mouse.y=0;cursor.down=false;cursor.initialized=false;setCursorVisible(false);requestFrame();}
  function requestFrame(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
  function frame(t){
    raf=0;const dt=Math.min(50,lastTime?Math.max(1,t-lastTime):16.7);lastTime=t;
    updateCamera(t,dt);draw(t,dt);cursorFrame(dt);
    if(!reduced.matches&&!document.hidden)requestFrame();
  }
  window.addEventListener('resize',resize,{passive:true});
  window.addEventListener('scroll',()=>{scrollDirty=true;textDirty=true;requestFrame();},{passive:true});
  document.addEventListener('pointermove',pointerMove,{passive:true});
  document.addEventListener('pointerover',pointerMove,{passive:true});
  document.addEventListener('toggle',()=>{textDirty=true;scrollDirty=true;requestFrame();},true);
  if(document.fonts)document.fonts.ready.then(()=>{textDirty=true;requestFrame();});
  document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'){pointerMove(e);cursor.down=true;requestFrame();}},{passive:true});
  document.addEventListener('pointerup',()=>{cursor.down=false;requestFrame();},{passive:true});
  document.addEventListener('pointercancel',resetPointer);
  document.documentElement.addEventListener('pointerleave',resetPointer);
  window.addEventListener('blur',resetPointer);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){resetPointer();if(raf)cancelAnimationFrame(raf);raf=0;}else{lastTime=0;scrollDirty=true;requestFrame();}});
  new MutationObserver(()=>requestFrame()).observe(root,{attributes:true,attributeFilter:['data-theme']});
  reduced.addEventListener('change',()=>{if(reduced.matches){flight=null;if(active>0)cam.angle=-groups[active-1].angle;cam.zoom=active===0?7.1:6.6;orbit.x=orbit.y=0;points.forEach(p=>p.lit=0);}requestFrame();});
  fine.addEventListener('change',resetPointer);
  resize();requestFrame();
})();
