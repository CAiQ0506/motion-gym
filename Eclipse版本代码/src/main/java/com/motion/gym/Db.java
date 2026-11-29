package com.motion.gym;

import java.time.LocalDateTime;
import java.sql.Timestamp;
import java.util.List;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import org.apache.ibatis.annotations.*;
import org.springframework.stereotype.Repository;

/** Application-owned SQL. Request values always use MyBatis bound parameters. */
@Repository
class Db {
    private final SqlMapper mapper;

    Db(SqlMapper mapper) {
        this.mapper = mapper;
    }

    List<Map<String,Object>> list(String sql, Object... args) {
        var rows = mapper.select(prepare(sql,args));
        for (var row : rows) row.replaceAll((key,value) ->
                value instanceof Timestamp stamp ? stamp.toLocalDateTime() : value);
        return rows;
    }

    Map<String,Object> one(String sql, Object... args) {
        return list(sql, args).stream().findFirst().orElse(Map.of());
    }

    Map<String,Object> need(String sql, Object... args) {
        var result = one(sql, args);
        if (result.isEmpty()) throw new Problem(404, "未找到相关记录");
        return result;
    }

    long count(String sql, Object... args) {
        return number(need(sql, args), "n");
    }

    int run(String sql, Object... args) {
        return mapper.change(prepare(sql,args));
    }

    long insert(String sql, Object... args) {
        var statement = prepare(sql,args);
        mapper.insert(statement);
        return number(statement,"id");
    }

    static long number(Map<String,Object> row, String key) {
        return ((Number) row.get(key)).longValue();
    }

    static String str(Map<String,Object> row, String key) {
        return Objects.toString(row.get(key), "");
    }

    static boolean flag(Map<String,Object> row, String key) {
        Object value = row.get(key);
        return value instanceof Boolean b ? b : value instanceof Number n && n.intValue() != 0;
    }

    static LocalDateTime time(Map<String,Object> row, String key) {
        Object value = row.get(key);
        if (value instanceof Timestamp time) return time.toLocalDateTime();
        return (LocalDateTime) value;
    }

    private Map<String,Object> prepare(String sql,Object[] args) {
        var values = new HashMap<String,Object>();
        var statement = new StringBuilder();
        int param = 0;
        for (int index = 0; index < sql.length(); index++) {
            char character = sql.charAt(index);
            if (character == '?') {
                String key = "arg" + param;
                Object value = args[param++];
                values.put(key,value);
                statement.append("#{").append(key);
                if(value == null) statement.append(",jdbcType=NULL");
                statement.append('}');
            } else statement.append(character);
        }
        if (param != args.length) throw new IllegalArgumentException("SQL parameter count");
        values.put("sql",statement.toString());
        return values;
    }

    public static class Provider {
        public String sql(Map<String,Object> statement) { return (String) statement.get("sql"); }
    }
}

@Mapper
interface SqlMapper {
    @SelectProvider(type = Db.Provider.class, method = "sql")
    List<Map<String,Object>> select(Map<String,Object> statement);

    @UpdateProvider(type = Db.Provider.class, method = "sql")
    int change(Map<String,Object> statement);

    @InsertProvider(type = Db.Provider.class, method = "sql")
    @Options(useGeneratedKeys = true, keyProperty = "id")
    int insert(Map<String,Object> statement);
}

