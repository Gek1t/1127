"use client";
import { Cpu, Flag, Users, MessageCircle, CalendarDays, ClipboardList } from "lucide-react";
const entries = [
 {title:"项目探索",text:"浏览项目方向，了解参与方式。",view:"projects",filter:"all",Icon:Cpu,label:"PROJECTS"},
 {title:"竞赛通知",text:"按方向筛选比赛，查看时间与难度。",view:"events",filter:"competition",Icon:Flag,label:"COMPETITIONS"},
 {title:"竞赛组队",text:"寻找队友，查看自己的组队进度。",view:"matching",filter:"all",Icon:Users,label:"TEAM UP"},
 {title:"美赛专区",text:"查看培训日程、价格和咨询方式。",view:"mcm",filter:"all",Icon:ClipboardList,label:"MCM / ICM"},
 {title:"活动报名",text:"查看开放报名的活动与培训。",view:"activities",filter:"all",Icon:CalendarDays,label:"ACTIVITIES"},
 {title:"加入我们",text:"询问入会、活动和社团相关问题。",view:"recruitment",filter:"all",Icon:MessageCircle,label:"JOIN THE CLUB"},
];
export default function EngineeringDashboard({onNavigate,authenticated}:{onNavigate:(view:string,filter?:string)=>void;authenticated:boolean}){
 return <section className="ic-engineering-launch" aria-labelledby="engineering-launch-title">
  <div className="ic-engineering-launch-head"><div><span className="ic-kicker">IOT CLUB / 工作空间</span><h2 id="engineering-launch-title">你想先做什么？</h2></div><p>{authenticated?"已登录，可以进入成员功能。":"项目与活动可直接浏览，竞赛与组队请先登录。"}</p></div>
  <div className="ic-engineering-launch-grid">{entries.map(({title,text,view,filter,Icon,label})=><button key={view} onClick={()=>onNavigate(view,filter)}><span className="ic-launch-icon"><Icon size={25} strokeWidth={1.6}/></span><span className="ic-launch-label">{label}</span><h3>{title}</h3><p>{text}</p></button>)}</div>
 </section>;
}
