"use client";

import { useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { clubApi } from "./club-admin";

export default function MemberAccess({
  change,
  forced,
  onLogin,
  onChanged,
  onAdmin,
}: {
  change: boolean;
  forced: boolean;
  onLogin: () => Promise<void>;
  onChanged: () => void;
  onAdmin: () => void;
}) {
  const [recover, setRecover] = useState(false);
  const [recoveredUsername, setRecoveredUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <section className="ic-section ic-member-access">
      <form
        className="ic-registration-form"
        key={change ? "change" : recover ? "recover" : "login"}
        onSubmit={async (event) => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          setBusy(true);
          setError("");
          try {
            if (change) {
              if (fields.get("newPassword") !== fields.get("confirmation"))
                throw new Error("两次输入的新密码不一致。");
              await clubApi("account/change-password", "POST", {
                currentPassword: fields.get("currentPassword"),
                newPassword: fields.get("newPassword"),
              });
              onChanged();
            } else if (recover) {
              const result = await clubApi("account/lookup", "POST", { studentId: fields.get("studentId") });
              setRecoveredUsername(result.username);
            } else {
              await clubApi("account/login", "POST", {
                username: fields.get("username"),
                password: fields.get("password"),
              });
              await onLogin();
            }
          } catch (e) {
            setError(e instanceof Error ? e.message : "操作失败，请重试。");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="ic-form-heading">
          <LockKeyhole size={24} />
          <h1>{change ? "修改密码" : recover ? "找回账号" : "成员登录"}</h1>
        </div>
        <p>
          {change
            ? forced ? "首次登录或使用临时密码后，请先设置自己的密码。" : "验证当前密码后，设置新密码。"
            : recover ? "输入自己的学号查询登录账号。"
              : "请使用管理员提供的账号登录和初始密码。"}
        </p>
        {recoveredUsername && recover ? (
          <p role="status" className="ic-callout">你的登录账号是 <strong>{recoveredUsername}</strong>。请使用原密码登录。</p>
        ) : (
          <>
            {!change && !recover && (
              <label>账号<input name="username" autoComplete="username" maxLength={100} required /></label>
            )}
            {recover && (
              <label>学号
                <input name="studentId" autoComplete="off" maxLength={40} required />
              </label>
            )}
            {!recover && (
              <label>{change ? "当前密码" : "密码"}
                <input name={change ? "currentPassword" : "password"} type="password" autoComplete="current-password" maxLength={128} required />
              </label>
            )}
            {change && (
              <>
                <label>新密码（至少 6 个字符）<input name="newPassword" type="password" autoComplete="new-password" minLength={6} maxLength={128} required /></label>
                <label>确认新密码<input name="confirmation" type="password" autoComplete="new-password" minLength={6} maxLength={128} required /></label>
              </>
            )}
            {error && <p role="alert" className="ic-callout error">{error}</p>}
            <button className="ic-button" disabled={busy}>
              {busy ? "正在处理…" : change ? "保存新密码" : recover ? "查询账号" : "登录"}
              <ArrowRight size={16} />
            </button>
          </>
        )}
        {!change && (
          <div className="ic-actions">
            <button type="button" className="ic-text-link" disabled={busy}
              onClick={() => { setRecover(!recover); setRecoveredUsername(""); setError(""); }}>
              {recover ? "返回登录" : "忘记登录账号？"}
            </button>
            {!recover && <button type="button" className="ic-text-link" onClick={onAdmin}>管理员入口</button>}
          </div>
        )}
      </form>
    </section>
  );
}
