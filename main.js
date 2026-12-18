const $=id=>document.getElementById(id), modal=document.querySelector('dialog')
const icon=n=>'<svg aria-hidden="true"><use href="#'+n+'"/></svg>'
const number=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(n)?0:2}).replace(/(\d)(?=(\d{3})($|,))/g,'$1 ')
const cash=n=>'<span class="cash">'+number(n/100)+' ₽</span>'
const dateText=(s,long=false)=>long?new Date(s).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).replace(/ г\.$/,''):s.split('-').reverse().join('.')
const metric=(name,value)=>'<div><div class="label">'+name+'</div><b>'+value+'</b></div>'
const line=(name,value,i='',cls='')=>'<div class="row '+cls+'"><span>'+(i?icon(i):'')+name+'</span><b>'+value+'</b></div>'
const track=p=>'<div class="track"><i style="width:'+p+'%"></i></div>'
const period=(a,b)=>{let n=(+b.slice(0,4)-a.slice(0,4))*12+(+b.slice(5,7)-a.slice(5,7))
 if(n&&a.slice(8)>b.slice(8))n--
 let d=new Date(a);d.setUTCMonth(d.getUTCMonth()+n)
 let days=Math.round((Date.parse(b)-d)/day)
 return [n?n+' мес.':'',days?days+' дн.':''].join(' ').trim()||'0 дней'}
const startPlan=project(),original=project([],true)
const key='civic.v1.'+loan.start+'.'+loan.principal
let entries=JSON.parse(localStorage.getItem(key)||'[]'),plan,actual,next,last,trial,page=0,mode='extra',timer
function popup(title,body){$('heading').textContent=title;$('content').innerHTML=body;modal.showModal()}
function toast(s){$('toast').textContent=s;$('toast').className='show';clearTimeout(timer);timer=setTimeout(()=>$('toast').className='',2600)}
$('close').onclick=()=>modal.close()
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')

// Keep the final amount in the DOM. Only the two temporary positions use CSS.
function odometer(target,previous,value,delay=0,quick=false){
 if(!target||reducedMotion.matches||previous===value||document.body.classList.contains('hide'))return
 const dir=previous>value?-1:1
 let place=value%100===0&&!target.querySelector('small')?2:0
 const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT)
 const nodes=[]
 while(walker.nextNode())nodes.push(walker.currentNode)
 const backup=target.innerHTML
 const animations=[]
 for(const node of nodes.reverse()){
  const chars=Array.from(node.data)
  for(let i=chars.length-1;i>=0;i--){
   const digit=chars[i]
   if(!/\d/.test(digit))continue
   const old=String(previous??0).at(-1-place)??'0'
   const offset=place++
   if(old===digit&&previous!=null)continue
   const wheel=document.createElement('span'),reel=document.createElement('span')
   wheel.className='wheel'
   reel.className='reel'
   reel.textContent=digit
   reel.dataset.from=old
   reel.dataset.via=String((+digit-dir+10)%10)
   reel.style.setProperty('--dir',dir)
   wheel.append(reel)
   chars[i]=wheel
   animations.push(reel.animate([{transform:'translateY('+(-200*dir)+'%)'},{transform:'translateY(0)'}],{
    duration:quick?245:535,delay:delay+offset*(quick?9:31),easing:'cubic-bezier(.19,.62,.22,1)',fill:'both'
   }).finished)
  }
  node.replaceWith(...chars)
 }
 Promise.allSettled(animations).then(()=>{if(target.isConnected)target.innerHTML=backup})
}
function sync(saved=false){
 const previous=last?.balance
 plan=project(entries);actual=plan.rows.filter(r=>!r.auto);last=actual.at(-1);next=plan.rows.find(r=>r.auto)
 let pct=(1-last.balance/loan.principal)*100
 let amount=(last.balance/100).toFixed(2).split('.')
 $('summary').innerHTML='<div class="caption">Остаток долга</div><h1 class="cash">'+number(+amount[0])+'<small>,'+amount[1]+'</small> ₽</h1>'+track(pct)+'<div class="detail split"><b>Погашено '+pct.toFixed(1).replace('.',',')+'%</b><span>из '+cash(loan.principal)+'</span></div><div class="metrics">'+metric('Платёж в месяц',cash(next?loan.monthly:0))+metric('Ставка',String(loan.rate).replace('.',',')+'%')+metric(next?'Погашение':'Погашен',dateText(plan.end))+'</div>'
 odometer(document.querySelector('#summary h1'),previous,last.balance,saved?320:100)
 const paid=actual.reduce((v,r)=>v+r.pay,0)
 $('overview').innerHTML='<h2>'+icon('ChartNoAxesCombined')+'Итоги кредита<button class="info" aria-label="Об экономии">'+icon('Info')+'</button></h2><div class="metrics">'+metric('Всего внесено',cash(paid))+metric('Из них проценты',cash(paid-loan.principal+last.balance))+metric('Переплата за срок',cash(plan.total))+metric('Экономия ≈',cash(original.total-plan.total))+'</div>'
 $('date').min=last.date;$('date').max=plan.end
 choose(next?mode:'extra')
 display()
}
function choose(type){
 mode=type
 const now=new Date(),today=iso(now.getTime()-now.getTimezoneOffset()*60000)
 $('date').value=mode==='planned'&&next?next.date:[last.date,today,plan.end].sort()[1]
 $('amount').value=next?number(mode==='planned'?next.pay/100:50000):''
 for(const id of ['extra','planned'])$(id).classList.toggle('active',mode===id)
 update()
}
$('planned').onclick=()=>choose('planned')
$('extra').onclick=()=>choose('extra')
function update(){
 const d=$('date').value,raw=$('amount').value.replace(/\s/g,'').replace(',','.')
 const amount=Math.round(Number(raw)*100)
 const isPlan=d===next?.date&&amount===next?.pay
 $('planned').classList.toggle('active',isPlan)
 $('extra').classList.toggle('active',!isPlan)
 $('formatted').textContent=d?dateText(d,true):'Выберите дату'
 const invalid=msg=>{$('result').innerHTML='<p>'+msg+'</p>';$('save').disabled=true;trial=null}
 if(!next)return invalid('Кредит погашен. Все платежи можно посмотреть в истории.')
 if(!d||d<last.date||d>plan.end)return invalid('Выберите дату с '+dateText(last.date)+' по '+dateText(plan.end)+'.')
 if(!/^\d+([.]\d{0,2})?$/.test(raw)||!amount)return invalid('Укажите сумму больше нуля с точностью до копеек.')
 const item={date:d,amount,id:'new'}
 const test=project([...entries,item]),r=test.rows.find(x=>x.id==='new')
 const missing=test.rows.filter(x=>x.auto&&x.date<d)
 if(amount>r.cap){
  invalid('Для полного погашения достаточно '+cash(r.cap)+'.<button class="wide" id="max">Подставить сумму</button>')
  $('max').onclick=()=>{$('amount').value=number(r.cap/100);update()};return
 }
 const saving=plan.total-test.total,early=test.end<plan.end
 const prior=trial?.r.balance
 trial={item,missing,r,test}
 $('save').disabled=false
 $('result').innerHTML='<div class="distribution"><div class="split"><div><div class="label dot">В основной долг</div><b>'+cash(r.body)+'</b></div><div class="right"><div class="label dot">Проценты</div><b>'+cash(r.fee)+'</b></div></div>'+track(100*r.body/amount)+'</div><div>'+
 line('Остаток долга',cash(r.balance),'Wallet')+
 line('Общая переплата',cash(test.total),'Percent')+
 line('Дата погашения',dateText(test.end),'CalendarCheck')+
 line(early?'Срок сократится':test.end===plan.end?'Срок':'Срок увеличится',early?period(test.end,plan.end):test.end===plan.end?'Без изменений':period(plan.end,test.end),'Clock3')+'</div>'+
 line(saving>=0?'Экономия на процентах':'Рост переплаты',cash(Math.abs(saving)),'PiggyBank','dark')+
 (missing.length?'<p>До этой даты учтены платежи по графику ('+missing.length+'). При сохранении их нужно подтвердить.</p>':'')+
 (r.carry?'<p>Останутся начисленные проценты '+cash(r.carry)+'.</p>':'')
 if(prior!=null)odometer(document.querySelector('#result .row .cash'),prior,r.balance,0,true)
}
$('date').oninput=update
$('amount').oninput=update
$('amount').onfocus=e=>e.target.select()
$('amount').onblur=e=>{if(trial)e.target.value=number(trial.item.amount/100)}
$('quick').onclick=e=>{
 const n=+e.target.dataset.add;if(!n)return
 $('amount').value=number((Number($('amount').value.replace(/\s/g,'').replace(',','.'))||0)+n);update()
}
function commit(items,msg,saved=false){
 try{localStorage.setItem(key,JSON.stringify(items))}catch{return alert('Не удалось сохранить. Проверьте доступ к памяти устройства.')}
 entries=items;modal.close();sync(saved);toast(msg)
 if(saved){
  window.scrollTo({top:0,behavior:reducedMotion.matches?'instant':'smooth'})
  $('toast').classList.add('saved')
  $('toast').insertAdjacentHTML('afterbegin',icon('Check'))
  $('hero').classList.add('pulse')
  setTimeout(()=>$('hero').classList.remove('pulse'),1100)
 }
}
$('save').onclick=()=>{
 if(!trial)return
 const {r,missing}=trial
 popup('Сохранить платёж?',line('Дата',dateText(r.date,true))+line('Сумма',cash(r.pay))+line('Остаток долга',cash(r.balance))+
 (missing.length?'<p>Подтвердите, что вы также внесли все эти платежи. Они попадут в историю.</p>'+missing.map(m=>line(dateText(m.date),cash(m.pay))).join(''):'')+
 '<p>Запись сохранится на этом устройстве. Деньги со счёта не списываются.</p><button class="primary" id="confirm">'+icon('Check')+(missing.length?'Сохранить все':'Сохранить')+'</button>')
 $('confirm').onclick=()=>{commit([...entries,...[...missing,r].map(x=>({date:x.date,amount:x.pay,id:crypto.randomUUID()}))],'Платёж сохранён',true)}
}
function display(){
 $('home').hidden=page!==0;$('list').hidden=!page
 document.querySelectorAll('nav button').forEach((el,i)=>el.classList.toggle('active',i===page))
 if(!page)return
 const history=page===2,rows=history?[...actual].reverse():plan.rows.filter(r=>r.auto)
 $('list').innerHTML='<h2>'+icon(history?'History':'CalendarDays')+(history?'История платежей':'График платежей')+'</h2>'+
 (history?line('Внесено',cash(actual.reduce((v,r)=>v+r.pay,0)))+line('Экономия за весь срок ≈',cash(original.total-plan.total)):line('Осталось платежей',rows.length)+line('Осталось внести',cash(rows.reduce((v,r)=>v+r.pay,0)))+line('Из них проценты',cash(rows.reduce((v,r)=>v+r.fee,0))))+
 rows.map((r,i)=>'<details><summary class="split"><div>'+dateText(r.date,true)+(r.id==='bank'?'<div class="label">Из графика банка</div>':'')+'</div><b>'+cash(r.pay)+' '+icon('ChevronDown')+'</b></summary>'+line('В основной долг',cash(r.body))+line('Проценты',cash(r.fee))+line('Остаток',cash(r.balance))+
 (i===0&&history&&entries.length?'<button class="wide" id="undo">'+icon('Trash2')+'Удалить последний платёж</button>':'')+
 (i===0&&!history?'<button class="wide" id="apply">Внести по графику</button>':'')+'</details>').join('')
 if($('undo'))$('undo').onclick=()=>{popup('Удалить платёж?',line(dateText(last.date),cash(last.pay))+'<button id="yes" class="wide">Удалить</button>');$('yes').onclick=()=>commit(entries.slice(0,-1),'Платёж удалён')}
 if($('apply'))$('apply').onclick=()=>{page=0;display();choose('planned');$('planned').scrollIntoView({block:'center'})}
}
document.querySelectorAll('nav button').forEach((el,i)=>el.onclick=()=>{page=i;display();window.scrollTo(0,0)})
function privacy(hide){document.body.classList.toggle('hide',hide);$('privacy').innerHTML=icon(hide?'EyeOff':'Eye');$('privacy').ariaLabel=hide?'Показать суммы':'Скрыть суммы';$('amount').type=hide?'password':'text'}
$('privacy').onclick=()=>privacy(!document.body.classList.contains('hide'))
privacy(false)
document.addEventListener('click',e=>{if(e.target.closest('.info'))popup('Как считаем',
 '<p>Проценты начисляются на остаток долга за каждый день с учётом длины года. Платёж сначала покрывает начисленные проценты, затем уменьшает долг.</p><p>Досрочный взнос сокращает срок. Ежемесячный платёж сохраняется. Взнос в день планового платежа засчитывается в него, в другие дни считается дополнительным. При неполной оплате в графике остаётся разница.</p><p>Переплата включает все проценты за срок кредита. Экономия нового платежа сравнивается с текущим графиком. Общая экономия приблизительная. Исходного графика нет. Для сравнения взяты 60 платежей по 17-м числам с '+dateText(loan.firstDue)+', последний — по остатку.</p>'+line('План банка',cash(startPlan.total))+line('Экономия после выписки',cash(startPlan.total-plan.total))+'<p>Расчёт без штрафов и комиссий. Фактические суммы и даты уточняйте в банке.</p>')})
$('settings').onclick=()=>{
 popup('Параметры кредита',line('Сумма кредита',cash(loan.principal))+line('Дата выдачи',dateText(loan.start))+line('Исходный срок','5 лет')+line('Ставка',String(loan.rate).replace('.',',')+'%')+line('Платёж',cash(loan.monthly))+line('Ближайший по графику',next?dateText(next.date):'—')+
 '<p>История хранится только на этом устройстве. Сохраняйте копию перед очисткой данных или переносом на другой телефон.</p><button class="wide" id="export">'+icon('Download')+'Скачать копию</button><button class="wide" id="import">'+icon('Upload')+'Восстановить из файла</button><input id="backup" type="file" accept=".json" hidden><div id="activation"></div>')
 $('export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({key,entries})],{type:'application/json'}));a.download='civic-'+last.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
 $('import').onclick=()=>$('backup').click()
 $('backup').onchange=async e=>{
 try{
  const data=JSON.parse(await e.target.files[0].text()),items=data.entries
  if(data.key!==key||!Array.isArray(items)||items.length>3000)throw Error()
  const clean=items.map(({amount,date},i)=>{
   if(!Number.isSafeInteger(amount)||amount<=0||typeof date!=='string'||date<(items[i-1]?.date||loan.initial)||date>loan.last||iso(date)!==date)throw Error()
   return {date,amount,id:crypto.randomUUID()}
  })
  const check=project(clean).rows.slice(1,1+clean.length)
  if(check.some((r,i)=>r.auto||r.pay!==clean[i].amount))throw Error()
  if(confirm('Заменить текущую историю копией? Добавленных платежей в копии — '+clean.length))commit(clean,'Копия восстановлена')
 }catch{alert('Файл повреждён или относится к другому кредиту.')}
 }
 if(typeof activate==='function')activate()
}
const mobile=matchMedia('(max-width:780px)')
function placeSave(){document.querySelector(mobile.matches?'.results':'.form').append($('save'))}
mobile.addEventListener('change',placeSave)
placeSave()
sync()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js')
