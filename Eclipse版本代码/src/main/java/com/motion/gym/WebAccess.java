package com.motion.gym;

import jakarta.servlet.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.UUID;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;

@Configuration
class WebAccess implements WebMvcConfigurer {
    static final String USER="motion.user";
    static final String TOKEN="motion.csrf";
    static final String ACTOR="motion.actor";
    static final String ACCOUNT="motion.account";
    private final Accounts accounts;

    WebAccess(Accounts accounts) {
        this.accounts=accounts;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler) {
                res.setHeader("Cache-Control","no-store");
                res.setHeader("X-Content-Type-Options","nosniff");
                var session=req.getSession(false);
                if(!req.getMethod().equals("GET") && !req.getMethod().equals("HEAD")) {
                    var expected=session==null?null:(String)session.getAttribute(TOKEN);
                    var supplied=req.getHeader("X-CSRF-Token");
                    if(expected==null || supplied==null || !MessageDigest.isEqual(
                            expected.getBytes(StandardCharsets.UTF_8),supplied.getBytes(StandardCharsets.UTF_8)))
                        throw new Problem(403,"会话验证未通过，请刷新页面后重试");
                }
                if(session!=null && session.getAttribute(USER) instanceof Long id) {
                    var user=accounts.current(id);
                    if(user.isEmpty()) session.removeAttribute(USER);
                    else {
                        req.setAttribute(ACCOUNT,user);
                        req.setAttribute(ACTOR,accounts.actor(user));
                    }
                }
                return true;
            }
        }).addPathPatterns("/api/**");
    }

    static String token(HttpSession session) {
        synchronized(session) {
            if(session.getAttribute(TOKEN) instanceof String token) return token;
            String token=UUID.randomUUID().toString();
            session.setAttribute(TOKEN,token);
            return token;
        }
    }

    static Accounts.Actor actor(HttpServletRequest req) {
        if(req.getAttribute(ACTOR) instanceof Accounts.Actor actor) return actor;
        throw new Problem(401,"请先登录");
    }

    static Accounts.Actor optional(HttpServletRequest req) {
        return (Accounts.Actor) req.getAttribute(ACTOR);
    }
}

