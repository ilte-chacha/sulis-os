// SulisExpense · 1.4.3
const host='https://kenjutratwrpbuhnlnwu.supabase.co', apikey='sb_publishable_0K_DcFY45MroW__AhioNXw_UQ4PFOZL'

const localDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)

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

const expenseCategories=["餐饮","购物","出行","娱乐","人情","必要支出"]
async function expense(){
 if(!session)throw Error('请先运行原来的 Sulis 饮水脚本登录')
 const uid=session.user,key='expense.pending.'+uid
 let entry=get(key,null)
 if(!entry){
 let amount=args.shortcutParameter
 if(amount==null||String(amount).trim()===''){
 const a=new Alert();a.title='记一笔支出';a.addTextField('金额（元）').setDecimalPadKeyboard();a.addAction('确认');a.addCancelAction('取消')
 if(await a.presentAlert()<0)return
 amount=a.textFieldValue(0)
 }
 const parts=String(amount).trim().split(/[\s,，]+/)
 let category=parts[1]
 if(parts.length>2||category&&!expenseCategories.includes(category))throw Error('请从固定列表选择分类')
 const v=parts[0],cents=Math.round(Number(v)*100)
 if(!/^\d+(\.\d{1,2})?$/.test(v)||!Number.isSafeInteger(cents)||cents<=0)throw Error('请输入正金额，最多两位小数')
 if(!category&&inApp){
 const picker=new Alert();picker.title='消费分类'
 for(const label of expenseCategories)picker.addAction(label)
 picker.addCancelAction('取消')
 const index=await picker.presentSheet()
 if(index<0)return
 category=expenseCategories[index]
 }
 entry={type:'支出',id:UUID.string(),title:category||'快捷支出',category:category||'未分类',date:localDay(),cents}
 set(key,entry)
 }else if(args.shortcutParameter!=null&&String(args.shortcutParameter).trim()){
 throw Error('上笔支出尚待同步，本次未录入。请在 Scriptable 单独运行 SulisExpense 重试上笔。')
 }
 const amount='¥'+(entry.cents/100).toFixed(2)
 try{
 if(session.exp<Date.now()/1000+120)await auth({refresh_token:session.refresh})
 const path='/rest/v1/sulis_v1?owner=eq.'+uid
 for(let i=0;i<3;i++){
 if(uid!==session.user||get('auth',{})?.user!==uid)throw Error()
 const [row]=await api(path,'GET',null,session.access)
 if(!row)throw Error()
 if(!row.records.some(x=>x.id===entry.id)){
 const body={records:row.records.concat(entry),revision:row.revision+1}
 const result=await api(path+'&select=revision&revision=eq.'+row.revision,'PATCH',body,session.access)
 if(!result.length)continue
 }
 if(get(key,{})?.id===entry.id)set(key,null)
 return '已记录支出 '+amount+' · '+entry.category
 }
 }catch{}
 throw Error(amount+' 待同步，请联网后在 Scriptable 运行 SulisExpense 重试，请勿重复录入。')
}
async function runExpense(){
 let message
 try{message=await expense()}catch(e){if(!inApp)throw e;message=e.message}
 if(!message)return
 if(inApp){const a=new Alert();a.title=message;a.addAction('好');await a.presentAlert()}
 else Script.setShortcutOutput(message)
}
await runExpense()
Script.complete()

