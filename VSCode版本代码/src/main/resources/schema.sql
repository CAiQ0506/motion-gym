CREATE TABLE IF NOT EXISTS gym_user (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(40) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    role VARCHAR(10) NOT NULL,
    name VARCHAR(60) NOT NULL,
    phone VARCHAR(35) NOT NULL DEFAULT '',
    bio VARCHAR(500) NOT NULL DEFAULT '',
    specialty VARCHAR(100) NOT NULL DEFAULT '',
    avatar VARCHAR(12) NOT NULL DEFAULT '',
    gender VARCHAR(20) NOT NULL DEFAULT '',
    active BOOLEAN NOT NULL DEFAULT TRUE,
    balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS gym_profile (
    user_id BIGINT PRIMARY KEY,
    email VARCHAR(160) NOT NULL DEFAULT '',
    training_goal VARCHAR(30) NOT NULL DEFAULT '',
    training_level VARCHAR(30) NOT NULL DEFAULT '',
    training_focus VARCHAR(120) NOT NULL DEFAULT '',
    preferred_time VARCHAR(30) NOT NULL DEFAULT '',
    weekly_sessions INT,
    coaching_years INT,
    credentials VARCHAR(180) NOT NULL DEFAULT '',
    department VARCHAR(80) NOT NULL DEFAULT '',
    job_title VARCHAR(80) NOT NULL DEFAULT '',
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS taxonomy (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    domain VARCHAR(20) NOT NULL,
    name VARCHAR(60) NOT NULL,
    UNIQUE(domain,name)
);
CREATE TABLE IF NOT EXISTS card_plan (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(80) NOT NULL,
    description VARCHAR(500) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    days INT NOT NULL,
    visits INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS member_card (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    plan_id BIGINT NOT NULL,
    opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    valid_until TIMESTAMP NOT NULL,
    remaining INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    UNIQUE(user_id,plan_id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id),
    FOREIGN KEY (plan_id) REFERENCES card_plan(id)
);
CREATE TABLE IF NOT EXISTS ledger (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    kind VARCHAR(20) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    note VARCHAR(200) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS course (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    proposer_id BIGINT,
    category_id BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL,
    description VARCHAR(2000) NOT NULL,
    difficulty VARCHAR(30) NOT NULL,
    duration INT NOT NULL,
    image VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL,
    review_note VARCHAR(250) NOT NULL DEFAULT '',
    FOREIGN KEY (proposer_id) REFERENCES gym_user(id),
    FOREIGN KEY (category_id) REFERENCES taxonomy(id)
);
CREATE TABLE IF NOT EXISTS course_session (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    course_id BIGINT NOT NULL,
    coach_id BIGINT NOT NULL,
    starts_at TIMESTAMP NOT NULL,
    ends_at TIMESTAMP NOT NULL,
    venue VARCHAR(100) NOT NULL,
    capacity INT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    FOREIGN KEY (course_id) REFERENCES course(id),
    FOREIGN KEY (coach_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS booking (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    session_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    card_id BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'BOOKED',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    checked_at TIMESTAMP,
    rating INT,
    UNIQUE(session_id,user_id),
    FOREIGN KEY (session_id) REFERENCES course_session(id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id),
    FOREIGN KEY (card_id) REFERENCES member_card(id)
);
CREATE TABLE IF NOT EXISTS gym_visit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    visit_day DATE NOT NULL,
    checked_at TIMESTAMP NOT NULL,
    UNIQUE(user_id,visit_day),
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS article (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    author_id BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    title VARCHAR(140) NOT NULL,
    tags VARCHAR(200) NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    image VARCHAR(30) NOT NULL DEFAULT 'journal',
    status VARCHAR(20) NOT NULL,
    review_note VARCHAR(250) NOT NULL DEFAULT '',
    views INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (author_id) REFERENCES gym_user(id),
    FOREIGN KEY (category_id) REFERENCES taxonomy(id)
);
CREATE TABLE IF NOT EXISTS article_comment (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    article_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    body VARCHAR(800) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (article_id) REFERENCES article(id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS article_reaction (
    article_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    kind VARCHAR(10) NOT NULL,
    PRIMARY KEY(article_id,user_id,kind),
    FOREIGN KEY (article_id) REFERENCES article(id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS report (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    article_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    reason VARCHAR(400) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(article_id,user_id),
    FOREIGN KEY (article_id) REFERENCES article(id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS competition (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT NOT NULL,
    title VARCHAR(100) NOT NULL,
    tags VARCHAR(200) NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    eligibility VARCHAR(300) NOT NULL DEFAULT '',
    venue VARCHAR(100) NOT NULL,
    opens_at TIMESTAMP NOT NULL,
    closes_at TIMESTAMP NOT NULL,
    starts_at TIMESTAMP NOT NULL,
    ends_at TIMESTAMP NOT NULL,
    capacity INT NOT NULL,
    direction VARCHAR(10) NOT NULL,
    score_unit VARCHAR(30) NOT NULL,
    coach_allowed BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    announced BOOLEAN NOT NULL DEFAULT FALSE,
    FOREIGN KEY (category_id) REFERENCES taxonomy(id)
);
CREATE TABLE IF NOT EXISTS entry (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    competition_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    name VARCHAR(60) NOT NULL,
    phone VARCHAR(35) NOT NULL,
    note VARCHAR(400) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    review_note VARCHAR(250) NOT NULL DEFAULT '',
    score DECIMAL(12,3),
    award VARCHAR(80) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(competition_id,user_id),
    FOREIGN KEY (competition_id) REFERENCES competition(id),
    FOREIGN KEY (user_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS feature (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(20) NOT NULL,
    target_id BIGINT NOT NULL,
    position INT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at TIMESTAMP,
    ends_at TIMESTAMP,
    caption VARCHAR(120) NOT NULL DEFAULT '',
    UNIQUE(kind,target_id)
);
CREATE TABLE IF NOT EXISTS audit_log (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    actor_id BIGINT NOT NULL,
    action VARCHAR(55) NOT NULL,
    detail VARCHAR(250) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (actor_id) REFERENCES gym_user(id)
);
CREATE TABLE IF NOT EXISTS gym_setting (
    setting_key VARCHAR(40) PRIMARY KEY,
    setting_value VARCHAR(500) NOT NULL
);

