package com.motion.gym;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Events {
    static final String EVENTS = """
        SELECT c.*,t.name AS category,
        (SELECT COUNT(*) FROM entry e WHERE e.competition_id=c.id AND e.status='APPROVED') AS approved
        FROM competition c JOIN taxonomy t ON t.id=c.category_id
        """;
    static final String ENTRIES = """
        SELECT e.*,c.title,c.starts_at,c.closes_at,c.announced,c.status AS event_status
        FROM entry e JOIN competition c ON c.id=e.competition_id
        """;
    private final Db db;
    private final Accounts accounts;
    private final Clock clock;

    Events(Db db,Accounts accounts,Clock clock) {
        this.db=db;
        this.accounts=accounts;
        this.clock=clock;
    }

    private LocalDateTime now() { return LocalDateTime.now(clock); }

    List<Map<String,Object>> published() {
        return db.list(EVENTS+" WHERE c.status='PUBLISHED' ORDER BY c.starts_at DESC,c.id DESC LIMIT 200");
    }

    Map<String,Object> detail(Accounts.Actor actor,long id) {
        var event=db.need(EVENTS+" WHERE c.id=? AND c.status='PUBLISHED'",id);
        var own=actor==null?Map.of():db.one(ENTRIES+" WHERE e.competition_id=? AND e.user_id=?",id,actor.id());
        if(!own.isEmpty() && !flag(event,"announced")) {
            own=new LinkedHashMap<>(own);
            own.remove("score");
            own.remove("award");
        }
        return Map.of("event",event,"entry",own,"results",flag(event,"announced")?ranking(event):List.of());
    }

    @Transactional
    public void save(Accounts.Actor admin,long id,Input in) {
        admin.must("ADMIN");
        long category=in.id("categoryId");
        db.need("SELECT id FROM taxonomy WHERE id=? AND domain='EVENT'",category);
        String title=in.text("title",100), tags=in.optional("tags",200), description=in.text("description",10000);
        String eligibility=in.optional("eligibility",300),venue=in.text("venue",100),unit=in.text("scoreUnit",30);
        String direction=in.pick("direction","HIGH","LOW"),status=in.pick("status","PUBLISHED","DRAFT","HIDDEN");
        var opens=in.time("opensAt",true);
        var closes=in.time("closesAt",true);
        var starts=in.time("startsAt",true);
        var ends=in.time("endsAt",true);
        long capacity=in.integer("capacity",1,5000);
        boolean coachAllowed=in.flag("coachAllowed");
        Problem.check(opens.isBefore(closes) && !closes.isAfter(starts) && starts.isBefore(ends),
                "时间顺序应为开放报名、截止报名、比赛开始、比赛结束");
        if(id==0) {
            id=db.insert("""
                INSERT INTO competition(category_id,title,tags,description,eligibility,venue,opens_at,closes_at,starts_at,ends_at,
                    capacity,direction,score_unit,coach_allowed,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                """,category,title,tags,description,eligibility,venue,opens,closes,starts,ends,capacity,direction,unit,coachAllowed,status);
        } else {
            var prev=db.need("SELECT * FROM competition WHERE id=? FOR UPDATE",id);
            Problem.check(!flag(prev,"announced"),"请先撤回公示再编辑赛事");
            Problem.check(capacity>=approved(id),"名额不能小于已通过报名数");
            db.run("""
                UPDATE competition SET category_id=?,title=?,tags=?,description=?,eligibility=?,venue=?,opens_at=?,closes_at=?,
                    starts_at=?,ends_at=?,capacity=?,direction=?,score_unit=?,coach_allowed=?,status=? WHERE id=?
                """,category,title,tags,description,eligibility,venue,opens,closes,starts,ends,capacity,direction,unit,coachAllowed,status,id);
        }
        accounts.audit(admin,"保存竞赛",title+" #"+id);
    }

    @Transactional
    public void enter(Accounts.Actor actor,long id,Input input) {
        actor.must("MEMBER","COACH");
        var event=db.need("SELECT * FROM competition WHERE id=? FOR UPDATE",id);
        Problem.check(actor.role().equals("MEMBER") || flag(event,"coach_allowed"),"本场赛事仅接受会员报名");
        var time=now();
        Problem.check(str(event,"status").equals("PUBLISHED") && !time.isBefore(Db.time(event,"opens_at"))
                && time.isBefore(Db.time(event,"closes_at")),"当前不在报名时段");
        Problem.check(approved(id)<number(event,"capacity"),"参赛名额已满");
        Problem.check(db.count("SELECT COUNT(*) n FROM entry WHERE competition_id=? AND user_id=?",id,actor.id())==0,"你已报名本场赛事");
        db.insert("INSERT INTO entry(competition_id,user_id,name,phone,note) VALUES(?,?,?,?,?)",id,actor.id(),
                input.text("name",60),input.text("phone",35),input.optional("note",400));
    }

    @Transactional
    public void review(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        var competition=lockCompetition(id);
        var row=db.need("SELECT status FROM entry WHERE id=? FOR UPDATE",id);
        Problem.check(str(row,"status").equals("PENDING"),"此申请已审核");
        Problem.check(!flag(competition,"announced"),"赛事成绩已公示");
        String status=input.pick("status","APPROVED","REJECTED");
        if(status.equals("APPROVED")) Problem.check(approved(number(competition,"id"))<number(competition,"capacity"),"正式参赛名额已满");
        db.run("UPDATE entry SET status=?,review_note=? WHERE id=?",status,input.optional("note",250),id);
        accounts.audit(admin,"审核赛事报名",status+" #"+id);
    }

    @Transactional
    public void score(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        var competition=lockCompetition(id);
        var row=db.need("SELECT status FROM entry WHERE id=? FOR UPDATE",id);
        Problem.check(!flag(competition,"announced"),"请先撤回公示再更改成绩");
        Problem.check(!now().isBefore(time(competition,"ends_at")),"赛事结束后可以录入成绩");
        Problem.check(str(row,"status").equals("APPROVED"),"只可录入正式参赛者的成绩");
        boolean clear=input.flag("clear");
        db.run("UPDATE entry SET score=?,award=? WHERE id=?",clear?null:input.decimal("score",3,"0","999999999"),
                clear?"":input.optional("award",80),id);
        accounts.audit(admin,clear?"清除竞赛成绩":"录入竞赛成绩","#"+id);
    }

    @Transactional
    public void publish(Accounts.Actor admin,long id,boolean publish) {
        admin.must("ADMIN");
        var event=db.need("SELECT * FROM competition WHERE id=? FOR UPDATE",id);
        if(publish) {
            Problem.check(str(event,"status").equals("PUBLISHED") && !now().isBefore(time(event,"ends_at")),"公开赛事结束后才能公示");
            Problem.check(db.count("SELECT COUNT(*) n FROM entry WHERE competition_id=? AND status='APPROVED' AND score IS NOT NULL",id)>0,"请先录入成绩");
        }
        db.run("UPDATE competition SET announced=? WHERE id=?",publish,id);
        accounts.audit(admin,publish?"发布获奖公示":"撤回获奖公示","#"+id);
    }

    Map<String,Object> adminDetail(long id) {
        var event=db.need(EVENTS+" WHERE c.id=?",id);
        return Map.of("event",event,"entries",db.list(ENTRIES+" WHERE e.competition_id=? ORDER BY e.id DESC",id),"results",ranking(event));
    }

    List<Map<String,Object>> personal(long id) {
        return db.list("""
            SELECT e.id,e.name,e.phone,e.note,e.status,e.review_note,e.created_at,c.id AS competition_id,c.title,
                   c.starts_at,c.announced,c.status AS event_status,
                   CASE WHEN c.announced=TRUE AND c.status='PUBLISHED' THEN e.score END AS score,
                   CASE WHEN c.announced=TRUE AND c.status='PUBLISHED' THEN e.award END AS award
            FROM entry e JOIN competition c ON c.id=e.competition_id WHERE e.user_id=? ORDER BY e.id DESC
            """,id);
    }

    private long approved(long id) {
        return db.count("SELECT COUNT(*) n FROM entry WHERE competition_id=? AND status='APPROVED'",id);
    }

    private Map<String,Object> lockCompetition(long entryId) {
        long event=number(db.need("SELECT competition_id FROM entry WHERE id=?",entryId),"competition_id");
        return db.need("SELECT * FROM competition WHERE id=? FOR UPDATE",event);
    }

    private List<Map<String,Object>> ranking(Map<String,Object> event) {
        String order=str(event,"direction").equals("LOW")?"ASC":"DESC";
        var rows=db.list("SELECT name,score,award FROM entry WHERE competition_id=? AND status='APPROVED' AND score IS NOT NULL ORDER BY score "
                +order+",id",number(event,"id"));
        BigDecimal previous=null;
        int position=0,rank=0;
        for(var row:rows) {
            BigDecimal score=(BigDecimal)row.get("score");
            position++;
            if(previous==null || score.compareTo(previous)!=0) rank=position;
            row.put("rank",rank);
            previous=score;
        }
        return rows;
    }

    byte[] export(long id) throws IOException {
        db.need("SELECT id FROM competition WHERE id=?",id);
        var rows=db.list("SELECT e.*,u.username FROM entry e JOIN gym_user u ON u.id=e.user_id WHERE e.competition_id=? AND e.status='APPROVED' ORDER BY e.id",id);
        try(var book=new XSSFWorkbook();var out=new ByteArrayOutputStream()) {
            var sheet=book.createSheet("正式参赛名单");
            String[] columns={"姓名","账号","联系方式","报名说明","成绩","获奖"};
            var header=sheet.createRow(0);
            var bold=book.createFont();
            bold.setBold(true);
            var style=book.createCellStyle();
            style.setFont(bold);
            for(int i=0;i<columns.length;i++) {
                var cell=header.createCell(i);
                cell.setCellValue(columns[i]);
                cell.setCellStyle(style);
                sheet.setColumnWidth(i,(i==3?32:20)*256);
            }
            sheet.createFreezePane(0,1);
            int index=1;
            for(var data:rows) {
                var row=sheet.createRow(index++);
                row.createCell(0).setCellValue(str(data,"name"));
                row.createCell(1).setCellValue(str(data,"username"));
                row.createCell(2).setCellValue(str(data,"phone"));
                row.createCell(3).setCellValue(str(data,"note"));
                if(data.get("score") instanceof Number score) row.createCell(4).setCellValue(score.doubleValue());
                row.createCell(5).setCellValue(str(data,"award"));
            }
            book.write(out);
            return out.toByteArray();
        }
    }
}

