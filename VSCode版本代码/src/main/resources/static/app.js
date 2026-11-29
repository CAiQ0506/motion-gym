import {api, state, esc, icon, initial, role, action, resetActions, clickAction, toast, go, registerRefresh, empty, link} from './common.js';
import {publicPage} from './public.js';
import {accountPage} from './account.js';
import {adminPage} from './admin.js';

const navLinks=[['/','主页','home'],['/courses','课程','classes'],['/forum','论坛','forum'],['/events','竞赛中心','events'],['/me','我的','user']];
const root=document.querySelector('#main');
const skip=document.querySelector('.skip');
skip.addEventListener('click',e=>{e.preventDefault();root.focus();root.scrollIntoView({block:'start'});});
document.addEventListener('click',clickAction);
const logo=`<a class="wordmark" href="#/" aria-label="动力馆主页"><span class="brand-mark" aria-hidden="true"></span><span><b lang="en">MOTION<span>.</span></b><small>动力馆</small></span></a>`;
const siteName='动力馆 MOTION CLUB';
const phoneSize=matchMedia('(max-width: 650px)');
const entryPath=location.pathname.replace(/\/$/,'');
const defaultRoute=entryPath==='/m/cards'?'/plans':'/';
const currentRoute=()=>location.hash.slice(1)||defaultRoute;
const routeSelect=(entryPath==='/m'||entryPath==='/m/cards')?'mobile':
  new URLSearchParams(location.search).get('layout')==='desktop'?'desktop':'auto';
function pickLayout() {
  state.mobile=routeSelect==='mobile'||(routeSelect==='auto'&&phoneSize.matches);
  document.body.dataset.layout=state.mobile?'mobile':'desktop';
  document.querySelector('meta[name="theme-color"]').content=state.mobile?'#f3f5ee':'#fcfdf7';
}
pickLayout();
if(routeSelect==='auto') phoneSize.addEventListener('change',()=>{pickLayout();render();});

function chrome(path) {
  const personal=state.user.role==='ADMIN'?'/admin':'/me';
  const relevant=(dest)=> dest==='/'?path==='/':path===dest||path.startsWith(dest+'/')||(dest==='/me'&&path.startsWith('/admin'));
  const nav=(mobile)=>navLinks.map(([dest,label,glyph])=>{
    const href=dest==='/me'?personal:dest;
    const name=mobile&&dest==='/'?'训练':mobile&&dest==='/events'?'竞赛':
      dest==='/me'&&!mobile?(state.user.role==='ADMIN'?'运营后台':state.user.role==='COACH'?'教练工作台':'个人中心'):label;
    return `<a href="#${href}" ${relevant(dest)?'aria-current="page"':''}>${mobile?icon(glyph):''}<span>${name}</span></a>`;
  }).join('');
  const mobileHeader=`<div class="m-header shell">
    <a href="#/" class="m-brand" aria-label="动力馆训练主页"><span class="brand-mark" aria-hidden="true"></span><span>动力馆<small lang="en">MOTION CLUB</small></span></a>
    ${state.user.id?`<a class="m-user" href="#${personal}" aria-label="打开个人中心">${initial(state.user.name,state.user.avatar)}</a>`:'<a class="m-signin" href="#/login">登录</a>'}
  </div>`;
  document.querySelector('#top').innerHTML=state.mobile?mobileHeader:`<div class="site-header shell">${logo}<nav aria-label="主导航">${nav(false)}</nav><div class="header-account">${state.user.id?
    `<a class="account-chip" href="#${personal}">${initial(state.user.name,state.user.avatar)}<span>${esc(state.user.name)}<small>${role(state.user.role)}</small></span></a>`:
    `<a class="btn primary login-cta" href="#/login"><span>登录</span>${icon('corner')}</a>`}</div></div>`;
  document.querySelector('#bottom').innerHTML=nav(true);
  document.querySelector('#footer').innerHTML=state.mobile?
    '<div class="m-footer shell">动力馆 <span>MOTION CLUB</span></div>':
    `<div class="site-footer shell">${logo}<p>智慧健身房综合服务与运营管理平台</p><nav aria-label="页脚导航"><a href="#/courses">课程</a><a href="#/forum">论坛</a><a href="#/events">竞赛</a></nav></div>`;
}

async function render({keep=false}={}) {
  const ticket=++state.epoch;
  const scroll=window.scrollY;
  const raw=currentRoute();
  const [path,query='']=raw.split('?');
  const parts=path.split('/').filter(Boolean);
  const params=new URLSearchParams(query);
  if(!keep && document.querySelector('#dialog').open) document.querySelector('#dialog').close();
  resetActions();
  chrome(path);
  if(!keep) root.innerHTML='<p class="loading" role="status">正在加载…</p>';
  try {
    const page=parts[0]==='admin' ? await adminPage(parts,params) :
      ['login','register','me'].includes(parts[0]) ? await accountPage(parts,params) : await publicPage(parts,params,keep);
    if(ticket!==state.epoch || !page) return;
    document.title=(page.title?page.title+' · ':'')+siteName+(state.mobile?' · 手机端':'');
    root.innerHTML=page.html;
    root.className=page.className||'';
    if(page.mount) await page.mount(root);
    if(!keep) {
      window.scrollTo(0,0);
      if(state.route) root.focus({preventScroll:true});
    } else window.scrollTo(0,scroll);
    state.route=path;
  } catch(error) {
    if(ticket!==state.epoch) return;
    if(error.status===401 && ['admin','me'].includes(parts[0])) {
      state.user={};
      go('/login?next='+encodeURIComponent(raw));
      return;
    }
    if(error.status===403 && parts[0]==='admin') {
      root.innerHTML=`<div class="shell standalone">${empty('此页面供管理员使用','可返回自己的工作台继续操作。',link('进入个人中心','/me','btn primary'))}</div>`;
      return;
    }
    root.innerHTML=`<div class="shell standalone">${empty(error.status===404?'页面未找到':'暂时无法加载',error.message,link('返回主页','/','btn primary'))}</div>`;
    if(!keep) window.scrollTo(0,0);
  }
}
registerRefresh(render);
window.addEventListener('hashchange',()=>render());
try {
  Object.assign(state,await api('/session'));
  await render();
} catch(error) {
  chrome('/');
  root.innerHTML=`<div class="shell standalone">${empty('连接暂时中断',error.message,`<button class="btn primary" ${action(()=>location.reload())}>重新加载</button>`)}</div>`;
  toast(error.message,true);
}
if('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('/sw.js').catch(()=>{});

