package com.motion.gym;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Accounts {
    static final String PUBLIC = "id,username,role,name,phone,bio,specialty,avatar,gender,active,balance,created_at";
    private final Db db;
    private final BCryptPasswordEncoder encoder;

    Accounts(Db db, BCryptPasswordEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }

    record Actor(long id, String role, String name) {
        void must(String... permitted) {
            if (!List.of(permitted).contains(role)) throw new Problem(403, "当前账号无此操作权限");
        }
        boolean admin() { return role.equals("ADMIN"); }
    }

    Map<String,Object> current(long id) {
        return db.one("SELECT " + PUBLIC + " FROM gym_user WHERE id=? AND active=TRUE", id);
    }

    Actor actor(Map<String,Object> user) {
        if (user.isEmpty()) throw new Problem(401, "请先登录");
        return new Actor(number(user,"id"), str(user,"role"), str(user,"name"));
    }

    long authenticate(Input input) {
        String username = input.text("username",40).toLowerCase(Locale.ROOT);
        String password = String.valueOf(input.data().getOrDefault("password",""));
        var row = db.one("SELECT id,active,password_hash FROM gym_user WHERE username=?", username);
        if (row.isEmpty() || password.getBytes(StandardCharsets.UTF_8).length > 72
                || !encoder.matches(password,str(row,"password_hash")) || !flag(row,"active"))
            throw new Problem(401,"账号或密码有误，或账号已停用");
        return number(row,"id");
    }

    @Transactional
    public long register(Input input) { return create(input,"MEMBER"); }

    @Transactional
    public long createStaff(Actor admin, Input input) {
        admin.must("ADMIN");
        String role = input.pick("role","COACH","ADMIN");
        long id = create(input,role);
        db.run("UPDATE gym_user SET specialty=?,bio=? WHERE id=?",input.optional("specialty",100),input.optional("bio",500),id);
        audit(admin,"创建账号",role + " #" + id);
        return id;
    }

    private long create(Input input, String role) {
        String username = input.text("username",40).toLowerCase(Locale.ROOT);
        if (!username.matches("[a-z0-9_][a-z0-9_.-]{2,39}")) throw new Problem("账号需为 3–40 位字母、数字或常用账号符号");
        return db.insert("INSERT INTO gym_user(username,password_hash,role,name,phone) VALUES(?,?,?,?,?)",
                username,hash(input),role,input.text("name",60),input.optional("phone",35));
    }

    private String hash(Input input) {
        Object raw = input.data().get("password");
        if (!(raw instanceof String password) || password.strip().length() < 8
                || password.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new Problem("密码至少 8 个字符，UTF-8 编码最多 72 字节");
        return encoder.encode((String) raw);
    }

    @Transactional
    public void manage(Actor admin, long id, Input input) {
        admin.must("ADMIN");
        var user = db.need("SELECT id,role,active FROM gym_user WHERE id=? FOR UPDATE",id);
        String mode = input.pick("mode","status","password","profile");
        switch (mode) {
            case "status" -> {
                Problem.check(id != admin.id(), "当前登录账号不能停用自身");
                db.run("UPDATE gym_user SET active=? WHERE id=?",!flag(user,"active"),id);
            }
            case "password" -> db.run("UPDATE gym_user SET password_hash=? WHERE id=?",hash(input),id);
            case "profile" -> db.run("UPDATE gym_user SET name=?,phone=?,bio=?,specialty=? WHERE id=?",
                    input.text("name",60),input.optional("phone",35),input.optional("bio",500),input.optional("specialty",100),id);
        }
        audit(admin,"更新账号",mode + " #" + id);
    }

    void audit(Actor admin, String event, String detail) {
        db.run("INSERT INTO audit_log(actor_id,action,detail) VALUES(?,?,?)",admin.id(),event,detail);
    }
}

