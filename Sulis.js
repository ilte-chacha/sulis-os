// 快捷饮水 1.4.4
const host='https://kenjutratwrpbuhnlnwu.supabase.co', apikey='sb_publishable_0K_DcFY45MroW__AhioNXw_UQ4PFOZL'

const localDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
const clockCN=()=>new Date(Date.now()+28800000).toISOString().slice(11,16)
const plusDay=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const weekIndex=d=>(new Date(d).getUTCDay()+6)%7
const bases=[
 ['words','不背单词','#b7a0e1','数值','词'],
 ['sport','运动','#91b498','数值','min'],
 ['meals','规律饮食','#ed998f','打卡','餐'],
 ['water','饮水','#75bfe6','数值','ml'],
 ['sleep','睡眠','#e5b651','数值','h'],['sport','运动','#72af97','打卡','']]
const aliases=[['不背单词'],['运动','轻量运动'],['规律饮食','三餐','吃早餐','吃午餐','吃晚餐'],['饮水','喝水','起床喝水','下午喝水'],['睡眠','准备睡觉'],['运动','轻量运动']]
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
 return items.filter(h=>!h.removed).sort((a,b)=>a.order-b.order)
}
function chosen(rows){
 let hs=models(rows).filter(x=>!x.hidden),ids=(rows.find(r=>r.id==='life-widget')||{}).ids||[]
 return [...new Set([...ids,...hs.map(h=>h.id)])].map(id=>hs.find(h=>h.id===id)).filter(Boolean).slice(0,5)
}
function water(rows,date){
 let voided=new Set(rows.filter(x=>x.type==='撤销饮水').map(x=>x.ref))
 return rows.filter(x=>x.type==='饮水'&&x.date===date&&!voided.has(x.id)).sort((a,b)=>a.time.localeCompare(b.time)||a.stamp-b.stamp)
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
 if(h.id==='water'&&v!=='✓'){
 if(h.mode==='打卡')return '✓'
 if(h.mode==='文字'){const events=water(rows,d);return events.map(e=>e.notes||e.time).pop()||''}
 return v+'ml'
 }
 return v==='✓'?'✓':String(v)+(h.mode==='数值'||h.id==='meals'?h.unit:'')
 }
}

// Scriptable · Sulis OS 1.2.3. A separate Supabase session is held in Keychain.
const prefix='sulis.os.12.',today=localDay()
const get=(k,d)=>Keychain.contains(prefix+k)?JSON.parse(Keychain.get(prefix+k)):d
const set=(k,v)=>Keychain.set(prefix+k,JSON.stringify(v))
let session=get('auth',null)
const inApp=config.runsInApp
async function api(path,method='GET',body,token){
 const req=new Request(host+path)
 req.timeoutInterval=6;req.method=method
 req.headers={apikey,'Cache-Control':'no-cache','Content-Type':'application/json',...(token?{Authorization:'Bearer '+token,Prefer:'return=representation'}:{})}
 if(body)req.body=JSON.stringify(body)
 let data=await req.loadJSON()
 if(req.response.statusCode>=300)throw Error('请求失败 '+req.response.statusCode)
 return data
}
async function auth(data){
 const kind=data.password?'password':'refresh_token'
 const s=await api('/auth/v1/token?grant_type='+kind,'POST',data)
 session={user:s.user.id,access:s.access_token,refresh:s.refresh_token,exp:s.expires_at}
 set('auth',session)
}
async function login(){
 let a=new Alert();a.title='登录 Sulis OS';a.addTextField('邮箱');a.addSecureTextField('密码');a.addAction('登录');a.addCancelAction('取消')
 if(await a.presentAlert()<0)return false
 await auth({email:a.textFieldValue(0).trim(),password:a.textFieldValue(1)})
 return true
}
function cache(rows){
 const ids=['习惯','足迹设置','组件设置','打卡','足迹','饮水','撤销饮水']
 const filtered=rows.filter(x=>ids.includes(x.type)&&(!['打卡','足迹','饮水','撤销饮水'].includes(x.type)||x.date>=plusDay(today,-7))).map(x=>{
 const {photo,notes,...rest}=x;return x.type==="饮水"?x:rest})
 set('cache.'+session.user,filtered)
}
function union(rows,events){
 const ids=new Set(rows.map(r=>r.id))
 return rows.concat(events.filter(e=>!ids.has(e.id)))
}
async function refresh(){
 const uid=session.user
 if(session.exp<Date.now()/1000+120)await auth({refresh_token:session.refresh})
 if(uid!==session.user)throw Error('请重新登录')
 const path='/rest/v1/sulis_v1?owner=eq.'+uid
 for(let i=0;i<3;i++){
 let [row]=await api(path,'GET',null,session.access)
 let queue=get('pending.'+uid,[]),rows=union(row?row.records:[],queue)
 if(queue.length&&(!row||rows.length!==row.records.length)){
 const body={revision:row?row.revision+1:1,records:rows}
 const written=await api(row?path+'&select=revision&revision=eq.'+row.revision:'/rest/v1/sulis_v1?select=revision',row?'PATCH':'POST',body,session.access)
 if(!written.length)continue
 }
 cache(rows)
 if(queue.length)set('pending.'+uid,get('pending.'+uid,[]).filter(x=>!queue.some(y=>x.id===y.id)))
 return
 }
 throw Error('请稍后同步')
}
function local(){
 return union(get('cache.'+session.user,[]),get('pending.'+session.user,[]))
}

function tapKey(){
 const key='tap.'+session.user
 let value=get(key,null)
 if(!value){value=UUID.string();set(key,value)}
 return value
}
async function tap(token){
 if(!session||token!==tapKey())throw Error('请先在 Scriptable 中运行 Sulis 登录并刷新小组件')
 const key='pending.'+session.user,stamp=Date.now(),last='lastTap.'+session.user
 const elapsed=stamp-get(last,0)
 if(elapsed>=0&&elapsed<3000)return
 const event={id:UUID.string(),date:localDay(),stamp,time:clockCN(),type:'饮水',title:'饮水',ml:200}
 set(key,union(get(key,[]),[event]))
 set(last,stamp)
 try{await refresh()}catch{console.log('饮水已保存在本机，待下次联网同步')}
}
function draw(rows,small){
 const dc=new DrawContext(),W=small?160:340,H=160
 dc.size=new Size(W,H);dc.opaque=false;dc.respectScreenScale=true
 const dark=Device.isUsingDarkAppearance(),ink=dark?'f4e9d9':'25445b',muted=dark?'d3b998':'896d52'
 const color=(s,alpha=1)=>new Color(s.replace('#',''),alpha)
 function txt(x,y,width,t,size,bold=false,center=false,c=ink){
 dc.setFont(bold?Font.boldSystemFont(size):Font.systemFont(size));dc.setTextColor(color(c))
 if(center)dc.setTextAlignedCenter();else dc.setTextAlignedLeft()
 dc.drawTextInRect(String(t),new Rect(x,y,width,size+4))
 }
 function dot(x,y,r,c,opacity=1){dc.setFillColor(color(c,opacity));dc.fillEllipse(new Rect(x-r,y-r,r*2,r*2))}
 if(!small){
 txt(12,5,180,'SULIS · MY LIFE',9,true,false,muted);txt(276,5,60,today.slice(5).replace('-',' / '),10)
 txt(12,21,82,'生活足迹',15,true)
 let pos=weekIndex(today)
 for(let i=0;i<7;i++){
 let x=106+i*24;txt(x-10,24,20,'一二三四五六日'[i],10,false,true)
 if(i===pos){dc.setStrokeColor(color(muted,.75));dc.setLineWidth(.7);dc.strokeRect(new Rect(x-10,20,20,132))}
 }
 chosen(rows).forEach((h,j)=>{
 let value=values(rows,h),y=53+j*22
 txt(12,y-7,82,h.title.slice(0,7),11,true)
 for(let i=0;i<=pos;i++)dot(106+i*24,y,5,h.color,value(plusDay(today,i-pos))?1:.19)
 let s=value(today);txt(264,y-7,72,s.length>8?s.slice(0,7)+'…':s,11,false,true)
 })
 }else{
 const ml=water(rows,today).reduce((n,x)=>n+x.ml,0),h=models(rows).find(x=>x.id==='water'),goal=h&&h.goal||2000
 const pct=Math.min(1,ml/goal),blue=dark?'71c7f3':'62b4e2'
 txt(13,10,110,'今日饮水',14,true)
 function oval(x,y,w,h,c,a){dc.setFillColor(color(c,a));dc.fillEllipse(new Rect(x-w/2,y-h/2,w,h))}
 oval(80,107,55,9,'315273',.14)
 oval(80,103,46,8,'78a9cb',.65)
 for(let y=39;y<=103;y++){
 let r=31-(y-39)*.14,wet=ml&&y>=103-57*pct
 dc.setFillColor(color(wet?blue:'92c9eb',wet ? .85 : .35));dc.fillRect(new Rect(80-r,y,2*r,1.1))
 dc.setFillColor(color('6593b7',.7));dc.fillRect(new Rect(79-r,y,1.6,1));dc.fillRect(new Rect(79+r,y,1.6,1))
 dc.setFillColor(color('ffffff',.35));dc.fillRect(new Rect(84-r,y,9,1))
 }
 if(ml){oval(80,103,43,6,blue,.9);oval(80,103-57*pct,43+16*pct,7,'bceafa',1)}
 oval(80,39,64,12,'649abf',1);oval(80,39,60,9,'fffafa',1);oval(80,40,56,6,'bce3f5',1)
 txt(4,113,152,ml+' ml',17,true,true)
 const n=Math.min(24,Math.ceil(goal/200))
 for(let i=0;i<n;i++)dot(80+(i-(n-1)/2)*Math.min(10,126/n),144,Math.min(3,53/n),blue,(n<=1?pct===1:n===Math.ceil(goal/200)?ml>=Math.min(goal,(i+1)*200):pct>=(i+1)/n)?1:.23)
 }
 const widget=new ListWidget()
 widget.setPadding(0,0,0,0)
 widget.backgroundColor=color(dark?'292826':'f1f7fa')
 widget.backgroundImage=dc.getImage()
 widget.refreshAfterDate=new Date(Date.now()+5*60000)

 if(small&&config.runsInWidget){
 if(String(args.widgetParameter||'').trim().toLowerCase()!=='direct'){
 widget.url='shortcuts://run-shortcut?name=SulisWater&input=text&text='+encodeURIComponent('sulis-water-'+tapKey())
 return widget
 }
 const link=URLScheme.forRunningScript()
 widget.url=link+(link.includes('?')?'&':'?')+'sulisWater='+encodeURIComponent(tapKey())
 }
 return widget
}
async function main(){
 if(!config.runsInWidget&&args.shortcutParameter!=null){
 const value=args.shortcutParameter
 const input=String(Array.isArray(value)&&value.length===1?value[0]:value).trim()
 if(!input.startsWith('sulis-water-'))throw Error('请将运行脚本的参数设为快捷指令输入')
 await tap(input.slice('sulis-water-'.length))
 return
 }
 if(inApp&&!config.runsInWidget){
 const token=URLScheme.parameter('sulisWater')
 if(token)return await tap(token)
 }
 if(!session&&inApp)await login()
 if(!session){let w=new ListWidget();w.addText('请在 Scriptable 运行 Sulis 登录');Script.setWidget(w);return}
 let online=true
 try{await refresh()}catch{online=false}
 if(!inApp){Script.setWidget(draw(local(),config.widgetFamily==='small'));return}
 let a=new Alert()
 a.title='今日饮水 · '+water(local(),today).reduce((n,r)=>n+r.ml,0)+' ml'
 a.message=get('pending.'+session.user,[]).length?'有饮水待同步，请联网后重试。':online?'已同步':'正在使用本机缓存，联网后请再次运行'
 for(const s of ['预览生活足迹','预览今日饮水','重新登录','退出并清除缓存'])a.addAction(s)
 a.addCancelAction('关闭')
 let n=await a.presentSheet();if(n>=0)n+=2
 if(n<0)return
 if(n===4){await login();return}
 if(n===5){
 if(get('pending.'+session.user,[]).length)throw Error('有未同步的饮水记录')
 set('cache.'+session.user,[]);set('tap.'+session.user,null);set('auth',null);return
 }
 if(n===2)return await draw(local(),false).presentMedium()
 if(n===3)return await draw(local(),true).presentSmall()

}
try{await main()}catch(e){if(!config.runsInWidget&&args.shortcutParameter!=null)throw e;if(inApp){const a=new Alert();a.title='未完成操作';a.message=String(e.message);a.addAction('好');await a.presentAlert()}}
Script.complete()
