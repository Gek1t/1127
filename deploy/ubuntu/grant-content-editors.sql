INSERT OR IGNORE INTO club_content_editors (account_id)
SELECT id FROM club_accounts
WHERE username IN ('yaxuanfeng','zaiyuanyu','zehangwang','dengkezhang','ruochenli');
SELECT a.username FROM club_content_editors e JOIN club_accounts a ON a.id=e.account_id
WHERE a.username IN ('yaxuanfeng','zaiyuanyu','zehangwang','dengkezhang','ruochenli')
ORDER BY a.username;
