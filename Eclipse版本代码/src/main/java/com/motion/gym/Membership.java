package com.motion.gym;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Membership {
    static final String CARDS = """
        SELECT k.*,p.title,p.visits,p.active AS plan_active
        FROM member_card k JOIN card_plan p ON p.id=k.plan_id
        """;
    private final Db db;
    private final Accounts accounts;
    private final Clock clock;

    Membership(Db db,Accounts accounts,Clock clock) {
        this.db=db;
        this.accounts=accounts;
        this.clock=clock;
    }

    List<Map<String,Object>> plans() {
        return db.list("SELECT * FROM card_plan WHERE active=TRUE ORDER BY price,id");
    }

    @Transactional
    public void topUp(long user,Input input) {
        BigDecimal amount=input.decimal("amount",2,"1","10000");
        lockMember(user);
        db.run("UPDATE gym_user SET balance=balance+? WHERE id=?",amount,user);
        record(user,"TOPUP",amount,"模拟充值");
    }

    @Transactional
    public void buy(long user,long planId,boolean renew) {
        buyLocked(user,planId,renew,false);
    }

    @Transactional
    public void issue(Accounts.Actor admin,long user,long planId) {
        admin.must("ADMIN");
        buyLocked(user,planId,false,true);
        accounts.audit(admin,"手动办理会员卡","会员 #" + user + " · 卡种 #" + planId);
    }

    private void buyLocked(long user,long planId,boolean renew,boolean manual) {
        var member=lockMember(user);
        var plan=db.need("SELECT * FROM card_plan WHERE id=? FOR UPDATE",planId);
        Problem.check(flag(plan,"active"),"该卡种已下架");
        var card=db.one("SELECT * FROM member_card WHERE user_id=? AND plan_id=? FOR UPDATE",user,planId);
        LocalDateTime now=LocalDateTime.now(clock);
        long days=number(plan,"days");
        int visits=(int)number(plan,"visits");
        if (!card.isEmpty()) {
            Problem.check(!str(card,"status").equals("FROZEN"),"该会员卡已冻结，请联系管理员");
            Problem.check(renew || manual || !time(card,"valid_until").isAfter(now)
                    || (visits>0 && number(card,"remaining")==0),"你已持有该卡，请在个人中心续费");
        } else {
            Problem.check(!renew,"请先办理此卡种");
        }
        BigDecimal price=(BigDecimal)plan.get("price");
        if (!manual) Problem.check(((BigDecimal)member.get("balance")).compareTo(price)>=0,"余额不足，请在个人中心模拟充值");
        if (card.isEmpty()) {
            db.insert("INSERT INTO member_card(user_id,plan_id,valid_until,remaining) VALUES(?,?,?,?)",
                    user,planId,now.plusDays(days),visits);
        } else {
            LocalDateTime previous=time(card,"valid_until");
            boolean valid=previous.isAfter(now);
            long remaining=visits==0 ? 0 : visits+(valid?number(card,"remaining"):0);
            db.run("UPDATE member_card SET valid_until=?,remaining=?,status='ACTIVE' WHERE id=?",
                    (valid?previous:now).plusDays(days),remaining,number(card,"id"));
        }
        if (!manual) db.run("UPDATE gym_user SET balance=balance-? WHERE id=?",price,user);
        record(user,manual?"ISSUE":renew?"RENEW":"PURCHASE",manual?BigDecimal.ZERO:price.negate(),str(plan,"title"));
    }

    Map<String,Object> lockMember(long user) {
        var row=db.need("SELECT id,role,active,balance FROM gym_user WHERE id=? FOR UPDATE",user);
        Problem.check(str(row,"role").equals("MEMBER") && flag(row,"active"),"请选择正常的会员账号");
        return row;
    }

    Map<String,Object> eligible(long user,LocalDateTime through,long cardId) {
        String sql=CARDS + """
             WHERE k.user_id=? AND k.status='ACTIVE' AND k.valid_until>?
               AND (p.visits=0 OR k.remaining>0)
            """;
        return cardId==0
                ? db.one(sql+" ORDER BY CASE WHEN p.visits=0 THEN 0 ELSE 1 END,k.valid_until,k.id LIMIT 1 FOR UPDATE",user,through)
                : db.one(sql+" AND k.id=? FOR UPDATE",user,through,cardId);
    }

    @Transactional
    public void visit(long user) {
        lockMember(user);
        LocalDate today=LocalDate.now(clock);
        Problem.check(db.count("SELECT COUNT(*) n FROM gym_visit WHERE user_id=? AND visit_day=?",user,today)==0,
                "今天已经到店签到");
        var card=eligible(user,LocalDateTime.now(clock),0);
        Problem.check(!card.isEmpty(), "需要有效会员卡才能到店签到");
        db.insert("INSERT INTO gym_visit(user_id,visit_day,checked_at) VALUES(?,?,?)",user,today,LocalDateTime.now(clock));
        consume(user,card,"到店签到");
    }

    void consume(long user,Map<String,Object> card,String note) {
        if (number(card,"visits")>0)
            db.run("UPDATE member_card SET remaining=remaining-1 WHERE id=?",number(card,"id"));
        record(user,"SERVICE",BigDecimal.ZERO,note+(number(card,"visits")>0?" · 扣除 1 次":" · 会员权益"));
    }

    void record(long user,String kind,BigDecimal amount,String note) {
        db.insert("INSERT INTO ledger(user_id,kind,amount,note) VALUES(?,?,?,?)",user,kind,amount,note);
    }

    @Transactional
    public void savePlan(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        String title = input.text("title",80);
        String description = input.text("description",500);
        BigDecimal price = input.decimal("price",2,"0.01","999999");
        long days=input.integer("days",1,3650);
        long visits=input.integer("visits",0,9999);
        boolean active=input.flag("active");
        if(id==0) {
            id=db.insert("INSERT INTO card_plan(title,description,price,days,visits,active) VALUES(?,?,?,?,?,?)",
                    title,description,price,days,visits,active);
        } else {
            var old=db.need("SELECT visits FROM card_plan WHERE id=? FOR UPDATE",id);
            if ((number(old,"visits")==0)!=(visits==0)) {
                Problem.check(db.count("SELECT COUNT(*) n FROM member_card WHERE plan_id=?",id)==0,
                        "已有会员持卡，不能切换时间卡与次卡类型");
            }
            db.run("UPDATE card_plan SET title=?,description=?,price=?,days=?,visits=?,active=? WHERE id=?",
                    title,description,price,days,visits,active,id);
        }
        accounts.audit(admin,"保存卡种",title+" #"+id);
    }

    @Transactional
    public void freeze(Accounts.Actor admin,long id) {
        admin.must("ADMIN");
        var card=db.need("SELECT user_id FROM member_card WHERE id=?",id);
        db.need("SELECT id FROM gym_user WHERE id=? FOR UPDATE",number(card,"user_id"));
        db.run("UPDATE member_card SET status=CASE WHEN status='FROZEN' THEN 'ACTIVE' ELSE 'FROZEN' END WHERE id=?",id);
        accounts.audit(admin,"切换会员卡冻结状态","#"+id);
    }
}

