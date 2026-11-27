"use client";

import { useRef } from "react";
import { CalendarDays, Clock3, MonitorPlay, Users, MessageCircle, Check, X } from "lucide-react";
import "./mcm-hub.css";

const schedule = [
  { date: "2026-12-12", label: "12 月 12 日", stage: "模型串讲", year: "2026" },
  { date: "2026-12-13", label: "12 月 13 日", stage: "模型串讲", year: "2026" },
  { date: "2026-12-26", label: "12 月 26 日", stage: "模型串讲", year: "2026" },
  { date: "2026-12-27", label: "12 月 27 日", stage: "模型串讲", year: "2026" },
  { date: "2027-01-09", label: "1 月 9 日", stage: "Modelic 实训", year: "2027" },
  { date: "2027-01-10", label: "1 月 10 日", stage: "Modelic 实训", year: "2027" },
  { date: "2027-01-23", label: "1 月 23 日", stage: "Modelic 实训", year: "2027" },
  { date: "2027-01-24", label: "1 月 24 日", stage: "Modelic 实训", year: "2027" },
];

export default function McmHub({ authenticated, onLogin, onMatch }: {
  authenticated: boolean; onLogin: () => void; onMatch: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!authenticated) return <section className="ic-section mcm-hub mcm-locked">
    <span className="mcm-eyebrow">MCM / ICM</span><h1>美赛专区</h1>
    <p>登录后查看培训安排、服务价格与咨询方式，也可以进入美赛组队。</p>
    <button className="ic-button" onClick={onLogin}>登录查看美赛专区</button>
  </section>;
  const consult = () => document.getElementById("mcm-consultation")?.scrollIntoView({ behavior: "smooth", block: "start" });
  return <section className="mcm-hub">
    <div className="mcm-hero">
      <div className="mcm-hero-copy">
        <span className="mcm-eyebrow">MCM / ICM · 2027 备赛</span>
        <h1>准备美赛，<br />先把计划排好。</h1>
        <p>找队友、了解培训安排，或单独咨询 Modelic 使用方案。需要的信息，都在这里。</p>
        <div className="mcm-actions"><button className="ic-button" onClick={onMatch}>进入美赛组队</button><button className="ic-button light" onClick={consult}>了解培训与价格</button></div>
        <span className="mcm-subtle">培训为自愿选择的付费合作服务，使用本站组队无需购买课程。</span>
      </div>
      <aside className="mcm-course-summary">
        <span className="mcm-eyebrow">备赛直播培训</span><h2>模型串讲<br /><span>＋ Modelic 实训</span></h2>
        <div className="mcm-metrics"><div><strong>8<span>场</span></strong><small>分两阶段开展</small></div><div><strong>20<span>小时</span></strong><small>每场 2.5 小时</small></div></div>
        <p><MonitorPlay size={18} /> 腾讯会议 · 线上直播</p><p><Check size={18} /> 含 3 个月 Modelic 使用</p>
      </aside>
    </div>

    <section className="mcm-block" aria-labelledby="mcm-schedule-title">
      <div className="mcm-section-heading"><div><span className="mcm-eyebrow">培训日程</span><h2 id="mcm-schedule-title">哪些天上课？</h2></div><p><Clock3 size={17} /> 每场 2.5 小时，共 20 小时</p></div>
      <div className="mcm-schedule">{["2026", "2027"].map(year => <div className="mcm-stage" key={year}>
        <div className="mcm-stage-heading"><CalendarDays size={21} /><h3>{year === "2026" ? "12 月 · 模型串讲" : "1 月 · Modelic 实训"}</h3><span>{year} 年</span></div>
        <div className="mcm-dates">{schedule.filter(item => item.year === year).map(item => <time key={item.date} dateTime={item.date}>{item.label}</time>)}</div>
        <p>{year === "2026" ? "4 场模型串讲，安排在 12 月的两个周末。" : "4 场 Modelic 实训，衔接后续备赛。"}</p>
      </div>)}</div>
      <p className="mcm-subtle">上课日期已确定；具体开课时段和腾讯会议入口请扫码咨询。</p>
    </section>

    <section className="mcm-block mcm-pricing" aria-labelledby="mcm-price-title">
      <div className="mcm-section-heading"><div><span className="mcm-eyebrow">培训费用</span><h2 id="mcm-price-title">一个人报名，还是和队友一起？</h2></div><p>以下均为人民币，按人收费</p></div>
      <div className="mcm-price-grid">
        {[{label:"全价",price:"1,600",description:"培训全价",featured:false},{label:"特惠价",price:"1,200",description:"优惠适用条件请咨询确认",featured:false},{label:"整队报名价",price:"900",description:"与队友整队报名，按每人计费",featured:true}].map(plan => <article className={"mcm-price-card"+(plan.featured?" featured":"")} key={plan.label}>
          <span className="mcm-plan-label">{plan.label}</span><p className="mcm-price"><span>¥</span>{plan.price}<small>/ 人</small></p><p>{plan.description}</p>
          <ul><li><Check size={16}/>8 场直播培训，共 20 小时</li><li><Check size={16}/>模型串讲与 Modelic 实训</li><li><Check size={16}/>3 个月 Modelic 使用</li></ul>
          <button className={"ic-button"+(plan.featured?"":" light")} onClick={consult}>咨询{plan.label}</button>
        </article>)}
      </div>
      <p className="mcm-subtle">培训费用与比赛官方报名费分开。报名条件、支付方式及退改规则请在付款前向咨询方确认。</p>
    </section>

    <section className="mcm-block mcm-software"><div><span className="mcm-eyebrow">Modelic 单独使用</span><h2>暂时不报课，只想使用 Modelic？</h2><p>也可以单独咨询订阅方案。参加上述培训已含 3 个月使用，无需为这段时间重复购买。</p></div>
      <div className="mcm-subscriptions"><div><span>半年使用</span><strong>¥500<small>/ 半年</small></strong></div><div><span>全年使用</span><strong>¥800<small>/ 年</small></strong></div></div>
      <p className="mcm-subtle">目前不提供按月付费。账号开通、使用范围与续费方式请扫码咨询。</p>
    </section>

    <section className="mcm-block mcm-contact" id="mcm-consultation"><div><span className="mcm-eyebrow">详细咨询</span><h2>想报课，或还有问题？<br />微信里聊清楚。</h2><p>扫码咨询课程、整队报名和 Modelic 使用方案。添加时可以备注“美赛咨询”，方便说明你的需求。</p>
      <div className="mcm-actions"><button className="ic-button" onClick={() => dialog.current?.showModal()}><MessageCircle size={18}/>放大咨询二维码</button><a className="ic-button light" href="/mcm/consultation.jpg" download="美赛咨询二维码.jpg">保存二维码</a></div>
      <span className="mcm-subtle">微信内可长按识别；其他浏览器可保存后，在微信扫一扫中从相册选择。</span>
    </div><figure><img src="/mcm/consultation.jpg" alt="美赛培训与 Modelic 详细咨询微信二维码" width="681" height="667"/><figcaption>美赛培训 · Modelic 使用咨询</figcaption></figure></section>

    <section className="mcm-block mcm-faq"><h2>你可能还想问</h2>
      <details><summary>还没有队友，可以先参加组队吗？</summary><p>可以。进入美赛组队，按队伍现有人数选择“未组队”“2 人”或“3 人”，按页面提示完成匹配或登记。购买培训不作为组队条件。</p><button className="ic-button light" onClick={onMatch}><Users size={17}/>进入美赛组队</button></details>
      <details><summary>900 元是整队总价吗？</summary><p>不是。900 元为整队报名时的每人价格，三人都按此价格报名合计为 2,700 元。具体报名条件请扫码确认。</p></details>
      <details><summary>课程提供比赛期间代做或获奖保证吗？</summary><p>这里提供的是备赛培训与工具使用方案，不作获奖保证。比赛作品需要由参赛队伍按官方规则独立完成，工具使用也须符合当届要求。</p></details>
      <details><summary>可以咨询获奖后的奖励吗？</summary><p>可以。奖励的适用范围、条件和形式请直接向咨询方确认，本页不作具体奖励承诺。</p></details>
    </section>
    <dialog ref={dialog} className="mcm-qr-dialog" onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}><div><button className="mcm-dialog-close" onClick={() => dialog.current?.close()} aria-label="关闭二维码"><X size={24}/></button><h2>微信扫码咨询</h2><img src="/mcm/consultation.jpg" alt="美赛详细咨询微信二维码" width="681" height="667"/><a className="ic-button light" href="/mcm/consultation.jpg" download="美赛咨询二维码.jpg">保存二维码</a></div></dialog>
  </section>;
}
