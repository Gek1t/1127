CREATE TABLE IF NOT EXISTS club_recruitment_knowledge (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0,1)),
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO club_recruitment_knowledge VALUES
('joining','招新对象与时间','物联网社面向所有人招新，随时可以入会。具体入社手续请咨询社团管理员。',1,CURRENT_TIMESTAMP),
('fee','入会会费','会费为 50 元。会费周期、缴费方式及其他费用安排尚未提供，请向社团管理员确认。',1,CURRENT_TIMESTAMP),
('directions','社团探索方向','社团开展嵌入式与智能硬件、AI 与物联网应用、学生自主项目及竞赛实践。具体项目和招募安排以官网发布的信息为准。',1,CURRENT_TIMESTAMP),
('website','官网功能与使用','官网 iotclubtc.com 提供能力测评、竞赛通知、互选组队、问卷、活动报名、往期活动分享和学生项目登记。成员功能供内部社员使用，账号由管理员开通。美赛只是竞赛之一。',1,CURRENT_TIMESTAMP);
