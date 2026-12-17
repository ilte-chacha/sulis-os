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
const tabs=['日程','习惯','财务','空间','设置'], types=['任务','习惯','打卡','收入','支出','预算','储蓄目标','笔记']
let day=today(),page='日程',query='',actions=[],session=JSON.parse(localStorage.sulisSession||'null'),busy=false
let key='sulis-guest',db,raw
function load(){
 key=session?'sulis-'+session.host+'-'+session.user.id:'sulis-guest'
 raw=localStorage.getItem(key)
 db=JSON.parse(raw)||{rev:0,dirty:false,rows:session?[]:['睡眠','饮水','规律饮食','运动','不背单词'].map(title=>({type:'习惯',title,date:today(),id:crypto.randomUUID()}))}
}
function persist(next){
 if(localStorage.getItem(key)!==raw)throw Error('其他窗口已更新，请刷新')
 let value=JSON.stringify(next)
 localStorage.setItem(key,value);raw=value;db=next
}
function save(rows){persist({...db,rows,dirty:true});render();sync()}
function put(x){save([...db.rows.filter(r=>r.id!==x.id),x])}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&isFinite(Date.parse(d))&&shift(d,0)===d
const str=x=>typeof x==='string'&&x.trim()
function validate(x){
 if(!x||!validDate(x.date)||!str(x.title)||!types.includes(x.type)||!str(x.id))throw Error('记录格式错误')
 if(x.type==='任务'&&(!str(x.module)||!['P0','P1','P2'].includes(x.priority)||!Number.isInteger(x.minutes)||x.minutes<0||typeof x.done!=='boolean'))throw Error('请检查模块、优先级、分钟及完成状态')
 if(types.slice(3,7).includes(x.type)&&!(Number.isSafeInteger(x.cents)&&x.cents>0))throw Error('金额须为正数')
 for(let k of ['notes','criteria','source','module','category','link'])if(x[k]!=null&&typeof x[k]!=='string')throw Error(k+' 应为文本')
 if(x.link&&!/^https:\/\//i.test(x.link))throw Error('请填写 HTTPS 链接')
 return x
}
function ingest(data){
 let rows=db.rows.slice(),n=rows.length
 if(data.version===1&&Array.isArray(data.rows)){
 let map=new Map(rows.map(x=>[x.id,x]))
 for(let x of data.rows)map.set(validate(x).id,x)
 if(!confirm('合并备份，同 ID 记录将更新，继续吗？'))return
 rows=[...map.values()]
 }else{
 if(!validDate(data.date)||!Array.isArray(data.tasks))throw Error('需要有效日期和 tasks 数组')
 for(let t of data.tasks){
 let x=validate({type:'任务',date:data.date,id:crypto.randomUUID(),module:t.module?.trim(),title:t.title?.trim(),priority:t.priority,minutes:t.minutes,done:t.done,criteria:t.criteria??t.completionCriteria,source:t.source,notes:t.notes??t.note})
 if(!rows.some(r=>r.type==='任务'&&r.date===x.date&&r.title.trim()===x.title&&r.module.trim()===x.module))rows.push(x)
 }
 scope=0;priority=area='';day=data.date;page='日程'
 }
 save(rows);alert('导入完成，新增 '+(rows.length-n)+' 条')
}
function backup(rows=db.rows){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,rows})],{type:'application/json'}));a.download='Sulis-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
const btn=(title,fn,cls='')=>'<button type=button class="'+cls+'" data-i="'+(actions.push(fn)-1)+'">'+title+'</button>'
const card=(t,b,c='')=>'<article class="'+c+'"><h2>'+t+'</h2>'+b+'</article>'
const dialog=$('dialog'),form=$('form')
function modal(title,fields,submit,extra=''){
 form.innerHTML='<h2>'+esc(title)+'</h2>'+fields.map(([name,label,v='',type='text'])=>{
 let tag=Array.isArray(type)?'<select name="'+name+'">'+type.map(o=>'<option '+(o===v?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select>':type==='area'?'<textarea name="'+name+'">'+esc(v)+'</textarea>':'<input name="'+name+'" type="'+type+'" value="'+esc(v)+'">'
 return '<label>'+label+tag+'</label>'
 }).join('')+extra+'<div class=row><button type=submit>确认</button>'+btn('取消',()=>dialog.close())+'</div>'
 form.onsubmit=async e=>{e.preventDefault();try{await submit(Object.fromEntries(new FormData(form)));dialog.close()}catch(err){alert(err.message)}}
 dialog.showModal()
}
function imports(){
 modal('计划 / 备份 / 个人资料',[['json','粘贴 JSON','','area'],['file','或选择 JSON 文件','','file']],async f=>ingest(JSON.parse(f.file.size?await f.file.text():f.json)),btn('读取剪贴板并导入',async()=>{ingest(JSON.parse(await navigator.clipboard.readText()));dialog.close()}))
}
const templates={作品集:'背景\n用户痛点\n解决方案\n功能设计\n迭代\n测试结果\n成果',每周复盘:'本周成果\n问题\n遗漏事项\n下周目标',自媒体:'报价\n交付日期\n回款状态\n修改要求'}
function edit(type,x={}) {
 let m=x.module||(modules[page]?page:'知识库'),fields=[['title',types.slice(3,7).includes(type)?'自定义分类 / 名称':'名称',x.title],['date','日期 / 截止日',x.date||day,'date']]
 if(type==='任务')fields.push(['module','模块',x.module||(modules[page]?page:'日常')],['priority','优先级',x.priority||'P1',['P0','P1','P2']],['minutes','预计分钟',x.minutes??25,'number'],['criteria','完成标准',x.criteria],['source','来源',x.source])
 if(types.slice(3,7).includes(type))fields.push(['amount','金额（元）',x.cents?x.cents/100:''])
 if(type==='笔记')fields.push(['category','类型',x.category,modules[m].split(' ')],['tags','标签',x.tags],['link','文件 / 图片 / 来源 HTTPS 链接',x.link,'url'],['state','状态',x.state,['进行中','已完成','归档']])
 fields.push(['notes','备注 / 正文',x.notes??(type==='笔记'?templates[m]:''),'area'])
 modal(type,fields,f=>{
 let r={id:crypto.randomUUID(),module:m,done:false,...x,...f,title:f.title.trim(),type}
 if(type==='任务'){if(!f.minutes)throw Error('请填分钟');r.minutes=Number(f.minutes)}
 if('amount'in f){if(!/^\d+(\.\d{1,2})?$/.test(f.amount))throw Error('请填写最多两位小数');r.cents=Math.round(+f.amount*100)}
 if(r.category==='热点'&&!r.link)throw Error('请附可核实来源')
 put(validate(r))
 },x.id?(type==='任务'&&!x.done?btn('移到次日',()=>{put({...x,date:shift(x.date,1)});dialog.close()}):'')+btn('删除',()=>{if(confirm('确认删除此记录？')){save(db.rows.filter(a=>a.id!==x.id));dialog.close()}}):'')
}
const sum=(a,k)=>a.reduce((s,x)=>s+(x[k]||0),0)
function stats(a){
 let b=a.filter(x=>x.done),p=a.length?Math.round(100*b.length/a.length):0
 return '<b>'+p+'%</b>　完成 '+b.length+' / '+a.length+'　·　预计 '+sum(a,'minutes')+' 分钟<progress max=100 value='+p+'></progress>'
}
function list(a){return a.map(x=>'<div class="row item">'+(x.type==='任务'?btn(x.done?'✓':'○',()=>put({...x,done:!x.done}),x.done?'active':''):'')+btn((x.done?'<s>':'')+esc(x.title)+(x.done?'</s>':'')+'<br><small>'+[x.date,x.priority,x.module,x.category||x.type,x.state,x.minutes!=null?x.minutes+' 分钟':'',x.cents?'¥'+(x.cents/100).toFixed(2):'',x.tags].filter(Boolean).map(esc).join(' · ')+'</small>','习惯'===x.type?()=>edit('习惯',x):()=>edit(x.type,x),'grow')+(x.link?'<a rel=noreferrer target=_blank href="'+esc(x.link)+'">打开 ↗</a>':'')+(x.type==='任务'&&!x.done?btn('次日',()=>put({...x,date:shift(x.date,1)})):'')+'</div>').join('')||'<small>还没有记录</small>'}
function go(t){page=t;query='';render();scrollTo(0,0)}
let scope=0,priority="",area=""
const icons=['M3 5h18v16H3z M7 3v4m10-4v4M3 10h18','M4 12l5 5L20 6','M3 5h18v15H3z M3 9h18m-6 5h3','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M12 2a10 10 0 1 0 .01 0 M8 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M5 19q7-7 14 0']
function agenda(daily,week,tasks,start,month,grid){
 const select=d=>{day=d;scope=0;render()}
 const view=[daily,week,tasks][scope].filter(x=>(!priority||priority===x.priority)&&(!area||area===x.module))
 if(scope)view.sort((a,b)=>a.date.localeCompare(b.date))
 const todo=view.filter(x=>!x.done),done=view.filter(x=>x.done),pct=view.length?Math.round(done.length*100/view.length):0
 const filter=()=>modal('筛选任务',[['p','优先级',priority||'不限',['不限','P0','P1','P2']],['m','模块',area||'不限',['不限',...new Set(tasks.map(x=>x.module))]]],f=>{priority=f.p==='不限'?'':f.p;area=f.m==='不限'?'':f.m;render()},btn('清除筛选',()=>{area=priority='';dialog.close();render()}))
 const days=Array.from('一二三四五六日',(w,i)=>{
 let d=shift(start,i)
 return btn(w+'<b>'+Number(d.slice(-2))+'</b>',()=>select(d),d===day?'chosen':d===today()?'now':'')
 }).join('')
 const entries=a=>a.map(x=>'<div class=entry>'+btn('<span aria-label="'+(x.done?'取消完成':'完成')+'">'+(x.done?'✓':'')+'</span>',()=>put({...x,done:!x.done}),'tick')+btn('<span>'+esc(x.title)+'</span>'+(scope?'<small>'+x.date+' · '+esc(x.module)+'</small>':''),()=>edit('任务',x),'subject')+'<em class="'+x.priority+'">'+x.priority+'</em><small>'+x.minutes+' 分</small></div>').join('')
 return '<div class=agenda><div class="row top"><h1>日程</h1>'+btn('＋ 新建',()=>edit('任务'),'active')+'</div>'+
 '<div class="row dates">'+btn('‹',()=>select(shift(day,-7)))+'<input aria-label="选择日期" type=date value="'+day+'">'+btn('›',()=>select(shift(day,7)))+'<small>剩余 '+sum(todo,'minutes')+' 分钟</small></div>'+
 '<div class=strip>'+days+'</div><div class=bar>'+['今天','本周','全部'].map((t,i)=>btn(t,()=>{scope=i;if(!i)day=today();render()},scope===i&&(i||day===today())?'on':'')).join('')+btn('筛选 ≡',filter,priority||area?'on':'')+btn('导入',imports)+'</div>'+
 (priority||area?btn(esc([priority,area].filter(Boolean).join(' · '))+' ×',()=>{priority=area='';render()}):'')+
 '<div class=columns><div><div class="row caption">待办事项　'+todo.length+'<span>优先级　 用时</span></div>'+
 (entries(todo)||'<p><small>'+(done.length?'全部完成了':priority||area?'当前筛选下没有任务':'暂无任务，点「新建」或「导入」开始')+'</small></p>')+
 (done.length?'<details open><summary>已完成　'+done.length+'</summary>'+entries(done)+'</details>':'')+
 '<div class="row meter"><small>完成 '+done.length+' / '+view.length+'</small><progress value="'+pct+'" max=100></progress><b>'+pct+'%</b></div></div>'+
 '<aside>'+btn('↗　每周复盘',()=>go('每周复盘'))+'<details><summary>成长统计</summary>本周 '+stats(week)+'本月 '+stats(tasks.filter(x=>x.date.startsWith(month)))+'</details><details><summary>常用空间</summary>'+grid+'</details></aside></div></div>'
}
function render(){
 actions=[]
 $('nav').innerHTML=tabs.map((t,i)=>btn('<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+t,()=>go(t),t===page||t==='空间'&&modules[page]?'active':'')).join('')
 let rows=db.rows.slice().reverse(),tasks=rows.filter(x=>x.type==='任务').sort((a,b)=>a.priority.localeCompare(b.priority)),daily=tasks.filter(x=>x.date===day),month=day.slice(0,7),start=shift(day,-((new Date(day).getUTCDay()+6)%7)),week=tasks.filter(x=>x.date>=start&&x.date<shift(start,7))
 let h='<h1>'+(page==='日程'?(new Date().getHours()<12?'早上好':'你好')+'，'+esc(rows.find(x=>x.id==='profile')?.title||'向阳的你'):page)+'</h1><div class=row>'+btn('‹',()=>{day=shift(day,-1);render()})+'<input type=date value="'+day+'">'+btn('›',()=>{day=shift(day,1);render()})+btn('今天',()=>{day=today();render()})+'</div>'
 const grid='<div class=grid>'+Object.keys(modules).map((m,i)=>btn('<small>0'+(i+1)+'　↗</small><br>'+m,()=>go(m))).join('')+'</div>'
 if(page==='日程'){
 h=agenda(daily,week,tasks,start,month,grid,rows)
 }else if(page==='习惯'){
 h+=card('每日打卡',rows.filter(x=>x.type==='习惯').map(x=>{
 let id=x.id+'@'+day,y=rows.find(r=>r.id===id)
 return '<div class="row item">'+btn(y?'✓':'○',()=>y?save(db.rows.filter(r=>r.id!==id)):put({id,type:'打卡',date:day,title:x.title}),y?'active':'')+btn(esc(x.title),()=>edit('习惯',x),'grow')+'</div>'
 }).join('')+btn('＋ 自定义习惯',()=>edit('习惯'))+btn('健康记录',()=>go('健康')))+card('本月记录',list(rows.filter(x=>x.type==='打卡'&&x.date.startsWith(month))))
 }else if(page==='财务'){
 let a=rows.filter(x=>types.slice(3,7).includes(x.type)&&x.date.startsWith(month)),total=(t,d='')=>sum(a.filter(x=>x.type===t&&x.date.endsWith(d)),'cents')/100
 let vals=Array.from({length:new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate()},(_,i)=>total('支出','-'+String(i+1).padStart(2,'0')))
 h+=card(month+' 月度收支',types.slice(3,7).map(t=>'<p>'+btn('＋ '+t,()=>edit(t))+'　¥ '+total(t).toFixed(2)+'</p>').join('')+'每日支出<div style="display:flex;align-items:end;height:80px;gap:3px">'+vals.map((v,i)=>'<i title="'+(i+1)+'日 ¥'+v+'" style="flex:1;background:#c08c58;height:'+(1+75*v/Math.max(1,...vals))+'px"></i>').join('')+'</div>','hero')+card('明细',btn('导出本月',()=>backup(a))+list(a))
 }else if(page==='空间'){
 h+=card('全局搜索', '<input id=q placeholder="搜索记录、标签、归档" value="'+esc(query)+'">'+btn('搜索',()=>{query=$('#q').value;render()})+(query?list(rows.filter(x=>JSON.stringify(x).includes(query))):''))+grid
 }else if(modules[page]){
 let a=tasks.filter(x=>x.module===page)
 if(page==='每周复盘')h+=card('本周 · 已完成任务的预计时长',stats(week)+[...new Set(week.map(x=>x.module))].map(m=>'<p>'+esc(m)+'　'+sum(week.filter(x=>x.done&&x.module===m),'minutes')+' 分钟</p>').join('')+list(week.filter(x=>!x.done)))
 h+=card('任务',stats(a)+btn('＋ 添加任务',()=>edit('任务'))+list(a))+card('资料与记录',btn('＋ 新建记录',()=>edit('笔记'),'active')+list(rows.filter(x=>x.type==='笔记'&&x.module===page&&x.state!=='归档')))
 }else h+=settings()
 $('main').innerHTML=h
 $('main input').onchange=e=>{if(validDate(e.target.value)){day=e.target.value;render()}}
 $('#status').textContent=session?(db.dirty?'待同步':'云端账户'):'仅本机'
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
 if(!session||busy||dialog.open&&!db.dirty)return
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
 let snap=db, [remote]=await api()
 if(snap!==db)return
 if(discard||!db.dirty){
 if(discard||remote?.revision&&remote.revision!==db.rev){
 persist({rev:remote?.revision||0,rows:(remote?.records||[]).map(validate),dirty:false});render()
 }
 }else{
 if((remote?.revision||0)!==db.rev){conflict=true;throw Error('版本冲突，请备份')}
 let rev=db.rev+1,body={revision:rev,records:db.rows}
 let result=await api(db.rev?'?revision=eq.'+db.rev:'',body,db.rev?'PATCH':'POST')
 if(!result.length)throw Error('版本冲突')
 persist({...db,rev,dirty:snap!==db})
 }
 conflict=false;label.textContent=db.dirty?'待同步':'已同步'
 }catch(e){label.textContent=conflict?'版本冲突 · 请备份':'同步失败 · 设置查看';$('#reason')?.replaceChildren(e.message)}
 finally{busy=false}
}
function settings(){
 return card('账户与同步',session?'<p>每 30 秒同步。冲突时先导出本机备份，再取回云端并手动核对。</p><p id=reason></p>'+btn('立即同步',()=>sync())+btn('取回云端',()=>{if(confirm('放弃本机未同步修改？'))sync(true)})+btn('退出并清除账户缓存',async()=>{
 if(busy||db.dirty)throw Error('请先同步或备份后取回云端')
 await request('/auth/v1/logout',{},'POST',session.access_token)
 localStorage.removeItem(key);setSession(null)
 }):'<p>本机试用区与账号隔离。登录前请先导出，登录后导入。仅在个人设备保存数据。</p>'+btn('登录',()=>auth(false),'active')+btn('注册',()=>auth(true)))+
 card('数据管理',btn('导出备份',()=>backup())+btn('导入 / 恢复',imports)+btn('清空记录',()=>{if(prompt('会同步清空当前空间。请输入「清空」')==='清空')save([])}))
}
document.onclick=async e=>{let b=e.target.closest('[data-i]');if(b)try{await actions[b.dataset.i]()}catch(err){alert(err.message)}}
document.body.classList.toggle('dark',localStorage.mode?localStorage.mode==='dark':matchMedia('(prefers-color-scheme: dark)').matches)
$('#theme').onclick=()=>localStorage.mode=document.body.classList.toggle('dark')?'dark':'light'
load();render();sync()
addEventListener('online',()=>sync())
addEventListener('storage',e=>{if(e.key==='sulisSession'||e.key===key)location.reload()})
setInterval(()=>{if(!document.hidden&&!dialog.open)sync()},30000)
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js')
