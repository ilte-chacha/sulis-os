const $=s=>document.querySelector(s), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const today=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const modules={
毕业论文:'阶段 章节 导师反馈 文献 修改历史 文件',
求职成长:'学习路线 PRD MVP 需求分析 竞品分析 AI评测 投递 JD匹配 面试题 简历 面试进度',
作品集:'项目 迭代 测试 截图',
健康:'睡眠 饮水 饮食 运动 身体状态 排便 就医 检查',
英语学习:'雅思口语 词汇 不背单词',
自媒体:'热点 穿搭 生活方式 个人成长 AI产品 灵感 视频脚本 拍摄计划 发布 数据 广告订单',
装修:'户型图 主卧 衣帽间 客厅 家具 预算 设计 拍摄基地',
知识库:'个人档案 学业 职业 项目 笔记 收藏',
每周复盘:'周报'}
const tabs=['日程','习惯','财务','空间','设置'], types=['任务','习惯','打卡','收入','支出','预算','储蓄目标','笔记','稍后','合作','档案','足迹','足迹设置','饮水','撤销饮水','组件设置']
let day=today(),page='日程',query='',actions=[],session=JSON.parse(localStorage.sulisSession||'null'),busy=false
let key='sulis-guest',db,raw
let syncError="",checkedAt=""
function load(){
 syncError=checkedAt=""
 key=session?'sulis-'+session.host+'-'+session.user.id:'sulis-guest'
 raw=localStorage.getItem(key)
 db=JSON.parse(raw)||{rev:0,dirty:false,rows:session?[]:['睡眠','饮水','规律饮食','运动','不背单词'].map(title=>({type:'习惯',title,date:today(),id:crypto.randomUUID()}))}
}
function snapshot(data){
 if(data.rows.length&&!localStorage.getItem(key+'-before12'))localStorage.setItem(key+'-before12',JSON.stringify(data))
}
function persist(next){
 if(localStorage.getItem(key)!==raw)throw Error('其他窗口已更新，请刷新')
 let value=JSON.stringify(next)
 localStorage.setItem(key,value);raw=value;db=next
}
function save(rows){
 snapshot(db)
 persist({...db,rows,dirty:true,baseline:session?(db.dirty?db.baseline:db.rows):undefined});render();sync()}
function put(x){save([...db.rows.filter(r=>r.id!==x.id),x])}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&shift(d,0)===d
const str=x=>typeof x==='string'&&x.trim()
function validate(x){
 if(x?.type==='足迹设置'&&(!Number.isFinite(x.goal)||typeof x.unit!=='string'||!colorOK(x.color)||!x.id.startsWith('cfg:')||!['数值','打卡','文字'].includes(x.mode)))throw Error('习惯设置错误')
 if(x?.type==='饮水'&&(!Number.isSafeInteger(x.ml)||x.ml<=0||!/^\d\d:\d\d$/.test(x.time)))throw Error('饮水数据错误')
 if(x?.type==='组件设置'&&!Array.isArray(x.ids))throw Error('组件设置错误')
 if(x?.type==='习惯'&&((x.times&&!/^([01]\d|2[0-3]):[0-5]\d( ([01]\d|2[0-3]):[0-5]\d)*$/.test(x.times))||(x.days&&!/^[一二三四五六日]+$/.test(x.days))))throw Error('提醒格式错误')
 if(!x||!validDate(x.date)||!str(x.title)||!types.includes(x.type)||!str(x.id))throw Error('记录格式错误')
 if(x.type==='任务'&&(!str(x.module)||!['P0','P1','P2'].includes(x.priority)||!Number.isInteger(x.minutes)||x.minutes<0||typeof x.done!=='boolean'))throw Error('请检查模块、优先级、分钟及完成状态')
 if(types.slice(3,7).includes(x.type)&&!(Number.isSafeInteger(x.cents)&&x.cents>0))throw Error('金额须为正数')
 for(let k of ['notes','criteria','source','module','category','link'])if(x[k]!=null&&typeof x[k]!=='string')throw Error(k+' 应为文本')
 if(period(x)&&(x.date>today()||x.end&&(!validDate(x.end)||x.end<x.date||x.end>today())))throw Error('请检查经期起止日期')
 if(x.link&&!/^https:\/\//i.test(x.link))throw Error('请填写 HTTPS 链接')
 if(x.deadline&&!validDate(x.deadline))throw Error('截止日期错误')
 if(x.type==='档案')return story(x.date,x.title,x)
 if(x.type==='合作'&&(!Number.isSafeInteger(x.fee)||!Number.isSafeInteger(x.received)||x.received<0||x.received>x.fee||x.received&&!validDate(x.paid)))throw Error('合作金额或日期错误')
 return x
}
function ingest(data){
 if(data.week)return importWeek(data)
 let skipped=0
 let rows=db.rows.slice(),n=rows.length
 if(data.version===1&&Array.isArray(data.rows)){
 let map=new Map(rows.map(x=>[x.id,x]))
 for(let x of data.rows)map.set(validate(x).id,x)
 if(!confirm('合并备份，同 ID 记录将更新，继续吗？'))return
 rows=[...map.values()]
 }else{
 if(!validDate(data.date)||!Array.isArray(data.tasks))throw Error('需要有效日期和 tasks 数组')
 for(let t of data.tasks){
 let x=validate({type:'任务',date:data.date,id:crypto.randomUUID(),module:t.module?.trim(),title:t.title?.trim(),priority:t.priority,minutes:t.minutes,done:t.done,criteria:t.standard??t.criteria??t.completionCriteria,deadline:t.deadline,result:t.result,source:t.source,notes:t.notes??t.note??t.description})
 if(routine(x)){skipped++;continue}
 if(!rows.some(r=>r.type==='任务'&&r.date===x.date&&r.title.trim()===x.title&&r.module.trim()===x.module))rows.push(x)
 }
 scope=0;priority=area='';day=data.date;page='日程'
 }
 save(rows);alert('导入完成，新增 '+(rows.length-n)+' 条，跳过生活事项 '+skipped+' 条')
}
function backup(rows=db.rows){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,rows})],{type:'application/json'}));a.download='Sulis-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
const btn=(title,fn,cls='')=>'<button type=button class="'+cls+'" data-i="'+(actions.push(fn)-1)+'">'+title+'</button>'
const card=(t,b,c='')=>'<article class="'+c+'"><h2>'+t+'</h2>'+b+'</article>'
const dialog=$('dialog'),form=$('form')
function modal(title,fields,submit,extra=''){
 const editing=fields.length>0
 form.innerHTML='<h2 tabindex="-1" autofocus>'+esc(title)+'</h2>'+fields.map(([name,label,v='',type='text'])=>{
 let tag=Array.isArray(type)?'<select name="'+name+'">'+type.map(o=>'<option '+(o===v?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select>':type==='area'?'<textarea name="'+name+'">'+esc(v)+'</textarea>':'<input name="'+name+'" type="'+type+'" value="'+esc(v)+'">'
 return '<label>'+label+tag+'</label>'
 }).join('')+'<div class="formExtras">'+extra+'</div><div class="dialogActions">'+(editing?btn('取消',()=>dialog.close())+'<button type=submit>确认</button>':btn('关闭',()=>dialog.close()))+'</div>'
 const extras=form.querySelector('.formExtras')
 if(editing)for(const b of extras.querySelectorAll('button')){
 if(/^(清除|删除|移除|撤销)/.test(b.textContent)){b.classList.add('secondaryReset');extras.append(b)}
 }
 form.onsubmit=async e=>{e.preventDefault();try{await submit(Object.fromEntries(new FormData(form)));dialog.close()}catch(err){alert(err.message)}}
 dialog.showModal();dialog.scrollTop=0
}
function imports(){
 modal('计划 / 备份 / 个人资料',[['json','粘贴 JSON','','area'],['file','或选择 JSON 文件','','file']],async f=>ingest(JSON.parse(f.file.size?await f.file.text():f.json)),btn('读取剪贴板并导入',async()=>{ingest(JSON.parse(await navigator.clipboard.readText()));dialog.close()}))
}
const templates={作品集:'背景\n用户痛点\n解决方案\n功能设计\n迭代\n测试结果\n成果',每周复盘:'本周成果\n问题\n遗漏事项\n下周目标',自媒体:'报价\n交付日期\n回款状态\n修改要求'}
const expenseCategories=["餐饮","购物","出行","娱乐","人情","必要支出"]
function edit(type,x={}) {
 if(type==='预算')return
 if(period(x))return periodForm(x)
 if(type==='足迹'&&x.hid==='diet')return dietForm({title:'饮食'},x.date)
 if(type==='档案'){day=x.date;go('每周复盘');return}
 if(type==='合作'||x.adIncome)return ad(db.rows.find(r=>r.id===x.id))
 if(['习惯','打卡','足迹','饮水','撤销饮水','组件设置','足迹设置','稍后'].includes(type))return go('习惯')
 let m=x.module||(modules[page]?page:'知识库'),fields=[['title',types.slice(3,7).includes(type)?'名称 / 用途':'名称',x.title],['date','日期 / 截止日',x.date||day,'date']]
 if(type==='任务')fields.push(['module','模块',x.module||(modules[page]?page:'日常')],['priority','优先级',x.priority||'P1',['P0','P1','P2']],['minutes','预计分钟',x.minutes??25,'number'],['criteria','完成标准',x.criteria],['source','来源',x.source])
 if(types.slice(3,7).includes(type))fields.push(['amount','金额（元）',x.cents?x.cents/100:''])
 if(type==='笔记')fields.push(['category','类型',x.category,modules[m].split(' ')],['tags','标签',x.tags],['link','文件 / 图片 / 来源 HTTPS 链接',x.link,'url'],['state','状态',x.state,['进行中','已完成','归档']])
 if(type==='任务')fields.push(['deadline','外部截止日期（可选）',x.deadline,'date'],['result','成果记录',x.result,'area'])
 if(type==='支出'){
 const old=x.category||x.title
 const choices=x.id&&old&&!expenseCategories.includes(old)?[old,...expenseCategories]:['请选择分类',...expenseCategories]
 fields=[['amount','金额（元）',x.cents?x.cents/100:''],['category','消费分类',x.id?old:'请选择分类',choices],['date','消费日期',x.date||day,'date']]
 }
 if(type==='收入')fields=[['amount','金额（元）',x.cents?x.cents/100:''],['category','收入分类',x.id?incomeName(x.category):'请选择分类',['请选择分类',...incomes]],['date','收入日期',x.date||day,'date']]
 fields.push(['notes',['支出','收入'].includes(type)?'备注（选填）':'备注 / 正文',x.notes??(type==='笔记'?templates[m]:''),'area'])
 modal(type,fields,f=>{
 if(type==='支出'){
 if(!expenseCategories.includes(f.category)&&!(x.id&&f.category===(x.category||x.title)))throw Error('请选择消费分类')
 if(!f.date||!(Number(f.amount)>0))throw Error('请填写日期和正金额')
 f.title=x.id&&x.title&&x.title!==x.category&&x.title!=='快捷支出'?x.title:f.category
 }
 if(type==='收入'){if(!incomes.includes(f.category)||!f.date||!(+f.amount>0))throw Error('请填写金额、分类和日期');f.title=x.title||f.category}
 let r={id:crypto.randomUUID(),module:m,done:false,...x,...f,title:f.title.trim(),type}
 if(type==='任务'){if(!f.minutes)throw Error('请填分钟');r.minutes=Number(f.minutes)}
 if('amount'in f){if(!/^\d+(\.\d{1,2})?$/.test(f.amount))throw Error('请填写最多两位小数');r.cents=Math.round(+f.amount*100)}
 if(r.category==='热点'&&!r.link)throw Error('请附可核实来源')
 if(type==='任务'&&routine(r))throw Error('请在生活足迹或财务中添加')
 if(type==='收入'&&r.category==='广告收入'&&db.rows.some(y=>y.type==='合作'&&y.paid===r.date&&y.received===r.cents))throw Error('同日同额合作已计入收入')
 put(validate(r))
 },x.id?(type==='任务'&&!x.done?btn('移到次日',()=>{put({...x,date:shift(x.date,1)});dialog.close()}):'')+btn('删除',()=>{if(confirm('确认删除此记录？')){save(db.rows.filter(a=>a.id!==x.id));dialog.close()}}):'')
 if(['支出','收入'].includes(type)){
 form.elements.amount.inputMode='decimal'
 const select=form.elements.category
 const choices=[...select.options].filter(o=>o.value!=='请选择分类')
 select.parentElement.outerHTML='<fieldset class=costPick><legend>'+(type==='收入'?'收入分类':'消费分类')+'</legend>'+choices.map(o=>'<label><input type=radio required name=category value="'+esc(o.value).replaceAll('"','&quot;')+'" '+(o.selected?'checked':'')+'><span>'+esc(o.value)+'</span></label>').join('')+'</fieldset>'
 form.elements.notes.style.height='66px'
 }
}
const sum=(a,k)=>a.reduce((s,x)=>s+(x[k]||0),0)
function list(a){return a.map(x=>'<div class="row item">'+(x.type==='任务'?btn(x.done?'✓':'○',()=>flip(x),x.done?'active':''):'')+btn((x.done?'<s>':'')+esc(x.title)+(x.done?'</s>':'')+'<br><small>'+[x.date,x.priority,x.type==="支出"?"":x.module,x.type==="支出"&&x.category===x.title?"":x.category||x.type,x.state,x.minutes!=null?x.minutes+' 分钟':'',x.cents?'¥'+(x.cents/100).toFixed(2):'',x.tags].filter(Boolean).map(esc).join(' · ')+'</small>','习惯'===x.type?()=>edit('习惯',x):()=>edit(x.type,x),'grow')+(x.link?'<a rel=noreferrer target=_blank href="'+esc(x.link)+'">打开 ↗</a>':'')+(x.type==='任务'&&!x.done?btn('次日',()=>put({...x,date:shift(x.date,1)})):'')+'</div>').join('')||'<small>还没有记录</small>'}
function go(t){page=t;query='';render();scrollTo(0,0)}
let scope=0,priority="",area=""
const icons=['M3 5h18v16H3z M7 3v4m10-4v4M3 10h18','M4 12l5 5L20 6','M3 5h18v15H3z M3 9h18m-6 5h3','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M12 2a10 10 0 1 0 .01 0 M8 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M5 19q7-7 14 0']
function agenda(daily,week,tasks,start,month,grid){
 const select=d=>{day=d;scope=0;render()}
 const view=[daily,week,tasks][scope].filter(x=>(!priority||priority===x.priority)&&(!area||area===x.module))
 if(scope)view.sort((a,b)=>a.date.localeCompare(b.date))

 const filter=()=>modal('筛选任务',[['p','优先级',priority||'不限',['不限','P0','P1','P2']],['m','模块',area||'不限',['不限',...new Set(tasks.map(x=>x.module))]]],f=>{priority=f.p==='不限'?'':f.p;area=f.m==='不限'?'':f.m;render()},btn('清除筛选',()=>{area=priority='';dialog.close();render()}))
 const days=Array.from('一二三四五六日',(w,i)=>{
 let d=shift(start,i)
 return btn(w+'<b>'+Number(d.slice(-2))+'</b>',()=>select(d),d===day?'chosen':d===today()?'now':'')
 }).join('')
 return '<div class=agenda><div class="row top"><h1>日程</h1>'+btn('＋ 新建',()=>edit('任务'),'active')+'</div>'+
 '<div class="row dates">'+btn('‹',()=>select(shift(day,-7)))+'<input aria-label="选择日期" type=date value="'+day+'">'+btn('›',()=>select(shift(day,7)))+'</div>'+
 '<div class=strip>'+days+'</div><div class=bar>'+['今天','本周','全部'].map((t,i)=>btn(t,()=>{scope=i;if(!i)day=today();render()},scope===i&&(i||day===today())?'on':'')).join('')+btn('筛选 ≡',filter,priority||area?'on':'')+btn('导入 JSON',imports)+'</div>'+
 (priority||area?btn(esc([priority,area].filter(Boolean).join(' · '))+' ×',()=>{priority=area='';render()}):'')+
 '<div class=columns><div>'+panels(view)+'</div><aside>'+btn('↗　每周成长档案',()=>go('每周复盘'))+'<details><summary>常用空间</summary>'+grid+'</details></aside></div></div>'
}
function render(){
 $("#portrait").src=portrait()
 $("#signature").textContent=personal().signature||""
 actions=[]
 $('nav').innerHTML=tabs.map((t,i)=>btn('<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+t,()=>go(t),t===page||t==='空间'&&modules[page]?'active':'')).join('')
 let rows=db.rows.filter(x=>x.id!=="sulis-profile-v1").reverse().filter(x=>!['习惯','稍后','撤销饮水','足迹设置','组件设置'].includes(x.type)).filter(x=>x.type!=='任务'||!routine(x)&&(x.done||x.date>=today())),tasks=rows.filter(x=>x.type==='任务').map(x=>x.done&&validDate(x.completed)?{...x,date:x.completed}:x).sort((a,b)=>a.priority.localeCompare(b.priority)),daily=tasks.filter(x=>x.date===day),month=day.slice(0,7),start=shift(day,-((new Date(day).getUTCDay()+6)%7)),week=tasks.filter(x=>x.date>=start&&x.date<shift(start,7))
 let h='<h1>'+(page==='日程'?(new Date().getHours()<12?'早上好':'你好')+'，'+esc(rows.find(x=>x.id==='profile')?.title||'向阳的你'):page==='每周复盘'?'每周成长档案':page)+'</h1><div class=row>'+btn('‹',()=>{day=shift(day,-1);render()})+'<input type=date value="'+day+'">'+btn('›',()=>{day=shift(day,1);render()})+btn('今天',()=>{day=today();render()})+'</div>'
 const grid='<div class=grid>'+Object.keys(modules).map((m,i)=>btn('<small>0'+(i+1)+'　↗</small><br>'+(m==='每周复盘'?'每周成长档案':m),()=>go(m))).join('')+'</div>'
 if(page==='日程'){
 h=agenda(daily,week,tasks,start,month,grid,rows)
 }else if(page==='习惯'){
 h=life()
 }else if(page==='财务'){
 rows=rows.concat(rows.filter(r=>r.type==='合作'&&r.received&&r.paid<=today()).flatMap(r=>{const entry=(date,cents)=>({...r,type:'收入',category:'广告收入',adIncome:true,cents,date});return r.priorAmount?[entry(r.priorPaid,r.priorAmount),entry(r.paid,r.received-r.priorAmount)]:[entry(r.paid,r.received)]}))
 let moneyTypes=['收入','支出','储蓄目标'],a=rows.filter(x=>moneyTypes.includes(x.type)&&x.date.startsWith(month)),total=(t,d='')=>sum(a.filter(x=>x.type===t&&x.date.endsWith(d)),'cents')/100
 let vals=Array.from({length:new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()},(_,i)=>total('支出','-'+String(i+1).padStart(2,'0')))
 h=finance(rows,a,month,total,vals)
 }else if(page==='空间'){
 h+=card('全局搜索', '<input id=q placeholder="搜索记录、标签、归档" value="'+esc(query)+'">'+btn('搜索',()=>{query=$('#q').value;render()})+(query?list(rows.filter(x=>x.type!=='预算'&&JSON.stringify(x).includes(query))):''))+grid
 }else if(modules[page]){
 let a=tasks.filter(x=>x.module===page)
 if(page==='每周复盘')h+=journal(start,week)
 else h+=card('任务',btn('＋ 添加任务',()=>edit('任务'))+list(a))+card('资料与记录',btn('＋ 新建记录',()=>edit('笔记'),'active')+list(rows.filter(x=>x.type==='笔记'&&x.module===page&&x.state!=='归档')))
 }else h='<div class=preferences><h1>设置</h1>'+settings()+'</div>'
 document.body.classList.toggle('finance',page==='财务')
 document.body.classList.toggle('tracking',page==='习惯')
 $('main').innerHTML=h

 if($('main input'))$('main input').onchange=e=>{if(validDate(e.target.value)){day=e.target.value;render()}}
 syncView()
}

const host='https://kenjutratwrpbuhnlnwu.supabase.co', apikey='sb_publishable_0K_DcFY45MroW__AhioNXw_UQ4PFOZL'
async function request(path,body,method=body?'POST':'GET',token){
 let r=await fetch(host+path,{method,headers:{apikey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token,Prefer:'return=representation'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)})
 let text=await r.text(),data=text?JSON.parse(text):{}
 if(!r.ok)throw Error(data.msg||data.message||data.error_description||r.status)
 return data
}
function setSession(s){scope=0;area=priority='';
 session=s?{host,user:{id:s.user.id},access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at}:null
 localStorage.sulisSession=JSON.stringify(session);load();go('日程')
}
function auth(signup){
 modal(signup?'注册 Sulis 账号':'登录 Sulis',[['email','邮箱','','email'],['password','密码','','password']],async f=>{
 if(busy)throw Error('正在同步')
 let s=await request('/auth/v1/'+(signup?'signup':'token?grant_type=password'),f)
 if(!s.access_token)return alert('请查收验证邮件后登录')
 setSession(s);sync()
 })
}
let conflict=false
async function sync(discard=false){
 if(!session||busy||dialog.open&&!db.dirty&&!discard)return
 busy=true
 const label=$('#status')
 try{
 if(localStorage.sulisSession!==JSON.stringify(session))throw Error('请刷新')
 if(session.expires_at<Date.now()/1000+90){
 let s=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token})
 session={...session,access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at}
 localStorage.sulisSession=JSON.stringify(session)
 }
 const api=(suffix='',body,method)=>request('/rest/v1/sulis_v1'+suffix,body,method,session.access_token)
 let snap=db
 if(!discard&&!snap.dirty){
 const [info]=await api('?select=revision')
 if(snap!==db||dialog.open)return
 if(!info){if(snap.rev||snap.rows.length)throw Error('未找到云端记录，已保留本机副本');syncError='';syncView();return}
 if(info.revision===snap.rev){checkedAt=new Date().toLocaleString();syncError='';syncView();return}
 }
 const [remote]=await api()
 if(snap!==db||dialog.open&&!db.dirty&&!discard)return
 if(discard||!db.dirty){
 if(discard||remote?.revision&&remote.revision!==db.rev){
 snapshot(db)
 let next={rev:remote?.revision||0,rows:(remote?.records||[]).map(validate),dirty:false}
 snapshot(next);persist(next);render()
 }
 }else{
 if((remote?.revision||0)!==db.rev){
 if(!remote||!db.baseline){conflict=true;throw Error('版本冲突，请备份')}
 const map=a=>new Map(a.map(x=>[x.id,x])),base=map(db.baseline),local=map(db.rows),merged=map(remote.records.map(validate))
 const eq=(x,y)=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)===JSON.stringify(y,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
 for(let id of new Set([...base.keys(),...local.keys()])){
 let a=base.get(id),b=local.get(id),c=merged.get(id)
 if(eq(a,b)||eq(b,c))continue
 if(!eq(a,c)){conflict=true;throw Error('同一记录存在不同修改，请先备份')}
 if(b)merged.set(id,b);else merged.delete(id)
 }
 persist({...db,rows:[...merged.values()],baseline:remote.records,rev:remote.revision});snap=db;render()
 }
 let rev=db.rev+1,body={revision:rev,records:db.rows}
 let result=await api(db.rev?'?revision=eq.'+db.rev:'',body,db.rev?'PATCH':'POST')
 if(!result.length)throw Error('版本冲突')
 persist({...db,rev,dirty:snap!==db,baseline:snap===db?undefined:snap.rows})
 }
 conflict=false;syncError='';checkedAt=new Date().toLocaleString();syncView()
 }catch(e){syncError=conflict?'版本冲突，请先备份':e.message||'无法连接云端';syncView()}
 finally{busy=false;if(pendingStorage)setTimeout(resume,0);if(db.dirty&&!conflict&&label.textContent==='待同步')setTimeout(()=>sync(),500)}
}
function settings(){
 return profileCard()+card('外观',btn('浅色',()=>appearance('light'),document.body.classList.contains('dark')?'':'active')+btn('深色',()=>appearance('dark'),document.body.classList.contains('dark')?'active':''))+card('账户与同步','<div id=syncInfo></div><p id=reason role=status></p>'+(session?''+btn('立即同步',()=>sync())+btn('取回云端',()=>{if(confirm('放弃本机未同步修改？'))sync(true)})+btn('退出并清除账户缓存',async()=>{
 if(busy||db.dirty)throw Error('请先同步或备份后取回云端')
 await request('/auth/v1/logout',{},'POST',session.access_token)
 localStorage.removeItem(key+'-before11');localStorage.removeItem(key+'-before12');localStorage.removeItem(key);setSession(null)
 }):'<p>本机试用区与账号隔离。登录前请先导出，登录后导入。仅在个人设备保存数据。</p>'+btn('登录',()=>auth(false),'active')+btn('注册',()=>auth(true))))+widgetHelp()+
 card('数据管理 · V1.4.4',(localStorage.getItem(key+'-before12')?btn('导出首次修改前快照',()=>backup(JSON.parse(localStorage.getItem(key+'-before12')).rows)):'')+btn('检查更新',()=>checkBuild(true))+btn('导出备份',()=>backup())+btn('导入 / 恢复',imports)+btn('清空记录',()=>{if(prompt('会同步清空当前空间。请输入「清空」')==='清空')save([])}))
}
document.onclick=async e=>{let b=e.target.closest('[data-i]');if(b)try{await actions[b.dataset.i]()}catch(err){alert(err.message)}}
document.body.classList.toggle('dark',localStorage.mode?localStorage.mode==='dark':matchMedia('(prefers-color-scheme: dark)').matches)
$('#theme').onclick=()=>appearance(document.body.classList.contains('dark')?'light':'dark')
$('#openProfile').onclick=()=>go('设置')
const incomes=['实习公司','广告收入','生活费','闲置转卖','其他']
const incomeName=c=>({'工资及实习收入':'实习公司','实习工资':'实习公司','闲置出售':'闲置转卖','其他收入':'其他'}[c]||c||'其他')
const groupNames=['学业与毕业论文','职业发展','AI产品技能','产品开发与作品','英语成长','自媒体创作','理想生活','其他成果']
const groups=['学业研究','职业发展','AI产品技能','产品创造','英语成长','自媒体创作','理想生活','其他个人成长']
function routine(x){
 const t=x.title.replace(/\s/g,'')
 return !x.adId&&(/^(收入|支出|财务|理财|个人财务)$/.test(x.module)||/^(起床喝水|下午喝水|轻量运动|广告收入|登记收入|记录收入|每日饮水|今日饮水)/.test(t)||models(db.rows).some(h=>h.title===t)||/^(每日|今天|今日|每天)?(记录|登记|整理)(今日|今天|当天|每日)?(账单|花销|收支|开销|消费|支出|饮水|睡眠)|^(每日|每天)?记一笔|^(早餐|午餐|晚餐|吃早饭|吃午饭|吃晚饭|早饭|午饭|晚饭|去运动|晚间运动|散步打卡|健身打卡|跑步打卡)/.test(t)||/^(每日|今天|今日|每天|按时|坚持|完成|定时|记录|规律|健康|准备|早晚|按时吃|提醒)*(喝水|饮水|补水|三餐|吃饭|吃?[早午晚][餐饭]|饮食|睡眠|睡觉|早睡|运动|锻炼|不背单词|记账|记帐|记录收支|记录开支|记录消费|记录支出|登记收支)(?!功能|模块|应用|产品|分析|设计|插件|研究)/.test(t)||/^(习惯|生活提醒|打卡|记账)$/.test(x.module)||db.rows.some(h=>h.type==='习惯'&&h.title===t))
}
function flip(x){
 put({...x,done:!x.done,completed:x.done?'':today()})
}
function panels(view){
 return ['核心目标','持续成长','自由探索'].map((label,i)=>{
 let p='P'+i
 if(priority&&priority!==p)return ''
 const lines=view.filter(x=>x.priority===p).map(x=>'<div class="line '+(x.done?'finished':'')+'">'+btn('<span role=checkbox aria-checked="'+x.done+'" aria-label="完成任务">'+(x.done?'✓':'')+'</span>',()=>flip(x),'tick')+'<details><summary><small>'+esc(x.module)+' · '+x.minutes+' 分钟 '+(scope?esc(x.date):'')+(x.deadline?' · 截止 '+esc(x.deadline):'')+'</small><br>'+esc(x.title)+'</summary><pre>说明　'+esc(x.notes||'—')+'\n标准　'+esc(x.criteria||'—')+'\n成果　'+esc(x.result||'—')+'</pre>'+btn('编辑 / 记录成果',()=>edit('任务',x))+'</details></div>').join('')
 return !lines&&day<today()&&!scope?'':card('<em class="'+p+'">'+p+'</em>　'+label,lines||btn('＋ 添加任务',()=>edit('任务',{priority:p})))
 }).join('')||'<p>没有已记录的成果</p>'
}
const daysOf='一二三四五六日'
const weekday=d=>(new Date(d).getUTCDay()+6)%7
const monday=d=>shift(d,-weekday(d))

const localDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
const clockCN=()=>new Date(Date.now()+28800000).toISOString().slice(11,16)
const plusDay=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const weekIndex=d=>(new Date(d).getUTCDay()+6)%7
const bases=[
 ['words','不背单词','#b7a0e1','数值','词'],
 ['diet','饮食','#91b498','打卡',''],
 ['meals','规律饮食','#ed998f','打卡','餐'],
 ['water','饮水','#75bfe6','数值','ml'],
 ['sleep','睡眠','#e5b651','数值','h'],['sport','运动','#72af97','打卡','']]
const aliases=[['不背单词'],[],['规律饮食','三餐','吃早餐','吃午餐','吃晚餐'],['饮水','喝水','起床喝水','下午喝水'],['睡眠','准备睡觉'],['运动','轻量运动']]
const simpleHabit=h=>['words','diet','sleep','sport'].includes(h.id)
function models(rows){
 let items=bases.map(([id,title,color,mode,unit],order)=>({id,title,color,mode,unit,order,goal:id==='water'?2000:0,legacy:[]}))
 for(let h of rows.filter(r=>r.type==='习惯')){
  
 let i=aliases.findIndex(names=>names.includes(h.title))
  if(i>=0)items[i].legacy.push(h.id)
  else items.push({id:'legacy-'+h.id,title:h.title,color:'#b09a81',mode:'打卡',unit:'',order:items.length,legacy:[h.id]})
 }
 for(let x of rows.filter(r=>r.type==='足迹设置')){
  let h=items.find(i=>'cfg:'+i.id===x.id)
  if(!h){h={id:x.id.slice(4),legacy:[]};items.push(h)}
  Object.assign(h,{title:x.title,color:x.color,mode:x.mode,unit:x.unit,goal:x.goal,order:x.order,hidden:x.hidden,removed:x.removed})
 }
 return items.filter(h=>!h.removed&&h.id!=='meals').sort((a,b)=>a.order-b.order).map((h,order)=>({...h,order}))
}
function chosen(rows){
 let hs=models(rows).filter(x=>!x.hidden),ids=(rows.find(r=>r.id==='life-widget')||{}).ids||[]
 return [...new Set([...ids,...hs.map(h=>h.id)])].map(id=>hs.find(h=>h.id===id)).filter(Boolean).slice(0,5)
}
function water(rows,date){
 let voided=new Set(rows.filter(x=>x.type==='撤销饮水').map(x=>x.ref))
 return rows.filter(x=>x.type==='饮水'&&x.date===date&&!voided.has(x.id)).sort((a,b)=>a.time.localeCompare(b.time)||a.stamp-b.stamp)
}
function drink(rows,undo,id){
 const date=localDay(),stamp=Date.now(),time=clockCN()
 if(undo){
 let last=water(rows,date).sort((a,b)=>b.stamp-a.stamp)[0]
 return last?{type:'撤销饮水',title:'撤销饮水',id,date,ref:last.id,stamp}:null
 }
 return {type:'饮水',id,date,time,stamp,ml:200,title:'饮水'}
}
function values(rows,h){
 const map=new Map(),voided=new Set(rows.filter(x=>x.type==='撤销饮水').map(x=>x.ref))
 for(const r of rows){
 if(r.type==='打卡'&&h.legacy.some(k=>r.id.startsWith(k+'@')))map.set(r.date,'✓')
 }
 for(const r of rows){
 if(h.id==='water'&&r.type==='饮水'&&!voided.has(r.id))map.set(r.date,(Number(map.get(r.date))||0)+r.ml)
 if(r.type==='足迹'&&r.hid===h.id){if(r.cleared)map.delete(r.date);else map.set(r.date,r.value||'✓')}
 }
 return d=>{
 let v=map.get(d)
 if(v==null)return ''
 if(simpleHabit(h))return '✓'
 if(h.id==='water'&&v!=='✓'){
 if(h.mode==='打卡')return '✓'
 if(h.mode==='文字'){const events=water(rows,d);return events.map(e=>e.notes||e.time).pop()||''}
 return v+'ml'
 }
 return v==='✓'?'✓':String(v)+(h.mode==='数值'||h.id==='meals'?h.unit:'')
 }
}


const colorOK=c=>/^#[0-9a-f]{6}$/i.test(c)
function cfg(h){
 return {type:'足迹设置',id:'cfg:'+h.id,date:today(),title:h.title,color:h.color,mode:h.mode,unit:h.unit,order:h.order,goal:h.goal||0,hidden:!!h.hidden,removed:!!h.removed}
}
function configure(h){
 const all=models(db.rows)
 const adding=!h
 h=h||{id:crypto.randomUUID(),color:'#ab91d0',mode:'打卡',order:all.length,unit:''}
 let w=h.id==='water'
 let fields=[['title','习惯名称',h.title],['color','颜色',h.color,'color'],['order','排列位置',h.order+1,'number']]
 if(!simpleHabit(h)){
 fields.push(['mode','记录方式',h.mode,['打卡','数值','文字']],['unit',w?'饮水统一单位 ml':'单位',h.unit])
 fields.push(['goal',w?'每日目标（ml）':'目标（可选）',h.goal||''])
 }
 modal('管理习惯',fields,f=>{
 if(simpleHabit(h))f.goal=h.goal||0
 if(!str(f.title)||all.some(x=>x.id!==h.id&&x.title===f.title.trim())||!colorOK(f.color)||!Number.isInteger(+f.order)||+f.order<1||!isFinite(+f.goal)||+f.goal<0||w&&!(Number.isSafeInteger(+f.goal)&&+f.goal>0))throw Error('请检查名称、排序和目标')
 if(w&&f.unit!=='ml')throw Error('饮水记录统一使用 ml，其他习惯可自由修改单位')
 let items=all.filter(x=>x.id!==h.id)
 items.splice(+f.order-1,0,{...h,...f,goal:+f.goal})
 let configs=items.map((x,order)=>cfg({...x,order}))
 save([...db.rows.filter(x=>!configs.some(c=>c.id===x.id)),...configs])
 },adding?'':btn(h.hidden?'显示':'隐藏',()=>{put(cfg({...h,hidden:!h.hidden}));dialog.close()})+btn('删除',()=>{if(confirm('从列表删除并保留原始记录？')){put(cfg({...h,removed:true}));dialog.close()}}))
}
function detail(h,date){
 if(simpleHabit(h)||h.mode==='打卡'&&h.id!=='water'){
 if(date>today())return
 const id='dot:'+h.id+':'+date,old=db.rows.find(x=>x.id===id)
 return put({...old,...(h.id==='sleep'?{time:clockCN()}:{}),type:'足迹',id,hid:h.id,title:h.title,date,value:old?.value||'✓',cleared:!!values(db.rows,h)(date)})
 }
 if(h.id==='water')return drinkDay(date)
 const id='dot:'+h.id+':'+date,old=db.rows.find(x=>x.id===id)||{}
 const entry={type:'足迹',date,title:h.title,hid:h.id,id}
 let fields=[]
 if(h.id==='meals'&&h.mode==='打卡')for(let m of ['早餐','午餐','晚餐'])fields.push([m,m,old[m],['未记录','已记录']])
 else if(h.mode!=='打卡')fields.push(['value',h.mode==='数值'?'数值 · '+esc(h.unit):'简短文字',old.value==='✓'?'':old.value])
 if(h.id==='sleep')fields.push(['time','入睡时间',old.time,'time'])
 fields.push(['notes',h.id==='sport'?'运动类型 / 备注':'备注',old.notes])
 modal(h.title+' · '+date,fields,f=>{
 if(h.mode==='数值'&&f.value&&(!Number.isFinite(+f.value)||+f.value<0))throw Error('请填写有效数值')
 if(f['早餐']){let n=['早餐','午餐','晚餐'].filter(k=>f[k]==='已记录').length;if(n)f.value=n+'/3'}
 put({...entry,...f})
 },btn('清除当天记录',()=>{put({...entry,cleared:true});dialog.close()}))
}
function waterForm(d,r){
 modal('饮水 · '+d,[['ml','饮水量（ml）',r?.ml||200,'number'],['time','时间',r?.time||clockCN(),'time'],['notes','文字记录',r?.notes]],f=>{
 if(!f.time||!Number.isSafeInteger(+f.ml)||+f.ml<=0)throw Error('请填写时间及正整数')
 put({...drink([],false,crypto.randomUUID()),...r,ml:+f.ml,time:f.time,notes:f.notes,date:d})
 },r?btn('移除这次',()=>{put({type:'撤销饮水',title:'撤销饮水',id:crypto.randomUUID(),ref:r.id,date:d,stamp:Date.now()});dialog.close()}):'')
}
function drinkDay(d){
 let a=water(db.rows,d)
 modal(d+' · '+sum(a,'ml')+' ml',[],()=>{},a.map(r=>btn(esc(r.time)+' · '+r.ml+' ml',()=>{dialog.close();waterForm(d,r)})).join('')+btn('添加记录',()=>{dialog.close();waterForm(d)}))
}
function quick(h){
 if(simpleHabit(h))return detail(h,today())
 if(h.id==='water')return put(drink(db.rows,false,crypto.randomUUID()))
 if(values(db.rows,h)(today()))return detail(h,today())
 put({type:'足迹',id:'dot:'+h.id+':'+today(),hid:h.id,date:today(),title:h.title,value:'✓'})
}

const period=r=>r.type==='笔记'&&r.kind==='cycle'
const periods=()=>db.rows.filter(period).sort((a,b)=>b.date.localeCompare(a.date))
const duration=(start,end)=>1+Math.round((Date.parse(end)-Date.parse(start))/86400000)
function periodForm(r={},finish=false){
 modal('记录经期',[['date','开始日期',r.date||today(),'date'],['end','结束日期（进行中留空）',finish?today():r.end||'','date'],['notes','备注（可选）',r.notes,'area']],f=>{
 const item={...r,...f,id:r.id||crypto.randomUUID(),type:'笔记',kind:'cycle',title:'经期记录',module:'健康',category:'生理周期'}
 validate(item)
 if(periods().some(x=>x.id!==item.id&&x.date<=(item.end||today())&&item.date<=(x.end||today())))throw Error('与已有经期重叠，请在经期日历里修改原记录')
 put(item)
 },r.id?btn('删除记录',()=>{if(confirm('删除这条经期记录？')){save(db.rows.filter(x=>x.id!==r.id));dialog.close()}}):'')
 for(const k of ['date','end'])form.elements[k].max=today()
}
function forecast(r,now=today()){
 if(!r?.end)return null
 const from=shift(r.date,28),next=shift(r.date,36)
 if(next<=r.end||next<now)return null
 return {from:from>r.end?from:shift(r.end,1),next}
}
const shortDay=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日'
function waterPanel(h){
 if(!h)return ''
 const events=water(db.rows,today()),ml=sum(events,'ml'),goal=h.goal||2000
 const level=64*Math.min(1,ml/goal),n=Math.min(24,Math.ceil(goal/200))
 const glass='<svg viewBox="0 0 90 96" aria-hidden="true"><defs><linearGradient id="wall"><stop stop-color="#9dcde8"/><stop offset=".22" stop-color="#fff"/><stop offset=".7" stop-color="#cceeff"/><stop offset="1" stop-color="#6396bc"/></linearGradient><linearGradient id="liquid"><stop stop-color="#62accd"/><stop offset=".35" stop-color="#a2e2f5"/><stop offset="1" stop-color="#4e99bf"/></linearGradient><clipPath id="cup"><path d="M14 14H76L68 80Q45 91 22 80Z"/></clipPath></defs><ellipse cx="45" cy="86" rx="26" ry="5" fill="#25435d" opacity=".14"/><g clip-path="url(#cup)"><rect width="90" height="90" fill="url(#wall)" opacity=".68"/>'+(ml?'<rect y="'+(82-level)+'" width="90" height="90" fill="url(#liquid)"/><ellipse cx="45" cy="'+(82-level)+'" rx="'+(23+level*.118)+'" ry="5" fill="#c1efff"/>':'')+'<path d="M22 23L27 62" stroke="white" stroke-width="4" opacity=".85" stroke-linecap="round"/></g><path d="M14 14L22 80Q45 91 68 80L76 14" fill="none" stroke="#729ebc" stroke-width="2"/><ellipse cx="45" cy="14" rx="31" ry="7" fill="#b5d8eb" stroke="#6598bc" stroke-width="2"/><ellipse cx="45" cy="15" rx="28" ry="5" fill="#eefaff" stroke="white"/></svg>'
 return '<section class=waterbox>'+btn(glass+'<span>＋ 200 ml</span>',()=>quick(h),'cup')+
 '<div><div class=row><b>今日饮水</b>'+(ml?btn('↶ 撤销',()=>{let r=drink(db.rows,true,crypto.randomUUID());if(r)put(r)},'undo'):'')+'</div>'+
 '<strong>'+ml+'</strong> <small>ml / '+goal+' ml</small><div class=beads>'+Array.from({length:n},(_,i)=>'<i class="'+(ml>=Math.min(goal,(i+1)*(n===24&&goal>4800?goal/n:200))?'lit':'')+'"></i>').join('')+'</div>'+
 btn('饮水明细',()=>drinkDay(today()))+btn('设置目标',()=>configure(h))+'</div></section>'
}
function markPeriodDay(d){
 if(!validDate(d)||d>today())return
 const rs=periods(),prev=shift(d,-1),next=shift(d,1)
 const r=rs.find(x=>x.date<=d&&d<=(x.end||today()))
 const before=rs.find(x=>x.end===prev),after=rs.find(x=>x.date===next)
 const remove=(...items)=>db.rows.filter(x=>!items.includes(x))
 if(r){
 const end=r.end||today()
 if(r.date===d&&end===d){
 if(r.notes&&!confirm('取消这一天也会删除本条备注，确定吗？'))return
 return save(remove(r))
 }
 if(r.date===d)return put({...r,date:next})
 if(end===d)return put({...r,end:prev})
 return save([...remove(r),{...r,end:prev},{...r,id:crypto.randomUUID(),date:next,notes:''}])
 }
 if(before&&after)return save([...remove(before,after),{...before,end:after.end,notes:[before.notes,after.notes].filter(Boolean).join('\n')}])
 if(before)return put({...before,end:d})
 if(after)return put({...after,date:d})
 put({id:crypto.randomUUID(),type:'笔记',kind:'cycle',title:'经期记录',module:'健康',category:'生理周期',date:d,end:d,notes:''})
}
function wordGoal(h){
 modal('每日单词目标',[['goal','每天学习多少词',h.goal||'','number']],f=>{
 const n=Number(f.goal)
 if(!Number.isSafeInteger(n)||n<1)throw Error('请输入正整数')
 put(cfg({...h,goal:n,unit:'词'}))
 },h.goal?btn('清除目标',()=>{put(cfg({...h,goal:0}));dialog.close()}):'')
}
function cycleCalendar(start=today().slice(0,7)+'-01'){
 const dt=new Date(start);dt.setUTCMonth(dt.getUTCMonth()+1)
 const end=dt.toISOString().slice(0,10),rs=periods()
 const prediction=forecast(rs[0])
 const open=d=>{dialog.close();cycleCalendar(d)}
 const info=prediction?'<p class=estimate>'+btn('预计下次开始 · '+prediction.next+' ›',()=>open(prediction.next.slice(0,7)+'-01'))+'<small>参考范围 '+prediction.from+' 至 '+prediction.next+'<br>从上次开始日推算 28–36 天，按 36 天重点标记。仅供参考。</small></p>':''
 const change=x=>{dialog.close();periodForm(x)}
 let cells='<i></i>'.repeat(weekIndex(start))
 for(let d=start;d<end;d=shift(d,1)){
 const r=rs.find(x=>x.date<=d&&d<=(x.end||today()))
 const mark=r?'marked':prediction&&d>=prediction.from&&d<=prediction.next?(d===prediction.next?'possible likely':'possible'):''
 cells+=d>today()?'<span class="'+mark+'">'+Number(d.slice(-2))+'</span>':btn(String(+d.slice(-2)),()=>{markPeriodDay(d);open(start)},mark)
 }
 form.innerHTML='<div class=rail><h2>经期日历</h2>'+btn('关闭',()=>dialog.close())+'</div><div class=rail>'+btn('‹',()=>open(shift(start,-1).slice(0,7)+'-01'))+start.slice(0,7)+btn('›',()=>open(end))+'</div><div class=cycleGrid>'+Array.from(daysOf,x=>'<small>'+x+'</small>').join('')+cells+'</div><small>点日期标粉，再点取消。连续日期自动合并，虚线为预测。</small>'+info+'<h3>历史记录</h3>'+rs.map((x,i)=>'<div class="item">'+btn(x.date+' 至 '+(x.end||'进行中')+' · '+duration(x.date,x.end||today())+' 天',()=>change(x))+(rs[i+1]?'<br><small>距上次开始 '+(duration(rs[i+1].date,x.date)-1)+' 天</small>':'')+'</div>').join('')+'<p><small>记录随账户同步，包含在完整 JSON 备份中。</small></p>'
 form.onsubmit=e=>e.preventDefault()
 dialog.showModal();dialog.scrollTop=0
}
const habitArt={sport:'M2 16H9L13 6L19 26L23 16H30',
 water:'M6 3h20l-2 26H8z M7 14q5-3 9 0t9 0',
 words:'M16 8Q10 4 3 6v20q7-2 13 2 6-4 13-2V6q-7-2-13 2v20 M7 12l5 1 M7 17l5 1',
 diet:'M3 15h26Q27 28 16 28T3 15Z M10 11Q5 8 10 4 M17 11Q12 8 17 4 M24 11Q19 8 24 4',
 sleep:'M27 21A12 12 0 0 1 11 5a12.5 12.5 0 1 0 16 16 M23 3v9 M18.5 7.5h9',
 other:'M16 3Q17 15 29 16Q17 17 16 29Q15 17 3 16Q15 15 16 3Z M25 2v6 M22 5h6',
 cycle:'M16 2C14 8 6 15 6 20a10 10 0 0 0 20 0C26 15 18 8 16 2Z M11 20q0 4 4 5'
}
// USDA FoodData Central SR Legacy, per 100g: fibre, protein, fat, carbs, kcal, NDB.
const foodTable=[["带皮烤鸭|烤鸭",0,18.99,28.35,0,337,5140],["小麦粉|面粉",2.7,10.33,.98,76.31,364,20081],["切达奶酪",0,22.87,33.31,3.37,403,1009],["全脂牛奶|牛奶",0,3.15,3.25,4.8,61,1077],["原味全脂酸奶|酸奶",0,3.47,3.25,4.66,61,1116],["生鸡蛋",0,12.56,9.51,0.72,143,1123],["水煮蛋|鸡蛋|煮鸡蛋",0,12.58,10.61,1.12,155,1129],["橄榄油",0,0,100,0,884,4053],["菜籽油",0,0,100,0,884,4582],["烤鸡胸肉|鸡胸肉|鸡胸",0,31.02,3.57,0,165,5064],["苹果",2.4,0.26,0.17,13.81,52,9003],["牛油果",6.7,2,14.66,8.53,160,9037],["香蕉",2.6,1.09,0.33,22.84,89,9040],["蓝莓",2.4,0.74,0.33,14.49,57,9050],["橙子",2.4,0.94,0.12,11.75,47,9200],["草莓",2,0.67,0.3,7.68,32,9316],["西瓜",0.4,0.61,0.15,7.55,30,9326],["水煮西兰花|西兰花",3.3,2.38,0.41,7.18,35,11091],["胡萝卜",2.8,0.93,0.24,9.58,41,11124],["熟甜玉米|玉米",2.4,3.41,1.5,20.98,96,11168],["黄瓜",0.5,0.65,0.11,3.63,15,11205],["白蘑菇",1,3.09,0.34,3.26,22,11260],["水煮土豆|土豆",1.8,1.71,0.1,20.01,86,11367],["菠菜",2.2,2.86,0.39,3.63,23,11457],["烤红薯|红薯",3.3,2.01,0.15,20.71,90,11508],["番茄|西红柿",1.2,0.88,0.2,3.89,18,11529],["杏仁",12.5,21.15,49.93,21.55,579,12061],["核桃",6.7,15.23,65.21,13.71,654,12155],["生三文鱼|三文鱼",0,19.84,6.34,0,142,15076],["熟虾|虾仁|虾",0,22.78,1.7,1.52,119,15151],["煮黑豆|黑豆",8.7,8.86,0.54,23.71,132,16015],["煮鹰嘴豆|鹰嘴豆",7.6,8.86,2.59,27.42,164,16057],["煮扁豆|扁豆",7.9,9.02,0.38,20.13,116,16070],["花生",8.5,25.8,49.24,16.13,567,16087],["嫩豆腐|豆腐",0.2,7.17,3.69,1.18,61,16127],["全麦面包",6,12.45,3.5,42.71,252,18075],["白糖",0,0,0,99.98,387,19335],["糙米饭",1.6,2.74,0.97,25.58,123,20037],["干燕麦|燕麦片|燕麦",10.6,16.89,6.9,66.27,389,20038],["白米饭|米饭",0.4,2.69,0.28,28.17,130,20045],["熟意面|意面",1.8,5.8,0.93,30.86,158,20121]]
const dishes={
 '米粥':['plain white rice porridge in a bowl','米饭70克'],
 '当季蔬菜':['cooked mixed green vegetables','西兰花60克,菠菜40克,菜籽油3克'],
 '烤鸭包':['steamed buns filled with roast duck','面粉25克,烤鸭15克,黄瓜5克'],
 '烤鸭卷':['peking duck pancake rolls','面粉15克,烤鸭15克,黄瓜5克'],
 '炒青菜':['stir fried leafy greens','菠菜120克,菜籽油5克'],
 '白米饭':['plain steamed rice in a bowl','米饭150克'],
 '番茄炒蛋':['scrambled eggs with tomatoes','番茄150克,鸡蛋100克,菜籽油8克'],
 '蛋炒饭':['egg fried rice','米饭200克,鸡蛋50克,菜籽油10克'],
 '鸡胸肉沙拉':['chicken salad','鸡胸肉100克,黄瓜80克,番茄80克,橄榄油5克'],
 '清炒西兰花':['stir fried broccoli','西兰花150克,菜籽油6克'],
 '三明治':['egg sandwich','全麦面包65克,鸡蛋50克,黄瓜30克'],
 '牛奶燕麦':['oatmeal with milk','燕麦40克,牛奶200克'],
 '鸡肉饭':['chicken and rice','鸡胸肉100克,米饭180克,西兰花60克,菜籽油6克'],
 '虾仁炒饭':['shrimp fried rice','虾仁80克,米饭200克,菜籽油10克'],
 '番茄意面':['tomato spaghetti','意面200克,番茄100克,橄榄油8克'],
 '米饭':['white rice','米饭150克'],'鸡蛋':['boiled egg','鸡蛋50克'],'苹果':['apple','苹果160克'],'香蕉':['banana','香蕉100克'],'豆腐':['tofu','豆腐120克'],'牛奶':['milk','牛奶250克'],'酸奶':['yogurt','酸奶150克'],'红薯':['sweet potato','红薯150克'],'玉米':['corn on the cob','玉米120克'],'全麦面包':['whole wheat bread','全麦面包35克']
}
function estimateDiet(input){
 const assumptions=[]
 input=input.split(/[，,、；;\n]+/).map(raw=>{
 const clean=raw.replace(/\s/g,'').replace('西红柿','番茄').replace('炒鸡蛋','炒蛋').replace(/^(白粥|大米粥|白米粥|稀饭)|白米粥|白粥|稀饭/,'米粥').replace(/时蔬|当季青菜|蔬菜(?!沙拉)/,m=>m==='蔬菜'?'蔬菜':'当季蔬菜')
 const match=clean.match(/^(半|小|大|一|二|两|三|四|五|六|七|八|九|十|\d+(?:\.\d+)?)(份|碗|个|只|杯|片|根|盘|块)(.+)$/)||clean.match(/^(.+?)(半|小|大|一|二|两|三|四|五|六|七|八|九|十|\d+(?:\.\d+)?)(份|碗|个|只|杯|片|根|盘|块)$/)
 const prefix=match&&/^(份|碗|个|只|杯|片|根|盘|块)$/.test(match[2])
 const name=match?match[prefix?3:1]:clean
 const q=match?match[prefix?1:2]:'一'
 const scale=({半:.5,小:.75,大:1.5,两:2})[q]??(Number(q)||'零一二三四五六七八九十'.indexOf(q))
 if(!(scale>0&&scale<=50))return raw
 if(!Object.hasOwn(dishes,name)){
 const row=foodTable.find(x=>x[0].split('|').includes(name))
 if(!row)return raw
 const g=({'菜籽油':5,'橄榄油':5,'白糖':5,'杏仁':15,'核桃':15,'花生':15,'干燕麦':40,'糙米饭':150,'生鸡蛋':50,'水煮蛋':50,'小麦粉':50})[row[0].split('|')[0]]||100
 assumptions.push(row[0].split('|')[0]+' × '+scale)
 return name+Number((scale*g).toFixed(2))+'克'
 }
 assumptions.push(name+' × '+scale)
 return dishes[name][1].replace(/\d+/g,n=>Number(n)*scale)
 }).join(',')
 const totals=[0,0,0,0,0],miss=[],items=[]
 for(const part of input.replace(/(克|g|碗|个)\s+(?=[\u4e00-\u9fff])/gi,'$1，').split(/[，,、；;\n]+/).map(s=>s.trim()).filter(Boolean)){
 const m=part.replace(/\s/g,'').match(/^([^0-9.]+)(\d+(?:\.\d+)?)(克|g|个|碗)$/i)
 const row=m&&foodTable.find(x=>x[0].split('|').includes(m[1]))
 const grams=row&&Number(m[2])*(m[3]==='个'?[1123,1129].includes(row[6])?50:0:m[3]==='碗'?[20037,20045].includes(row[6])?150:0:1)
 if(!grams||grams>10000){miss.push(part);continue}
 items.push(row[0].split('|')[0]+' '+Number(grams.toFixed(2))+'g')
 totals.forEach((_,i)=>totals[i]+=row[i+1]*grams/100)
 }
 return {items,miss,totals,assumptions}
}
const mealSlots=['早餐','中餐','晚餐','加餐']
const mealsOn=d=>db.rows.filter(x=>x.type==='足迹'&&x.hid==='diet'&&x.date===d&&!x.cleared)
function mealStats(rows){
 let totals=[0,0,0,0,0],partial=false,count=0
 for(const x of rows){
 const ai=Array.isArray(x.nutrients)&&x.nutrients.length===5&&x.nutrients.every(n=>Number.isFinite(n)&&n>=0&&n<=20000)
 const estimate=ai?null:estimateDiet(x.notes||'')
 if(!ai&&(!estimate.items.length||estimate.miss.length))partial=true
 if(ai||estimate.items.length)count++
 totals=totals.map((n,i)=>n+(ai?x.nutrients:estimate.totals)[i])
 }
 return {totals,partial,count}
}
function dietForm(h,date=today()){
 const rows=mealsOn(date),{totals:t,partial,count}=mealStats(rows)
 const back=()=>dietForm(h,date)
 const select=(meal,x)=>{
 const manual=()=>{
 modal(meal+' · '+shortDay(date),[['notes','食物与份量',x?.notes||'','area']],v=>{
 if(!v.notes.trim())throw Error('请填写吃了什么')
 const r={...x,id:x?.id||crypto.randomUUID(),title:'饮食',type:'足迹',hid:'diet',date,meal,notes:v.notes.trim(),value:'✓'}
 if(x?.notes!==r.notes){delete r.nutrients;delete r.tip}
 put(r)
 },'<div id="mealPreview"></div>'+btn('返回全天',back)+(x?btn('删除这条',()=>{if(confirm('删除这条饮食记录？')){dialog.close();save(db.rows.filter(r=>r.id!==x.id));back()}}):''))
 const field=form.elements.notes
 field.placeholder='米粥一碗，烤鸭包3个'
 const recent=[...new Set(db.rows.slice().reverse().filter(r=>r.hid==='diet'&&r.notes&&!r.cleared).map(r=>r.notes).filter(v=>v.length<40&&estimateDiet(v).items.length))].slice(0,4)
 field.oninput=()=>{
 const v=estimateDiet(field.value)
 $('#mealPreview').textContent=x?.nutrients&&field.value===x.notes?'豆包估算 · '+Math.round(x.nutrients[4])+' 千卡。修改食物后会改用本地估算。':(v.items.length?'本地粗估 · '+Math.round(v.totals[4])+' 千卡 ':'')+(v.miss.length?'未计入营养合计：'+v.miss.join('、')+'。仍可保存打卡。':'')
 }
 field.oninput()
 if(recent.length)field.parentElement.insertAdjacentHTML('afterend','<details class=recentMeals><summary>最近吃过</summary>'+recent.map(n=>btn(esc(n),()=>{field.value+=(field.value?'，':'')+n;field.oninput()})).join('')+'</details>')
 }
 if(x)return manual()
 const script=localStorage.getItem('sulisMealName')==='SulisMeal'?'SulisMeal':'sulis Meals'
 const launch='scriptable:///run/'+encodeURIComponent(script)+'?slot='+mealSlots.indexOf(meal)+'&date='+date
 modal(meal+' · '+shortDay(date),[],()=>{},'<div class=mealChoices><a class="active mealLaunch" href="'+launch+'">豆包 · 拍照 / 相册 / 文字</a>'+btn('手动记录',manual)+btn('返回全天',back)+'</div><small>豆包分析会把所选照片或文字发给火山方舟。<br>当前脚本 · '+script+' <a href="./meal.html?v=137" target="_blank" rel="noopener">安装说明 ↗</a></small>'+btn('切换为 '+(script==='SulisMeal'?'sulis Meals':'SulisMeal'),()=>{localStorage.setItem('sulisMealName',script==='SulisMeal'?'sulis Meals':'SulisMeal');select(meal)}))
 form.querySelector('.mealLaunch').onclick=e=>{
 if(!session){e.preventDefault();alert('请先在 Sulis 和 Scriptable 登录同一账号');return}
 dialog.close()
 }
 }
 const tip=rows.slice().reverse().find(r=>str(r.tip))?.tip
 const groups=mealSlots.concat(rows.some(x=>!mealSlots.includes(x.meal))?['未分餐次']:[])
 const summary='<section class=mealSum><small>'+(date===today()?'今日':'当日')+'营养摄入 · 估算</small><h2>'+(count?Math.round(t[4])+' 千卡':'暂无估算')+'</h2><div class=nutri>'+['蛋白质','脂肪','碳水','膳食纤维'].map((n,i)=>'<div><small>'+n+'</small><br>'+(count?t[[1,2,3,0][i]].toFixed(1)+'g':'—')+'</div>').join('')+'</div>'+(partial?'<small>有未识别食物，仅汇总已估算部分。</small>':'')+(count?'<p>下一餐参考 · '+esc(tip||'可以试试糙米饭配豆腐和时蔬')+'</p>':'')+'</section>'
 const nav='<div class=rail>'+btn('‹',()=>dietForm(h,shift(date,-1)))+'<b>'+date.slice(0,4)+'年'+shortDay(date)+'</b>'+(date<today()?btn('›',()=>dietForm(h,shift(date,1))):btn('今天',()=>dietForm(h)))+'</div>'
 modal('饮食',[],()=>{},nav+summary+groups.map(m=>{
 const items=rows.filter(x=>m==='未分餐次'?!mealSlots.includes(x.meal):x.meal===m)
 return '<section class=mealLine><div class=rail><b>'+m+'</b>'+(m==='未分餐次'?'':btn('＋ 添加',()=>select(m)))+'</div>'+items.map(x=>{const v=mealStats([x]);return btn(esc(x.notes||'已记录')+'<small>'+(v.count?'约 '+Math.round(v.totals[4])+' 千卡':'已记录')+' ›</small>',()=>select(m,x),'foodLine')}).join('')+'</section>'
 }).join(''))
}
function sleepStamp(d,t){return Date.parse(d+'T'+t+':00+08:00')}
function sleepCard(h,tile){
 const d=today(),y=shift(d,-1)
 const row=date=>db.rows.find(x=>x.id==='dot:sleep:'+date&&!x.cleared&&x.time)
 const current=row(d),last=row(y),r=current||last
 const waiting=r&&!r.wake&&Date.now()-sleepStamp(r.date,r.time)<86400000
 function record(date,time,end,wake){
 const id='dot:sleep:'+date,old=db.rows.find(x=>x.id===id)
 const start=sleepStamp(date,time),finish=wake?sleepStamp(end,wake):0
 if(!validDate(date)||!Number.isFinite(start)||start>Date.now())throw Error('请检查睡前日期和时间')
 if(wake&&(!Number.isFinite(finish)||finish<=start||finish>Date.now()||finish-start>=86400000))throw Error('请核对起床日期和时间，间隔应小于一天')
 put({...old,id,type:'足迹',hid:'sleep',title:h.title,date,time,wake,wakeDate:wake?end:'',value:'✓',cleared:false})
 }
 function edit(date){
 const old=row(date)
 modal('睡前记录 · '+date,[['time','放下手机',old?.time||'','time'],['end','起床日期',old?.wakeDate||today(),'date'],['wake','起床时间（留空表示还没起床）',old?.wake||'','time']],f=>record(date,f.time,f.end,f.wake),
 '<div class=row>'+btn('‹ 前一天',()=>edit(shift(date,-1)))+(date<today()?btn('后一天 ›',()=>edit(shift(date,1))):'')+(old?btn('撤销打卡',()=>{if(confirm('撤销这晚的记录？')){put({...old,cleared:true});dialog.close()}}):'')+'</div>')
 }
 let summary='补记 / 修改'
 if(r){
 const minutes=(sleepStamp(r.wakeDate,r.wake)-sleepStamp(r.date,r.time))/60000
 summary=r.wake?r.time+'–'+r.wake+' · 约'+Math.floor(minutes/60)+'时'+minutes%60+'分':r.time+' 已打卡'
 }
 return tile('sleep',h.title,btn(waiting?'我醒了':current?'修改记录':'我要睡了',()=>{
 if(waiting)return record(r.date,r.time,today(),clockCN())
 if(current||row(today()))return edit(today())
 record(today(),clockCN(),'','')
 },'tapTile'),'',btn(esc(summary),()=>edit(r?.date||y)))
}
function life(){
 const hs=models(db.rows),visible=hs.filter(h=>!h.hidden)
 const manage=()=>modal('管理习惯',[],()=>{},hs.map(h=>btn((h.hidden?'已隐藏 · ':'')+esc(h.title),()=>{dialog.close();configure(h)})).join('')+btn('＋ 新增习惯',()=>{dialog.close();configure()})+(hs.some(x=>x.id==='water')?'':btn('恢复饮水',()=>{dialog.close();save(db.rows.filter(x=>x.id!=='cfg:water'))})))
 const tile=(id,title,body,action,extra='')=>'<section class="dailyTile '+id+'">'+art(id)+'<div class=tileHead><b>'+esc(title)+'</b>'+extra+'</div>'+body+action+'</section>'
 const art=id=>'<svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+habitArt[id]+'"/></svg>'
 const singles=visible.filter(simpleHabit),others=visible.filter(h=>!simpleHabit(h)&&h.id!=='water')
 const check=(h,id)=>{
 if(id==='sleep')return sleepCard(h,tile)
 if(id==='diet'){
 const items=mealsOn(today())
 return tile('diet',h.title,btn(items.length?'查看 / 补记':'记录饮食',()=>dietForm(h),'tapTile'+(items.length?' checked':'')),'',btn(mealSlots.map(m=>(items.some(r=>r.meal===m)?'●':'○')+m[0]).join(' '),()=>dietForm(h)))
 }
 const v=values(db.rows,h)(today())
 return tile(id,h.title,btn('<span>'+(v?(v==='✓'?'✓ 已打卡':esc(v)):(h.mode==='打卡'||simpleHabit(h)?'打卡':'记录'))+'</span>',()=>detail(h,today()),'tapTile'+(v?' checked':'')),'',id==='other'?btn('···',more):id==='words'?btn(h.goal?'目标 '+h.goal+' 词':'设置目标',()=>wordGoal(h)):'')
 }
 const more=()=>modal('自定义习惯',[],()=>{},others.map(h=>btn(esc(h.title)+' '+esc(values(db.rows,h)(today())),()=>{dialog.close();detail(h,today())})).join('')+btn('＋ 新增习惯',()=>{dialog.close();configure()}))
 const waterCard=waterPanel(visible.find(h=>h.id==='water'))
 const recent=periods()[0],active=recent&&!recent.end,p=forecast(recent)
 const summary=active?'第 '+duration(recent.date,today())+' 天':p?'下次预计 '+shortDay(p.next):recent?'上次 '+duration(recent.date,recent.end)+' 天':'暂无记录'
 const cycle=tile('cycle','经期',btn('<span>'+summary+'</span>',()=>cycleCalendar(),'tapTile'),btn(active?'结束经期':'开始经期',()=>periodForm(active?recent:{},active),'amount'),btn('经期日历',()=>cycleCalendar()))
 const custom=others.length?check(others[0],'other'):tile('other','习惯',btn('<span>＋ 新增习惯</span>',()=>configure(),'tapTile'),'')
 return '<div class=dailyHome><div class=rail><h1>今日习惯</h1><small>'+shortDay(today())+'</small>'+btn('管理',manage)+'</div><div class=dailyGrid>'+waterCard+singles.sort((a,b)=>['words','sport','diet','sleep'].indexOf(a.id)-['words','sport','diet','sleep'].indexOf(b.id)).map(h=>check(h,h.id)).join('')+cycle+custom+'</div><div class=rail>'+btn('健康记录',()=>go('健康'))+'</div></div>'
}
function widgetPrefs(){
 let list=models(db.rows).filter(x=>!x.hidden),picked=chosen(db.rows)
 let names=list.map((h,i)=>(i+1)+' · '+h.title)
 modal('生活足迹 · 按顺序选择',picked.flatMap((h,i)=>[['slot'+i,'第 '+(i+1)+' 行',names[list.findIndex(x=>x.id===h.id)],names],['right'+i,'右侧文字（留空显示实时值）',db.rows.find(r=>r.id==='life-widget')?.labels?.[h.id]||'']]),f=>{
 let ids=picked.map((h,i)=>list[names.indexOf(f['slot'+i])].id)
 if(new Set(ids).size!==ids.length)throw Error('请勿重复选择')
 put({type:'组件设置',title:'生活足迹',id:'life-widget',date:today(),ids,labels:Object.fromEntries(ids.map((id,i)=>[id,f['right'+i].trim().slice(0,14)]))})
 })
}
function widgetHelp(){
 return card('iPhone 小组件','<p><a href="./life.html?v=140" target="_blank" rel="noopener">中号生活足迹 · 安装与配置</a></p>'+btn('选择生活足迹展示项',widgetPrefs)+btn('复制今日饮水脚本',async()=>{let r=await fetch('./Sulis.js?v=144');if(!r.ok)throw Error('请联网后重试');let code=await r.text();if(!code.includes('快捷饮水 1.4.4'))throw Error('脚本不可用');try{await navigator.clipboard.writeText(code);alert('已复制，在 Scriptable 中替换原饮水脚本并保存')}catch{modal('全选并复制',[['code','脚本',code,'area']],()=>{})}})+'<p><a href="./water.html?v=144" target="_blank" rel="noopener">饮水快捷指令配置</a> · 每次 200 ml，系统决定组件刷新时间。</p>')
}
let lastDay=today()
function pulse(){
 if(document.hidden||dialog.open)return
 if(lastDay!==today()){if(day===lastDay)day=today();lastDay=today();render()}
}

const cents=v=>/^\d+(\.\d{1,2})?$/.test(v)?Math.round(+v*100):0
function ad(x={}){
 modal('广告合作',[['title','品牌名称',x.title],['amount','合作金额（元）',x.fee/100||'']],f=>{
 const fee=cents(f.amount.trim()),title=f.title.trim()
 if(!title||!Number.isSafeInteger(fee)||!fee||fee<(x.received||0)||x.received&&x.received===x.fee&&fee!==x.fee)throw Error('请检查品牌和金额，已到账金额不可改动')
 if(db.rows.some(y=>y.type==='合作'&&y.id!==x.id&&y.title===title&&y.fee===fee&&y.date===(x.date||today()))&&!confirm('同日已有同品牌同金额合作，确定是另一笔吗？'))return
 put({...x,title,fee,amount:f.amount,id:x.id||crypto.randomUUID(),type:'合作',date:x.date||today(),received:x.received||0,stage:x.stage||'执行中'})
 },x.id?btn('删除合作',()=>{if(confirm('同时移除该笔收入和未完成交付任务？')){save(db.rows.filter(r=>r.id!==x.id&&(r.adId!==x.id||r.done)));dialog.close()}}):'')
 form.elements.amount.inputMode='decimal'
}
function receive(id){
 const x=db.rows.find(r=>r.id===id&&r.type==='合作')
 if(!x||x.received>=x.fee||x.stage==='取消')return
 if(db.rows.some(y=>y.type==='收入'&&y.category==='广告收入'&&y.date===today()&&y.cents===x.fee))return alert('已有同日同额广告收入，请先核对明细')
 if(confirm('确认 '+x.title+' 已到账 ¥'+((x.fee-x.received)/100).toFixed(2)+'？'))put({...x,...(x.received?{priorPaid:x.paid,priorAmount:x.received}:{}),stage:'已结束',paid:today(),received:x.fee})
}
function finance(rows,a,month,total,vals){
 const ads=rows.filter(x=>x.type==='合作'),due=ads.filter(x=>!['洽谈','取消'].includes(x.stage)&&x.fee>x.received)
 const money=n=>'¥'+n.toFixed(2)
 const panel=(title,html)=>{
 form.innerHTML='<div class=rail><h2>'+title+'</h2>'+btn('关闭',()=>dialog.close())+'</div>'+html
 form.onsubmit=e=>e.preventDefault()
 dialog.showModal()
 dialog.scrollTop=0
 }
 const partners=()=>panel('广告合作',ads.map(x=>'<div class="row item">'+btn(esc(x.title)+' · '+money(x.fee/100),()=>{dialog.close();ad(x)},'grow')+(x.stage==='取消'?'已取消':x.received===x.fee?'<small>已到账</small>':btn('确认到账',()=>{dialog.close();receive(x.id)},'active'))+'</div>').join('')||'<small>暂无合作</small>')
 const details=()=>panel(month+' 收支明细',btn('导出本月',()=>backup([...new Set(a.map(x=>x.adIncome?db.rows.find(y=>y.id===x.id):x))]))+'<h3>收入分类</h3>'+incomes.map(c=>'<div class=rail><small>'+c+'</small>'+money(sum(a.filter(x=>x.type==='收入'&&incomeName(x.category)===c),'cents')/100)+'</div>').join('')+'<h3>全部记录</h3>'+list(a))
 const spent=a.filter(x=>x.type==='支出'&&x.date===day)
 const daily=()=>panel(day+' 支出',list(spent)+'<p><a href="./expense.html?v=136" target="_blank" rel="noopener">设置 iPhone 快捷记支出 ↗</a></p>')
 const box=(n,title,link,open,body)=>card('<em class=P'+n+'>0'+(n+1)+'</em>'+title+btn(link+' ›',open,'more'),body)
 const chart=vals.map((v,i)=>'<i class="'+(i+1===+day.slice(-2)?'selected':'')+'" title="'+(i+1)+'日 '+money(v)+'" style="height:'+Math.max(4,100*v/Math.max(.01,...vals))+'%"></i>').join('')
 const select=d=>{day=d;render()}
 return '<div class=accounts><div class=rail><h1>财务</h1>'+btn('今天',()=>select(today()))+'</div><div class=rail>'+btn('‹',()=>select(shift(day,-1)))+'<input type=date value="'+day+'">'+btn('›',()=>select(shift(day,1)))+'</div>'+
 box(0,'广告合作','全部合作',partners,'<div class=rail><div><small>待到账 · '+due.length+' 笔</small><strong>'+money(due.reduce((s,x)=>s+x.fee-x.received,0)/100)+'</strong></div>'+btn('＋ 新增合作',()=>ad(),'active')+'</div>')+
 box(1,'每日支出','当日明细',daily,'<div class=rail><div><small>'+shortDay(day)+' · '+spent.length+' 笔</small><strong>'+money(sum(spent,'cents')/100)+'</strong></div>'+btn('＋ 支出',()=>edit('支出'),'active')+'</div><div class=spark aria-label="本月每日支出">'+chart+'</div><div class=axis><span>1 日</span><span>本月每日支出</span><span>'+vals.length+' 日</span></div>')+
 box(2,'月度收支',month+' 明细',details,'<div class=totals>'+['收入','支出','储蓄目标'].map(t=>'<div><small>'+t+'</small><b>'+money(total(t))+'</b></div>').join('')+'</div><div class=rail>'+btn('＋ 收入',()=>edit('收入'))+btn('＋ 储蓄目标',()=>edit('储蓄目标'))+'</div>')+expenseRing(a)+'</div>'
}

function classify(x){
 const s=x.module+' '+x.title
 return groups[/论文|研究|学业/.test(s)?0:/面试|简历|投递|求职岗位/.test(s)?1:/作品集|开发|迭代/.test(s)?3:/AI|PRD|MVP|产品|竞品/.test(s)?2:/求职|职业/.test(s)?1:/英语|雅思/.test(s)?4:/自媒体|视频/.test(s)?5:/健康|装修|生活/.test(s)?6:7]
}
const parts=['completed','learned','output','next','project','image','projectURL']
const labels=['完成了什么','学会了什么','产出了什么','下一步','关联项目或作品','图片 HTTPS 链接','项目 HTTPS 链接']
async function thumbnail(file){
 const src=URL.createObjectURL(file)
 try{
 const img=new Image();img.src=src;await img.decode()
 const c=document.createElement('canvas'),ratio=Math.min(1,640/Math.max(img.width,img.height))
 c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio))
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 return c.toDataURL('image/jpeg',0.68)
 }finally{URL.revokeObjectURL(src)}
}
function story(date,g,f){
 g=groups[groupNames.indexOf(g)]||g
 if(f.projectURL&&!/^https:\/\//i.test(f.projectURL)||!groups.includes(g)||!parts.slice(0,3).some(k=>str(f[k]))||parts.some(k=>f[k]!=null&&typeof f[k]!=='string')||f.image&&!/^https:\/\//i.test(f.image))throw Error('请填写真实成果、正确分类及有效图片链接')
 return {type:'档案',id:'week-'+date+'-'+g,title:g,date,photo:typeof f.photo==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.photo)?f.photo:'',...Object.fromEntries(parts.map(k=>[k,f[k]||'']))}
}
function importWeek(data){
 if(!validDate(data.week)||!Array.isArray(data.sections)||!data.sections.length)throw Error('需要 week 和 sections')
 let date=monday(data.week),a=data.sections.map(f=>story(date,f.category,f))
 if(new Set(a.map(x=>x.id)).size!==a.length)throw Error('分类重复')
 let ids=new Set(a.map(x=>x.id))
 if(db.rows.some(r=>ids.has(r.id))&&!confirm('更新这些分类的已保存文字？'))return
 save([...db.rows.filter(r=>!ids.has(r.id)),...a]);day=date;go('每周复盘')
}
function journal(start,week){
 let projects=db.rows.filter(x=>x.type==='笔记'&&x.module==='作品集')
 function compose(g,f){
 modal('成长档案 · '+start,[['category','分类',groupNames[groups.indexOf(g)],g?[groupNames[groups.indexOf(g)]]:groupNames],...parts.map((k,i)=>[k,labels[i],f[k],i<4?'area':i===4?[...new Set(['',...projects.map(x=>x.title),f.project||''])]:'url']),['photo','补充图片（压缩缩略图）','','file'],...(f.photo?[['keep','已有图片','保留',['保留','移除']]]:[])],async v=>{
 v.photo=v.photo.size?await thumbnail(v.photo):v.keep==='保留'?f.photo:''
 let x=story(start,v.category,v)
 if(!g&&db.rows.some(r=>r.id===x.id))throw Error('已有该分类，请直接编辑')
 put(x)
 },f.id?btn('删除存档',()=>{if(confirm('仅删除保存的文字，任务成果仍保留。')){save(db.rows.filter(r=>r.id!==f.id));dialog.close()}}):'')
 }
 return card(start+' 至 '+shift(start,6),btn('上一周',()=>{day=shift(start,-7);render()})+btn('下一周',()=>{day=shift(start,7);render()})+btn('补充成果',()=>compose('',{}))+btn('导入 AI 复盘',imports))+
 groups.map(g=>{
 let a=week.filter(x=>x.done&&classify(x)===g)
 let stored=db.rows.find(x=>x.type==='档案'&&x.title===g&&x.date===start)
 if(!stored&&!a.length)return ''
 let f=stored||{completed:a.map(x=>x.title).join('\n'),output:a.map(x=>x.result).filter(Boolean).join('\n')}
 let project=projects.find(x=>x.title===f.project)
 return card(groupNames[groups.indexOf(g)],(f.photo?'<img alt="成果图片" style="width:100%" src="'+esc(f.photo)+'">':'')+parts.map((k,i)=>!f[k]?'':i===6?'<a target=_blank rel=noreferrer href="'+esc(f.projectURL)+'">项目链接 ↗</a>':i===5?'<a target=_blank rel=noreferrer href="'+esc(f.image)+'">查看图片 ↗</a>':i===4&&project?btn(esc(f.project),()=>edit('笔记',project)):'<small>'+labels[i]+'</small><pre>'+esc(f[k])+'</pre>').join('')+
 (stored&&a.length?'<details><summary>本周任务成果</summary>'+a.map(x=>'<p>'+esc(x.title)+' '+esc(x.result)+'</p>').join('')+'</details>':'')+btn(stored?'编辑存档':'补充并保存',()=>compose(g,f)))
 }).join('')+card('原有复盘笔记',btn('新建笔记',()=>edit('笔记'))+list(db.rows.filter(x=>x.type==='笔记'&&x.module==='每周复盘')))
}
load();try{snapshot(db)}catch{alert('浏览器空间不足，请先导出数据备份。')}render();sync()
setInterval(pulse,15000)
let pendingStorage=false
function resume(){
 if(document.hidden||dialog.open)return
 if(pendingStorage){
 if(busy)return
 pendingStorage=false
 session=JSON.parse(localStorage.sulisSession||'null')
 load();render()
 }
 pulse()
 if(!$('main').childElementCount)render()
 sync()
}
dialog.addEventListener('close',()=>{if(!dialog.open){form.innerHTML='';form.onsubmit=null;if(pendingStorage)resume()}})
document.addEventListener('visibilitychange',resume)
addEventListener('pageshow',e=>{if(e.persisted)resume()})
pulse()
addEventListener('online',()=>sync())
addEventListener('storage',e=>{if(e.key==='sulisSession'||e.key===key){pendingStorage=true;resume()}})
setInterval(()=>{if(!document.hidden&&!dialog.open)sync()},30000)
async function checkBuild(manual=false){
 try{
 const reg=await navigator.serviceWorker.getRegistration()
 if(!reg)throw Error()
 await reg.update()
 if(manual)alert(reg.installing||reg.waiting?'正在更新，完成后请点击顶部提示。':$('#upgrade').hidden?'未发现新的安装包。':'点击顶部提示打开新版。')
 }catch{if(manual)alert('暂时无法检查更新，请联网后重试。')}
}
if('serviceWorker'in navigator&&location.protocol!=='file:'){
 const sw=navigator.serviceWorker
 const showBuild=e=>{if(e.data?.sulisBuild&&e.data.sulisBuild!=='144')$('#upgrade').hidden=false}
 const inspect=()=>sw.controller?.postMessage('sulis-build')
 sw.addEventListener('message',showBuild)
 sw.addEventListener('controllerchange',inspect)
 $('#upgrade').onclick=()=>{if(dialog.open||busy||session&&db.dirty)return alert('请先保存修改并完成同步。');location.reload()}
 sw.register('./sw.js',{updateViaCache:'none'}).then(inspect).catch(()=>{})
 let previous=Date.now()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){inspect();if(Date.now()-previous>60000){previous=Date.now();checkBuild()}}})
}

function expenseRing(rows){
 const colors=['#496e66','#8d83ad','#d58953','#c47c79','#bb7797','#7099af','#969690']
 const labels=[...expenseCategories]
 if(rows.some(r=>r.type==='支出'&&!expenseCategories.includes(r.category)))labels.push('历史分类')
 const cents=labels.map(c=>sum(rows.filter(r=>r.type==='支出'&&(expenseCategories.includes(r.category)?r.category:'历史分类')===c),'cents'))
 const total=cents.reduce((a,b)=>a+b,0)
 let start=0
 const gradient=cents.map((n,i)=>{let from=start;start+=100*n/(total||1);return colors[i]+' '+from+'% '+start+'%'}).join(',')
 return card('支出构成','<div class=expenses><div class=ring style="background:'+(total?'conic-gradient('+gradient+')':'var(--soft)')+'"><span>'+(total?'¥'+(total/100).toFixed(2):'暂无支出')+'</span></div><div>'+labels.map((c,i)=>'<p><i style="background:'+colors[i]+'"></i>'+c+'<b>¥'+cents[i]/100+'</b> '+(total?Math.round(1000*cents[i]/total)/10+'%':'—')+'</p>').join('')+'</div></div>')
}

function appearance(mode){
 localStorage.mode=mode;document.body.classList.toggle('dark',mode==='dark')
 if(page==='设置'&&!dialog.open)render()
}
function syncView(){
 const state=!session?'仅本机':syncError?'同步失败':db.dirty?'待同步':checkedAt?'已同步':'待核对'
 $('#status').textContent=state
 if(!$('#syncInfo'))return
 $('#syncInfo').innerHTML=[['云端账户',session?'已登录':'未登录'],['PWA',state],['上次核对成功',checkedAt||'本次尚无记录'],['iPhone 小组件','暂无刷新回执']].map(([k,v])=>'<div class=rail><small>'+k+'</small>'+esc(v)+'</div>').join('')
 $('#reason').textContent=syncError
}
function personal(){return db.rows.find(x=>x.id==='sulis-profile-v1')||{}}
function portrait(){
 const src=personal().avatar
 return typeof src==='string'&&/^data:image[/]jpeg;base64,[a-z0-9+/=]+$/i.test(src)?src:'notebook.png'
}
function profileCard(){
 const p=personal()
 return '<article class=identity>'+btn('<img alt="更换头像" src="'+portrait()+'">',editPicture,'face')+'<div><h2>'+esc(p.title||db.rows.find(x=>x.id==='profile')?.title||'Sulis')+'</h2></div><div class=rail>'+btn('更换头像',editPicture)+btn('编辑资料',editPersonal,'active')+'</div></article>'
}
function saveProfile(fields,old){
 if(JSON.stringify(old)!==JSON.stringify(personal()))throw Error('个人资料已有更新，请重新打开编辑。')
 put(validate({id:'sulis-profile-v1',type:'笔记',title:db.rows.find(x=>x.id==='profile')?.title||'Sulis',date:today(),...old,...fields}))
}
function editPersonal(){
 const p=personal()
 modal('编辑资料',[['title','昵称',p.title||db.rows.find(x=>x.id==='profile')?.title||'Sulis'],['signature','个性签名',p.signature||'','area']],f=>{
 if(!f.title.trim())throw Error('请输入昵称')
 saveProfile({title:f.title.trim(),signature:f.signature.trim()},p)
 })
}
function editPicture(){
 const p=personal()
 modal('更换头像',[['image','选择本地照片','','file']],()=>{
 if(!ready)throw Error('请先选择可读取的图片')
 saveProfile({avatar:c.toDataURL('image/jpeg',0.86)},p)
 },'<div class=crop><canvas width=256 height=256 hidden></canvas><small role=status>选图后拖动调整位置，滑动缩放</small><input aria-label="缩放" type=range min=1 max=4 step=0.01 value=1></div>')
 const file=form.elements.image,c=$('.crop canvas'),g=c.getContext('2d'),zoom=$('.crop input'),note=$('.crop small')
 file.accept='image/*'
 let img,ready=false,last,x=0,y=0
 function draw(){
 if(!ready)return
 const scale=256*zoom.value/Math.min(img.width,img.height),w=img.width*scale,h=img.height*scale
 x=Math.max(128-w/2,Math.min(w/2-128,x));y=Math.max(128-h/2,Math.min(h/2-128,y))
 g.fillStyle='#fff';g.fillRect(0,0,256,256);g.drawImage(img,128-w/2+x,128-h/2+y,w,h)
 }
 file.onchange=async()=>{
 ready=false;c.hidden=true
 const f=file.files[0];if(!f)return
 const url=URL.createObjectURL(f),pic=new Image()
 try{pic.src=url;await pic.decode();if(file.files[0]!==f)return
 img=pic;ready=true;c.hidden=false;x=y=0;zoom.value=1;draw();note.textContent='拖动调整位置，滑动缩放'
 }catch{note.textContent='无法读取，请换一张照片'}finally{URL.revokeObjectURL(url)}
 }
 zoom.oninput=draw;c.onpointerdown=e=>{last=e;c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(!last||!c.hasPointerCapture(e.pointerId))return
 x+=(e.clientX-last.clientX)*256/c.clientWidth;y+=(e.clientY-last.clientY)*256/c.clientWidth;last=e;draw()}
}
