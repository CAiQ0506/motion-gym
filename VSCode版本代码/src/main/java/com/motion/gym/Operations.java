package com.motion.gym;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Operations {
    private final Db db;
    private final Accounts accounts;
    private final Clock clock;

    Operations(Db db,Accounts accounts,Clock clock) {
        this.db=db;
        this.accounts=accounts;
        this.clock=clock;
    }

    List<Map<String,Object>> taxonomy() {
        return db.list("SELECT * FROM taxonomy ORDER BY domain,id");
    }

    Map<String,Object> home() {
        var featured=db.list("""
            SELECT * FROM feature WHERE enabled=TRUE AND (starts_at IS NULL OR starts_at<=?)
              AND (ends_at IS NULL OR ends_at>?) ORDER BY position,id
            """,now(),now());
        Map<String,List<Map<String,Object>>> groups=new LinkedHashMap<>();
        for(String kind:List.of("PLAN","COURSE","ARTICLE","EVENT")) groups.put(kind,new ArrayList<>());
        for(var item:featured) {
            String kind=str(item,"kind");
            long id=number(item,"target_id");
            var target=target(kind,id,true);
            if(target.isEmpty() || groups.get(kind).size()>=4) continue;
            target.put("feature_caption",str(item,"caption"));
            groups.get(kind).add(target);
        }
        return Map.of("groups",groups,"settings",settings());
    }

    private Map<String,Object> target(String kind,long id,boolean publicOnly) {
        return switch(kind) {
            case "PLAN" -> db.one("SELECT * FROM card_plan WHERE id=?"+(publicOnly?" AND active=TRUE":""),id);
            case "COURSE" -> db.one(Courses.SESSIONS+" WHERE s.id=?"+(publicOnly?" AND c.status='PUBLISHED' AND u.active=TRUE AND s.status='OPEN' AND s.starts_at>?":""),
                    publicOnly?new Object[]{id,now()}:new Object[]{id});
            case "ARTICLE" -> db.one(Forum.ARTICLES+" WHERE a.id=?"+(publicOnly?" AND a.status='PUBLISHED'":""),id);
            case "EVENT" -> db.one(Events.EVENTS+" WHERE c.id=?"+(publicOnly?" AND c.status='PUBLISHED'":""),id);
            default -> throw new Problem("无效的推荐类型");
        };
    }

    Map<String,Object> settings() {
        var result=new LinkedHashMap<String,Object>();
        for(var row:db.list("SELECT * FROM gym_setting")) result.put(str(row,"setting_key"),str(row,"setting_value"));
        return result;
    }

    @Transactional
    public void saveSettings(Accounts.Actor admin,Input in) {
        admin.must("ADMIN");
        set("announcement",in.optional("announcement",350));
        set("hours",in.optional("hours",100));
        set("address",in.optional("address",150));
        accounts.audit(admin,"更新平台信息","公告、场馆地址与营业时间");
    }

    private void set(String key,String value) {
        if(db.count("SELECT COUNT(*) n FROM gym_setting WHERE setting_key=?",key)==0)
            db.run("INSERT INTO gym_setting(setting_key,setting_value) VALUES(?,?)",key,value);
        else db.run("UPDATE gym_setting SET setting_value=? WHERE setting_key=?",value,key);
    }

    @Transactional
    public void saveTag(Accounts.Actor admin,long id,Input in) {
        admin.must("ADMIN");
        String domain=in.pick("domain","COURSE","ARTICLE","EVENT");
        String name=in.text("name",60);
        if(id==0) id=db.insert("INSERT INTO taxonomy(domain,name) VALUES(?,?)",domain,name);
        else {
            db.need("SELECT id FROM taxonomy WHERE id=? AND domain=? FOR UPDATE",id,domain);
            db.run("UPDATE taxonomy SET name=? WHERE id=?",name,id);
        }
        accounts.audit(admin,"保存分类",domain+" · "+name);
    }

    @Transactional
    public void deleteTag(Accounts.Actor admin,long id) {
        admin.must("ADMIN");
        var row=db.need("SELECT * FROM taxonomy WHERE id=? FOR UPDATE",id);
        String table=switch(str(row,"domain")) {
            case "COURSE" -> "course";
            case "ARTICLE" -> "article";
            default -> "competition";
        };
        Problem.check(db.count("SELECT COUNT(*) n FROM "+table+" WHERE category_id=?",id)==0,"分类仍有关联内容，不能删除");
        db.run("DELETE FROM taxonomy WHERE id=?",id);
        accounts.audit(admin,"删除分类",str(row,"name"));
    }

    @Transactional
    public void saveFeature(Accounts.Actor admin,long id,Input in) {
        admin.must("ADMIN");
        String kind=in.pick("kind","PLAN","COURSE","ARTICLE","EVENT");
        long ref=in.id("targetId");
        boolean enabled=in.flag("enabled");
        Problem.check(!target(kind,ref,enabled).isEmpty(),"所选内容必须存在，启用的条目须已公开且有效");
        var start=in.time("startsAt",false);
        var end=in.time("endsAt",false);
        Problem.check(start==null || end==null || start.isBefore(end),"推荐结束时间必须晚于开始时间");
        long position=in.integer("position",0,9999);
        String caption=in.optional("caption",120);
        if(id==0) id=db.insert("INSERT INTO feature(kind,target_id,position,enabled,starts_at,ends_at,caption) VALUES(?,?,?,?,?,?,?)",
                kind,ref,position,enabled,start,end,caption);
        else {
            db.need("SELECT id FROM feature WHERE id=? FOR UPDATE",id);
            db.run("UPDATE feature SET kind=?,target_id=?,position=?,enabled=?,starts_at=?,ends_at=?,caption=? WHERE id=?",
                    kind,ref,position,enabled,start,end,caption,id);
        }
        accounts.audit(admin,"保存首页推荐",kind+" #"+id);
    }

    @Transactional
    public void deleteFeature(Accounts.Actor admin,long id) {
        admin.must("ADMIN");
        db.run("DELETE FROM feature WHERE id=?",id);
        accounts.audit(admin,"移除首页推荐","#"+id);
    }

    List<Map<String,Object>> featureRows() {
        var rows=db.list("SELECT * FROM feature ORDER BY kind,position,id");
        for(var row:rows) row.put("title",str(target(str(row,"kind"),number(row,"target_id"),false),"title"));
        return rows;
    }

    Map<String,Object> dashboard() {
        var today=LocalDate.now(clock).atStartOfDay();
        Map<String,Object> totals=new LinkedHashMap<>();
        totals.put("members",db.count("SELECT COUNT(*) n FROM gym_user WHERE role='MEMBER'"));
        totals.put("new_members",db.count("SELECT COUNT(*) n FROM gym_user WHERE role='MEMBER' AND created_at>=?",today));
        totals.put("coaches",db.count("SELECT COUNT(*) n FROM gym_user WHERE role='COACH' AND active=TRUE"));
        totals.put("active_cards",db.count("SELECT COUNT(*) n FROM member_card k JOIN card_plan p ON p.id=k.plan_id WHERE k.status='ACTIVE' AND k.valid_until>? AND (p.visits=0 OR k.remaining>0)",now()));
        totals.put("expiring_cards",db.count("SELECT COUNT(*) n FROM member_card WHERE status='ACTIVE' AND valid_until>? AND valid_until<=?",now(),now().plusDays(7)));
        totals.put("card_orders",db.count("SELECT COUNT(*) n FROM ledger WHERE kind IN ('PURCHASE','RENEW','ISSUE')"));
        totals.put("revenue",db.need("SELECT COALESCE(SUM(-amount),0) AS value_total FROM ledger WHERE kind IN ('PURCHASE','RENEW')").get("value_total"));
        totals.put("today_revenue",db.need("SELECT COALESCE(SUM(-amount),0) AS value_total FROM ledger WHERE kind IN ('PURCHASE','RENEW') AND created_at>=?",today).get("value_total"));
        totals.put("topups",db.need("SELECT COALESCE(SUM(amount),0) AS value_total FROM ledger WHERE kind='TOPUP'").get("value_total"));
        totals.put("today_sessions",db.count("SELECT COUNT(*) n FROM course_session WHERE starts_at>=? AND starts_at<? AND status='OPEN'",today,today.plusDays(1)));
        totals.put("active_bookings",db.count("SELECT COUNT(*) n FROM booking WHERE status IN ('BOOKED','ATTENDED')"));
        totals.put("pending_articles",db.count("SELECT COUNT(*) n FROM article WHERE status='PENDING'"));
        totals.put("pending_entries",db.count("SELECT COUNT(*) n FROM entry WHERE status='PENDING'"));
        totals.put("pending_courses",db.count("SELECT COUNT(*) n FROM course WHERE status='PENDING'"));
        totals.put("pending_reports",db.count("SELECT COUNT(*) n FROM report WHERE status='PENDING'"));
        List<Map<String,Object>> trend=new ArrayList<>();
        var from=today.minusDays(6);
        var sessions=db.list("SELECT starts_at FROM course_session WHERE starts_at>=? AND starts_at<? AND status='OPEN'",from,today.plusDays(1));
        var bookings=db.list("SELECT created_at FROM booking WHERE created_at>=? AND created_at<? AND status<>'CANCELLED'",from,today.plusDays(1));
        var people=db.list("SELECT created_at FROM gym_user WHERE created_at>=? AND created_at<? AND role='MEMBER'",from,today.plusDays(1));
        for(int i=0;i<7;i++) {
            var day=from.plusDays(i).toLocalDate();
            trend.add(Map.of("day",day.toString(),"sessions",onDay(sessions,"starts_at",day),
                    "bookings",onDay(bookings,"created_at",day),"members",onDay(people,"created_at",day)));
        }
        var popular=db.list("""
            SELECT c.title,COUNT(b.id) AS total,SUM(CASE WHEN b.status='ATTENDED' THEN 1 ELSE 0 END) AS attendance
            FROM course c JOIN course_session s ON c.id=s.course_id LEFT JOIN booking b ON s.id=b.session_id AND b.status<>'CANCELLED'
            GROUP BY c.id,c.title ORDER BY total DESC,c.title LIMIT 12
            """);
        return Map.of("totals",totals,"trend",trend,"popular",popular,
                "upcoming",db.list(Courses.SESSIONS+" WHERE s.status='OPEN' AND s.starts_at>? ORDER BY s.starts_at LIMIT 5",now()));
    }

    private long onDay(List<Map<String,Object>> rows,String key,LocalDate day) {
        return rows.stream().filter(row->time(row,key).toLocalDate().equals(day)).count();
    }

    Map<String,Object> coach(long id) {
        var sessions=db.list(Courses.SESSIONS+" WHERE s.coach_id=? ORDER BY s.starts_at DESC",id);
        var learners=db.list("""
            SELECT m.id,m.name,m.phone,COUNT(b.id) AS bookings,
            SUM(CASE WHEN b.status='ATTENDED' THEN 1 ELSE 0 END) AS attendance,MAX(s.starts_at) AS latest
            FROM booking b JOIN course_session s ON s.id=b.session_id JOIN gym_user m ON m.id=b.user_id
            WHERE s.coach_id=? AND b.status<>'CANCELLED' GROUP BY m.id,m.name,m.phone ORDER BY latest DESC
            """,id);
        var stats=db.need("""
            SELECT COUNT(b.id) AS bookings,
                COALESCE(SUM(CASE WHEN b.status='ATTENDED' THEN 1 ELSE 0 END),0) AS attendance,
                COALESCE(SUM(CASE WHEN b.status='ATTENDED' AND s.ends_at<=? THEN 1 ELSE 0 END),0) AS past_attendance,
                COALESCE(SUM(CASE WHEN s.ends_at<=? THEN 1 ELSE 0 END),0) AS past_bookings,
                AVG(b.rating) AS rating
            FROM booking b JOIN course_session s ON b.session_id=s.id WHERE s.coach_id=? AND b.status<>'CANCELLED'
            """,now(),now(),id);
        return Map.of("sessions",sessions,"learners",learners,"stats",stats,
                "applications",db.list(Courses.COURSE+" WHERE c.proposer_id=? ORDER BY c.id DESC",id));
    }

    Map<String,Object> member(long id) {
        var cards=db.list(Membership.CARDS+" WHERE k.user_id=? ORDER BY k.id DESC",id);
        for(var card:cards) {
            if(str(card,"status").equals("FROZEN")) continue;
            if(!time(card,"valid_until").isAfter(now())) card.put("status","EXPIRED");
            else if(number(card,"visits")>0 && number(card,"remaining")==0) card.put("status","USED");
        }
        return Map.of("cards",cards,"ledger",db.list("SELECT * FROM ledger WHERE user_id=? ORDER BY id DESC",id),
                "visits",db.list("SELECT * FROM gym_visit WHERE user_id=? ORDER BY checked_at DESC",id),
                "bookings",db.list(Courses.BOOKINGS+" WHERE b.user_id=? ORDER BY s.starts_at DESC",id));
    }

    Map<String,Object> content(long id) {
        return Map.of("mine",db.list(Forum.ARTICLES+" WHERE a.author_id=? AND a.status<>'DELETED' ORDER BY a.id DESC",id),
                "interactions",db.list(Forum.ARTICLES.replace("SELECT a.*","SELECT r.kind,a.*")
                        +" JOIN article_reaction r ON r.article_id=a.id WHERE r.user_id=? AND a.status='PUBLISHED' ORDER BY a.id DESC",id),
                "comments",db.list(Forum.COMMENTS+" WHERE m.user_id=? AND m.active=TRUE AND a.status='PUBLISHED' ORDER BY m.id DESC",id));
    }

    Map<String,Object> personDetails(long id) {
        var data=db.need("SELECT "+Accounts.PUBLIC+" FROM gym_user WHERE id=?",id);
        return Map.of("account",data,"member",str(data,"role").equals("MEMBER")?member(id):Map.of(),
                "coach",str(data,"role").equals("COACH")?coach(id):Map.of(),"content",content(id));
    }

    private LocalDateTime now() { return LocalDateTime.now(clock); }
}

