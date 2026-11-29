package com.motion.gym;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Courses {
    static final String COURSE = """
        SELECT c.*,t.name AS category,u.name AS proposer
        FROM course c JOIN taxonomy t ON t.id=c.category_id LEFT JOIN gym_user u ON u.id=c.proposer_id
        """;
    static final String SESSIONS = """
        SELECT s.*,c.title,c.image,c.difficulty,c.description,c.category_id,t.name AS category,
               u.name AS coach,u.specialty,u.bio,
               (SELECT COUNT(*) FROM booking b WHERE b.session_id=s.id AND b.status IN ('BOOKED','ATTENDED')) AS reserved,
               (SELECT COUNT(*) FROM booking b WHERE b.session_id=s.id AND b.status='ATTENDED') AS attended
        FROM course_session s JOIN course c ON c.id=s.course_id JOIN gym_user u ON u.id=s.coach_id
        JOIN taxonomy t ON t.id=c.category_id
        """;
    static final String BOOKINGS = """
        SELECT b.*,s.starts_at,s.ends_at,s.venue,c.title,u.name AS coach,m.name AS member,m.phone
        FROM booking b JOIN course_session s ON s.id=b.session_id JOIN course c ON c.id=s.course_id
        JOIN gym_user u ON u.id=s.coach_id JOIN gym_user m ON m.id=b.user_id
        """;
    private final Db db;
    private final Accounts accounts;
    private final Membership membership;
    private final Clock clock;

    Courses(Db db,Accounts accounts,Membership membership,Clock clock) {
        this.db=db;
        this.accounts=accounts;
        this.membership=membership;
        this.clock=clock;
    }

    private LocalDateTime now() { return LocalDateTime.now(clock); }

    List<Map<String,Object>> available() {
        return db.list(SESSIONS+" WHERE s.status='OPEN' AND s.starts_at>? AND c.status='PUBLISHED' AND u.active=TRUE ORDER BY s.starts_at LIMIT 200",now());
    }

    Map<String,Object> detail(long id) {
        return db.need(SESSIONS+" WHERE s.id=? AND c.status='PUBLISHED'",id);
    }

    @Transactional
    public void book(long user,long sessionId,Input input) {
        var session=db.need("SELECT * FROM course_session WHERE id=? FOR UPDATE",sessionId);
        membership.lockMember(user);
        var course=db.need("SELECT status FROM course WHERE id=?",number(session,"course_id"));
        var coach=db.need("SELECT active FROM gym_user WHERE id=?",number(session,"coach_id"));
        Problem.check(str(session,"status").equals("OPEN") && time(session,"starts_at").isAfter(now())
                && str(course,"status").equals("PUBLISHED") && flag(coach,"active"),"此场次已停止预约");
        var own=db.one("SELECT id,status FROM booking WHERE session_id=? AND user_id=? FOR UPDATE",sessionId,user);
        Problem.check(own.isEmpty() || str(own,"status").equals("CANCELLED"),"你已预约此场次");
        Problem.check(db.count("SELECT COUNT(*) n FROM booking WHERE session_id=? AND status IN ('BOOKED','ATTENDED')",sessionId)
                <number(session,"capacity"),"此场次名额已满");
        Problem.check(db.count("""
                SELECT COUNT(*) n FROM booking b JOIN course_session s ON s.id=b.session_id
                WHERE b.user_id=? AND b.status='BOOKED' AND s.starts_at<? AND s.ends_at>?
                """,user,time(session,"ends_at"),time(session,"starts_at"))==0,"你已预约其他时间冲突的课程");
        long preferred=input.data().containsKey("cardId")?input.id("cardId"):0;
        var card=membership.eligible(user,time(session,"ends_at"),preferred);
        Problem.check(!card.isEmpty(),"预约需要一张持续有效至课程结束的会员卡");
        if(own.isEmpty()) db.insert("INSERT INTO booking(session_id,user_id,card_id) VALUES(?,?,?)",sessionId,user,number(card,"id"));
        else db.run("UPDATE booking SET status='BOOKED',card_id=?,created_at=? WHERE id=?",number(card,"id"),now(),number(own,"id"));
    }

    @Transactional
    public void cancel(Accounts.Actor actor,long bookingId) {
        var record=db.need("SELECT session_id FROM booking WHERE id=?",bookingId);
        var session=db.need("SELECT * FROM course_session WHERE id=? FOR UPDATE",number(record,"session_id"));
        var booking=db.need("SELECT * FROM booking WHERE id=? FOR UPDATE",bookingId);
        if (!actor.admin() && number(booking,"user_id")!=actor.id()) throw new Problem(403,"只能取消自己的预约");
        Problem.check(str(booking,"status").equals("BOOKED"),"该预约已处理");
        Problem.check(actor.admin() || time(session,"starts_at").isAfter(now()),"课程开始后不能自行取消");
        db.run("UPDATE booking SET status='CANCELLED' WHERE id=?",bookingId);
        if(actor.admin()) accounts.audit(actor,"取消课程预约","#"+bookingId);
    }

    @Transactional
    public void attendance(Accounts.Actor actor,long bookingId,boolean present) {
        actor.must("COACH","ADMIN");
        var record=db.need("SELECT session_id FROM booking WHERE id=?",bookingId);
        var session=db.need("SELECT * FROM course_session WHERE id=? FOR UPDATE",number(record,"session_id"));
        if(!actor.admin() && number(session,"coach_id")!=actor.id()) throw new Problem(403,"只能管理本人授课场次");
        var booking=db.need("SELECT * FROM booking WHERE id=? FOR UPDATE",bookingId);
        Problem.check(str(booking,"status").equals("BOOKED") && str(session,"status").equals("OPEN"),"该预约已处理");
        LocalDateTime time=now();
        LocalDateTime start=Db.time(session,"starts_at");
        LocalDateTime end=Db.time(session,"ends_at");
        Problem.check(present ? !time.isBefore(start.minusMinutes(30)) && !time.isAfter(end.plusHours(24)) : !time.isBefore(end),
                present ? "签到时段为开课前 30 分钟至下课后 24 小时" : "下课后才能标记缺席");
        long member=number(booking,"user_id");
        if(present) {
            membership.lockMember(member);
            var card=membership.eligible(member,time,number(booking,"card_id"));
            Problem.check(!card.isEmpty(),"预约所用会员卡已失效或次数用尽");
            membership.consume(member,card,"课程签到 #"+number(booking,"session_id"));
        }
        db.run("UPDATE booking SET status=?,checked_at=? WHERE id=?",present?"ATTENDED":"ABSENT",present?time:null,bookingId);
        if (actor.admin()) accounts.audit(actor,present?"课程签到":"标记课程缺席","#"+bookingId);
    }

    void rate(long user,long id,Input input) {
        Problem.check(db.run("UPDATE booking SET rating=? WHERE id=? AND user_id=? AND status='ATTENDED'",
                input.integer("rating",1,5),id,user)>0,"只可评价本人已签到的课程");
    }

    List<Map<String,Object>> roster(Accounts.Actor actor,long id) {
        actor.must("COACH","ADMIN");
        var session=db.need("SELECT coach_id FROM course_session WHERE id=?",id);
        if (!actor.admin() && number(session,"coach_id")!=actor.id()) throw new Problem(403,"只能查看本人场次的预约名单");
        return db.list(BOOKINGS+" WHERE b.session_id=? ORDER BY b.created_at,b.id",id);
    }

    @Transactional
    public void saveCourse(Accounts.Actor actor,long id,Input input) {
        actor.must("ADMIN","COACH");
        long category=input.id("categoryId");
        db.need("SELECT id FROM taxonomy WHERE id=? AND domain='COURSE'",category);
        String title=input.text("title",100), description=input.text("description",2000);
        String difficulty=input.pick("difficulty","入门","进阶","全级别");
        long duration=input.integer("duration",15,240);
        String image=input.pick("image","strength","yoga","conditioning");
        if(id==0) {
            id=db.insert("INSERT INTO course(proposer_id,category_id,title,description,difficulty,duration,image,status) VALUES(?,?,?,?,?,?,?,?)",
                    actor.id(),category,title,description,difficulty,duration,image,actor.admin()?"PUBLISHED":"PENDING");
        } else {
            var row=db.need("SELECT proposer_id,status FROM course WHERE id=? FOR UPDATE",id);
            if(!actor.admin()) {
                if (number(row,"proposer_id")!=actor.id()) throw new Problem(403,"只能编辑本人提交的课程");
                Problem.check(List.of("PENDING","REJECTED").contains(str(row,"status")),"已发布课程由管理员维护");
            }
            db.run("UPDATE course SET category_id=?,title=?,description=?,difficulty=?,duration=?,image=?,status=?,review_note='' WHERE id=?",
                    category,title,description,difficulty,duration,image,actor.admin()?str(row,"status"):"PENDING",id);
        }
        if (actor.admin()) accounts.audit(actor,"保存课程",title+" #"+id);
    }

    @Transactional
    public void review(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        String status=input.pick("status","PUBLISHED","REJECTED","HIDDEN");
        db.need("SELECT id FROM course WHERE id=? FOR UPDATE",id);
        db.run("UPDATE course SET status=?,review_note=? WHERE id=?",status,input.optional("note",250),id);
        accounts.audit(admin,"调整课程状态",status+" #"+id);
    }

    @Transactional
    public void schedule(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        long course=input.id("courseId"),coach=input.id("coachId");
        var previous=id==0?Map.<String,Object>of():db.need("SELECT * FROM course_session WHERE id=? FOR UPDATE",id);
        var trainer=db.need("SELECT id FROM gym_user WHERE id=? AND role='COACH' AND active=TRUE FOR UPDATE",coach);
        var lesson=db.need("SELECT duration FROM course WHERE id=? AND status='PUBLISHED'",course);
        LocalDateTime starts=input.time("startsAt",true),ends=starts.plusMinutes(number(lesson,"duration"));
        Problem.check(starts.isAfter(now()),"请填写未来的开课时间");
        String venue=input.text("venue",100);
        long capacity=input.integer("capacity",1,300);
        Problem.check(db.count("""
            SELECT COUNT(*) n FROM course_session
            WHERE coach_id=? AND id<>? AND status='OPEN' AND starts_at<? AND ends_at>?
            """,number(trainer,"id"),id,ends,starts)==0,"该教练在此时段已有课程");
        if(id==0) {
            id=db.insert("INSERT INTO course_session(course_id,coach_id,starts_at,ends_at,venue,capacity) VALUES(?,?,?,?,?,?)",
                    course,coach,starts,ends,venue,capacity);
        } else {
            Problem.check(str(previous,"status").equals("OPEN") && time(previous,"starts_at").isAfter(now()),"已开始或取消的场次不能改动");
            long reserved=db.count("SELECT COUNT(*) n FROM booking WHERE session_id=? AND status='BOOKED'",id);
            Problem.check(capacity>=reserved,"新名额低于已预约人数");
            Problem.check(reserved==0 || (course==number(previous,"course_id") && starts.equals(time(previous,"starts_at"))
                    && ends.equals(time(previous,"ends_at"))),"已有预约时可调整教练、场地或名额，改期请取消原场次后重新排课");
            db.run("UPDATE course_session SET course_id=?,coach_id=?,starts_at=?,ends_at=?,venue=?,capacity=? WHERE id=?",
                    course,coach,starts,ends,venue,capacity,id);
        }
        accounts.audit(admin,"保存课程场次","#"+id);
    }

    @Transactional
    public void cancelSession(Accounts.Actor admin,long id) {
        admin.must("ADMIN");
        var session=db.need("SELECT * FROM course_session WHERE id=? FOR UPDATE",id);
        Problem.check(str(session,"status").equals("OPEN") && time(session,"starts_at").isAfter(now()),"只能取消尚未开课的场次");
        db.run("UPDATE course_session SET status='CANCELLED' WHERE id=?",id);
        db.run("UPDATE booking SET status='CANCELLED' WHERE session_id=? AND status='BOOKED'",id);
        accounts.audit(admin,"取消课程场次","#"+id);
    }
}

