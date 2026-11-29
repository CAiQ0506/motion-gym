package com.motion.gym;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.motion.gym.Db.*;

@Service
class Forum {
    static final String ARTICLES = """
        SELECT a.*,u.name AS author,u.role AS author_role,u.avatar,t.name AS category,
        (SELECT COUNT(*) FROM article_reaction r WHERE r.article_id=a.id AND r.kind='LIKE') AS likes,
        (SELECT COUNT(*) FROM article_reaction r WHERE r.article_id=a.id AND r.kind='SAVE') AS saves,
        (SELECT COUNT(*) FROM article_comment m WHERE m.article_id=a.id AND m.active=TRUE) AS comments
        FROM article a JOIN gym_user u ON u.id=a.author_id JOIN taxonomy t ON t.id=a.category_id
        """;
    static final String COMMENTS = """
        SELECT m.*,u.name AS author,u.role AS author_role,u.avatar,a.title AS article_title
        FROM article_comment m JOIN gym_user u ON u.id=m.user_id JOIN article a ON a.id=m.article_id
        """;
    private final Db db;
    private final Accounts accounts;
    private final Clock clock;

    Forum(Db db,Accounts accounts,Clock clock) {
        this.db=db;
        this.accounts=accounts;
        this.clock=clock;
    }

    List<Map<String,Object>> published() {
        return db.list(ARTICLES+" WHERE a.status='PUBLISHED' ORDER BY a.created_at DESC,a.id DESC LIMIT 200");
    }

    @Transactional
    public Map<String,Object> detail(Accounts.Actor actor,long id,boolean countView) {
        if (countView) db.run("UPDATE article SET views=views+1 WHERE id=? AND status='PUBLISHED'",id);
        var article=db.need(ARTICLES+" WHERE a.id=? AND a.status='PUBLISHED'",id);
        var comments=db.list(COMMENTS+" WHERE m.article_id=? AND m.active=TRUE ORDER BY m.id LIMIT 200",id);
        var reactions=actor==null?List.of():db.list("SELECT kind FROM article_reaction WHERE article_id=? AND user_id=?",id,actor.id());
        return Map.of("article",article,"comments",comments,"reactions",reactions);
    }

    @Transactional
    public void save(Accounts.Actor actor,long id,Input input) {
        long category=input.id("categoryId");
        db.need("SELECT id FROM taxonomy WHERE id=? AND domain='ARTICLE'",category);
        String title=input.text("title",140);
        String tags=input.optional("tags",200);
        String body=input.text("body",18000);
        String image=input.pick("image","journal","strength","yoga","conditioning");
        String status=input.flag("draft")?"DRAFT":actor.admin()?"PUBLISHED":"PENDING";
        if(id==0) {
            id=db.insert("INSERT INTO article(author_id,category_id,title,tags,body,image,status,created_at) VALUES(?,?,?,?,?,?,?,?)",
                    actor.id(),category,title,tags,body,image,status,LocalDateTime.now(clock));
        } else {
            var row=db.need("SELECT author_id FROM article WHERE id=? AND status<>'DELETED' FOR UPDATE",id);
            if(!actor.admin() && number(row,"author_id")!=actor.id()) throw new Problem(403,"只能编辑自己的文章");
            db.run("UPDATE article SET category_id=?,title=?,tags=?,body=?,image=?,status=?,review_note='' WHERE id=?",
                    category,title,tags,body,image,status,id);
        }
        if(actor.admin()) accounts.audit(actor,"保存论坛文章",title+" #"+id);
    }

    @Transactional
    public void remove(Accounts.Actor actor,long id) {
        var row=db.need("SELECT author_id FROM article WHERE id=? FOR UPDATE",id);
        if(!actor.admin() && number(row,"author_id")!=actor.id()) throw new Problem(403,"只能删除自己的文章");
        db.run("UPDATE article SET status='DELETED' WHERE id=?",id);
        if(actor.admin()) accounts.audit(actor,"删除论坛文章","#"+id);
    }

    @Transactional
    public void review(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        String status=input.pick("status","PUBLISHED","REJECTED","HIDDEN");
        db.need("SELECT id FROM article WHERE id=? AND status<>'DELETED' FOR UPDATE",id);
        db.run("UPDATE article SET status=?,review_note=? WHERE id=?",status,input.optional("note",250),id);
        accounts.audit(admin,"审核文章",status+" #"+id);
    }

    @Transactional
    public void comment(Accounts.Actor actor,long id,Input input) {
        visible(id);
        db.insert("INSERT INTO article_comment(article_id,user_id,body) VALUES(?,?,?)",id,actor.id(),input.text("body",800));
    }

    @Transactional
    public void react(Accounts.Actor actor,long id,Input input) {
        visible(id);
        String kind=input.pick("kind","LIKE","SAVE");
        if(input.flag("enabled")) {
            if(db.count("SELECT COUNT(*) n FROM article_reaction WHERE article_id=? AND user_id=? AND kind=?",id,actor.id(),kind)==0)
                db.run("INSERT INTO article_reaction(article_id,user_id,kind) VALUES(?,?,?)",id,actor.id(),kind);
        } else {
            db.run("DELETE FROM article_reaction WHERE article_id=? AND user_id=? AND kind=?",id,actor.id(),kind);
        }
    }

    @Transactional
    public void report(Accounts.Actor actor,long id,Input input) {
        visible(id);
        db.insert("INSERT INTO report(article_id,user_id,reason) VALUES(?,?,?)",id,actor.id(),input.text("reason",400));
    }

    @Transactional
    public void resolve(Accounts.Actor admin,long id,Input input) {
        admin.must("ADMIN");
        var row=db.need("SELECT article_id,status FROM report WHERE id=? FOR UPDATE",id);
        Problem.check(str(row,"status").equals("PENDING"),"该举报已处理");
        boolean accepted=input.flag("accepted");
        db.run("UPDATE report SET status=? WHERE id=?",accepted?"ACCEPTED":"REJECTED",id);
        if(accepted) db.run("UPDATE article SET status='HIDDEN',review_note='内容举报经核实' WHERE id=? AND status<>'DELETED'",number(row,"article_id"));
        accounts.audit(admin,"处理论坛举报",(accepted?"下架 ":"驳回 ")+"#"+id);
    }

    @Transactional
    public void hideComment(Accounts.Actor admin,long id) {
        admin.must("ADMIN");
        Problem.check(db.run("UPDATE article_comment SET active=FALSE WHERE id=? AND active=TRUE",id)>0,"评论已移除");
        accounts.audit(admin,"移除评论","#"+id);
    }

    private void visible(long id) {
        db.need("SELECT id FROM article WHERE id=? AND status='PUBLISHED' FOR UPDATE",id);
    }
}

