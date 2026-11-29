package com.motion.gym;

import jakarta.servlet.http.*;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import static com.motion.gym.WebAccess.*;

@Controller
class PageController {
    private final FrontendAssets frontend;

    PageController(FrontendAssets frontend) {
        this.frontend=frontend;
    }

    @GetMapping({"/","/m","/m/","/m/cards","/m/cards/"})
    String app(HttpServletResponse response,Model model) {
        response.setHeader("Cache-Control","no-store");
        response.setHeader("X-Frame-Options","DENY");
        response.setHeader("Referrer-Policy","same-origin");
        response.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
        model.addAttribute("frontend",frontend.path());
        return "index";
    }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(Problem.class)
    ResponseEntity<Map<String,String>> business(Problem problem) {
        return ResponseEntity.status(problem.status).body(Map.of("message",problem.getMessage()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<Map<String,String>> integrity() {
        return ResponseEntity.status(409).body(Map.of("message","记录已存在、仍被引用或相关数据已变更，请刷新后重试"));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class,MethodArgumentTypeMismatchException.class})
    ResponseEntity<Map<String,String>> badInput() {
        return ResponseEntity.badRequest().body(Map.of("message","请求数据格式有误，请检查后重试"));
    }
}

@RestController
@RequestMapping("/api")
class GymController {
    private final Accounts accounts;
    private final Profiles profiles;
    private final Membership membership;
    private final Courses courses;
    private final Forum forum;
    private final Events events;
    private final Operations ops;
    private final Clock clock;
    private final boolean demo;

    GymController(Accounts accounts,Profiles profiles,Membership membership,Courses courses,Forum forum,Events events,Operations ops,
                  Clock clock,@Value("${gym.demo}") boolean demo) {
        this.accounts=accounts;
        this.profiles=profiles;
        this.membership=membership;
        this.courses=courses;
        this.forum=forum;
        this.events=events;
        this.ops=ops;
        this.clock=clock;
        this.demo=demo;
    }

    @GetMapping("/session")
    Map<String,Object> session(HttpServletRequest req) {
        Object account=req.getAttribute(ACCOUNT);
        return Map.of("csrf",token(req.getSession()),"user",account==null?Map.of():account,"demo",demo,
                "now",LocalDateTime.now(clock));
    }

    @PostMapping("/login")
    Map<String,Object> login(HttpServletRequest req,@RequestBody Map<String,Object> body) {
        return start(req,accounts.authenticate(new Input(body)));
    }

    @PostMapping("/register")
    Map<String,Object> register(HttpServletRequest req,@RequestBody Map<String,Object> body) {
        return start(req,accounts.register(new Input(body)));
    }

    private Map<String,Object> start(HttpServletRequest req,long id) {
        var old=req.getSession(false);
        if(old!=null) old.invalidate();
        var current=req.getSession();
        current.setAttribute(USER,id);
        return Map.of("csrf",token(current),"user",accounts.current(id));
    }

    @PostMapping("/logout")
    Map<String,String> logout(HttpServletRequest req) {
        var old=req.getSession(false);
        if(old!=null) old.invalidate();
        return Map.of("csrf",token(req.getSession()));
    }

    @GetMapping("/home") Object home() {return ops.home();}
    @GetMapping("/taxonomy") Object taxonomy() {return ops.taxonomy();}
    @GetMapping("/plans") Object plans() {return membership.plans();}
    @GetMapping("/courses") Object classes() {return courses.available();}
    @GetMapping("/courses/{id}") Object course(@PathVariable long id) {return courses.detail(id);}
    @GetMapping("/articles") Object articles() {return forum.published();}
    @GetMapping("/articles/{id}") Object article(HttpServletRequest r,@PathVariable long id,
                                                @RequestParam(defaultValue="true") boolean view) {
        return forum.detail(optional(r),id,view);
    }
    @GetMapping("/events") Object events() {return events.published();}
    @GetMapping("/events/{id}") Object event(HttpServletRequest r,@PathVariable long id) {
        return events.detail(optional(r),id);
    }

    @GetMapping("/me")
    Map<String,Object> personal(HttpServletRequest r) {
        var actor=actor(r);
        return Map.of("account",r.getAttribute(ACCOUNT),"member",actor.role().equals("MEMBER")?ops.member(actor.id()):Map.of(),
                "coach",actor.role().equals("COACH")?ops.coach(actor.id()):Map.of(),"content",ops.content(actor.id()),
                "events",events.personal(actor.id()),"profile",profiles.read(actor.id()));
    }
    @PostMapping("/me/profile") Object profile(HttpServletRequest r,@RequestBody Map<String,Object> body) {
        var actor=actor(r);
        profiles.update(actor,new Input(body));
        return accounts.current(actor.id());
    }
    @PostMapping("/me/topup") void topup(HttpServletRequest r,@RequestBody Map<String,Object> body) {
        var actor=actor(r);
        actor.must("MEMBER");
        membership.topUp(actor.id(),new Input(body));
    }
    @PostMapping("/me/cards/{id}") void buy(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        var actor=actor(r);
        actor.must("MEMBER");
        membership.buy(actor.id(),id,new Input(body).flag("renew"));
    }
    @PostMapping("/me/visit") void visit(HttpServletRequest r) {
        var actor=actor(r);
        actor.must("MEMBER");
        membership.visit(actor.id());
    }
    @PostMapping("/courses/{id}/book") void book(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        var actor=actor(r);
        actor.must("MEMBER");
        courses.book(actor.id(),id,new Input(body));
    }
    @GetMapping("/courses/{id}/roster") Object roster(HttpServletRequest r,@PathVariable long id) {
        return courses.roster(actor(r),id);
    }
    @PostMapping("/bookings/{id}/cancel") void cancel(HttpServletRequest r,@PathVariable long id) {
        var actor=actor(r); actor.must("MEMBER","ADMIN");
        courses.cancel(actor,id);
    }
    @PostMapping("/bookings/{id}/attendance") void attendance(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        courses.attendance(actor(r),id,new Input(body).flag("present"));
    }
    @PostMapping("/bookings/{id}/rating") void rate(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        var actor=actor(r); actor.must("MEMBER");
        courses.rate(actor.id(),id,new Input(body));
    }
    @PostMapping("/course-catalog/{id}") void saveCourse(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        courses.saveCourse(actor(r),id,new Input(body));
    }
    @PostMapping("/articles/{id}") void saveArticle(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        forum.save(actor(r),id,new Input(body));
    }
    @DeleteMapping("/articles/{id}") void deleteArticle(HttpServletRequest r,@PathVariable long id) {
        forum.remove(actor(r),id);
    }
    @PostMapping("/articles/{id}/comment") void comment(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        forum.comment(actor(r),id,new Input(body));
    }
    @PostMapping("/articles/{id}/reaction") void react(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        forum.react(actor(r),id,new Input(body));
    }
    @PostMapping("/articles/{id}/report") void report(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        forum.report(actor(r),id,new Input(body));
    }
    @PostMapping("/events/{id}/enter") void enter(HttpServletRequest r,@PathVariable long id,@RequestBody Map<String,Object> body) {
        events.enter(actor(r),id,new Input(body));
    }
}

