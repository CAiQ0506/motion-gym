package com.motion.gym;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.Map;

record Input(Map<String,Object> data) {
    String optional(String key, int max) {
        Object raw = data.get(key);
        if (raw == null) return "";
        if (!(raw instanceof String value) || value.strip().length() > max)
            throw new Problem("请检查字段长度");
        return value.strip();
    }

    String text(String key, int max) {
        String value = optional(key, max);
        if (value.isBlank()) throw new Problem("请填写所有必填字段");
        return value;
    }

    String pick(String key, String... options) {
        String value = text(key, 30);
        for (String option : options) if (option.equals(value)) return value;
        throw new Problem("所选选项无效");
    }

    long id(String key) { return integer(key, 1, Long.MAX_VALUE); }

    long integer(String key, long min, long max) {
        try {
            long value = Long.parseLong(String.valueOf(data.get(key)));
            if (value >= min && value <= max) return value;
        } catch (NumberFormatException ignored) { }
        throw new Problem("数值超出允许范围");
    }

    BigDecimal decimal(String key, int scale, String min, String max) {
        try {
            BigDecimal value = new BigDecimal(String.valueOf(data.get(key))).stripTrailingZeros();
            if (value.scale() <= scale && value.compareTo(new BigDecimal(min)) >= 0
                    && value.compareTo(new BigDecimal(max)) <= 0) return value;
        } catch (NumberFormatException ignored) { }
        throw new Problem("数值范围或小数位数有误");
    }

    boolean flag(String key) { return Boolean.parseBoolean(String.valueOf(data.get(key))); }

    LocalDateTime time(String key, boolean required) {
        String value = optional(key, 32);
        if (value.isBlank() && !required) return null;
        try {
            return LocalDateTime.parse(value);
        } catch (DateTimeParseException exception) {
            throw new Problem("请填写有效日期和时间");
        }
    }
}

class Problem extends RuntimeException {
    final int status;

    Problem(String message) { this(400, message); }

    Problem(int status, String message) {
        super(message);
        this.status = status;
    }

    static void check(boolean condition, String message) {
        if (!condition) throw new Problem(409, message);
    }
}

