import {esc, icon, image, date, time, money, state, link, initial, roleTag, action, button, signInAtGym,
  section, statusNow, tags} from './common.js';
import {spotlight} from './spotlight.js';

export function mobileCourse(c) {
  const seats=Math.max(0,c.capacity-c.reserved);
  return `<article class="m-course-ticket">
    ${link(image(c.image),'/courses/'+c.id,'m-ticket-photo').replace('<a ','<a aria-label="查看 '+esc(c.title)+'" ')}
    <div class="m-ticket-text"><small>${date(c.starts_at)} · ${time(c.starts_at)}</small>
      <h3>${link(esc(c.title),'/courses/'+c.id,'title-link')}</h3>
      <p>${esc(c.coach)} 教练 · ${esc(c.difficulty)}</p>
      <span class="m-seats">${seats?'余 '+seats+' 位':'已满'}</span></div>
    ${link(icon('right'),'/courses/'+c.id,'m-next').replace('<a ','<a aria-label="查看课程详情" ')}
  </article>`;
}

export function mobileArticle(a,expanded=false) {
  return `<article class="m-article">
    <div class="m-article-text"><div class="m-item-meta">${esc(a.category)} <span>${date(a.created_at)}</span></div>
      <h3>${link(esc(a.title),'/forum/'+a.id,'title-link')}</h3>
      <div class="m-article-by">${esc(a.author)} ${roleTag(a.author_role)} <span>${icon('like')} ${a.likes}</span></div>
      ${expanded&&tags(a.tags).length?`<div class="hashtag">${tags(a.tags).map(t=>`<span># ${esc(t)}</span>`).join('')}</div>`:''}
    </div>
    ${link(image(a.image),'/forum/'+a.id,'m-article-photo').replace('<a ','<a aria-label="阅读 '+esc(a.title)+'" ')}
  </article>`;
}

export function mobileEvent(e) {
  return `<article class="m-event">
    ${link(`<div class="m-event-icon">${icon('events')}</div><div class="m-event-text">
      <div class="m-item-meta">${esc(e.category)} <span>${statusNow(e)}</span></div>
      <h3>${esc(e.title)}</h3><p>${date(e.starts_at)} · ${esc(e.venue)}</p></div>${icon('right')}`,'/events/'+e.id,'m-event-link')}
  </article>`;
}

export function mobilePlans(plans, onBuy) {
  return `<div class="m-plan-store">${plans.map(p=>`<article class="m-plan-store-card">
    <div class="m-plan-store-head">
      <div class="m-plan-store-name">
        <span class="m-plan-store-type">${icon('wallet')}${p.visits?'次卡':'时间卡'}</span>
        <h2>${esc(p.title)}</h2>
      </div>
      <strong class="m-plan-store-price">${money(p.price)}</strong>
    </div>
    <p class="m-plan-store-term">${p.days} 天有效${p.visits?' · '+p.visits+' 次权益':''}</p>
    <p class="m-plan-store-description">${esc(p.description)}</p>
    ${button('办理会员卡 '+icon('right'),'primary m-plan-store-buy',action(()=>onBuy(p)))}
  </article>`).join('')}</div>`;
}

const shortcut=(name,glyph,dest)=>link(`<span>${icon(glyph)}</span>${name}`,dest,'m-shortcut');
function mobileSlide(slide,index) {
  const overview=slide.kind==='overview';
  const schedule=overview?'从课程表查看开放场次':`${date(slide.starts_at)} · ${time(slide.starts_at)}`;
  return `<article class="m-next-class">
    <div class="m-next-content">
      <span class="m-next-kind"><i></i>${slide.kind==='booked'?'下一场已预约课程':overview?'动力馆':esc(slide.feature_caption||'近期推荐')}</span>
      <h2>${esc(overview?'安排一次训练':slide.title)}</h2>
      <p class="m-next-date">${icon(overview?'classes':'clock')}${schedule}</p>
      ${slide.coach?`<p class="m-next-coach">${esc(slide.coach)} 教练</p>`:''}
      ${link(slide.label+' '+icon('right'),slide.href,'m-next-action')}
    </div>
    <div class="m-next-media">${index===0?image(slide.image,'','fetchpriority="high"').replace('loading="lazy"','loading="eager"'):image(slide.image)}</div>
  </article>`;
}

export function mobileHome(data,slides) {
  const g=data.groups;
  const remaining=g.COURSE.filter(c=>c.id!==slides[0].id);
  const day=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'long'}).format(new Date());
  const leftText=state.user.id?esc(state.user.name)+'，准备开练':'今天，练什么？';
  const quick=state.user.role==='MEMBER'?button(`<span>${icon('check')}</span>到店签到`,'m-shortcut',action(signInAtGym))
        :shortcut('会员卡','wallet','/plans');
  const list=(title,items,href,make,label='查看全部')=>items.length?`<section class="m-home-section">
    ${section(title,link(label+' '+icon('right'),href,'m-more'))}
    <div class="m-feed">${items.map(make).join('')}</div></section>`:'';
  return `<div class="shell m-home">
    <section class="m-today" aria-labelledby="m-home-title">
      <p class="m-today-date">${icon('calendar')}${esc(day)}</p>
      <h1 id="m-home-title">${leftText}</h1>
      ${spotlight(slides,mobileSlide,'mobile')}
    </section>
    <nav class="m-shortcuts" aria-label="训练快捷操作">
      ${shortcut('找课程','classes','/courses')}${quick}${shortcut('看赛事','events','/events')}${shortcut('读训练笔记','forum','/forum')}
    </nav>
    ${list('近期场次',remaining,'/courses',mobileCourse,'全部课程')}
    ${data.settings.announcement?`<aside class="m-announcement"><div>${icon('info')}<b>场馆公告</b></div><p>${esc(data.settings.announcement)}</p></aside>`:''}
    ${list('推荐会员卡',g.PLAN,'/plans',p=>`<article class="m-plan-line">
      <div class="m-event-icon">${icon('wallet')}</div><div><h3>${esc(p.title)}</h3><p>${p.days} 天有效${p.visits?' · '+p.visits+' 次权益':''}</p></div>
      <strong>${money(p.price)}</strong>${link(icon('right'),'/plans','m-next').replace('<a ','<a aria-label="查看会员卡" ')}
    </article>`,'全部卡种')}
    ${list('训练笔记',g.ARTICLE,'/forum',a=>mobileArticle(a),'更多文章')}
    ${list('精选竞赛',g.EVENT,'/events',mobileEvent,'全部赛事')}
  </div>`;
}

export function mobileWorkspace({type,name,avatar,role,current,rows,tools,body}) {
  return `<div class="shell workspace m-workspace ${type}">
    <details class="m-workspace-switch">
      <summary><div class="m-workspace-identity">${initial(name,avatar)}
        <div><small>${esc(type==='admin'?'运营工作台':role==='COACH'?'教练工作台':role==='ADMIN'?'管理员账号':'会员工作台')}</small><strong>${esc(current)}</strong></div>
      </div><span class="m-workspace-menu">切换栏目 ${icon('arrow')}</span></summary>
      <nav class="m-workspace-links" aria-label="工作台栏目">${rows.map(([label,path,glyph,on])=>`<a href="#${path}" ${on?'aria-current="page"':''}>${icon(glyph)}${esc(label)}</a>`).join('')}</nav>
      <div class="m-workspace-tools">${tools}</div>
    </details>
    <div class="workspace-body">${body}</div>
  </div>`;
}

