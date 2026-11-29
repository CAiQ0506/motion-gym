package com.motion.gym;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class DemoData implements ApplicationRunner {
    private final Db db;
    private final BCryptPasswordEncoder encoder;
    private final Clock clock;
    private final boolean demo;
    private final String initialPassword;

    DemoData(Db db,BCryptPasswordEncoder encoder,Clock clock,@Value("${gym.demo}") boolean demo,
             @Value("${gym.initial-admin-password}") String initialPassword) {
        this.db=db;
        this.encoder=encoder;
        this.clock=clock;
        this.demo=demo;
        this.initialPassword=initialPassword;
    }

    @Override @Transactional
    public void run(ApplicationArguments ignored) {
        if(db.count("SELECT COUNT(*) n FROM gym_user")>0) {
            if(demo&&db.count("SELECT COUNT(*) n FROM audit_log WHERE action='初始化演示数据'")>0) seedProfiles();
            return;
        }
        if(!demo && (initialPassword.strip().length()<10 || initialPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72))
            throw new IllegalStateException("Set GYM_ADMIN_PASSWORD to at least 10 characters (maximum 72 UTF-8 bytes)");
        var now=LocalDateTime.now(clock).withSecond(0).withNano(0);
        long admin=user("admin",demo?"Admin123!":initialPassword,"ADMIN","运动运营组","","",0,now.minusDays(45));
        long strengthType=category("COURSE","力量训练"),yogaType=category("COURSE","瑜伽拉伸"),conditioningType=category("COURSE","体能训练");
        long science=category("ARTICLE","健身知识"),nutrition=category("ARTICLE","饮食营养");
        category("ARTICLE","训练心得");
        category("ARTICLE","官方公告");
        long strengthEvent=category("EVENT","力量挑战"),conditionEvent=category("EVENT","综合体能");
        category("EVENT","运动打卡");
        db.run("INSERT INTO gym_setting(setting_key,setting_value) VALUES('hours','每日 07:00–22:30')");
        db.run("INSERT INTO gym_setting(setting_key,setting_value) VALUES('address','动力馆 · 训练区 A 座')");
        db.run("INSERT INTO gym_setting(setting_key,setting_value) VALUES('announcement',?)",
                demo?"本周课程预约已开放。新会员到馆可咨询值班教练。":"");
        if(!demo) return;
        long coach=user("coach","Coach123!","COACH","林川","力量与体能","专注力量训练和动作技术，擅长为初练者设计循序渐进的训练计划。",0,now.minusDays(35));
        long coach2=user("coach2","Coach123!","COACH","许知夏","瑜伽与灵活性","以呼吸和灵活性练习帮助学员提升身体控制。",0,now.minusDays(34));
        long member=user("member","Member123!","MEMBER","陈一诺","","周末喜欢做全身力量训练。",268,now.minusDays(6));
        long member2=user("member2","Member123!","MEMBER","周可","","",50,now.minusDays(5));
        long member3=user("member3","Member123!","MEMBER","唐乐","","",0,now.minusDays(2));
        user("member4","Member123!","MEMBER","陆言","","",0,now);
        long monthly=plan("动能月卡","30 天训练权益。适合刚起步、希望建立规律训练的人。",199,30,0);
        long term=plan("进阶季卡","90 天训练权益。持续上课、练习与进阶。",499,90,0);
        long year=plan("全能年卡","365 天训练权益。给长期训练留出充足空间。",1599,365,0);
        long times=plan("灵活次卡","20 次签到权益，有效期 180 天，按次使用。",399,180,20);
        long card=db.insert("INSERT INTO member_card(user_id,plan_id,opened_at,valid_until,remaining) VALUES(?,?,?,?,0)",member,monthly,now.minusDays(5),now.plusDays(26));
        long secondCard=db.insert("INSERT INTO member_card(user_id,plan_id,opened_at,valid_until,remaining) VALUES(?,?,?,?,0)",member2,term,now.minusDays(4),now.plusDays(83));
        ledger(member,"TOPUP",467,"模拟充值",now.minusDays(5));
        ledger(member,"PURCHASE",-199,"动能月卡",now.minusDays(5));
        ledger(member2,"TOPUP",549,"模拟充值",now.minusDays(4));
        ledger(member2,"PURCHASE",-499,"进阶季卡",now.minusDays(4));
        long strength=course(coach,strengthType,"全身力量基础","从核心发力开始，练习深蹲、硬拉和推举的基础模式。教练会按现场水平调整负荷。","入门",60,"strength","PUBLISHED");
        long yoga=course(coach2,yogaType,"流动瑜伽","串联呼吸与流动体式，释放肩背与髋部的紧张。建议携带饮水与训练毛巾。","全级别",45,"yoga","PUBLISHED");
        long hiit=course(coach,conditioningType,"燃力循环训练","分站完成心肺、核心和敏捷练习，逐轮提高强度。","进阶",50,"conditioning","PUBLISHED");
        course(coach2,yogaType,"恢复性拉伸","训练后放松肩颈与髋部，掌握可独立练习的恢复动作。","入门",45,"yoga","PENDING");
        long first=session(strength,coach,now.plusDays(1).withHour(18).withMinute(30),60,"力量训练区 A",12);
        long second=session(yoga,coach2,now.plusDays(2).withHour(10).withMinute(0),45,"瑜伽教室 B",16);
        long third=session(hiit,coach,now.plusDays(3).withHour(19).withMinute(0),50,"综合训练区 C",10);
        long live=session(strength,coach,now.minusMinutes(10),60,"力量训练区 A",12);
        long past1=session(yoga,coach2,now.minusDays(1),45,"瑜伽教室 B",16);
        long past2=session(strength,coach,now.minusDays(3),60,"力量训练区 A",12);
        long past3=session(hiit,coach,now.minusDays(5),50,"综合训练区 C",10);
        booking(first,member2,secondCard,"BOOKED",now.minusHours(3),null,null);
        booking(live,member,card,"BOOKED",now.minusHours(2),null,null);
        booking(past1,member,card,"ATTENDED",now.minusDays(3),now.minusDays(1),5);
        booking(past2,member2,secondCard,"ATTENDED",now.minusDays(4),now.minusDays(3),5);
        booking(past3,member,card,"ATTENDED",now.minusDays(6),now.minusDays(5),4);
        db.run("INSERT INTO gym_visit(user_id,visit_day,checked_at) VALUES(?,?,?)",member,now.minusDays(2).toLocalDate(),now.minusDays(2));
        long guide=article(coach,science,"第一次练力量，从这三个动作开始","新手,力量,动作技术",
                "深蹲、髋铰链和水平推，是一节入门力量课的三个基本动作。\n\n第一步是找到稳定的站姿和呼吸。先用自重练习，再让教练检查动作幅度与节奏。每一次练习都给自己留出充分的组间休息。\n\n下一堂课，可以从首页预约全身力量基础，带着你在练习里遇到的问题来。","strength","PUBLISHED",126,now.minusDays(2));
        long food=article(admin,nutrition,"训练前后，怎么安排一餐？","训练恢复,饮食",
                "上课前可以提前计划一餐自己习惯的食物，并按活动强度补水。\n\n训练后安排日常正餐，按个人需求搭配主食、蔬菜和蛋白质来源。","journal","PUBLISHED",84,now.minusDays(1));
        article(member,science,"我的第一周训练记录","训练日记,新手",
                "这周参加了力量基础课和流动瑜伽，记录一下那些我终于做顺的动作。","yoga","PENDING",0,now);
        db.run("INSERT INTO article_comment(article_id,user_id,body) VALUES(?,?,?)",guide,member,"课上先用轻重量练习，动作比之前稳多了。");
        db.run("INSERT INTO article_comment(article_id,user_id,body) VALUES(?,?,?)",guide,coach,"下节课可以继续练习发力节奏。");
        db.run("INSERT INTO article_reaction(article_id,user_id,kind) VALUES(?,?,'LIKE')",guide,member2);
        db.run("INSERT INTO article_reaction(article_id,user_id,kind) VALUES(?,?,'SAVE')",food,member);
        long challenge=event(strengthEvent,"馆内力量挑战赛","力量,杠铃,个人赛","完成规定动作，由赛场裁判核验有效成绩并录入总重量。报名后可在个人中心查看审核结果。",
                "面向会员，现场核验动作规范。","动力馆力量区",now.minusDays(5),now.plusDays(9),now.plusDays(11),now.plusDays(11).plusHours(3),32,"HIGH","kg",false,false);
        long stamina=event(conditionEvent,"体能接力挑战","耐力,综合体能","完成一组固定顺序的训练任务。本场以完成时间排名，教练也可以报名。",
                "会员和教练均可报名。","综合训练区 C",now.minusDays(1),now.plusDays(16),now.plusDays(18),now.plusDays(18).plusHours(2),24,"LOW","秒",true,false);
        long old=event(conditionEvent,"春季划船计时赛","划船,计时","在划船机上完成规定距离，以完成用时排名。","馆内公开赛","综合训练区 C",
                now.minusDays(22),now.minusDays(12),now.minusDays(10),now.minusDays(10).plusHours(2),25,"LOW","秒",false,true);
        long awaiting=event(conditionEvent,"周末敏捷挑战","敏捷,个人赛","完成规定路线，以最终用时排名。","面向会员。","综合训练区 C",
                now.minusDays(12),now.minusDays(5),now.minusDays(2),now.minusDays(2).plusHours(2),20,"LOW","秒",false,false);
        entry(challenge,member2,"周可","PENDING",null,"");
        entry(stamina,member3,"唐乐","PENDING",null,"");
        entry(old,member,"陈一诺","APPROVED",112.8,"冠军");
        entry(old,member2,"周可","APPROVED",118.4,"亚军");
        entry(old,member3,"唐乐","APPROVED",121.2,"季军");
        entry(awaiting,member2,"周可","APPROVED",null,"");
        entry(awaiting,member3,"唐乐","APPROVED",null,"");
        for(long[] pair:List.of(new long[]{monthly,1},new long[]{term,2},new long[]{year,3},new long[]{times,4})) feature("PLAN",pair[0],pair[1]);
        feature("COURSE",first,1); feature("COURSE",second,2); feature("COURSE",third,3);
        feature("ARTICLE",guide,1); feature("ARTICLE",food,2);
        feature("EVENT",challenge,1); feature("EVENT",stamina,2); feature("EVENT",old,3);
        db.run("INSERT INTO audit_log(actor_id,action,detail) VALUES(?, '初始化演示数据','账号、课程、会员卡及赛事')",admin);
        seedProfiles();
    }

    private void seedProfiles() {
        db.run("""
            INSERT INTO gym_profile(user_id,email,training_goal,training_level,training_focus,preferred_time,weekly_sessions)
            SELECT u.id,'member@example.test','提升体能','有基础','全身力量、流动瑜伽','周末',3
            FROM gym_user u WHERE u.username='member' AND u.role='MEMBER'
            AND NOT EXISTS(SELECT 1 FROM gym_profile p WHERE p.user_id=u.id)
            """);
        db.run("""
            INSERT INTO gym_profile(user_id,email,training_focus,preferred_time,coaching_years,credentials)
            SELECT u.id,'coach@example.test','动作技术、力量基础、体能循环','工作日晚间',6,'体适能指导（演示）'
            FROM gym_user u WHERE u.username='coach' AND u.role='COACH'
            AND NOT EXISTS(SELECT 1 FROM gym_profile p WHERE p.user_id=u.id)
            """);
        db.run("""
            INSERT INTO gym_profile(user_id,email,department,job_title)
            SELECT u.id,'admin@example.test','场馆运营组','会员与赛事运营'
            FROM gym_user u WHERE u.username='admin' AND u.role='ADMIN'
            AND NOT EXISTS(SELECT 1 FROM gym_profile p WHERE p.user_id=u.id)
            """);
    }

    private long user(String username,String password,String role,String name,String specialty,String bio,int balance,LocalDateTime created) {
        return db.insert("INSERT INTO gym_user(username,password_hash,role,name,phone,specialty,bio,balance,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
                username,encoder.encode(password),role,name,"",specialty,bio,balance,created);
    }

    private long category(String domain,String name) {return db.insert("INSERT INTO taxonomy(domain,name) VALUES(?,?)",domain,name);}
    private long plan(String title,String description,int price,int days,int visits) {
        return db.insert("INSERT INTO card_plan(title,description,price,days,visits) VALUES(?,?,?,?,?)",title,description,price,days,visits);
    }
    private void ledger(long user,String kind,int amount,String note,LocalDateTime date) {
        db.run("INSERT INTO ledger(user_id,kind,amount,note,created_at) VALUES(?,?,?,?,?)",user,kind,amount,note,date);
    }
    private long course(long user,long category,String title,String description,String difficulty,int duration,String image,String status) {
        return db.insert("INSERT INTO course(proposer_id,category_id,title,description,difficulty,duration,image,status) VALUES(?,?,?,?,?,?,?,?)",
                user,category,title,description,difficulty,duration,image,status);
    }
    private long session(long course,long coach,LocalDateTime start,int duration,String venue,int capacity) {
        return db.insert("INSERT INTO course_session(course_id,coach_id,starts_at,ends_at,venue,capacity) VALUES(?,?,?,?,?,?)",
                course,coach,start,start.plusMinutes(duration),venue,capacity);
    }
    private void booking(long session,long member,long card,String status,LocalDateTime created,LocalDateTime checked,Integer rating) {
        db.run("INSERT INTO booking(session_id,user_id,card_id,status,created_at,checked_at,rating) VALUES(?,?,?,?,?,?,?)",
                session,member,card,status,created,checked,rating);
    }
    private long article(long user,long category,String title,String tags,String body,String image,String status,int views,LocalDateTime created) {
        return db.insert("INSERT INTO article(author_id,category_id,title,tags,body,image,status,views,created_at) VALUES(?,?,?,?,?,?,?,?,?)",
                user,category,title,tags,body,image,status,views,created);
    }
    private long event(long category,String title,String tags,String description,String eligibility,String venue,LocalDateTime opens,
                       LocalDateTime closes,LocalDateTime starts,LocalDateTime ends,int capacity,String direction,String unit,boolean coach,boolean announced) {
        return db.insert("""
                INSERT INTO competition(category_id,title,tags,description,eligibility,venue,opens_at,closes_at,starts_at,ends_at,
                capacity,direction,score_unit,coach_allowed,status,announced) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'PUBLISHED',?)
                """,category,title,tags,description,eligibility,venue,opens,closes,starts,ends,capacity,direction,unit,coach,announced);
    }
    private void entry(long event,long member,String name,String status,Double score,String award) {
        db.run("INSERT INTO entry(competition_id,user_id,name,phone,status,score,award) VALUES(?,?,?,?,?,?,?)",
                event,member,name,"13800000000",status,score==null?null:BigDecimal.valueOf(score),award);
    }
    private void feature(String kind,long id,long position) {
        db.run("INSERT INTO feature(kind,target_id,position) VALUES(?,?,?)",kind,id,position);
    }
}

