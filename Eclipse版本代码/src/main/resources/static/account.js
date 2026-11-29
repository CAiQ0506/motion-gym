import * as C from './common.js';
import {mobileWorkspace} from './mobile.js';
import {profilePage} from './profile.js';
const {api,state,esc,icon,stamp,time,date,clockDate,money,tag,role,roleTag,initial,empty,section,heading,button,link,action,
 refresh,modalForm,confirmAction,showDialog,field,formValue,go,toast,table,classState,isActive}=C;

const gallery=[['journal','训练现场'],['strength','力量训练'],['yoga','瑜伽'],['conditioning','综合体能']];
const taxonomy=(tax,domain)=>tax.filter(x=>x.domain===domain).map(x=>[x.id,x.name]);
const adminStaff = [['MEMBER','会员'],['COACH','教练'],['ADMIN','管理员']];
const homeFor = user=>user.role==='ADMIN'?'/admin':'/me';
const safeNext = (next,user)=>{
 if(!next||!/^\/(courses|forum|events|plans|me|admin)(?:[/?]|$)/.test(next)) return homeFor(user);
 if(next.startsWith('/admin')&&user.role!=='ADMIN') return '/me';
 return next;
};
export const logout = () => confirmAction('退出登录','退出后仍可浏览主页、课程和公开内容。',async()=>{
  const result=await api('/logout',{});state.user={};state.csrf=result.csrf;toast('已退出登录');go('/');
},'退出登录');

function auth(register,params) {
 if(state.user.id) {
   return {title:'账号',html:`<div class="shell standalone">${empty('已登录',state.user.name+' · '+role(state.user.role),link('进入工作台',homeFor(state.user),'btn primary')+' '+button('退出登录','soft',action(logout)))}</div>`};
 }
 const demos=[['member','Member123!','会员'],['coach','Coach123!','教练'],['admin','Admin123!','管理员']];
 const visual=state.mobile?`<div class="m-auth-mark" aria-hidden="true"><span class="brand-mark"></span>${icon('classes')}</div>`:
  '<div class="auth-photo"><img src="/media/conditioning.jpg" width="900" height="600" alt=""><div><span lang="en">MOTION.</span><p>每一次练习，都算数。</p></div></div>';
 return {title:register?'注册会员':'登录',html:`<div class="shell auth-shell">${visual}
   <section class="auth-content">${heading(register?'注册会员':'登录动力馆',register?'创建会员账号，开始预约训练。':'使用你的账号进入对应工作台。')}
      <form id="auth-form">
      ${register?field('name','姓名',{max:60,autocomplete:'name'}):''}
      ${field('username','账号',{max:40,autocomplete:'username',extra:'spellcheck="false"',placeholder:register?'例如 motion_01…':'输入账号…'})}
      ${field('password','密码',{type:'password',max:72,autocomplete:register?'new-password':'current-password',extra:register?'minlength="8"':'',help:register?'至少 8 个字符。':''})}
      ${register?field('phone','联系方式',{type:'tel',max:35,required:false,autocomplete:'tel'}):''}
      <p class="form-error" role="alert" hidden></p><button class="btn primary" type="submit">${register?'创建会员账号':'登录'} ${icon('right')}</button></form>
      <p class="auth-switch">${register?'已有账号？':'第一次来动力馆？'} ${link(register?'返回登录':'注册会员',register?'/login':'/register')}</p>
      ${!register&&state.demo?`<div class="demo-box"><p>课程演示账号</p><div>${demos.map(([id,password,label])=>button(label,'soft',action(()=>{
       const form=document.querySelector('#auth-form');form.elements.username.value=id;form.elements.password.value=password;form.elements.password.focus();
      }))).join('')}</div></div>`:''}
      </section></div>`,mount(root){
        const f=root.querySelector('#auth-form');
        f.onsubmit=async event=>{
          event.preventDefault();event.submitter.disabled=true;
          const errorEl=f.querySelector('.form-error');errorEl.hidden=true;
          try {
            const result=await api(register?'/register':'/login',formValue(f));
            state.csrf=result.csrf; state.user=result.user; toast(register?'会员账号已开通':'已登录');
            go(safeNext(params.get('next'),state.user));
          } catch(error){errorEl.textContent=error.message;errorEl.hidden=false;}
          finally {event.submitter.disabled=false;}
        };
      }};
}

const memberMenus=[['','概览','chart'],['cards','会员卡与钱包','wallet'],['bookings','我的预约','classes'],['history','签到与流水','calendar'],['content','我的论坛','forum'],['events','我的竞赛','events'],['profile','个人资料','user']];
const coachMenus=[['','概览','chart'],['teaching','授课与签到','calendar'],['learners','我的学员','user'],['proposals','课程申请','classes'],['content','我的论坛','forum'],['events','我的竞赛','events'],['profile','教练档案','settings']];
const adminPersonal=[['content','我的论坛','forum'],['profile','个人资料','settings']];
const overviewTitle = user=>user.role==='COACH'?'教练工作台':'会员中心';

export async function accountPage(parts,params) {
  if(parts[0]!=='me') return auth(parts[0]==='register',params);
  const data=await api('/me');
  state.user=data.account;
  const user=data.account, coach=user.role==='COACH', admin=user.role==='ADMIN';
  if(admin&&!parts[1]) {go('/admin');return;}
  const menu=coach?coachMenus:admin?adminPersonal:memberMenus;
  const page=parts[1]||'';
  const active=menu.find(x=>x[0]===page);
  if(!active) throw Object.assign(new Error('当前账号没有该个人栏目'),{status:404});
  let html;
  switch(page) {
    case 'cards': html=cards(data);break;
    case 'bookings': html=bookings(data.member.bookings);break;
    case 'history': html=history(data.member);break;
    case 'content': html=content(data.content,await api('/taxonomy'));break;
    case 'events': html=personalEvents(data.events);break;
    case 'profile': html=profilePage(data);break;
    case 'teaching': html=teaching(data.coach.sessions);break;
    case 'learners': html=learners(data.coach.learners);break;
    case 'proposals': html=proposals(data.coach.applications,await api('/taxonomy'));break;
    default: html=coach?coachOverview(data):memberOverview(data);
  }
  const tools=(admin?link(icon('chart')+' 运营后台','/admin','btn ghost'):'')+button(icon('exit')+' 退出登录','ghost',action(logout));
  if(state.mobile) return {title:page?active[1]:overviewTitle(user),html:mobileWorkspace({
    type:'personal',name:user.name,avatar:user.avatar,role:user.role,current:active[1],tools,body:html,
    rows:menu.map(([id,label,glyph])=>[label,'/me'+(id?'/'+id:''),glyph,id===page])
  })};
  return {title:page?active[1]:overviewTitle(user),html:`<div class="shell workspace personal"><aside class="side">
     <div class="side-profile">${initial(user.name,user.avatar)}<div><b>${esc(user.name)}</b>${roleTag(user.role)}</div></div>
     <nav aria-label="个人工作台">${menu.map(([k,n,g])=>`<a href="#/me${k?'/'+k:''}" ${k===page?'aria-current="page"':''}>${icon(g)}${n}</a>`).join('')}</nav>
     <div class="side-actions">${tools}</div>
     </aside><div class="workspace-body">${html}</div></div>`};
}

const metric = (label,value,detail='') => `<div class="metric"><span>${esc(label)}</span><strong>${esc(value)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</div>`;
function memberOverview(data) {
 const {account:a,member:m}=data;
 const active=m.cards.find(k=>k.status==='ACTIVE');
 const upcoming=m.bookings.filter(b=>b.status==='BOOKED'&&+clockDate(b.ends_at)>Date.now()).reverse().slice(0,3);
 return heading('你好，'+a.name,'查看会员权益和接下来的训练。','MEMBER CENTER',link('预约课程 '+icon('right'),'/courses','btn primary'))+
  `<div class="member-banner"><div><span>我的会员卡</span><h2>${esc(active?.title||'暂无有效会员卡')}</h2><p>${active?'有效至 '+stamp(active.valid_until):'办理会员卡后可预约课程与签到。'}</p></div>${link('管理会员卡 '+icon('corner'),'/me/cards','btn primary')}</div>
    <div class="metrics-grid three">${metric('模拟钱包余额',money(a.balance))}${metric('近期预约',upcoming.length===3?'3+':upcoming.length)}${metric('已签到课程',m.bookings.filter(b=>b.status==='ATTENDED').length)}</div>
    <section class="work-panel">${section('接下来的课程',link('全部预约','/me/bookings','section-link'))}
      ${table(['课程','授课教练','时间','场地'],upcoming.map(b=>[link(esc(b.title),'/courses/'+b.session_id),esc(b.coach),stamp(b.starts_at),esc(b.venue)]))}</section>`;
}

function coachOverview(data) {
  const {account:a,coach:c}=data;
  const upcoming=c.sessions.filter(s=>s.status==='OPEN'&&+clockDate(s.ends_at)>Date.now()).reverse();
  const rating=c.stats.rating?Number(c.stats.rating).toFixed(1)+'/5':'—';
  const rate=c.stats.past_bookings?Math.round(c.stats.past_attendance/c.stats.past_bookings*100)+'%':'—';
  return heading('你好，'+a.name+'教练','查看授课安排、学员与签到情况。','COACH DESK',link('管理签到 '+icon('right'),'/me/teaching','btn primary'))+
    `<div class="metrics-grid">${metric('授课场次',c.sessions.filter(s=>s.status!=='CANCELLED').length)}${metric('服务会员',c.learners.length)}
    ${metric('签到率',rate,'按已结束场次')}${metric('课程评价',rating)}</div>
    <section class="work-panel">${section('近期授课',link('全部授课','/me/teaching','section-link'))}${teachingTable(upcoming.slice(0,6))}</section>`;
}

function cards({account:a,member:m}) {
 const topup=()=>modalForm('模拟钱包充值',field('amount','充值金额（元）',{type:'number',min:1,max:10000,step:0.01,value:200}),
  async data=>{await api('/me/topup',data);toast('模拟充值成功');await refresh();},{label:'确认充值'});
 const renew=k=>modalForm('续费 '+k.title,'<p class="form-info">从当前到期日或今日起续期，按卡种当前价格从模拟钱包扣款。</p>',
  async()=>{await api('/me/cards/'+k.plan_id,{renew:true});toast('会员卡续费成功');await refresh();},{label:'支付并续费'});
 return heading('会员卡与钱包','查看有效期、剩余次数与可用余额。','MEMBERSHIPS',link('浏览在售卡种','/plans','btn soft'))+
  `<div class="member-banner"><div><span>模拟钱包余额</span><h2 class="currency">${money(a.balance)}</h2><p>充值、购买和续费均使用演示账本。</p></div><div class="banner-actions">${button('模拟充值','primary',action(topup))}${button('到店签到','glass',action(C.signInAtGym))}</div></div>
   <section class="work-panel">${section('我的会员卡')}${table(['卡种','状态','到期时间','剩余次数','操作'],m.cards.map(k=>[esc(k.title),tag(k.status),stamp(k.valid_until),k.visits?esc(k.remaining):'不限次',
     isActive(k.plan_active)&&k.status!=='FROZEN'?button('续费','soft small',action(()=>renew(k))):'—']))}</section>`;
}

function bookings(rows) {
 return heading('我的预约','管理预约、查看签到结果与已上课程。','MY BOOKINGS',link('查看课程表','/courses','btn primary'))+
 `<section class="work-panel">${table(['课程','授课教练','开课时间','地点','状态','操作'],rows.map(b=>[
  link(esc(b.title),'/courses/'+b.session_id),esc(b.coach),stamp(b.starts_at),esc(b.venue),tag(b.status),
  b.status==='BOOKED'&&+clockDate(b.starts_at)>Date.now()?button('取消预约','soft small',action(()=>confirmAction('取消预约','此操作会释放你的预约名额。',async()=>{
   await api('/bookings/'+b.id+'/cancel',{});toast('预约已取消');await refresh();
  },'取消预约'))):b.status==='ATTENDED'?button(b.rating?`已评 ${b.rating} 星`:'评价课程','soft small',action(()=>modalForm('评价 '+b.title,field('rating','满意度',{value:b.rating||5,opts:[[5,'5 星 · 很满意'],[4,'4 星 · 满意'],[3,'3 星 · 一般'],[2,'2 星 · 有待改进'],[1,'1 星 · 不满意']]}),async d=>{
    await api('/bookings/'+b.id+'/rating',d);toast('评价已保存');await refresh();
  },{label:'保存评价'}))):'—']), '我的预约记录')}</section>`;
}

export const ledgerTable = rows=>table(['时间','类型','说明','金额'],rows.map(l=>[stamp(l.created_at),tag(l.kind),esc(l.note),`<span class="numeric">${money(l.amount)}</span>`]),'模拟账本');
function history(member) {
 return heading('签到与流水','查看运动到场记录和模拟钱包明细。','TRAINING HISTORY')+
  `<section class="work-panel">${section('到店签到')}${table(['日期','签到时间'],member.visits.map(v=>[esc(v.visit_day),stamp(v.checked_at)]))}</section>
  <section class="work-panel">${section('课程签到')}${table(['课程','授课教练','签到时间'],member.bookings.filter(b=>b.status==='ATTENDED').map(b=>[esc(b.title),esc(b.coach),stamp(b.checked_at)]))}</section>
  <section class="work-panel">${section('充值与消费记录')}${ledgerTable(member.ledger)}</section>`;
}

export function articleEditor(tax,a={}) {
 modalForm(a.id?'编辑文章':'写文章',
  `<div class="form-grid">${field('title','文章标题',{value:a.title,max:140})}${field('categoryId','分类',{value:a.category_id,opts:taxonomy(tax,'ARTICLE')})}</div>
  ${field('tags','标签',{value:a.tags,max:200,required:false,placeholder:'例如 力量,新手…',help:'多个标签用逗号分隔。'})}
  ${field('image','封面主题',{value:a.image||'journal',opts:gallery})}${field('body','文章正文',{value:a.body,type:'textarea'})}
  ${field('draft','保存为草稿',{type:'check',value:a.status==='DRAFT',help:state.user.role==='ADMIN'?'取消勾选后立即公开。':'取消勾选后提交给管理员审核。'})}`,
  async d=>{await api('/articles/'+(a.id||0),d);toast(d.draft?'草稿已保存':state.user.role==='ADMIN'?'文章已发布':'文章已提交审核');await refresh();},{label:'保存文章'});
}
export function deleteArticle(a) {
 confirmAction('删除文章','确定删除《'+a.title+'》？它会从公开论坛与文章列表移除。',async()=>{
  await api('/articles/'+a.id,undefined,'DELETE');toast('文章已删除');await refresh();
 },'删除文章');
}
const actionGroup = (...buttons)=>`<div class="row-actions">${buttons.join('')}</div>`;
function content(data,tax) {
 return heading('我的论坛','维护文章与草稿，查看文章和互动记录。','MY JOURNAL',button(icon('plus')+' 写文章','primary',action(()=>articleEditor(tax))))+
 `<section class="work-panel">${section('我的文章')}${table(['标题','状态','浏览','点赞','评论','收藏','操作'],data.mine.map(a=>[
  a.status==='PUBLISHED'?link(esc(a.title),'/forum/'+a.id):esc(a.title), tag(a.status)+(a.review_note?`<small class="row-note">${esc(a.review_note)}</small>`:''),
  a.views,a.likes,a.comments,a.saves,actionGroup(button('编辑','soft small',action(()=>articleEditor(tax,a))),button('删除','ghost small',action(()=>deleteArticle(a))))
 ]))}</section>
 <section class="work-panel">${section('点赞和收藏')}${table(['文章','我的操作','作者'],data.interactions.map(a=>[link(esc(a.title),'/forum/'+a.id),a.kind==='SAVE'?'已收藏':'已点赞',esc(a.author)]))}</section>
 <section class="work-panel">${section('我的评论')}${table(['文章','回复','时间'],data.comments.map(c=>[link(esc(c.article_title),'/forum/'+c.article_id),esc(c.body),stamp(c.created_at)]))}</section>`;
}

function personalEvents(rows) {
 return heading('我的竞赛','查看审核状态、报名说明以及已公示成绩。','MY COMPETITIONS',link('浏览竞赛','/events','btn primary'))+
 `<section class="work-panel">${table(['竞赛','开始时间','报名状态','审核说明','成绩／获奖'],rows.map(e=>[
  e.event_status==='PUBLISHED'?link(esc(e.title),'/events/'+e.competition_id):esc(e.title),stamp(e.starts_at),tag(e.status),esc(e.review_note||'—'),
  e.score!==undefined?esc(e.score)+' · '+esc(e.award||'—'):'—'
 ]))}</section>`;
}

function teaching(rows) {
 return heading('授课与签到','查看授课时间、场地和正式预约名单。','TEACHING SESSIONS')+
  `<section class="work-panel">${section('我的授课场次')}${teachingTable(rows)}</section>`;
}
function teachingTable(rows) {
 return table(['课程','授课时间','地点','预约 / 名额','签到','状态','操作'],rows.map(c=>[
  esc(c.title),stamp(c.starts_at)+'–'+time(c.ends_at),esc(c.venue),c.reserved+' / '+c.capacity,c.attended,tag(classState(c)),
  button('学员名单','soft small',action(()=>roster(c)))
 ]),'授课场次');
}

export async function roster(session) {
 const data=await api('/courses/'+session.id+'/roster');
 const canMark=session.status==='OPEN'&&Date.now()>=+clockDate(session.starts_at)-1800000&&Date.now()<=+clockDate(session.ends_at)+86400000;
 const ended=Date.now()>=+clockDate(session.ends_at);
 const mark=(b,present)=>confirmAction(present?'确认课程签到':'标记课程缺席',present?'为 '+b.member+' 确认到课，使用次卡时扣除一次。':'为 '+b.member+' 标记缺席。',async()=>{
   await api('/bookings/'+b.id+'/attendance',{present});toast(present?'签到已记录':'已标记缺席');await refresh();
 },present?'确认签到':'标记缺席');
 const cancel=b=>confirmAction('取消会员预约','取消 '+b.member+' 的预约，并释放名额。',async()=>{
   await api('/bookings/'+b.id+'/cancel',{});toast('会员预约已取消');await refresh();
 },'取消预约');
 showDialog('学员名单 · '+session.title,`<p class="form-info">${stamp(session.starts_at)} · ${esc(session.venue)}。签到时段为开课前 30 分钟至下课后 24 小时。</p>`+
  table(['学员','联系方式','状态','评价','操作'],data.map(b=>[esc(b.member),esc(b.phone||'—'),tag(b.status),esc(b.rating||'—'),
    b.status==='BOOKED'?actionGroup(canMark?button('签到','soft small',action(()=>mark(b,true))):'',ended?button('缺席','ghost small',action(()=>mark(b,false))):'',
      state.user.role==='ADMIN'?button('取消','ghost small',action(()=>cancel(b))):'')||'—':'—'
  ]),'课程学员名单'));
}

function learners(rows) {
 return heading('我的学员','根据你负责的授课场次汇总会员预约与到场情况。','MY LEARNERS')+
 `<section class="work-panel">${table(['会员','联系方式','预约次数','到课次数','最近场次'],rows.map(m=>[esc(m.name),esc(m.phone||'—'),m.bookings,m.attendance,stamp(m.latest)]))}</section>`;
}
export function courseEditor(tax,c={}) {
 const coach=state.user.role==='COACH';
 modalForm(c.id?'编辑课程':coach?'提交课程申请':'新建课程',
  `<div class="form-grid">${field('title','课程名称',{value:c.title,max:100})}
  ${field('categoryId','课程分类',{value:c.category_id,opts:taxonomy(tax,'COURSE')})}
  ${field('difficulty','训练难度',{value:c.difficulty,opts:['入门','进阶','全级别']})}
  ${field('duration','时长（分钟）',{value:c.duration||60,type:'number',min:15,max:240})}</div>
  ${field('image','封面主题',{value:c.image||'strength',opts:gallery.slice(1)})}
  ${field('description','课程介绍',{value:c.description,type:'textarea',max:2000})}`,
  async d=>{await api('/course-catalog/'+(c.id||0),d);toast(coach?'课程方案已提交审核':'课程已保存');await refresh();},{label:coach?'提交审核':'保存课程'});
}
function proposals(rows,tax) {
 return heading('课程申请','提交课程方案，由管理员审核后安排教练与场次。','COURSE PROPOSALS',button(icon('plus')+' 申请新课程','primary',action(()=>courseEditor(tax))))+
 `<section class="work-panel">${table(['课程','分类','时长','状态','审核说明','操作'],rows.map(c=>[
  esc(c.title),esc(c.category),c.duration+' 分钟',tag(c.status),esc(c.review_note||'—'),['PENDING','REJECTED'].includes(c.status)?button('编辑','soft small',action(()=>courseEditor(tax,c))):'—'
 ]))}</section>`;
}

