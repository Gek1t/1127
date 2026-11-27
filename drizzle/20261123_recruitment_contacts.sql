CREATE TABLE IF NOT EXISTS club_recruitment_contacts (
 id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
 image TEXT NOT NULL, link TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO club_recruitment_contacts VALUES('president','社长微信','入会流程、社团方向与一般咨询','/recruitment/president.jpg','https://u.wechat.com/EEL2ezf_MHObdXFlEp0st9s?s=2',CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO club_recruitment_contacts VALUES('official','社团公众号','关注社团资讯与活动动态','/recruitment/official.jpg','http://weixin.qq.com/r/mp/ciedhUvE7BaTrQ-m93Jg',CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO club_recruitment_contacts VALUES('treasury','财政部部长微信','会费缴纳方式与财务咨询','/recruitment/treasury.png','https://u.wechat.com/EOiLei_hzeBMp8XG1x0xf3Q?s=2',CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO club_recruitment_contacts VALUES('group','咨询群','入群咨询，群二维码可由管理员更新','/recruitment/group.png','https://weixin.qq.com/g/AQYAAElZiLd84fg1j9JIIvNdC8sP0WQmwupYB-4gPujY4f4fNX909oYqPkPOWXno',CURRENT_TIMESTAMP);
INSERT OR IGNORE INTO club_recruitment_knowledge VALUES ('contacts','入会与咨询渠道','招新栏目下方提供社长微信、社团公众号、财政部部长微信和咨询群四个入口。入会流程可联系社长，会费缴纳方式可咨询财政部部长，最新社团资讯可查看公众号。',1,CURRENT_TIMESTAMP);
