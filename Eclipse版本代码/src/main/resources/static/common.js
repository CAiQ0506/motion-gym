const glyphs = {
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  classes:'<path d="m6.5 6.5 11 11m-13-6 7-7m1 15 7-7M3 8l5-5m8 18 5-5"/>',
  forum:'<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H4l1.5-3A7.5 7.5 0 1 1 20 11.5Z"/><path d="M8 11.5h8"/>',
  events:'<path d="M8 3h8v6a4 4 0 0 1-8 0Zm4 10v5m-4 3h8M8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  right:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  back:'<path d="M20 12H5m6 6-6-6 6-6"/>',
  corner:'<path d="M6 18 18 6M8 6h10v10"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  like:'<path d="M20.8 8.4c0 4-8.8 9.8-8.8 9.8S3.2 12.4 3.2 8.4a4.4 4.4 0 0 1 8.8 0 4.4 4.4 0 0 1 8.8 0Z"/>',
  bookmark:'<path d="M6 4h12v16l-6-4-6 4Z"/>',
  eye:'<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
  wallet:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18m-7 5h3"/>',
  chart:'<path d="M4 4v16h16M8 15l4-4 3 2 5-6"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m10 3-.6 2.1-2 .9-2-.8-2 3 1.5 1.8v2l-1.5 1.8 2 3 2-.8 2 .9.6 2.1h4l.6-2.1 2-.9 2 .8 2-3-1.5-1.8v-2l1.5-1.8-2-3-2 .8-2-.9L14 3Z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  exit:'<path d="M10 4H4v16h6m-1-8h12m-4-4 4 4-4 4"/>',
  flag:'<path d="M5 21V4m0 0c6-4 8 4 14 0v10c-6 4-8-4-14 0"/>',
  download:'<path d="M12 4v11m-4-4 4 4 4-4m-11 6v3h14v-3"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  arrow:'<path d="m8 10 4 4 4-4"/>'
};
export const icon = name => `<svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name] || glyphs.info}</svg>`;
export const esc = v => String(v ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
export const role = v => ({MEMBER:'会员',COACH:'教练',ADMIN:'管理员'}[v] || '访客');
export const statuses = {
 ACTIVE:'有效', FROZEN:'已冻结', EXPIRED:'已到期', USED:'次数用尽',
 BOOKED:'已预约', CANCELLED:'已取消', ATTENDED:'已签到', ABSENT:'缺席', OPEN:'开放', FINISHED:'已结束',
 PUBLISHED:'已发布', PENDING:'待审核', REJECTED:'未通过', DRAFT:'草稿', HIDDEN:'已下架',
 APPROVED:'已通过', ANNOUNCED:'已公示', ACCEPTED:'已处理', DENIED:'已驳回',
 TOPUP:'模拟充值', PURCHASE:'购卡', RENEW:'续卡', ISSUE:'手动开卡', SERVICE:'训练权益'
};
export const tag = v => `<span class="status status-${esc(String(v).toLowerCase())}">${esc(statuses[v] ?? v)}</span>`;
export const roleTag = v => `<span class="role-tag role-${esc(String(v).toLowerCase())}">${esc(role(v))}</span>`;
const priceFmt = new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY',minimumFractionDigits:2,maximumFractionDigits:2});
const dateFmt = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',weekday:'short'});
const timeFmt = new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'});
const longFmt = new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Asia/Shanghai'});
export const clockDate = value => new Date(value && !/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value+'+08:00' : value || NaN);
const dateFormat = (fmt,x) => x && !isNaN(clockDate(x)) ? fmt.format(clockDate(x)) : '—';
export const date = x => dateFormat(dateFmt,x);
export const time = x => dateFormat(timeFmt,x);
export const stamp = x => dateFormat(longFmt,x);
export const localValue = x => x ? new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(clockDate(x)).replace(' ','T') : '';
export const money = x => priceFmt.format(x || 0);
export const tags = x => String(x || '').split(/[,，、]/).map(v=>v.trim()).filter(Boolean);
export const imgPath = x => '/media/' + (['hero','strength','yoga','conditioning','arena','journal'].includes(x)?x:'journal') + '.jpg';
export const image = (x,alt='',extra='') => `<img src="${imgPath(x)}" alt="${esc(alt)}" width="900" height="600" loading="lazy" ${extra}>`;
export const isActive = x => x===true || x===1;
export const initial = (name,avatar='') => `<span class="avatar" aria-hidden="true">${esc([...String(avatar || name || '动')].slice(0,2).join(''))}</span>`;
export const empty = (title='暂无记录', description='', action='') => `<div class="empty"><div class="empty-icon">${icon('info')}</div><h3>${esc(title)}</h3>${description?`<p>${esc(description)}</p>`:''}${action}</div>`;
export const button = (text, cls='primary', marker='') => `<button type="button" class="btn ${cls}" ${marker}>${text}</button>`;
export const link = (text,to,cls='text-link') => `<a href="#${to}" class="${cls}">${text}</a>`;
export function table(headers,rows,label='数据列表') {
  if(!rows.length) return empty();
  if(state.mobile) {
    return `<ul class="m-records" aria-label="${esc(label)}">${rows.map(row=>`<li class="m-record"><dl>
      ${row.map((cell,i)=>`<div class="${i===0?'m-record-anchor':''} ${headers[i]==='操作'?'m-record-actions':''}"><dt>${esc(headers[i])}</dt><dd>${cell ?? '—'}</dd></div>`).join('')}
      </dl></li>`).join('')}</ul>`;
  }
  return `<div class="table-wrap" role="region" aria-label="${esc(label)}" tabindex="0"><table><thead><tr>${headers.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${x ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
export const section = (title,action='',extra='') => `<div class="section-head"><div><h2>${esc(title)}</h2>${extra?`<p>${esc(extra)}</p>`:''}</div>${action}</div>`;
export const statusNow = ev => {
 if(isActive(ev.announced)) return '已公示';
 let now=Date.now();
 if(now < +clockDate(ev.opens_at)) return '即将报名';
 if(now < +clockDate(ev.closes_at)) return '报名中';
 if(now < +clockDate(ev.starts_at)) return '报名已截止';
 if(now <= +clockDate(ev.ends_at)) return '赛事进行中';
 return '赛事已结束';
};
export const classState = c => c.status==='CANCELLED'?'CANCELLED':+clockDate(c.ends_at)<Date.now()?'FINISHED':'OPEN';
export const heading = (name,desc='',code='',actions='') => `<div class="page-head"><div>${code?`<div class="page-code" lang="en">${esc(code)}</div>`:''}<h1>${esc(name)}</h1>${desc?`<p>${esc(desc)}</p>`:''}</div>${actions}</div>`;

export const state = {user:{}, csrf:'',demo:false,route:'',epoch:0,mobile:false};
const handlers = new Map();
let handlerId=0;
export function action(fn) {
  const key=String(++handlerId);
  handlers.set(key,fn);
  return `data-action="${key}"`;
}
export function resetActions() { handlers.clear(); }
export async function clickAction(event) {
  const el=event.target.closest('[data-action]');
  if(!el) return;
  event.preventDefault();
  const fn=handlers.get(el.dataset.action);
  if(!fn || el.disabled) return;
  try { await fn(el,event); } catch(error) { toast(error.message,true); }
}
export async function api(path,body,method=body===undefined?'GET':'POST') {
  const opts={method,credentials:'same-origin',headers:{Accept:'application/json'}};
  if(method!=='GET') opts.headers['X-CSRF-Token']=state.csrf;
  if(body!==undefined) {
    opts.headers['Content-Type']='application/json';
    opts.body=JSON.stringify(body);
  }
  let res;
  try { res=await fetch('/api'+path,opts); }
  catch { throw new Error('暂时无法连接平台，请检查网络后重试'); }
  if(!res.ok) {
    const payload=await res.json().catch(()=>({}));
    const err=new Error(payload.message || '请求未完成，请稍后重试');
    err.status=res.status;
    throw err;
  }
  const text=await res.text();
  return text ? JSON.parse(text) : null;
}
let toastTimer;
export function toast(message,warning=false) {
  const el=document.querySelector('#toast');
  el.textContent=message;
  el.className='toast show'+(warning?' danger':'');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{el.className='toast';},3900);
}
export function go(to) { location.hash=to; }
let refreshFn=()=>{};
export const registerRefresh = fn => {refreshFn=fn;};
export const refresh = () => refreshFn({keep:true});
export const requireLogin = () => {
  if(state.user.id) return true;
  go('/login?next='+encodeURIComponent(location.hash.slice(1)||state.route||'/'));
  return false;
};
export const field = (name,label,options={}) => {
  const {value='',type='text',opts,required=true,extra='',help='',placeholder='',min,max,step,autocomplete='off'}=options;
  const attrs=`name="${esc(name)}" ${required?'required':''} ${extra}`;
  const choices=opts?.map(option=>Array.isArray(option)?option:[option,option]);
  let input;
  if(type==='check') {
    return `<label class="checkbox"><input type="checkbox" name="${esc(name)}" ${isActive(value)?'checked':''}><span>${esc(label)}${help?`<small>${esc(help)}</small>`:''}</span></label>`;
  }
  if(choices) input=`<select ${attrs}>${choices.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
  else if(type==='textarea') input=`<textarea ${attrs} rows="5" maxlength="${max || 18000}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  else input=`<input type="${esc(type)}" ${attrs} value="${esc(value)}" ${min!==undefined?`min="${min}"`:''} ${max!==undefined?(type==='number'?`max="${max}"`:`maxlength="${max}"`):''} ${step!==undefined?`step="${step}"`:''} placeholder="${esc(placeholder)}" autocomplete="${esc(autocomplete)}">`;
  return `<label class="field"><span>${esc(label)}${required?' <span class="required" aria-hidden="true">*</span>':''}</span>${input}${help?`<small>${esc(help)}</small>`:''}</label>`;
};
export function formValue(form) {
  const data=Object.fromEntries(new FormData(form));
  for(const el of form.querySelectorAll('input[type=checkbox]')) data[el.name]=el.checked;
  return data;
}
function dialogBase(title,body) {
  const el=document.querySelector('#dialog');
  if(el.open) el.close();
  el.oncancel=null;
  el.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="icon-button dialog-close" aria-label="关闭">${icon('close')}</button></div>${body}`;
  el.querySelector('.dialog-close').onclick=()=>el.close();
  el.showModal();
  return el;
}
export function showDialog(title,html) {
  return dialogBase(title,`<div class="dialog-body">${html}</div>`);
}
export function modalForm(title,html,callback,{label='保存',confirm=false}={}) {
  const el=dialogBase(title,`<form class="dialog-form"><div class="dialog-body">${html}<p class="form-error" role="alert" hidden></p></div><div class="dialog-foot"><button type="button" class="btn soft dialog-cancel">取消</button><button class="btn ${confirm?'warn':'primary'}" type="submit">${esc(label)}</button></div></form>`);
  const form=el.querySelector('form');
  let changed=false;
  let busy=false;
  form.addEventListener('input',()=>{changed=true;});
  const close=()=>{
    if(!busy && (!changed || window.confirm('有尚未保存的修改，确定关闭？'))) el.close();
  };
  const beforeUnload=e=>{
    if(el.open && (changed || busy)) {e.preventDefault();e.returnValue='';}
  };
  window.addEventListener('beforeunload',beforeUnload);
  el.addEventListener('close',()=>window.removeEventListener('beforeunload',beforeUnload),{once:true});
  el.querySelector('.dialog-cancel').onclick=close;
  el.querySelector('.dialog-close').onclick=close;
  el.oncancel=e=>{e.preventDefault();close();};
  form.onsubmit=async event=>{
    event.preventDefault();
    const submit=event.submitter;
    const errorEl=form.querySelector('.form-error');
    const data=formValue(form);
    busy=true;
    submit.disabled=true;
    el.querySelector('.dialog-cancel').disabled=true;
    el.querySelector('.dialog-close').disabled=true;
    errorEl.hidden=true;
    try {
      await callback(data,form);
      el.close();
    } catch(error) {
      errorEl.textContent=error.message;
      errorEl.hidden=false;
    } finally {
      busy=false;
      submit.disabled=false;
      if(el.open) {
        el.querySelector('.dialog-cancel').disabled=false;
        el.querySelector('.dialog-close').disabled=false;
      }
    }
  };
}
export const confirmAction = (title,text,fn,label='确认') => modalForm(title,`<p class="form-info">${esc(text)}</p>`,fn,{label,confirm:true});
export function signInAtGym() {
  if(!requireLogin()) return;
  if(state.user.role!=='MEMBER') return toast('到店签到适用于会员账号',true);
  modalForm('到店签到','<p class="form-info">通过有效会员卡记录今日到店，次卡会扣除 1 次。</p>',
    async()=>{await api('/me/visit',{});toast('到店签到成功');await refresh();},{label:'确认签到'});
}

