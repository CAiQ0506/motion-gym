import * as C from './common.js';
import {logout,articleEditor,deleteArticle,courseEditor,roster,ledgerTable} from './account.js';
import {mobileWorkspace} from './mobile.js';
const {api,state,esc,icon,stamp,time,clockDate,localValue,money,tag,roleTag,initial,empty,section,heading,button,link,action,
 refresh,modalForm,confirmAction,showDialog,field,go,toast,table,statusNow,classState,isActive}=C;

const menu=[['','运营总览','chart'],['people','用户与教练','user'],['cards','会员卡与财务','wallet'],['courses','课程与排课','classes'],
 ['forum','论坛内容','forum'],['events','竞赛管理','events'],['features','首页运营','home'],['system','设置与日志','settings']];
const kindLabels={PLAN:'卡种推荐',COURSE:'课程推荐',ARTICLE:'论坛精选',EVENT:'竞赛精选'};
const taxonomyLabels={COURSE:'课程',ARTICLE:'文章',EVENT:'赛事'};
const opts=values=>values.map(x=>[x.id,x.title||x.name]);
const taxOpts=(tax,domain)=>opts(tax.filter(t=>t.domain===domain));
const group=(...buttons)=>`<div class="row-actions">${buttons.filter(Boolean).join('')||'—'}</div>`;
const mini=(text,fn,cls='soft')=>button(text,cls+' small',action(fn));
const plus=(text,fn)=>button(icon('plus')+' '+text,'primary',action(fn));
const note=x=>x?`<small class="row-note">${esc(x)}</small>`:'';
const panel=(headingText,html,act='')=>`<section class="work-panel">${headingText?section(headingText,act):''}${html}</section>`;
const adminPath='/api/admin';
const adminApi=(path,data,method)=>api('/admin'+path,data,method);
const endpoint=(section,id=0)=>'/'+section+'/'+id;
async function save(section,id,data,message='已保存') {
 await adminApi(endpoint(section,id),data);toast(message);await refresh();
}
function remove(section,id,title,body) {
 confirmAction(title,body,async()=>{
    await adminApi(endpoint(section,id),undefined,'DELETE');toast('已移除');await refresh();
 },'确认移除');
}
function tabs(section,params,options) {
 const selected=params.get('tab')||options[0][0];
 const found=options.some(([id])=>id===selected)?selected:options[0][0];
 return {tab:found,html:`<nav class="tab-bar" aria-label="当前运营模块">${options.map(([id,label])=>
   `<a href="#/admin/${section}?tab=${id}" ${id===found?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`};
}
const statusFilter=(selected,choices,label)=>field('status',label,{value:selected||'',opts:[['','全部'],...choices],required:false});
const timeField=(name,label,value)=>field(name,label,{type:'datetime-local',value:localValue(value)});
const searchBox=(params,placeholder,more='')=>`<form class="admin-search filter-bar" data-search>
 <div class="filter-search">${icon('search')}<input type="search" name="q" aria-label="搜索当前列表" value="${esc(params.get('q'))}" placeholder="${placeholder}…"><button class="btn soft" type="submit">搜索</button></div>${more}</form>`;
const queried=(rows,params,keys)=>{const q=(params.get('q')||'').trim().toLowerCase();return q?rows.filter(x=>keys.some(k=>String(x[k]||'').toLowerCase().includes(q))):rows;};
function bindSearch(root) {
 const f=root.querySelector('[data-search]');
 if(!f) return;
 const run=()=>{
  const [base,q='']=location.hash.slice(1).split('?');
  const p=new URLSearchParams(q);
  for(const [key,v] of new FormData(f)) v.trim()?p.set(key,v.trim()):p.delete(key);
  go(base+(p.size?'?'+p:''));
 };
 f.onsubmit=e=>{e.preventDefault();run();};
 for(const s of f.querySelectorAll('select')) s.onchange=run;
}

export async function adminPage(parts,params) {
 if(state.user.id&&state.user.role!=='ADMIN') throw Object.assign(new Error('需要管理员权限'),{status:403});
 const slug=parts[1]||'';
 const current=menu.find(x=>x[0]===slug);
 if(!current) throw Object.assign(new Error('运营模块不存在'),{status:404});
 const [data,tax]=await Promise.all([adminApi(slug?'/data/'+slug:''),['courses','forum','events'].includes(slug)?api('/taxonomy'):[]]);
 let body,mount;
 switch(slug) {
  case 'people': body=people(data,params);break;
  case 'cards': body=cards(data,params);break;
  case 'courses': body=courses(data,tax,params);break;
  case 'forum': body=forum(data,tax,params);break;
  case 'events': body=parts[2]?await eventManager(parts[2],tax,params):events(data,tax,params);break;
  case 'features': body=features(data,params);break;
  case 'system': body=system(data,params);break;
  default: body=dashboard(data);mount=root=>charts(root,data);break;
 }
 const tools=link(icon('forum')+' 我的文章','/me/content','btn ghost')+link(icon('user')+' 我的资料','/me/profile','btn ghost')+button(icon('exit')+' 退出登录','ghost',action(logout));
 const onMount=root=>{bindSearch(root);if(mount)mount(root);};
 if(state.mobile) return {title:current[1],html:mobileWorkspace({
   type:'admin',name:state.user.name,avatar:state.user.avatar,role:state.user.role,current:current[1],tools,body,
   rows:menu.map(([id,label,glyph])=>[label,'/admin'+(id?'/'+id:''),glyph,id===slug])
 }),mount:onMount};
 return {title:current[1],html:`<div class="shell workspace admin"><aside class="side">
  <div class="side-profile"><span class="side-logo">${icon('chart')}</span><div><b>运营后台</b><small>MOTION CLUB</small></div></div>
  <nav aria-label="运营后台导航">${menu.map(([id,label,g])=>`<a href="#/admin${id?'/'+id:''}" ${id===slug?'aria-current="page"':''}>${icon(g)}${label}</a>`).join('')}</nav>
  <div class="side-actions">${tools}</div>
  </aside><div class="workspace-body">${body}</div></div>`,mount:onMount};
}

const tile=(label,value,detail,glyph)=>`<div class="metric"><div><span>${esc(label)}</span>${icon(glyph)}</div><strong>${esc(value)}</strong><small>${esc(detail)}</small></div>`;
function dashboard(data) {
 const t=data.totals;
 const task=(label,num,dest)=>`<a class="task-row" href="#${dest}"><span>${label}</span><strong>${num}</strong>${icon('corner')}</a>`;
 return heading('运营总览','查看会员、课程、内容与赛事的最新运营数据。','CLUB OPERATIONS',link('查看公开主页 '+icon('corner'),'/','btn soft'))+
 `<div class="metrics-grid">
  ${tile('会员总数',t.members,'今日新增 '+t.new_members+' 人','user')}${tile('有效会员卡',t.active_cards,'7 日内到期 '+t.expiring_cards+' 张','wallet')}
  ${tile('模拟会员卡收入',money(t.revenue),'今日 '+money(t.today_revenue),'chart')}${tile('今日课程',t.today_sessions,'活跃教练 '+t.coaches+' 人','calendar')}
 </div><div class="dashboard-columns">
  ${panel('近 7 天训练趋势',`<div class="chart-legend"><span><i></i>新预约</span><span><i></i>开课</span><span><i></i>新会员</span></div><div id="trend-chart" class="trend-chart" role="img" aria-label="最近七天新预约、开课和新会员趋势"></div><details class="plain-details"><summary>查看图表数据</summary>${table(['日期','新预约','开课','新会员'],data.trend.map(r=>[esc(r.day),r.bookings,r.sessions,r.members]))}</details>`)}
  ${panel('待处理事项',task('论坛文章',t.pending_articles,'/admin/forum?tab=articles&status=PENDING')+task('课程申请',t.pending_courses,'/admin/courses?tab=catalog&status=PENDING')+
       task('赛事报名',t.pending_entries,'/admin/events?tab=entries&status=PENDING')+task('内容举报',t.pending_reports,'/admin/forum?tab=reports'))}
 </div><div class="dashboard-columns">
  ${panel('即将开课',table(['课程','教练','时间','预约 / 名额'],data.upcoming.map(c=>[esc(c.title),esc(c.coach),stamp(c.starts_at),c.reserved+' / '+c.capacity])),link('排课管理','/admin/courses','section-link'))}
  ${panel('课程预约与签到',table(['课程','预约','签到'],data.popular.map(c=>[esc(c.title),c.total,c.attendance])))}
 </div>`;
}
let chartsLoaded;
function charts(root,data){
 const node=root.querySelector('#trend-chart');
 chartsLoaded ||= new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='/vendor/echarts.min.js';script.onload=resolve;script.onerror=reject;document.head.append(script);
 });
 chartsLoaded.then(()=>{
   if(!node.isConnected) return;
   const chart=window.echarts.init(node,null,{renderer:'canvas'});
   chart.setOption({animation:!matchMedia('(prefers-reduced-motion: reduce)').matches,
     grid:{left:38,right:18,top:12,bottom:28},textStyle:{fontFamily:'Microsoft YaHei, sans-serif',color:'#545b51'},
     color:['#405d1b','#68832f','#6d6961'],
     tooltip:{trigger:'axis'},xAxis:{type:'category',boundaryGap:false,data:data.trend.map(v=>v.day.slice(5)),axisTick:{show:false}},
     yAxis:{type:'value',minInterval:1,splitLine:{lineStyle:{color:'#e7e8e0'}}},
     series:[['bookings','新预约','circle','solid'],['sessions','开课','rect','dashed'],['members','新会员','diamond','dotted']].map(([k,name,symbol,type])=>({
       name,type:'line',symbol,symbolSize:6,lineStyle:{width:2.5,type},data:data.trend.map(v=>v[k])
     }))
   });
   const resize=new ResizeObserver(()=>chart.resize());resize.observe(node);
   const watcher=new MutationObserver(()=>{
      if(!node.isConnected){resize.disconnect();watcher.disconnect();chart.dispose();}
   });watcher.observe(root,{childList:true});
 }).catch(()=>{if(node.isConnected)node.hidden=true;});
}

function people(data,params) {
 const filter=params.get('status');
 const rows=queried(data,params,['username','name','phone']).filter(p=>!filter||filter===p.role);
 const create=()=>modalForm('创建后台账号',
   `<div class="form-grid">${field('role','角色',{opts:[['COACH','教练'],['ADMIN','管理员']]})}
   ${field('username','登录账号',{max:40,autocomplete:'off'})}${field('name','姓名',{max:60})}
   ${field('password','初始密码',{type:'password',max:72,autocomplete:'new-password',extra:'minlength="8"'})}
   ${field('phone','联系方式',{type:'tel',required:false,max:35})}${field('specialty','教练专业方向',{required:false,max:100})}</div>
   ${field('bio','个人介绍／资质说明',{type:'textarea',max:500,required:false})}`,
   d=>save('staff',0,d,'账号已创建'),{label:'创建账号'});
 const edit=p=>modalForm('维护账号资料',`<div class="form-grid">${field('name','姓名',{value:p.name,max:60})}
   ${field('phone','联系方式',{value:p.phone,type:'tel',required:false,max:35})}</div>${field('specialty','专业方向',{value:p.specialty,required:false,max:100})}
   ${field('bio','个人或资质介绍',{value:p.bio,type:'textarea',required:false,max:500})}`,d=>save('people',p.id,{...d,mode:'profile'},'账号资料已更新'));
 const password=p=>modalForm('重置 '+p.name+' 的密码',field('password','新密码',{type:'password',max:72,autocomplete:'new-password',extra:'minlength="8"'}),
   d=>save('people',p.id,{...d,mode:'password'},'密码已重置'),{label:'重置密码'});
 const toggle=p=>confirmAction(isActive(p.active)?'停用账号':'启用账号',
   (isActive(p.active)?'停用 ':'启用 ')+p.name+(isActive(p.active)?' 后，该账号将无法继续登录。':' 后，该账号可正常登录。'),
   ()=>save('people',p.id,{mode:'status'},'账号状态已更新'),isActive(p.active)?'停用':'启用');
 return heading('用户与教练','查询会员、维护教练档案和后台账号。','PEOPLE',plus('创建账号',create))+
   searchBox(params,'搜索姓名、账号或联系方式',statusFilter(filter,[['MEMBER','会员'],['COACH','教练'],['ADMIN','管理员']],'账号角色'))+
   panel('账号列表',table(['姓名 / 账号','角色','联系方式','状态','注册时间','操作'],rows.map(p=>[
    `<strong>${esc(p.name)}</strong>${note(p.username)}`,roleTag(p.role),esc(p.phone||'—'),tag(isActive(p.active)?'ACTIVE':'已停用'),
    stamp(p.created_at),group(mini('详情',()=>person(p.id)),mini('编辑',()=>edit(p)),mini('重置密码',()=>password(p),'ghost'),
         p.id!==state.user.id?mini(isActive(p.active)?'停用':'启用',()=>toggle(p),'ghost'):'')
   ]),'平台账号'));
}

async function person(id) {
 const {account:a,member:m,coach:c,content:data}=await adminApi('/people/'+id);
 showDialog(a.name+' · 账号详情',`<div class="person-modal">${roleTag(a.role)}<p>${esc(a.username)} · ${esc(a.phone||'暂无联系方式')}</p><p>${esc(a.bio||'暂无个人介绍')}</p>
 ${m.cards?section('会员卡')+table(['卡种','状态','到期'],m.cards.map(k=>[esc(k.title),tag(k.status),stamp(k.valid_until)]))
  +section('课程与签到')+table(['课程','教练','状态','日期'],m.bookings.map(b=>[esc(b.title),esc(b.coach),tag(b.status),stamp(b.starts_at)]))
  +section('到店记录')+table(['签到时间'],m.visits.map(v=>[stamp(v.checked_at)]))+section('账户流水')+ledgerTable(m.ledger):''}
 ${c.sessions?section('授课记录')+table(['课程','时间','预约','签到'],c.sessions.map(s=>[esc(s.title),stamp(s.starts_at),s.reserved,s.attended]))
  +section('服务会员')+table(['姓名','预约','到课'],c.learners.map(l=>[esc(l.name),l.bookings,l.attendance])):''}
 ${section('文章记录')}${table(['标题','状态','浏览'],data.mine.map(x=>[esc(x.title),tag(x.status),x.views]))}</div>`);
}

function planEditor(p={}) {
 modalForm(p.id?'编辑卡种':'新建卡种',
  `<div class="form-grid">${field('title','卡种名称',{value:p.title,max:80})}${field('price','价格（元）',{value:p.price,type:'number',min:0.01,max:999999,step:.01})}
   ${field('days','有效天数',{value:p.days||30,type:'number',min:1,max:3650})}${field('visits','可用次数',{value:p.visits??0,type:'number',min:0,max:9999,help:'0 次表示时间卡，次数不限。'})}</div>
   ${field('description','权益说明',{value:p.description,type:'textarea',max:500})}${field('active','上架供会员办理',{type:'check',value:p.active??true})}`,
   d=>save('plans',p.id,d,'卡种已保存'),{label:'保存卡种'});
}
function cards(d,params) {
 const nav=tabs('cards',params,[['plans','卡种管理'],['cards','持卡管理'],['ledger','财务流水']]);
 const available=d.plans.filter(p=>isActive(p.active));
 const issue=()=>modalForm('为会员开办实体权益',
  field('userId','会员',{opts:d.members.map(x=>[x.id,x.name+' · '+x.username])})+field('planId','上架卡种',{opts:opts(available)})+
  '<p class="form-info">手动开卡会追加有效期与次卡次数，并记录操作。该操作不扣模拟钱包余额。</p>',
  data=>save('issue',0,data,'已为会员办理卡片'),{label:'确认开卡'});
 let content;
 if(nav.tab==='plans') content=panel('卡种列表',table(['卡种','价格','有效期','权益次数','销售状态','操作'],d.plans.map(p=>[
  esc(p.title),money(p.price),p.days+' 天',p.visits||'不限次',tag(isActive(p.active)?'已上架':'HIDDEN'),
  mini('编辑',()=>planEditor(p))
 ])));
 if(nav.tab==='cards') content=searchBox(params,'搜索会员或卡种')+panel('持卡记录',table(['会员','卡种','状态','开卡时间','到期时间','剩余','操作'],
  queried(d.cards,params,['member','title']).map(k=>{
  const effective=k.status==='FROZEN'?k.status:+clockDate(k.valid_until)<=Date.now()?'EXPIRED':k.visits&&!k.remaining?'USED':'ACTIVE';
  return [esc(k.member),esc(k.title),tag(effective),stamp(k.opened_at),stamp(k.valid_until),k.visits?k.remaining:'不限次',
   mini(k.status==='FROZEN'?'解冻':'冻结',()=>confirmAction('调整持卡状态','更改 '+k.member+' 的 '+k.title+' 使用状态。',
      ()=>save('cards',k.id,{},'持卡状态已更新'),k.status==='FROZEN'?'解除冻结':'冻结会员卡'),'ghost')];
 })));
 if(nav.tab==='ledger') {
   const types=['TOPUP','PURCHASE','RENEW','ISSUE','SERVICE'].map(s=>[s,C.statuses[s]]);
   const type=params.get('status');
   content=searchBox(params,'搜索会员或记录说明',statusFilter(type,types,'交易类型'))+
   panel('模拟账本',table(['时间','会员','交易','说明','金额'],queried(d.ledger,params,['member','note'])
    .filter(x=>!type||x.kind===type).map(x=>[stamp(x.created_at),esc(x.member),tag(x.kind),esc(x.note),money(x.amount)])));
 }
 return heading('会员卡与财务','维护卡种、处理会员卡并查看模拟交易。','MEMBERSHIP & FINANCE',
  nav.tab==='plans'?plus('新建卡种',()=>planEditor()):nav.tab==='cards'&&available.length&&d.members.length?plus('手动开卡',issue):'')+nav.html+content;
}

function reviewItem(sectionId,id,title,options,description='') {
 modalForm(title,(description?`<p class="form-info">${esc(description)}</p>`:'')+
  field('status','处理结果',{opts:options})+field('note','处理说明',{type:'textarea',max:250,required:false}),
  data=>save(sectionId,id,data,'处理结果已保存'),{label:'保存处理结果'});
}
function courses(d,tax,params) {
 const nav=tabs('courses',params,[['sessions','授课场次'],['catalog','课程资料与审核']]);
 const active=d.courses.filter(c=>c.status==='PUBLISHED');
 const schedule=(c={})=>modalForm(c.id?'编辑授课场次':'新增授课场次',
  `<div class="form-grid">${field('courseId','课程',{value:c.course_id,opts:opts(active)})}
  ${field('coachId','授课教练',{value:c.coach_id,opts:opts(d.coaches)})}${timeField('startsAt','开始时间（北京时间）',c.starts_at)}
  ${field('venue','教室或训练区',{value:c.venue,max:100})}${field('capacity','预约名额',{value:c.capacity||12,type:'number',min:1,max:300})}</div>
  <p class="form-info">结束时间按课程时长自动计算。</p>`,d=>save('schedule',c.id,d,'授课场次已保存'),{label:'保存排课'});
 const cancel=c=>confirmAction('取消授课场次','取消 '+c.title+' 后，本场未完成预约将一并解除。',()=>save('cancel-session',c.id,{},'授课场次已取消'),'取消场次');
 const selected=params.get('status');
 const catalog=searchBox(params,'搜索课程、分类或提交人',statusFilter(selected,[['PENDING','待审核'],['PUBLISHED','已发布'],['REJECTED','未通过'],['HIDDEN','已下架']],'课程状态'))+
 panel('课程资料',table(['课程','分类','提交人','难度／时长','状态','操作'],queried(d.courses,params,['title','category','proposer']).filter(c=>!selected||c.status===selected).map(c=>[
  esc(c.title),esc(c.category),esc(c.proposer||'—'),esc(c.difficulty)+' · '+c.duration+' 分钟',tag(c.status)+note(c.review_note),
  group(mini('编辑',()=>courseEditor(tax,c)),mini('审核 / 状态',()=>reviewItem('course-review',c.id,c.title,[['PUBLISHED','通过并发布'],['REJECTED','审核不通过'],['HIDDEN','下架']])) )
 ])));
 const sessions=searchBox(params,'搜索课程、教练或场地')+panel('排课列表',table(['课程','教练','时间','场地','预约 / 名额','签到','状态','操作'],
  queried(d.sessions,params,['title','coach','venue']).map(c=>[esc(c.title),esc(c.coach),stamp(c.starts_at)+'–'+time(c.ends_at),esc(c.venue),c.reserved+' / '+c.capacity,c.attended,
   tag(classState(c)),group(mini('预约名单',()=>roster(c)),c.status==='OPEN'&&+clockDate(c.starts_at)>Date.now()?mini('编辑',()=>schedule(c)):'',
   c.status==='OPEN'&&+clockDate(c.starts_at)>Date.now()?mini('取消',()=>cancel(c),'ghost'):'')
 ])));
 return heading('课程与排课','管理课程方案，为来自会员的预约分配授课教练与场地。','COURSES & COACHING',
   nav.tab==='catalog'?plus('新建课程',()=>courseEditor(tax)):active.length&&d.coaches.length?plus('新增排课',()=>schedule()):'')+nav.html+(nav.tab==='catalog'?catalog:sessions);
}

function forum(d,tax,params) {
 const nav=tabs('forum',params,[['articles','文章与审核'],['comments','评论管理'],['reports','内容举报']]);
 const selected=params.get('status');
 let content;
 if(nav.tab==='articles') {
   content=searchBox(params,'搜索文章、作者或标签',statusFilter(selected,Object.entries(C.statuses).filter(([x])=>['PENDING','PUBLISHED','REJECTED','DRAFT','HIDDEN'].includes(x)),'文章状态'))+
   panel('文章列表',table(['标题','作者','分类','状态','浏览 / 赞 / 评 / 藏','操作'],
    queried(d.articles,params,['title','author','tags']).filter(a=>!selected||a.status===selected).map(a=>[
    a.status==='PUBLISHED'?link(esc(a.title),'/forum/'+a.id):esc(a.title),esc(a.author)+' '+roleTag(a.author_role),esc(a.category),tag(a.status)+note(a.review_note),
    [a.views,a.likes,a.comments,a.saves].join(' / '),group(mini('详情',()=>showDialog(a.title,`<p class="reading">${esc(a.body)}</p>`)),
     mini('编辑',()=>articleEditor(tax,a)),mini('审核',()=>reviewItem('article-review',a.id,a.title,[['PUBLISHED','通过并发布'],['REJECTED','审核不通过'],['HIDDEN','下架文章']])),
     mini('删除',()=>deleteArticle(a),'ghost'))
   ])));
 } else if(nav.tab==='comments') {
   content=searchBox(params,'搜索评论、作者或文章')+panel('公开评论',table(['文章','评论者','内容','时间','操作'],queried(d.comments,params,['article_title','author','body']).map(x=>[
    esc(x.article_title),esc(x.author)+' '+roleTag(x.author_role),esc(x.body),stamp(x.created_at),
    mini('移除',()=>confirmAction('移除评论','这条评论将从文章下方隐藏。',()=>save('comments',x.id,{},'评论已移除'),'移除评论'),'ghost')
   ])));
 } else {
   content=panel('文章举报',table(['文章','举报人','理由','状态','处理'],d.reports.map(x=>[
    esc(x.title),esc(x.reporter),esc(x.reason),tag(x.status==='REJECTED'?'DENIED':x.status),x.status==='PENDING'?group(
    mini('下架文章',()=>confirmAction('确认举报并下架',x.title+' 将对访客隐藏。',()=>save('reports',x.id,{accepted:true},'举报已处理'),'确认下架')),
    mini('驳回',()=>confirmAction('驳回举报','确认驳回对《'+x.title+'》的举报？',()=>save('reports',x.id,{accepted:false},'举报已处理'),'驳回举报'),'ghost')):'—'
   ])));
 }
 return heading('论坛内容','处理投稿、维护分类标签及公开内容。','COMMUNITY MODERATION',nav.tab==='articles'?plus('发布文章',()=>articleEditor(tax)):'')+nav.html+content;
}

function eventEditor(tax,e={}) {
 modalForm(e.id?'编辑竞赛':'新建竞赛',
  `<div class="form-grid">${field('title','竞赛名称',{value:e.title,max:100})}${field('categoryId','竞赛分类',{value:e.category_id,opts:taxOpts(tax,'EVENT')})}
  ${field('venue','比赛地点',{value:e.venue,max:100})}${field('capacity','参赛名额',{value:e.capacity||20,type:'number',min:1,max:5000})}
  ${timeField('opensAt','开放报名',e.opens_at)}${timeField('closesAt','截止报名',e.closes_at)}
  ${timeField('startsAt','比赛开始',e.starts_at)}${timeField('endsAt','比赛结束',e.ends_at)}
  ${field('direction','排名顺序',{value:e.direction,opts:[['HIGH','成绩高者优先'],['LOW','成绩低者优先']]})}
  ${field('scoreUnit','成绩单位',{value:e.score_unit,max:30,placeholder:'例如 kg、秒、分…'})}${field('status','发布状态',{value:e.status||'DRAFT',opts:[['DRAFT','保存草稿'],['PUBLISHED','公开发布'],['HIDDEN','隐藏']]})}
  ${field('tags','标签（逗号分隔）',{value:e.tags,max:200,required:false})}</div>
  ${field('eligibility','参赛条件',{value:e.eligibility,max:300,required:false})}${field('description','介绍与竞赛规则',{value:e.description,type:'textarea',max:10000})}
  ${field('coachAllowed','允许教练报名',{type:'check',value:e.coach_allowed})}`,d=>save('events',e.id,d,'竞赛已保存'),{label:'保存竞赛'});
}
const reviewEntry=e=>reviewItem('entry-review',e.id,'审核 '+e.name+' 的报名',[['APPROVED','通过报名'],['REJECTED','驳回申请']],e.note||'申请人未填写备注。');
function eventRows(entries,byEvent=false,after=false) {
 const score=x=>modalForm('录入 '+x.name+' 的成绩',
  field('score','比赛成绩',{value:x.score,type:'number',min:0,max:999999999,step:.001,required:false,help:'填写成绩或勾选清除已有成绩。'})+
  field('award','获奖称号',{value:x.award,max:80,required:false})+
  field('clear','清除成绩和获奖信息',{type:'check'}),d=>save('score',x.id,d,'成绩记录已保存'),{label:'保存成绩'});
 return table([...(byEvent?[]:['赛事']),'参赛者','联系方式','报名说明','审核状态',...(byEvent?['成绩','获奖']:[]),'操作'],entries.map(e=>[
  ...(byEvent?[]:[link(esc(e.title),'/admin/events/'+e.competition_id)]),esc(e.name),esc(e.phone),esc(e.note||'—'),tag(e.status)+note(e.review_note),
  ...(byEvent?[esc(e.score??'—'),esc(e.award||'—')]:[]),
  group(e.status==='PENDING'&&!isActive(e.announced)?mini('审核',()=>reviewEntry(e)):'',
   byEvent&&after&&e.status==='APPROVED'&&!isActive(e.announced)?mini(e.score===undefined?'录入成绩':'修改成绩',()=>score(e)):'')
 ]));
}
function events(d,tax,params) {
 const nav=tabs('events',params,[['events','赛事列表'],['entries','报名审核']]);
 const selected=params.get('status');
 const statuses=[['PENDING','待审核'],['APPROVED','已通过'],['REJECTED','驳回']];
 const body=nav.tab==='entries'?searchBox(params,'搜索姓名或赛事',statusFilter(selected,statuses,'审核状态'))+
  panel('报名申请',eventRows(queried(d.entries,params,['title','name','phone']).filter(e=>!selected||e.status===selected))):
  searchBox(params,'搜索竞赛、分类或标签')+panel('赛事',table(['赛事','分类','报名截止','通过 / 名额','状态','操作'],
  queried(d.events,params,['title','category','tags']).map(x=>[
  link(esc(x.title),'/admin/events/'+x.id),esc(x.category),stamp(x.closes_at),x.approved+' / '+x.capacity,
  tag(x.status==='PUBLISHED'?statusNow(x):x.status),group(link('管理赛事','/admin/events/'+x.id,'btn soft small'),!isActive(x.announced)?mini('编辑',()=>eventEditor(tax,x),'ghost'):'')
 ])));
 return heading('竞赛管理','从赛事发布、报名审核到成绩录入及获奖公示。','COMPETITION OPERATIONS',plus('新建竞赛',()=>eventEditor(tax)))+nav.html+body;
}
async function eventManager(id,tax,params) {
 const {event:e,entries,results}=await adminApi('/events/'+id);
 const after=+clockDate(e.ends_at)<=Date.now();
 const published=isActive(e.announced);
 const toggle=()=>confirmAction(published?'撤回成绩公示':'发布获奖公示',published?'公开页面将隐藏成绩与获奖信息。':'公开页面将展示正式参赛者的姓名、成绩、名次和奖项。',
  ()=>save('announce',e.id,{publish:!published},published?'已撤回公示':'获奖名单已公示'),published?'撤回公示':'确认公示');
 const selected=params.get('status');
 const overview=`<div class="admin-info"><div>${tag(e.status)} ${tag(statusNow(e))}<p>${esc(e.venue)} · ${stamp(e.starts_at)}</p><p>报名时间 ${stamp(e.opens_at)} 至 ${stamp(e.closes_at)}</p></div><div class="row-actions">
  ${!published?mini('编辑赛事',()=>eventEditor(tax,e)):''}${after&&(published||results.length)?mini(published?'撤回公示':'发布公示',toggle):''}
  ${e.status==='PUBLISHED'?link('公开详情','/events/'+e.id,'btn soft small'):''}</div></div>`;
 return link(icon('back')+' 返回竞赛管理','/admin/events','back-link')+heading(e.title,'管理申请、结果和获奖公示。','EVENT MANAGEMENT',
  `<a class="btn primary" href="${adminPath}/events/${e.id}/export" download>${icon('download')} 导出正式名单</a>`)+overview+
  searchBox(params,'搜索参赛姓名或联系方式',statusFilter(selected,[['PENDING','待审核'],['APPROVED','已通过'],['REJECTED','驳回']],'报名状态'))+
  panel('报名与成绩',eventRows(queried(entries,params,['name','phone','note']).filter(e=>!selected||e.status===selected),true,after))+
  panel(published?'已公示排名':'排名预览',table(['名次','参赛者','成绩（'+e.score_unit+'）','奖项'],
   results.map(x=>[x.rank,esc(x.name),esc(x.score),esc(x.award||'—')])));
}

function features(d,params) {
 const selected=params.get('status');
 const edit=(item={})=>{
   const kinds=Object.entries(kindLabels);
   const groupId=item.kind||selected||'PLAN';
   modalForm(item.id?'调整推荐':'新增推荐',
    field('kind','推荐位置',{value:groupId,opts:kinds})+
    field('targetId','展示内容',{value:item.target_id,opts:opts(d[groupId])})+
    `<div class="form-grid">${field('position','排序值',{value:item.position??10,type:'number',min:0,max:9999,help:'数值越小，越靠前。'})}
    ${field('caption','自定义推荐文案',{value:item.caption,max:120,required:false})}
    ${field('startsAt','展示开始时间',{value:localValue(item.starts_at),type:'datetime-local',required:false})}
    ${field('endsAt','展示结束时间',{value:localValue(item.ends_at),type:'datetime-local',required:false})}</div>
    ${field('enabled','启用推荐',{type:'check',value:item.enabled??true})}`,data=>save('features',item.id,data,'推荐已保存'));
   const form=document.querySelector('#dialog form');
   const change=()=>{
     const select=form.elements.targetId;
     const kind=form.elements.kind.value;
     const rows=opts(d[kind]);
     if(item.id&&item.kind===kind&&!rows.some(([i])=>i===item.target_id)) rows.unshift([item.target_id,(item.title||'原推荐内容')+'（当前不可公开）']);
     select.replaceChildren(...rows.map(([id,label])=>new Option(label,id)));
     if(item.id&&kind===item.kind) select.value=item.target_id;
   };
   form.elements.kind.onchange=change;change();
 };
 const rows=queried(d.items,params,['title','caption']).filter(x=>!selected||selected===x.kind);
 return heading('首页运营','维护四个推荐区域的内容、顺序、文案和展示周期。','FRONT PAGE CURATION',plus('新增推荐',()=>edit()))+
  searchBox(params,'搜索推荐内容',statusFilter(selected,Object.entries(kindLabels),'推荐位置'))+
  panel('推荐项目',table(['推荐区域','内容','顺序','展示窗口','状态','操作'],rows.map(x=>[
   esc(kindLabels[x.kind]),esc(x.title||'内容已删除')+note(x.caption),x.position,(x.starts_at?stamp(x.starts_at):'随时')+' ～ '+(x.ends_at?stamp(x.ends_at):'长期'),
   tag(isActive(x.enabled)?'已启用':'未启用'),group(mini('编辑',()=>edit(x)),mini('移除',()=>remove('features',x.id,'移除推荐','公开首页不再推荐该条内容。'),'ghost'))
  ])));
}

function system(d,params) {
 const nav=tabs('system',params,[['settings','平台信息'],['taxonomy','分类管理'],['logs','操作日志']]);
 const edit=()=>modalForm('编辑平台信息',
   field('announcement','首页公告',{value:d.settings.announcement||'',type:'textarea',max:350,required:false})+
   field('hours','营业时间',{value:d.settings.hours||'',max:100,required:false})+
   field('address','场馆地址',{value:d.settings.address||'',max:150,required:false}),
   x=>save('settings',0,x,'平台信息已更新'));
 const editTax=(x={})=>modalForm(x.id?'编辑分类':'新增分类',
   field('domain','归属模块',{value:x.domain,opts:x.id?[[x.domain,taxonomyLabels[x.domain]]]:Object.entries(taxonomyLabels)})+
   field('name','分类名称',{value:x.name,max:60}),
   d=>save('taxonomy',x.id,d,'分类已保存'));
 const settings=panel('场馆与公告',`<dl class="config-list"><dt>首页公告</dt><dd>${esc(d.settings.announcement||'—')}</dd>
  <dt>营业时间</dt><dd>${esc(d.settings.hours||'—')}</dd><dt>地址</dt><dd>${esc(d.settings.address||'—')}</dd></dl>`,mini('编辑平台信息',edit));
 const taxonomy=panel('业务分类',table(['模块','分类名称','操作'],d.taxonomy.map(x=>[
   esc(taxonomyLabels[x.domain]),esc(x.name),group(mini('编辑',()=>editTax(x)),mini('删除',()=>remove('taxonomy',x.id,'删除分类','删除 '+x.name+'？有业务记录关联的分类会被保留。'),'ghost'))
 ])),mini('新增分类',()=>editTax()));
 const logs=searchBox(params,'搜索操作人、行为或详情')+panel('管理员操作',table(['操作时间','管理员','行为','说明'],queried(d.logs,params,['actor','action','detail']).map(l=>[stamp(l.created_at),esc(l.actor),esc(l.action),esc(l.detail)])));
 return heading('设置与日志','管理公告、业务分类和管理员操作记录。','SYSTEM SETTINGS')+nav.html+({settings,taxonomy,logs}[nav.tab]);
}

