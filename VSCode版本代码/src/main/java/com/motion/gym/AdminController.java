package com.motion.gym;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.Map;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import static com.motion.gym.WebAccess.actor;

@RestController
@RequestMapping("/api/admin")
class AdminController {
    private final Db db;
    private final Accounts accounts;
    private final Membership membership;
    private final Courses courses;
    private final Forum forum;
    private final Events events;
    private final Operations ops;

    AdminController(Db db,Accounts accounts,Membership membership,Courses courses,Forum forum,Events events,Operations ops) {
        this.db=db;
        this.accounts=accounts;
        this.membership=membership;
        this.courses=courses;
        this.forum=forum;
        this.events=events;
        this.ops=ops;
    }

    private Accounts.Actor admin(HttpServletRequest r) {
        var actor=actor(r);
        actor.must("ADMIN");
        return actor;
    }

    @GetMapping
    Object index(HttpServletRequest r) {admin(r); return ops.dashboard();}

    @GetMapping("/data/{section}")
    Object data(HttpServletRequest r,@PathVariable String section) {
        admin(r);
        return switch(section) {
            case "people" -> db.list("SELECT "+Accounts.PUBLIC+" FROM gym_user ORDER BY id DESC");
            case "cards" -> Map.of("plans",db.list("SELECT * FROM card_plan ORDER BY id"),
                    "cards",db.list(Membership.CARDS.replace("SELECT k.*","SELECT u.name AS member,k.*")
                            +" JOIN gym_user u ON u.id=k.user_id ORDER BY k.id DESC"),
                    "ledger",db.list("SELECT l.*,u.name AS member FROM ledger l JOIN gym_user u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 500"),
                    "members",db.list("SELECT id,name,username FROM gym_user WHERE role='MEMBER' AND active=TRUE ORDER BY name"));
            case "courses" -> Map.of("courses",db.list(Courses.COURSE+" ORDER BY c.id DESC"),
                    "sessions",db.list(Courses.SESSIONS+" ORDER BY s.starts_at DESC"),
                    "coaches",db.list("SELECT id,name,username FROM gym_user WHERE role='COACH' AND active=TRUE ORDER BY name"));
            case "forum" -> Map.of("articles",db.list(Forum.ARTICLES+" WHERE a.status<>'DELETED' ORDER BY a.id DESC"),
                    "comments",db.list(Forum.COMMENTS+" WHERE m.active=TRUE ORDER BY m.id DESC LIMIT 500"),
                    "reports",db.list("SELECT r.*,a.title,u.name AS reporter FROM report r JOIN article a ON a.id=r.article_id JOIN gym_user u ON u.id=r.user_id ORDER BY r.id DESC"));
            case "events" -> Map.of("events",db.list(Events.EVENTS+" ORDER BY c.starts_at DESC"),
                    "entries",db.list(Events.ENTRIES+" ORDER BY e.id DESC LIMIT 500"));
            case "features" -> Map.of("items",ops.featureRows(),"PLAN",membership.plans(),"COURSE",courses.available(),
                    "ARTICLE",forum.published(),"EVENT",events.published());
            case "system" -> Map.of("taxonomy",ops.taxonomy(),"settings",ops.settings(),
                    "logs",db.list("SELECT l.*,u.name AS actor FROM audit_log l JOIN gym_user u ON u.id=l.actor_id ORDER BY l.id DESC LIMIT 300"));
            default -> throw new Problem(404,"未知的运营模块");
        };
    }

    @GetMapping("/people/{id}")
    Object person(HttpServletRequest r,@PathVariable long id) { admin(r); return ops.personDetails(id); }

    @GetMapping("/events/{id}")
    Object event(HttpServletRequest r,@PathVariable long id) {admin(r); return events.adminDetail(id);}

    @GetMapping("/events/{id}/export")
    ResponseEntity<byte[]> export(HttpServletRequest r,@PathVariable long id) throws IOException {
        admin(r);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=motion-roster-"+id+".xlsx").body(events.export(id));
    }

    @PostMapping("/{section}/{id}")
    void action(HttpServletRequest r,@PathVariable String section,@PathVariable long id,@RequestBody Map<String,Object> body) {
        var editor=admin(r);
        var in=new Input(body);
        switch(section) {
            case "staff" -> accounts.createStaff(editor,in);
            case "people" -> accounts.manage(editor,id,in);
            case "plans" -> membership.savePlan(editor,id,in);
            case "issue" -> membership.issue(editor,in.id("userId"),in.id("planId"));
            case "cards" -> membership.freeze(editor,id);
            case "schedule" -> courses.schedule(editor,id,in);
            case "cancel-session" -> courses.cancelSession(editor,id);
            case "course-review" -> courses.review(editor,id,in);
            case "article-review" -> forum.review(editor,id,in);
            case "comments" -> forum.hideComment(editor,id);
            case "reports" -> forum.resolve(editor,id,in);
            case "events" -> events.save(editor,id,in);
            case "entry-review" -> events.review(editor,id,in);
            case "score" -> events.score(editor,id,in);
            case "announce" -> events.publish(editor,id,in.flag("publish"));
            case "features" -> ops.saveFeature(editor,id,in);
            case "taxonomy" -> ops.saveTag(editor,id,in);
            case "settings" -> ops.saveSettings(editor,in);
            default -> throw new Problem(404,"未知的运营操作");
        }
    }

    @DeleteMapping("/{section}/{id}")
    void delete(HttpServletRequest r,@PathVariable String section,@PathVariable long id) {
        var editor=admin(r);
        switch(section) {
            case "features" -> ops.deleteFeature(editor,id);
            case "taxonomy" -> ops.deleteTag(editor,id);
            default -> throw new Problem(404,"未知的运营操作");
        }
    }
}

