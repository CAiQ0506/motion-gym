import * as C from './common.js';
import {mobileHome,mobileCourse,mobileArticle,mobileEvent,mobilePlans} from './mobile.js';
import {homeSlides,spotlight,mountSpotlight} from './spotlight.js';
const {api,state,esc,icon,date,time,stamp,money,tags,image,tag,roleTag,initial,empty,section,heading,button,link,action,
       refresh,requireLogin,modalForm,confirmAction,field,formValue,go,toast,clockDate,statusNow,isActive,table}=C;
const toClass = id => '/courses/'+id;
const toEvent = id => '/events/'+id;
const toArticle = id => '/forum/'+id;
const navBack = (name,to) => link(icon('back')+name,to,'back-link');
const tagline = x => tags(x).map(t=>`<span># ${esc(t)}</span>`).join('');
const snippet = (x,n=100) => String(x||'').length>n ? String(x).slice(0,n)+'…':x;
const featuredLabel = item => item.feature_caption ? `<small class="feature-caption">${esc(item.feature_caption)}</small>`:'';

function classCard(c) {
  const remaining=Math.max(0,c.capacity-c.reserved);
  return `<article class="class-card">
    <a href="#${toClass(c.id)}" class="class-image" aria-label="查看 ${esc(c.title)} 的场次">
      ${image(c.image)}<span class="photo-label">${esc(c.category)}</span>
    </a>
    <div class="class-body">
      <div class="class-meta">${icon('calendar')}${date(c.starts_at)} · ${time(c.starts_at)}<span>${esc(c.difficulty)}</span></div>
      <h3>${link(esc(c.title),toClass(c.id),'title-link')}</h3>
      <p>${esc(c.coach)} 教练 <span aria-hidden="true">·</span> ${esc(c.venue)}</p>${featuredLabel(c)}
      <div class="class-end"><span class="capacity ${remaining===0?'muted':''}"><i></i>${remaining===0?'名额已满':'剩余 '+remaining+' 个名额'}</span>${link(icon('corner'),toClass(c.id),'circle-link') .replace('<a ','<a aria-label="查看课程详情" ')}</div>
    </div>
  </article>`;
}

function planCard(p,emphasis=false) {
  return `<article class="plan-card ${emphasis?'emphasis':''}" id="plan-${p.id}">
    <div class="plan-head">${icon('wallet')}<span>${p.visits?'按次使用':'时间卡'}</span></div>
    <h3>${esc(p.title)}</h3>
    <p class="price">${money(p.price)}</p>
    <p class="plan-term">${p.days} 天有效${p.visits?' · '+p.visits+' 次权益':''}</p>
    <p>${esc(p.description)}</p>${featuredLabel(p)}
    ${button('办理会员卡 '+icon('right'),emphasis?'dark':'soft',action(()=>buyPlan(p)))}
  </article>`;
}

function buyPlan(p) {
  if(!state.user.id) return requireLogin();
  if(state.user.role!=='MEMBER') return toast('会员账号可以办理会员卡',true);
  modalForm('办理 '+p.title,`<p class="form-info">使用模拟钱包支付 <strong>${money(p.price)}</strong>，支付成功后会员卡立即生效。</p>`,
    async()=>{await api('/me/cards/'+p.id,{renew:false});toast('会员卡办理成功');go('/me/cards');},{label:'确认支付'});
}

function articleRow(a,feature=false) {
  return `<article class="article-row ${feature?'article-feature':''}">
    <a href="#${toArticle(a.id)}" class="article-thumb" aria-label="阅读 ${esc(a.title)}">${image(a.image)}</a>
    <div><div class="item-meta">${esc(a.category)}<span>·</span>${date(a.created_at)}</div>
      <h3>${link(esc(a.title),toArticle(a.id),'title-link')}</h3>
      ${feature?featuredLabel(a):`<p>${esc(snippet(a.body,95))}</p><div class="hashtag">${tagline(a.tags)}</div>`}
      <div class="article-by"><span>${esc(a.author)}</span>${roleTag(a.author_role)}<span>${icon('eye')} ${a.views}</span><span>${icon('like')} ${a.likes}</span>${feature?'':`<span>${icon('forum')} ${a.comments}</span>`}</div>
    </div>
    ${link(icon('corner'),toArticle(a.id),'circle-link article-arrow').replace('<a ','<a aria-label="阅读文章" ')}
  </article>`;
}

function eventLine(ev,compact=false) {
  const open=statusNow(ev);
  return `<article class="event-line ${compact?'compact':''}">
    <time datetime="${esc(ev.starts_at)}"><strong>${esc(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',day:'2-digit'}).format(clockDate(ev.starts_at)))}</strong><span>${esc(new Intl.DateTimeFormat('en',{timeZone:'Asia/Shanghai',month:'short'}).format(clockDate(ev.starts_at)))}</span></time>
    <div class="event-content"><div class="item-meta"><span>${esc(ev.category)}</span><span class="event-state ${open==='报名中'?'open':''}">${open}</span></div>
      <h3>${link(esc(ev.title),toEvent(ev.id),'title-link')}</h3>
      <p>${icon('pin')}${esc(ev.venue)}${compact?'':' · '+date(ev.starts_at)+' '+time(ev.starts_at)}</p>
      ${compact?'':`<div class="hashtag">${tagline(ev.tags)}</div>`}${featuredLabel(ev)}
    </div>${link(icon('corner'),toEvent(ev.id),'circle-link').replace('<a ','<a aria-label="查看赛事详情" ')}
  </article>`;
}

function desktopSlide(slide,index,hours) {
  const overview=slide.kind==='overview';
  const booked=slide.kind==='booked';
  const remaining=overview||booked?null:Math.max(0,slide.capacity-slide.reserved);
  const picture=overview?[1920,1080]:[900,600];
  return `<article class="hero ${overview?'hero-overview':'hero-course'}">
      <img class="hero-photo" src="${C.imgPath(slide.image)}" width="${picture[0]}" height="${picture[1]}" alt="" ${index===0?'fetchpriority="high"':'loading="lazy"'}>
      <div class="hero-content">
        <div class="hero-kicker"><i></i>${overview?'<span lang="en" translate="no">MOTION TRAINING CLUB</span>'
          :esc(booked?'下一场已预约课程':(slide.feature_caption||'推荐课程 · '+slide.category))}</div>
        <h2 class="hero-heading">${overview?'把训练，<br>变成<span>日常。</span>':esc(slide.title)}</h2>
        ${overview?'<p>找一堂适合你的课，和教练一起练，再把收获带回生活。</p>':`<p class="hero-facts">
          <span>${icon('calendar')}${date(slide.starts_at)} · ${time(slide.starts_at)}</span>
          <span>${icon('user')}${esc(slide.coach)} 教练</span>
          <span>${icon(booked?'pin':'classes')}${booked?esc(slide.venue):remaining?'余 '+remaining+' 位':'名额已满'}</span></p>`}
        <div class="hero-actions">${link(slide.label+' '+icon('right'),slide.href,'btn primary')}
          ${overview?link('了解会员卡','/plans','btn glass'):''}</div>
      </div>
      ${hours?`<p class="hero-hours">${icon('clock')}${esc(hours)}</p>`:''}
    </article>`;
}

function home(data,slides) {
  const g=data.groups;
  return `<div class="home shell">
    <h1 class="sr-only">动力馆训练推荐</h1>
    ${spotlight(slides,(slide,index)=>desktopSlide(slide,index,data.settings.hours),'desktop')}
    ${data.settings.announcement?`<div class="announcement">${icon('info')}<b>场馆公告</b><span>${esc(data.settings.announcement)}</span></div>`:''}
    <section class="home-section">
      ${section('近期推荐课程',link('全部课程 '+icon('right'),'/courses','section-link'),'查看教练、时间与余位，预约适合你的训练场次。')}
      ${g.COURSE.length?`<div class="class-grid">${g.COURSE.map(classCard).join('')}</div>`:empty('暂无推荐课程','可以浏览完整课程表。',link('浏览课程','/courses','btn soft'))}
    </section>
    <section class="home-section">
      ${section('会员卡推荐',link('查看卡种 '+icon('right'),'/plans','section-link'))}
      ${g.PLAN.length?`<div class="plan-grid">${g.PLAN.map((p,i)=>planCard(p,i===0)).join('')}</div>`:empty('暂无推荐卡种')}
    </section>
    <div class="home-columns">
      <section>${section('论坛精选',link('健身论坛 '+icon('right'),'/forum','section-link'))}
        ${g.ARTICLE.length?g.ARTICLE.map(a=>articleRow(a,true)).join(''):empty('暂无精选文章')}
      </section>
      <section>${section('竞赛精选',link('竞赛中心 '+icon('right'),'/events','section-link'))}
        <div class="event-stack">${g.EVENT.length?g.EVENT.map(e=>eventLine(e,true)).join(''):empty('暂无精选竞赛')}</div>
      </section>
    </div>
  </div>`;
}

const rootWith = (html,cls='')=>`<div class="shell page ${cls}">${html}</div>`;
function makeFilters(path,params,choices,{label='分类',search='搜索关键词',extra=''}={}) {
  const current=params.get('cat') || '';
  return `<form class="filter-bar" data-filters>
    <div class="filter-search"><label class="sr-only" for="catalog-search">${search}</label>${icon('search')}<input id="catalog-search" type="search" name="q" value="${esc(params.get('q'))}" placeholder="${search}…"><button type="submit" class="btn soft">搜索</button></div>
    <div class="filter-selects"><label><span class="sr-only">${label}</span><select name="cat">${[['','全部'+label],...choices].map(([k,v])=>`<option value="${esc(k)}" ${String(k)===current?'selected':''}>${esc(v)}</option>`).join('')}</select></label>${extra}</div>
  </form>`;
}
const selectFilter = (params,key,label,entries) => `<label><span class="sr-only">${label}</span><select name="${key}">${entries.map(([k,v])=>`<option value="${esc(k)}" ${k===(params.get(key)||'')?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
function mountFilters(root,path) {
  const form=root.querySelector('[data-filters]');
  const update=()=>{
    const p=new URLSearchParams(Object.entries(formValue(form)).filter(([,v])=>v.trim()));
    go(path+(p.size?'?'+p:''));
  };
  form.onsubmit=event=>{event.preventDefault();update();};
  for(const select of form.querySelectorAll('select')) select.onchange=update;
}
function filtered(data,params,keys) {
  const q=(params.get('q')||'').trim().toLocaleLowerCase('zh-CN');
  const cat=params.get('cat');
  return data.filter(x=>(!cat||String(x.category_id)===cat)
      && (!q||keys.some(k=>String(x[k]||'').toLocaleLowerCase('zh-CN').includes(q))));
}
const choices = (tax,domain) => tax.filter(x=>x.domain===domain).map(x=>[x.id,x.name]);
const missing = () => empty('没有符合条件的结果','试试调整关键词或筛选条件。');

export async function publicPage(parts,params,keep) {
  if(parts.length===0) {
    const [data,personal]=await Promise.all([api('/home'),state.user.role==='MEMBER'?api('/me').catch(()=>null):null]);
    const slides=homeSlides(data,personal);
    return {title:'',html:state.mobile?mobileHome(data,slides):home(data,slides),mount:mountSpotlight};
  }
  if(parts.length>2) throw Object.assign(new Error('请通过导航进入相应功能'),{status:404});
  switch(parts[0]) {
    case 'plans': {
      const plans=await api('/plans');
      const list=plans.length
        ? state.mobile?mobilePlans(plans,buyPlan):`<div class="plan-grid">${plans.map((p,i)=>planCard(p,i===0)).join('')}</div>`
        : empty('暂无在售卡种');
      return {title:'会员卡',html:rootWith(heading('会员卡','按训练频率选择卡种，购卡或续卡可使用模拟钱包。',
          state.mobile?'':'MEMBERSHIPS',link('查看我的会员卡','/me/cards','btn soft'))+list)};
    }
    case 'courses': {
      if(parts[1]) return courseDetails(parts[1]);
      const [data,tax]=await Promise.all([api('/courses'),api('/taxonomy')]);
      const list=filtered(data,params,['title','coach','description','venue'])
        .filter(x=>!params.get('level') || x.difficulty===params.get('level'));
      return {title:'课程表',html:rootWith(heading('课程表','按训练方向查找场次，了解授课教练、时间与剩余名额。','TRAINING SCHEDULE')
        +makeFilters('/courses',params,choices(tax,'COURSE'),{search:'搜索课程或教练',extra:selectFilter(params,'level','课程难度',[['','全部难度'],['入门','入门'],['进阶','进阶'],['全级别','全级别']])})
        +`<p class="result-count">共 ${list.length} 个场次</p>`
        +(list.length?(state.mobile?`<div class="m-feed m-list">${list.map(mobileCourse).join('')}</div>`:`<div class="class-grid">${list.map(classCard).join('')}</div>`):missing())),mount:r=>mountFilters(r,'/courses')};
    }
    case 'forum': {
      if(parts[1]) return articleDetails(parts[1],keep);
      const [data,tax]=await Promise.all([api('/articles'),api('/taxonomy')]);
      const label=params.get('tag');
      const list=filtered(data,params,['title','author','body','tags']).filter(a=>!label||tags(a.tags).includes(label));
      if(params.get('sort')==='hot') list.sort((a,b)=>(b.views+3*b.likes+2*b.comments)-(a.views+3*a.likes+2*a.comments));
      return {title:'健身论坛',html:rootWith(heading('健身论坛','读教练训练指南，分享你的练习记录。','TRAINING JOURNAL',link(icon('plus')+' 写文章','/me/content','btn primary'))
        +makeFilters('/forum',params,choices(tax,'ARTICLE'),{search:'搜索文章、作者或标签',extra:
          selectFilter(params,'tag','文章标签',[['','全部标签'],...[...new Set(data.flatMap(a=>tags(a.tags)))].map(v=>[v,v])])
          +selectFilter(params,'sort','排序',[['','最新发布'],['hot','热门文章']])})
        +`<p class="result-count">共 ${list.length} 篇文章</p>`+(list.length?`<div class="${state.mobile?'m-feed m-list':'journal-list'}">${list.map(x=>state.mobile?mobileArticle(x,true):articleRow(x)).join('')}</div>`:missing())),mount:r=>mountFilters(r,'/forum')};
    }
    case 'events': {
      if(parts[1]) return eventDetails(parts[1]);
      const [data,tax]=await Promise.all([api('/events'),api('/taxonomy')]);
      const list=filtered(data,params,['title','venue','tags','description']).filter(ev=>
       (!params.get('status')||statusNow(ev)===params.get('status'))&&(!params.get('tag')||tags(ev.tags).includes(params.get('tag'))))
       .sort((a,b)=>Number(statusNow(b)==='报名中')-Number(statusNow(a)==='报名中')||(+clockDate(a.starts_at))-(+clockDate(b.starts_at)));
      return {title:'竞赛中心',html:rootWith(heading('竞赛中心','浏览馆内赛事、在线报名，查看成绩和获奖公示。','COMPETITION ARENA',link('我的报名','/me/events','btn soft'))
        +makeFilters('/events',params,choices(tax,'EVENT'),{search:'搜索比赛、场地或标签',extra:
          selectFilter(params,'tag','竞赛标签',[['','全部标签'],...[...new Set(data.flatMap(a=>tags(a.tags)))].map(v=>[v,v])])
          +selectFilter(params,'status','赛事状态',[['','全部状态'],['报名中','报名中'],['即将报名','即将报名'],['已公示','已公示']])})
        +`<p class="result-count">共 ${list.length} 场竞赛</p>`+(list.length?`<div class="${state.mobile?'m-feed m-list':'event-stack'}">${list.map(e=>state.mobile?mobileEvent(e):eventLine(e)).join('')}</div>`:missing())),mount:r=>mountFilters(r,'/events')};
    }
    default: throw Object.assign(new Error('请通过导航进入相应功能'),{status:404});
  }
}

async function courseDetails(id) {
  const [c,personal]=await Promise.all([api('/courses/'+id),state.user.role==='MEMBER'?api('/me'):null]);
  const remaining=Math.max(0,c.capacity-c.reserved);
  const mine=personal?.member.bookings.find(b=>b.session_id===c.id&&b.status!=='CANCELLED');
  const eligible=personal?.member.cards.filter(k=>k.status==='ACTIVE'&& +clockDate(k.valid_until)>+clockDate(c.ends_at))||[];
  const open=c.status==='OPEN'&&+clockDate(c.starts_at)>Date.now();
  let cta='';
  if(mine) cta=tag(mine.status)+' '+link('查看预约','/me/bookings','btn soft');
  else if(open&&remaining) {
    if(state.user.id&&state.user.role!=='MEMBER') cta='<p class="muted">会员账号可预约公开场次。</p>';
    else if(personal&&!eligible.length) cta=link('办理会员卡','/plans','btn primary')+'<p class="muted">需要一张有效至下课的会员卡。</p>';
    else cta=button('预约本场 '+icon('right'),'primary',action(()=>{
      if(!requireLogin()) return;
      modalForm('预约 '+c.title,`<p class="form-info">${date(c.starts_at)} ${time(c.starts_at)} · ${esc(c.venue)}</p>`+
        field('cardId','使用会员卡',{opts:eligible.map(k=>[k.id,k.title+(k.visits?' · 余 '+k.remaining+' 次':'')])}),
        async data=>{await api('/courses/'+id+'/book',data);toast('课程预约成功');await refresh();},{label:'确认预约'});
    }));
  } else cta=`<p class="muted">${open?'本场次名额已满。':'本场次已停止预约。'}</p>`;
  return {title:c.title,html:rootWith(navBack('返回课程表','/courses')+`<div class="detail-grid">
    <article class="detail-main"><div class="detail-photo">${image(c.image)}</div>${heading(c.title,'',c.category)}<div class="hashtag"><span>${esc(c.difficulty)}</span><span>${Math.round((+clockDate(c.ends_at)-+clockDate(c.starts_at))/60000)} 分钟</span></div><p class="reading">${esc(c.description)}</p>
      ${section('本场教练')}<div class="coach-box">${initial(c.coach)}<div><h3>${esc(c.coach)} ${roleTag('COACH')}</h3><p>${esc(c.specialty)}${c.bio?' · '+esc(c.bio):''}</p></div></div>
    </article><aside class="booking-panel"><h2>场次预约</h2><ul class="info-list"><li>${icon('calendar')}${stamp(c.starts_at)}–${time(c.ends_at)}</li><li>${icon('pin')}${esc(c.venue)}</li><li>${icon('user')}剩余 ${remaining} / ${c.capacity} 个名额</li></ul><div class="panel-actions">${cta}</div></aside>
  </div>`)};
}

async function articleDetails(id,keep) {
 const {article:a,comments,reactions}=await api('/articles/'+id+'?view='+!keep);
 const l=reactions.some(r=>r.kind==='LIKE'), s=reactions.some(r=>r.kind==='SAVE');
 const react=(kind,enabled)=>action(async el=>{
   if(!requireLogin()) return;
   el.disabled=true;
   try {await api('/articles/'+id+'/reaction',{kind,enabled});await refresh();}
   finally {el.disabled=false;}
 });
 const reporter=action(()=>{
   if(!requireLogin()) return;
   modalForm('举报文章',field('reason','举报理由',{type:'textarea',max:400}),async d=>{
      await api('/articles/'+id+'/report',d);
      toast('举报已提交给管理员');
   },{label:'提交举报'});
 });
 return {title:a.title,html:rootWith(navBack('返回健身论坛','/forum')+`<div class="reading-shell">
   <article class="reading-article">${heading(a.title,'',a.category)}
   <div class="article-author">${initial(a.author,a.avatar)}<b>${esc(a.author)}</b>${roleTag(a.author_role)}<span>${stamp(a.created_at)}</span><span>${icon('eye')}${a.views} 次浏览</span></div>
   <div class="detail-photo">${image(a.image)}</div><div class="reading">${esc(a.body)}</div><div class="hashtag">${tagline(a.tags)}</div>
   <div class="reaction-bar">${button(icon('like')+(l?' 已点赞 ':' 点赞 ')+a.likes,'soft',`aria-pressed="${l}" ${react('LIKE',!l)}`)}
     ${button(icon('bookmark')+(s?' 已收藏 ':' 收藏 ')+a.saves,'soft',`aria-pressed="${s}" ${react('SAVE',!s)}`)}
     ${button(icon('flag')+' 举报','ghost',reporter)}</div>
   </article><section class="comment-section" id="comment-block">${section('评论（'+a.comments+'）')}
     ${state.user.id?`<form id="comment-form">${field('body','发表你的评论',{type:'textarea',max:800,placeholder:'分享训练心得…'})}<p id="comment-error" class="form-error" role="alert" hidden></p><button class="btn primary" type="submit">发表回复</button></form>`:
      `<p class="muted">${link('登录','/login?next='+encodeURIComponent('/forum/'+id))} 后参与评论。</p>`}
     <div class="comments">${comments.length?comments.map(m=>`<article class="comment">${initial(m.author,m.avatar)}<div><header><b>${esc(m.author)}</b>${roleTag(m.author_role)}<time>${stamp(m.created_at)}</time></header><p>${esc(m.body)}</p></div></article>`).join(''):empty('暂无评论')}</div>
   </section></div>`),mount(root){
      const form=root.querySelector('#comment-form');
      if(form) form.onsubmit=async e=>{
        e.preventDefault();
        const sub=e.submitter, err=form.querySelector('#comment-error');
        sub.disabled=true;err.hidden=true;
        try {await api('/articles/'+id+'/comment',formValue(form));toast('回复已发布');await refresh();}
        catch(error){err.textContent=error.message;err.hidden=false;}
        finally{sub.disabled=false;}
      };
   }};
}

async function eventDetails(id) {
 const {event:e,entry,results}=await api('/events/'+id);
 const status=statusNow(e);
 const canJoin=!state.user.id||state.user.role==='MEMBER'||(state.user.role==='COACH'&&isActive(e.coach_allowed));
 const open=status==='报名中'&&e.approved<e.capacity;
 const register=action(()=>{
   if(!requireLogin()) return;
   modalForm('报名 '+e.title,
     field('name','参赛姓名',{value:state.user.name,max:60,autocomplete:'name'})+
     field('phone','联系方式',{value:state.user.phone,type:'tel',max:35,autocomplete:'tel'})+
     field('note','报名说明',{type:'textarea',required:false,max:400}),
     async data=>{await api('/events/'+id+'/enter',data);toast('报名已提交，等待审核');await refresh();},{label:'提交报名'});
 });
 return {title:e.title,html:rootWith(navBack('返回竞赛中心','/events')+`<div class="detail-grid">
    <article class="detail-main"><div class="detail-photo">${image('arena')}</div>${heading(e.title,'',e.category)}<div class="hashtag">${tagline(e.tags)}</div>
    <div class="reading">${esc(e.description)}</div>${e.eligibility?`<h2>参赛条件</h2><p>${esc(e.eligibility)}</p>`:''}
    ${isActive(e.announced)?`<section class="section-pad">${section('成绩与获奖公示')}${table(['名次','选手','成绩（'+e.score_unit+'）','获奖'],results.map(r=>[esc(r.rank),esc(r.name),esc(r.score),esc(r.award||'—')]),'赛事排名')}</section>`:''}
    </article><aside class="booking-panel"><h2>赛事信息</h2><span class="event-state ${status==='报名中'?'open':''}">${status}</span>
    <ul class="info-list"><li>${icon('calendar')}比赛 ${stamp(e.starts_at)}</li><li>${icon('clock')}截止 ${stamp(e.closes_at)}</li><li>${icon('pin')}${esc(e.venue)}</li><li>${icon('user')}已通过 ${e.approved} / ${e.capacity} 人</li></ul>
    <div class="panel-actions">${entry.id?tag(entry.status)+(entry.review_note?`<p>${esc(entry.review_note)}</p>`:'')+' '+link('我的报名','/me/events','btn soft'):
      open&&canJoin?button('在线报名 '+icon('right'),'primary',register):open?'<p class="muted">本场赛事暂未向你的角色开放。</p>':'<p class="muted">本场暂不接受报名。</p>'}</div></aside>
 </div>`)};
}

