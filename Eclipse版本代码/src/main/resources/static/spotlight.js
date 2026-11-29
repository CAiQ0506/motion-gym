import {clockDate, esc} from './common.js';

const interval=5500;
const overviewSlide={kind:'overview',title:'把训练，变成日常',image:'hero',href:'/courses',label:'查看近期课程'};

export function homeSlides(data,personal) {
  const courses=data.groups.COURSE;
  const booked=personal?.member?.bookings?.filter(b=>b.status==='BOOKED'&&+clockDate(b.ends_at)>Date.now())
    .sort((a,b)=>+clockDate(a.starts_at)-+clockDate(b.starts_at))[0];
  const slides=courses.filter(c=>c.id!==booked?.session_id).map(c=>({
    ...c,kind:'course',href:'/courses/'+c.id,label:'查看场次'
  }));
  if(booked) {
    const featured=courses.find(c=>c.id===booked.session_id);
    slides.unshift({
      ...booked,id:booked.session_id,kind:'booked',image:featured?.image||'conditioning',
      href:'/me/bookings',label:'查看预约'
    });
  }
  return [...slides,overviewSlide];
}

export function spotlight(slides,draw,variant) {
  const multiple=slides.length>1;
  return `<section class="spotlight spotlight--${variant}${multiple?' spotlight-many':''}" aria-label="首页课程推荐"${multiple?' aria-roledescription="轮播"':''}>
    <div class="spotlight-window" id="home-spotlight-window">
      ${slides.map((slide,i)=>`<div class="spotlight-slide${i===0?' is-current':''}" data-title="${esc(slide.title)}"
        ${multiple?`role="group" aria-roledescription="幻灯片" aria-label="${i+1} / ${slides.length} · ${esc(slide.title)}"`:''}
        ${i===0?'':'inert aria-hidden="true"'}>${draw(slide,i)}</div>`).join('')}
    </div>
    ${multiple?`<div class="spotlight-controls" role="group" aria-label="选择课程推荐">
      ${slides.map((slide,i)=>`<button type="button" data-position="${i}" aria-controls="home-spotlight-window"
        aria-label="第 ${i+1} 张，${esc(slide.title)}"${i===0?' aria-current="true"':''}><span aria-hidden="true"></span></button>`).join('')}
    </div><p class="sr-only" aria-live="polite" data-spotlight-status></p>`:''}
  </section>`;
}

export function mountSpotlight(root) {
  const region=root.querySelector('.spotlight-many');
  if(!region) return;
  const viewport=region.querySelector('.spotlight-window');
  const slides=[...viewport.children];
  const controls=region.querySelector('.spotlight-controls');
  const dots=[...controls.querySelectorAll('[data-position]')];
  const status=region.querySelector('[data-spotlight-status]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  const options={signal:events.signal};
  let current=0, timer, gesture, suppressUntil=0;
  let hovering=false;
  let effects=[];

  function schedule() {
    clearTimeout(timer);
    if(!reduced.matches&&!hovering&&!document.hidden&&!gesture&&!viewport.contains(document.activeElement)&&region.isConnected) {
      timer=setTimeout(()=>select(current+1,1,false),interval);
    }
  }

  function clearMotion() {
    for(const effect of effects) effect.cancel();
    effects=[];
    for(const slide of slides) slide.classList.remove('is-leaving');
  }

  function select(position,direction,manual=true) {
    const next=(position+slides.length)%slides.length;
    if(next===current) {schedule();return;}
    clearMotion();
    const previous=slides[current], incoming=slides[next];
    const movesFocus=manual&&previous.contains(document.activeElement);
    previous.classList.remove('is-current');
    previous.inert=true;
    previous.setAttribute('aria-hidden','true');
    dots[current].removeAttribute('aria-current');
    current=next;
    incoming.classList.add('is-current');
    incoming.inert=false;
    incoming.removeAttribute('aria-hidden');
    dots[current].setAttribute('aria-current','true');
    if(!reduced.matches&&typeof incoming.animate==='function') {
      previous.classList.add('is-leaving');
      const settings={duration:440,easing:'cubic-bezier(.22,.65,.28,1)'};
      const out=previous.animate([{transform:'translateX(0)'},{transform:`translateX(${-direction*100}%)`}],settings);
      const enter=incoming.animate([{transform:`translateX(${direction*100}%)`},{transform:'translateX(0)'}],settings);
      effects=[out,enter];
      out.addEventListener('finish',()=>previous.classList.remove('is-leaving'),{once:true});
    }
    if(movesFocus) incoming.querySelector('a')?.focus({preventScroll:true});
    if(manual) status.textContent='当前推荐 '+incoming.dataset.title;
    schedule();
  }

  controls.addEventListener('click',e=>{
    const dot=e.target.closest('button[data-position]');
    if(!dot) return;
    const next=Number(dot.dataset.position);
    select(next,next<current?-1:1);
  },options);
  controls.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return;
    e.preventDefault();
    const step=e.key==='ArrowLeft'?-1:1;
    select(current+step,step);
  },options);
  viewport.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovering=true;schedule();}},options);
  viewport.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovering=false;schedule();}},options);
  viewport.addEventListener('focusin',schedule,options);
  viewport.addEventListener('focusout',()=>queueMicrotask(schedule),options);
  viewport.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'||!e.isPrimary) return;
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
    schedule();
  },options);
  viewport.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId) return;
    const dx=e.clientX-gesture.x, dy=e.clientY-gesture.y;
    gesture=null;
    if(Math.abs(dx)>=36&&Math.abs(dx)>Math.abs(dy)*1.25){
      const step=dx<0?1:-1;
      suppressUntil=performance.now()+300;
      select(current+step,step);
    } else schedule();
  },options);
  viewport.addEventListener('pointercancel',e=>{
    if(gesture?.id===e.pointerId){gesture=null;schedule();}
  },options);
  viewport.addEventListener('click',e=>{
    if(performance.now()<suppressUntil){e.preventDefault();e.stopPropagation();}
  },{...options,capture:true});
  document.addEventListener('visibilitychange',schedule,options);
  reduced.addEventListener('change',()=>{
    if(reduced.matches) clearMotion();
    schedule();
  },options);

  const observer=new MutationObserver(()=>{
    if(region.isConnected) return;
    clearTimeout(timer);
    clearMotion();
    events.abort();
    observer.disconnect();
  });
  observer.observe(root,{childList:true});
  schedule();
}

