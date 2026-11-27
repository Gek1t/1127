export type Question={id:string;title:string;type:'single'|'multiple'|'rating'|'date'|'select'|'text';required:boolean;options:string[];max?:number};
export type Survey={id:string;title:string;description:string;category:string;status:'published'|'draft'|'closed';questions:Question[];createdAt?:string;updatedAt?:string;version:number;count?:number};
export const seedSurveys:Survey[]=[
{id:'mcm-2027',title:'2027 美赛组队意向调查',description:'寻找志同道合的队友，让每一种能力都被看见。告诉我们你的参赛计划与擅长方向，我们将据此组织后续组队活动。',category:'校园活动',status:'published',version:1,questions:[{id:'name',title:'你的姓名或昵称',type:'text',required:true,options:[]},{id:'role',title:'你最希望在团队中承担的方向',type:'single',required:true,options:['建模与问题分析','编程与数据处理','论文写作与表达','尚未确定，愿意尝试']},{id:'tools',title:'你使用过哪些工具？',type:'multiple',required:true,options:['Python','MATLAB','LaTeX','Excel','暂无经验']},{id:'grade',title:'你目前所在的年级',type:'select',required:true,options:['大一','大二','大三','大四','研究生']},{id:'date',title:'你希望从哪天开始备赛？',type:'date',required:true,options:[]},{id:'interest',title:'你对参加美赛的意愿有多强？',type:'rating',required:true,options:[],max:5}]},
{id:'campus-life',title:'校园生活体验与服务反馈',description:'从学习空间到日常服务，你的每一个想法，都可以让校园变得更好。',category:'体验反馈',status:'published',version:1,questions:[{id:'satisfaction',title:'你对校园生活的整体满意度',type:'rating',required:true,options:[],max:5},{id:'improve',title:'你最希望优先改善的服务',type:'select',required:true,options:['学习空间','餐饮服务','交通出行','文体活动']},{id:'suggestion',title:'还有什么想对我们说？',type:'text',required:false,options:[]}]},
{id:'workshop',title:'技术工作坊 · 学习需求调研',description:'下一场工作坊，由你参与决定。选择你感兴趣的技术方向和适合的时间。',category:'学习调研',status:'published',version:1,questions:[{id:'topic',title:'你感兴趣的工作坊主题',type:'multiple',required:true,options:['Python 入门','物联网项目实践','数据可视化','AI 应用开发']},{id:'level',title:'你目前的技术基础',type:'single',required:true,options:['零基础','了解基础概念','有项目经验']},{id:'day',title:'你希望参加的日期',type:'date',required:false,options:[]}]}
];
export function validateSurvey(s:any){
 if(!s||typeof s.title!=='string'||!s.title.trim()||s.title.length>120)throw Error('请填写 1–120 字的问卷标题');
 if(typeof s.description!=='string'||s.description.length>2000||typeof s.category!=='string'||s.category.length>30)throw Error('问卷描述或分类不合法');
 if(!['published','draft','closed'].includes(s.status)||!Array.isArray(s.questions)||s.questions.length<1||s.questions.length>50)throw Error('问卷应包含 1–50 道题');
 const ids=new Set();
 for(const q of s.questions){if(!q||typeof q.id!=='string'||!q.id||ids.has(q.id)||typeof q.title!=='string'||!q.title.trim()||q.title.length>300||typeof q.required!=='boolean'||!['single','multiple','rating','date','select','text'].includes(q.type))throw Error('题目配置无效');ids.add(q.id);if(['single','multiple','select'].includes(q.type)&&(!Array.isArray(q.options)||q.options.length<2||q.options.length>30||q.options.some((o:any)=>typeof o!=='string'||!o.trim()||o.length>200)||new Set(q.options).size!==q.options.length))throw Error('选择题需有 2–30 个不重复选项');if(q.type==='rating'&&(!Number.isInteger(q.max)||q.max<2||q.max>10))throw Error('评分上限应为 2–10');}
}
export function validateAnswers(s:Survey,a:any){
 if(!a||typeof a!=='object'||Array.isArray(a))throw Error('答案格式错误');
 if(Object.keys(a).some(k=>!s.questions.some(q=>q.id===k)))throw Error('答案包含未知题目');
 for(const q of s.questions){const v=a[q.id];const empty=v===undefined||v===null||v===''||(Array.isArray(v)&&v.length===0);if(empty){if(q.required)throw Error('请填写：'+q.title);continue;}
 if(['single','select'].includes(q.type)&&!q.options.includes(v))throw Error('选项无效：'+q.title);
 if(q.type==='multiple'&&(!Array.isArray(v)||new Set(v).size!==v.length||v.some(x=>!q.options.includes(x))))throw Error('多选答案无效');
 if(q.type==='rating'&&(!Number.isInteger(v)||v<1||v>(q.max||5)))throw Error('评分超出范围');
 if(q.type==='date'&&(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))throw Error('日期无效');
 if(q.type==='text'&&(typeof v!=='string'||v.length>2000||(q.required&&!v.trim())))throw Error('文字答案无效或超过 2000 字');
 }
}
