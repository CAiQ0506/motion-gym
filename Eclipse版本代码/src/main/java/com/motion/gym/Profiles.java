package com.motion.gym;

import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Profiles {
    private final Db db;

    Profiles(Db db) {
        this.db=db;
    }

    Map<String,Object> read(long userId) {
        return db.one("""
            SELECT email,training_goal,training_level,training_focus,preferred_time,weekly_sessions,
                coaching_years,credentials,department,job_title
            FROM gym_profile WHERE user_id=?
            """,userId);
    }

    @Transactional
    public void update(Accounts.Actor actor,Input input) {
        long id=actor.id();
        var account=db.need("SELECT "+Accounts.PUBLIC+" FROM gym_user WHERE id=? FOR UPDATE",id);
        var details=read(id);
        String name=input.data().containsKey("name")?input.text("name",60):str(account,"name");
        String email=text(input,details,"email","email",160);
        if(!email.isEmpty()&&!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
            throw new Problem("请填写有效的电子邮箱");
        db.run("UPDATE gym_user SET name=?,phone=?,bio=?,specialty=?,avatar=?,gender=? WHERE id=?",
                name,text(input,account,"phone","phone",35),text(input,account,"bio","bio",500),
                actor.role().equals("COACH")?text(input,account,"specialty","specialty",100):str(account,"specialty"),
                text(input,account,"avatar","avatar",12),text(input,account,"gender","gender",20),id);
        if(details.isEmpty()) db.run("INSERT INTO gym_profile(user_id) VALUES(?)",id);
        db.run("UPDATE gym_profile SET email=? WHERE user_id=?",email,id);
        switch(actor.role()) {
            case "MEMBER" -> db.run("""
                UPDATE gym_profile
                SET training_goal=?,training_level=?,training_focus=?,preferred_time=?,weekly_sessions=?
                WHERE user_id=?
                """,
                choice(input,details,"trainingGoal","training_goal","训练目标","增肌","减脂","提升体能","柔韧与恢复","养成训练习惯","专项备赛"),
                choice(input,details,"trainingLevel","training_level","训练经验","刚开始","入门","有基础","进阶"),
                text(input,details,"trainingFocus","training_focus",120),preferredTime(input,details),
                optionalNumber(input,details,"weeklySessions","weekly_sessions",1,7),id);
            case "COACH" -> db.run("""
                UPDATE gym_profile SET training_focus=?,preferred_time=?,coaching_years=?,credentials=? WHERE user_id=?
                """,
                text(input,details,"trainingFocus","training_focus",120),preferredTime(input,details),
                optionalNumber(input,details,"coachingYears","coaching_years",0,60),
                text(input,details,"credentials","credentials",180),id);
            case "ADMIN" -> db.run("UPDATE gym_profile SET department=?,job_title=? WHERE user_id=?",
                text(input,details,"department","department",80),text(input,details,"jobTitle","job_title",80),id);
        }
    }

    private String preferredTime(Input input,Map<String,Object> previous) {
        return choice(input,previous,"preferredTime","preferred_time","训练时段",
                "工作日上午","工作日下午","工作日晚间","周末","灵活安排");
    }

    private String choice(Input input,Map<String,Object> previous,String key,String column,String label,String... values) {
        String value=text(input,previous,key,column,30);
        if(!value.isEmpty()&&!List.of(values).contains(value)) throw new Problem("请选择有效的"+label);
        return value;
    }

    private String text(Input input,Map<String,Object> previous,String key,String column,int limit) {
        return input.data().containsKey(key)?input.optional(key,limit):str(previous,column);
    }

    private Integer optionalNumber(Input input,Map<String,Object> previous,String key,String column,int min,int max) {
        if(!input.data().containsKey(key)) return previous.get(column) instanceof Number n?n.intValue():null;
        Object value=input.data().get(key);
        if(value==null||value instanceof String s&&s.isBlank()) return null;
        return (int)input.integer(key,min,max);
    }
}

