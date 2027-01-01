// 暖灰彩色 1.4
// SULIS LIFE · CLEAR 7 · 中号透明版
const host='https://kenjutratwrpbuhnlnwu.supabase.co', apikey='sb_publishable_0K_DcFY45MroW__AhioNXw_UQ4PFOZL'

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

// Sulis Life · medium only. Uses the existing Sulis Keychain session.
const prefix='sulis.os.12.',today=localDay()
const get=(k,d)=>Keychain.contains(prefix+k)?JSON.parse(Keychain.get(prefix+k)):d
const set=(k,v)=>Keychain.set(prefix+k,JSON.stringify(v))
let session=get('auth',null)
const inApp=config.runsInApp
async function api(path,method='GET',body,token){
 const req=new Request(host+path)
 req.timeoutInterval=6;req.method=method
 req.headers={apikey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token,Prefer:'return=representation'}:{})}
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

let cached=false
async function records(){
 const uid=session.user
 try{
 if(session.exp<Date.now()/1000+90)await auth({refresh_token:session.refresh})
 if(session.user!==uid)throw Error('账号已切换')
 const [r]=await api('/rest/v1/sulis_v1?select=records&owner=eq.'+uid,'GET',null,session.access)
 if(get('auth',{})?.user===uid)cache(r?r.records:[])
 }catch{cached=true}
 if(get('auth',{})?.user!==uid)return []
 return union(get('cache.'+uid,[]),get('pending.'+uid,[]))
}
function lifeGlass(rows,dark,compact){
 const d=new DrawContext()
 d.size=new Size(344,compact?120:164);d.opaque=false;d.respectScreenScale=true
 const ink=dark?'fffaf3':'322e35',sub=dark?'e6dfdc':'605561'
 function fill(c,a){d.setFillColor(new Color(c.replace('#',''),a))}
 function rect(x,y,w,h,c,a=1){fill(c,a);d.fillRect(new Rect(x,y,w,h))}
 function circle(x,y,r,c,a=1){fill(c,a);d.fillEllipse(new Rect(x-r,y-r,r*2,r*2))}
 function glow(x,y,r,c,k){for(let j=40;j>0;j--)circle(x,y,r*Math.sqrt(j/40),c,k*(1-j/42))}
 function text(x,y,w,s,n,b=false,align='left',c=ink){
 d.setFont(b?Font.boldSystemFont(n):Font.systemFont(n))
 if(align==='right')d.setTextAlignedRight()
 else if(align==='center')d.setTextAlignedCenter()
 else d.setTextAlignedLeft()
 if(dark){d.setTextColor(new Color('000000',.38));d.drawTextInRect(String(s),new Rect(x,y+.7,w,n+5))}
 d.setTextColor(new Color(c))
 d.drawTextInRect(String(s),new Rect(x,y,w,n+5))
 }
 const pos=weekIndex(today),cx=i=>105+i*25
 const px=cx(pos)
 rect(px-6,compact?19:45,12,1,ink,.85)
 if(!compact){
 text(18,10,180,cached?'SULIS  ·  离线缓存':'S U L I S   ·   M Y  L I F E',8.5,true,'left',sub)
 text(247,9,79,Number(today.slice(5,7))+'月'+Number(today.slice(8))+'日',10,true,'right',sub)
 }
 text(17,compact?1:28,77,'生活足迹',16,true)
 for(let i=0;i<7;i++)text(cx(i)-10,compact?4:31,20,'一二三四五六日'[i],10,i===pos,'center',i===pos?ink:sub)
 const habits=chosen(rows)
 habits.forEach((h,j)=>{
 let v=values(rows,h),y=compact?(habits.length<=4?33+j*23:30+j*19):(habits.length===4?63+j*26:59+j*21.1)
 const cut=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s
 text(18,y-7.4,75,cut(h.title,6),11.6,true)
 for(let i=0;i<7;i++){
 let x=cx(i),hit=i<=pos&&v(plusDay(today,i-pos))
 circle(x,y,hit?4.5:3.6,hit?(dark?'b4d9ca':'345d54'):ink,hit ? .96:.18)
 }
 const label=rows.find(r=>r.id==='life-widget')?.labels?.[h.id]
 if(label)text(269,y-7,57,cut(String(label),5),11,true,'right')
 else if(v(today)==='✓'){
 const tick=new Path()
 tick.move(new Point(313,y));tick.addLine(new Point(317,y+4));tick.addLine(new Point(325,y-5))
 d.addPath(tick);d.setStrokeColor(new Color(ink));d.setLineWidth(2.2);d.strokePath()
 }else text(269,y-7,57,cut(v(today),7),11,true,'right')
 })
 return d.getImage()
}
async function main(){
 if(!session&&inApp)await login()
 const w=new ListWidget()
 if(!session){w.addText('请先运行 Sulis 登录');Script.setWidget(w);return}
 const rows=await records()
 const param=String(args.widgetParameter||'').trim().toLowerCase()
 const v=Device.systemVersion().split('.').map(Number)
 const dark=param!=='darktext'
 let clear=false
 if(param!=='wall'&&(v[0]>27||v[0]===27&&v[1]>=2)){
 try{if(typeof w.backgroundStyle==='string'){w.backgroundStyle='transparent';clear=w.backgroundStyle==='transparent'}}catch{}
 }
 const fm=FileManager.local(),file=fm.joinPath(fm.documentsDirectory(),'SulisLife-background.png')
 if(inApp){
 const a=new Alert();a.title='生活足迹 · 1.4'
 a.message=clear?'系统支持透明。桌面参数留空即可。':'系统未启用透明。选一张相同壁纸的空白主屏幕截图，按当前中间位置自动裁切。仅保存到本机。'
 a.addAction('预览');a.addAction('选择空白桌面截图 · 中间位置');a.addAction('选择已裁好的横向壁纸');a.addAction('清除本机壁纸');a.addCancelAction('取消')
 const n=await a.presentSheet()
 if(n<0)return
 if(n===3&&fm.fileExists(file))fm.remove(file)
 if(n===1||n===2){
 const photo=await Photos.fromLibrary()
 if(!photo)return
 const ratio=photo.size.height/photo.size.width
 if(n===1&&Math.abs(ratio-2.17)>.08)throw Error('请选择未裁剪的竖屏主屏幕截图')
 const ctx=new DrawContext();ctx.size=new Size(1098,514);ctx.respectScreenScale=false
 ctx.drawImageInRect(photo,n===1?new Rect(-91,-906,1280,1280*ratio):new Rect(0,0,1098,514))
 fm.writeImage(file,ctx.getImage());if(clear)w.backgroundStyle='default';clear=false
 }
 }
 if(!clear){
 if(fm.fileExists(file))w.backgroundImage=fm.readImage(file)
 else w.backgroundColor=new Color(dark?'292826':'f2efe9')
 }

 w.setPadding(0,0,0,0)
 const compact=false
 if(compact){
 w.spacing=0
 const top=w.addStack()
 top.layoutHorizontally()
 top.centerAlignContent()
 top.setPadding(3,18,0,17)
 const label=top.addText(cached?'SULIS · 离线缓存':'S U L I S  ·  M Y  L I F E')
 label.font=Font.boldSystemFont(9)
 label.textColor=new Color(dark?'fffaf3':'322e35',.86)
 top.addSpacer()
 const date=top.addText(Number(today.slice(5,7))+'月'+Number(today.slice(8))+'日')
 date.font=Font.boldSystemFont(11)
 date.textColor=label.textColor
 top.addSpacer(9)
 const control=top.addStack()
 control.size=new Size(26,26)
 control.centerAlignContent()
 if(typeof control.addRefreshButton==='function')control.addRefreshButton('↻')
 else top.addRefreshButton('↻')
 }
 const image=w.addImage(lifeGlass(rows,dark,compact))
 image.centerAlignImage?.()
 image.applyFittingContentMode()
 image.resizable=true
 w.refreshAfterDate=new Date(Date.now()+300000)
 if(inApp)await w.presentMedium()
 else Script.setWidget(w)
}
await main()
Script.complete()

