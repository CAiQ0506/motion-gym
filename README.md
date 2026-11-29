# 动力馆 · 健身房运营管理系统

面向健身场馆的 Java Web 课程设计，提供电脑端和手机端。以第 5 题的会员管理为主线，把办卡续费、课程预约和教练签到连在一起，再结合第 9 题的健身论坛与第 10 题的竞赛管理。两端共用账号、权限和业务数据。

## 功能

| 角色 | 可以完成的操作 |
| --- | --- |
| 会员 | 办卡和续费、模拟充值、预约课程、查看签到与消费记录、评价课程、参与论坛和报名参赛 |
| 教练 | 提交课程方案、查看本人授课场次和学员名单、确认到课或缺席 |
| 管理员 | 维护会员与卡种、审核课程并排课、审核文章和赛事报名、导出正式参赛名单、录入并公示成绩、查看运营统计 |

课程预约会检查会员卡有效期、时间冲突和场次名额。教练签到后，会员可以在个人中心查看结果。论坛公开内容与竞赛成绩均由后台审核或发布。

## 快速运行

准备 **JDK 17 或 21**，然后从下面任选一套工程。首次运行时，Maven Wrapper 会下载 Maven 和项目依赖。

| 工程 | 打开并启动 |
| --- | --- |
| [VS Code 版](./VSCode版本代码/) | 安装 Java 扩展包，打开该文件夹。等待 Maven 导入完成后按 `F5`，选择 **动力馆 · 本地演示**。 |
| [Eclipse 版](./Eclipse版本代码/) | 通过 **File → Import → Maven → Existing Maven Projects** 导入该文件夹。在 Java Application 运行配置中选择 **Motion Gym - Local Demo**，也可以直接运行 `GymApplication.java`。 |

也可以在所选工程的根目录用命令启动。

```powershell
.\mvnw.cmd spring-boot:run
```

macOS 或 Linux 使用 `./mvnw spring-boot:run`。

| 页面 | 本机入口 |
| --- | --- |
| 电脑端 | [打开电脑端](http://localhost:8080/?layout=desktop) |
| 手机端 | [打开手机端](http://localhost:8080/m) |

用手机访问时，让手机与运行电脑连接同一局域网，并将地址中的 `localhost` 换成电脑的局域网 IP。打开登录页，从「课程演示账号」选择会员、教练或管理员，再点击「登录」。

## 数据库

默认使用 **H2 文件数据库**。首次运行会建表并生成演示账号、课程和赛事，数据保存在所选工程的 `data/` 目录。充值与支付使用模拟钱包。

如需使用 **MySQL 8.0**，先执行工程内的 `database/create-mysql.sql` 创建数据库，再为应用准备可在该库建表、读写的账号。从同一个终端配置以下环境变量并启动。

| 环境变量 | 填写方式 |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | 设为 `mysql` |
| `GYM_DB_URL` | JDBC 地址，例如 `jdbc:mysql://localhost:3306/motion_gym` |
| `GYM_DB_USER` | MySQL 应用账号 |
| `GYM_DB_PASSWORD` | MySQL 应用账号的密码 |

## 工程结构

两套工程使用同一套 Java 源码和资源，各自提供对应的 IDE 配置。

| 路径 | 内容 |
| --- | --- |
| `src/main/java/com/motion/gym/` | Spring Boot 启动类、Spring MVC 接口、业务逻辑和 MyBatis 数据访问 |
| `src/main/resources/templates/` | Thymeleaf 页面入口 |
| `src/main/resources/static/` | 电脑端和手机端界面、摄影与字体资源、ECharts 运营图表 |
| `src/main/resources/schema.sql` | H2 和 MySQL 共用的业务表结构 |
| `database/` | MySQL 建库脚本 |
