package com.motion.gym;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class FrontendAssets implements WebMvcConfigurer {
    private static final List<String> UI_FILES = List.of(
            "app.js", "account.js", "admin.js", "common.js", "mobile.js",
            "profile.js", "public.js", "spotlight.js", "main.css", "mobile.css");
    private final String path = "/ui/" + fingerprint();

    String path() { return path; }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        // Relative module imports resolve inside the same release as their entry point.
        registry.addResourceHandler(path + "/**")
                .addResourceLocations("classpath:/static/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
    }

    private static String fingerprint() {
        try {
            MessageDigest sha256 = MessageDigest.getInstance("SHA-256");
            for (String file : UI_FILES) {
                try (var stream = new ClassPathResource("static/" + file).getInputStream()) {
                    sha256.update(stream.readAllBytes());
                }
            }
            return HexFormat.of().formatHex(sha256.digest(), 0, 10);
        } catch (IOException | NoSuchAlgorithmException error) {
            throw new IllegalStateException("Unable to fingerprint frontend resources", error);
        }
    }
}
