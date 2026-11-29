import {api,state,field,esc,initial,roleTag,section,heading,button,action,icon,link,modalForm,toast,refresh,clockDate,stamp} from './common.js';

const goals=['增肌','减脂','提升体能','柔韧与恢复','养成训练习惯','专项备赛'];
const levels=['刚开始','入门','有基础','进阶'];
const times=['工作日上午','工作日下午','工作日晚间','周末','灵活安排'];
const dateOnly=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'});
const knownDate=value=>value&&!isNaN(clockDate(value))?dateOnly.format(clockDate(value)):'—';
const choice=(options,value)=>({value,opts:[['','未选择'],...options],required:false});
const valueOrEmpty=value=>value===undefined||value===null||value===''?'未填写':value;

function fields(rows) {
  return `<dl class="profile-fields">${rows.map(([label,value,wide])=>`<div${wide?' class="profile-field-wide"':''}><dt>${esc(label)}</dt>
    <dd${valueOrEmpty(value)==='未填写'?' class="profile-unset"':''}>${esc(valueOrEmpty(value))}</dd></div>`).join('')}</dl>`;
}

const dataPanel=(title,rows)=>`<section class="work-panel profile-data">${section(title)}${fields(rows)}</section>`;
const detailLink=(label,value,dest,glyph,note='')=>`<a class="profile-stat" href="#${dest}">
  <span class="profile-stat-label">${icon(glyph)}${esc(label)}</span>
  <strong>${esc(value)}</strong>${note?`<small>${esc(note)}</small>`:''}
  <span class="profile-stat-arrow">${icon('corner')}</span>
</a>`;

function memberRecords(member,events) {
  const card=member.cards.find(c=>c.status==='ACTIVE');
  const booked=member.bookings.filter(b=>b.status==='BOOKED'&&+clockDate(b.ends_at)>Date.now()).length;
  const attended=member.bookings.filter(b=>b.status==='ATTENDED');
  const recent=[...attended].sort((a,b)=>+clockDate(b.checked_at)-+clockDate(a.checked_at))[0];
  return `<section class="work-panel profile-records">${section('训练记录概览')}
    <div class="profile-stat-grid">
      ${detailLink('有效会员卡',card?.title||'暂无有效卡','/me/cards','wallet',card?'到期 '+knownDate(card.valid_until):'查看会员权益')}
      ${detailLink('待上课程',booked+' 节','/me/bookings','calendar')}
      ${detailLink('已签到课程',attended.length+' 节','/me/history','classes')}
      ${detailLink('到店签到',member.visits.length+' 次','/me/history','check')}
      ${detailLink('竞赛报名',events.length+' 项','/me/events','events')}
    </div>
    ${recent?`<div class="profile-recent"><span>最近课程签到</span><strong>${esc(recent.title)}</strong><span>${stamp(recent.checked_at)}</span></div>`:''}
  </section>`;
}

function coachRecords(coach) {
  const sessions=coach.sessions.filter(s=>s.status!=='CANCELLED');
  const rating=coach.stats.rating;
  return `<section class="work-panel profile-records">${section('执教记录概览')}
    <div class="profile-stat-grid">
      ${detailLink('授课场次',sessions.length+' 节','/me/teaching','calendar')}
      ${detailLink('服务学员',coach.learners.length+' 人','/me/learners','user')}
      ${detailLink('平均课程评分',rating?Number(rating).toFixed(1)+' / 5':'暂无评分','/me/teaching','chart')}
    </div>
  </section>`;
}

function adminRecords(content) {
  const published=content.mine.filter(a=>a.status==='PUBLISHED').length;
  return `<section class="work-panel profile-records">${section('工作入口')}
    <div class="profile-stat-grid">
      ${detailLink('场馆管理','运营后台','/admin','chart')}
      ${detailLink('已发布文章',published+' 篇','/me/content','forum')}
    </div>
  </section>`;
}

function roleForm(role,u,d) {
  if(role==='MEMBER') return `<fieldset class="profile-edit-group"><legend>训练偏好</legend>
    <div class="form-grid">
      ${field('trainingGoal','训练目标',choice(goals,d.training_goal))}
      ${field('trainingLevel','训练经验',choice(levels,d.training_level))}
      ${field('trainingFocus','偏好训练',{value:d.training_focus,max:120,required:false,placeholder:'例如：力量训练、瑜伽'})}
      ${field('preferredTime','常用训练时段',choice(times,d.preferred_time))}
      ${field('weeklySessions','每周计划',choice(Array.from({length:7},(_,i)=>[i+1,(i+1)+' 次 / 周']),d.weekly_sessions))}
    </div></fieldset>`;
  if(role==='COACH') return `<fieldset class="profile-edit-group"><legend>执教资料</legend>
    <div class="form-grid">
      ${field('specialty','专业方向',{value:u.specialty,max:100,required:false})}
      ${field('trainingFocus','擅长课程',{value:d.training_focus,max:120,required:false})}
      ${field('preferredTime','常用授课时段',choice(times,d.preferred_time))}
      ${field('coachingYears','从业年限（年）',{value:d.coaching_years,type:'number',min:0,max:60,step:1,required:false})}
    </div>
    ${field('credentials','专业资质',{value:d.credentials,max:180,required:false})}
    </fieldset>`;
  return `<fieldset class="profile-edit-group"><legend>工作信息</legend><div class="form-grid">
    ${field('department','所属团队',{value:d.department,max:80,required:false})}
    ${field('jobTitle','岗位职责',{value:d.job_title,max:80,required:false})}
  </div></fieldset>`;
}

export function profilePage({account:u,profile:d={},member,coach,events,content}) {
  const isCoach=u.role==='COACH';
  const isMember=u.role==='MEMBER';
  const edit=()=>modalForm(isCoach?'编辑教练档案':'编辑个人资料',
    `<fieldset class="profile-edit-group"><legend>基本资料</legend><div class="form-grid">
      ${field('name','姓名',{value:u.name,max:60,autocomplete:'name'})}
      ${field('phone','联系方式',{value:u.phone,type:'tel',max:35,required:false,autocomplete:'tel'})}
      ${field('email','电子邮箱',{value:d.email,type:'email',max:160,required:false,autocomplete:'email'})}
      ${field('gender','性别',{value:u.gender,opts:[['','不公开'],'女','男','其他'],required:false})}
      ${field('avatar','头像文字',{value:u.avatar,max:12,required:false,help:'头像显示前两个字符。'})}
    </div>${field('bio','个人介绍',{value:u.bio,type:'textarea',max:500,required:false})}</fieldset>
    ${roleForm(u.role,u,d)}`,
    async values=>{state.user=await api('/me/profile',values);toast('资料已更新');await refresh();});

  const basic=dataPanel('基本资料',[
    ['登录账号',u.username],['姓名',u.name],['联系方式',u.phone],['性别',u.gender||'不公开'],['电子邮箱',d.email,true]
  ]);
  const details=isMember?dataPanel('训练偏好',[
    ['训练目标',d.training_goal],['训练经验',d.training_level],['偏好训练',d.training_focus],
    ['常用训练时段',d.preferred_time],['每周计划',d.weekly_sessions?d.weekly_sessions+' 次 / 周':'']
  ]):isCoach?dataPanel('执教资料',[
    ['专业方向',u.specialty],['擅长课程',d.training_focus],['常用授课时段',d.preferred_time],
    ['从业年限',d.coaching_years!=null?d.coaching_years+' 年':''],['专业资质',d.credentials,true]
  ]):dataPanel('工作信息',[['所属团队',d.department],['岗位职责',d.job_title]]);
  const records=isMember?memberRecords(member,events):isCoach?coachRecords(coach):adminRecords(content);
  return heading(isCoach?'教练档案':'个人资料','', '',button('编辑资料','primary',action(edit)))+
    `<section class="work-panel profile-identity" aria-label="账号简介">
      ${initial(u.name,u.avatar)}
      <div class="profile-identity-body"><div class="profile-identity-name"><h2>${esc(u.name)}</h2>${roleTag(u.role)}</div>
        <p>${esc(u.bio||'尚未填写个人介绍')}</p></div>
      <div class="profile-joined"><span>加入时间</span><strong>${knownDate(u.created_at)}</strong></div>
    </section>
    <div class="profile-grid">${basic}${details}</div>
    ${records}`;
}

