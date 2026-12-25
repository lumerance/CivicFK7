const $=id=>document.getElementById(id), modal=document.querySelector('dialog')
const icon=n=>'<svg aria-hidden="true"><use href="#'+n+'"/></svg>'
const number=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2,minimumFractionDigits:Number.isInteger(n)?0:2}).replace(/(\d)(?=(\d{3})($|,))/g,'$1 ')
const cash=n=>'<span class="cash">'+number(n/100)+' ₽</span>'
const dateText=(s,long=false)=>long?new Date(s).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).replace(/ г\.$/,''):s.split('-').reverse().join('.')
const metric=(name,value)=>'<div><div class="label">'+name+'</div><b>'+value+'</b></div>'
const line=(name,value,i='',cls='')=>'<div class="row '+cls+'"><span>'+(i?icon(i):'')+name+'</span><b>'+value+'</b></div>'
const track=p=>'<div class="track"><i style="width:'+p+'%"></i></div>'
function period(from,to){
 let months=(+to.slice(0,4)-from.slice(0,4))*12+(+to.slice(5,7)-from.slice(5,7))
 if(months>0&&shiftMonths(from,months)>to)months--
 const days=(Date.parse(to)-Date.parse(shiftMonths(from,months)))/day
 return [months?months+' мес.':'',days?days+' дн.':''].join(' ').trim()
}
function parseAmount(value){
 const decimal=value.replace(/\s/g,'').replace(',','.')
 const cents=Math.round(Number(decimal)*100)
 return /^\d+(\.\d{0,2})?$/.test(decimal)&&Number.isSafeInteger(cents)?cents:0
}
const startPlan=project(),original=project([],true)
const key='civic.v1.'+loan.start+'.'+loan.principal
let entries=JSON.parse(localStorage.getItem(key)||'[]'),plan,actual,next,last,trial,page=0,mode='extra',timer
function popup(title,body){$('heading').textContent=title;$('content').innerHTML=body;modal.showModal()}
function toast(s){$('toast').textContent=s;$('toast').className='show';clearTimeout(timer);timer=setTimeout(()=>$('toast').className='',2600)}
$('close').onclick=()=>modal.close()
$('theme').onclick=()=>{
 applyTheme(document.documentElement.dataset.theme!=='dark')
 localStorage.setItem(themeKey,document.documentElement.dataset.theme)
}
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
 $('compare').disabled=$('targets').disabled=!next
 refreshMonthlyPlan()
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
 const d=$('date').value,amount=parseAmount($('amount').value)
 const isPlan=d===next?.date&&amount===next?.pay
 $('planned').classList.toggle('active',isPlan)
 $('extra').classList.toggle('active',!isPlan)
 $('formatted').textContent=d?dateText(d,true):'Выберите дату'
 const invalid=msg=>{$('result').innerHTML='<p>'+msg+'</p>';$('save').disabled=true;trial=null}
 if(!next)return invalid('Кредит погашен. Все платежи можно посмотреть в истории.')
 if(!d||d<last.date||d>plan.end)return invalid('Выберите дату с '+dateText(last.date)+' по '+dateText(plan.end)+'.')
 if(!amount)return invalid('Укажите сумму больше нуля с точностью до копеек.')
 const item={date:d,amount}
 const {forecast:test,payment:r}=projectPayment(entries,d,amount)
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
const scenarioAmounts=['20 000','50 000','100 000']

function openPlanner(compare){
 const amounts=compare?scenarioAmounts.map((value,index)=>
  '<article class="scenario" aria-label="Вариант '+(index+1)+'">'+
  '<label class="field"><span>Сумма досрочно</span><input id="scenario-'+index+'" type="'+
  (document.body.classList.contains('hide')?'password':'text')+
  '" inputmode="decimal" autocomplete="off" maxlength="15"><b>₽</b></label>'+
  '<div class="scenario-result" id="option-'+index+'" aria-live="polite"></div></article>'
 ).join(''):''
 popup(compare?'Сравнить суммы':'Сократить срок',
  '<label class="field planner-date">'+icon('CalendarDays')+'<span>Дата взноса</span>'+
  '<strong id="planner-formatted"></strong>'+icon('ChevronDown')+
  '<input id="planner-date" type="date" aria-label="Дата взноса"></label>'+
  '<div class="planner-baseline">'+line('Погашение по текущему графику',dateText(plan.end))+'</div>'+
  '<p id="planner-note" class="planner-note" hidden></p>'+
  (compare?'<div class="scenario-list" tabindex="0" role="region" aria-label="Три варианта платежа">'+amounts+'</div>':
   '<p class="planner-intro">Минимальные суммы для погашения на 1–6 месяцев раньше. Нажмите на сумму, чтобы подставить её в расчёт.</p>'+
   '<div id="target-list" aria-live="polite"></div>'))

 const dateInput=$('planner-date')
 dateInput.min=last.date
 dateInput.max=plan.end
 const selectedDate=$('date').value
 dateInput.value=selectedDate>=last.date&&selectedDate<=plan.end?selectedDate:next.date
 let regular,limit

 function useAmount(extra){
  $('date').value=dateInput.value
  $('amount').value=number((extra+regular)/100)
  update()
  modal.close()
  $('date').scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'})
 }

 function renderScenario(index){
  const extra=parseAmount($('scenario-'+index).value)
  const result=$('option-'+index)
  if(limit==null||!extra||extra>limit){
   const message=limit==null?'Выберите дату в пределах графика.':
    limit===0?'В этот день остаток погашается плановым платежом.':
    !extra?'Введите сумму больше нуля.':'Для полного погашения достаточно '+cash(limit)+' сверх графика.'
   result.innerHTML='<p>'+message+'</p>'
   return
  }
  const {forecast,payment}=projectPayment(entries,dateInput.value,extra+regular)
  const saving=plan.total-forecast.total
  result.innerHTML=line('Остаток после взноса',cash(payment.balance))+
   line('Дата погашения',dateText(forecast.end))+
   line(forecast.end>plan.end?'Срок увеличится':'Срок сократится',
    forecast.end===plan.end?'Без изменений':period(...[forecast.end,plan.end].sort()))+
   line(saving<0?'Рост переплаты':'Экономия на процентах',cash(Math.abs(saving)))+
   '<button class="wide planner-use">Подставить сумму '+icon('ArrowRight')+'</button>'
  result.querySelector('button').onclick=()=>useAmount(extra)
 }

 function renderDate(){
  const date=dateInput.value
  const valid=date>=dateInput.min&&date<=dateInput.max
  $('planner-formatted').textContent=date?dateText(date,true):'Выберите дату'
  limit=null
  const notes=[]
  if(valid){
   regular=plan.rows.find(row=>row.auto&&row.date===date)?.pay??0
   const {forecast,payment}=projectPayment(entries,date,Infinity)
   limit=payment.cap-regular
   if(regular)notes.push('Суммы указаны сверх планового платежа '+cash(regular)+' в этот день.')
   if(forecast.rows.some(row=>row.auto&&row.date<date)){
    notes.push('Платежи по графику до выбранной даты учтены.')
   }
  }
  $('planner-note').innerHTML=notes.join(' ')
  $('planner-note').hidden=!notes.length
  if(compare){
   scenarioAmounts.forEach((_,index)=>renderScenario(index))
   return
  }
  const list=$('target-list')
  if(!valid){
   list.innerHTML='<p>Выберите дату в пределах графика.</p>'
   return
  }
  const targets=minimumExtraPayments(entries,plan,date,regular,limit)
  list.innerHTML=targets.map(({months,target,extra,end})=>{
   const title='На '+months+' '+(months===1?'месяц':months<5?'месяца':'месяцев')
   const goal='<span class="target-goal"><b>'+title+'</b><small>'+
    (extra===null?'Внести не позднее '+dateText(target):'Погашение '+dateText(end))+'</small></span>'
   return extra===null?'<div class="target-row">'+goal+'<span class="target-empty">—</span></div>':
    '<button class="target-row" data-extra="'+extra+'">'+goal+
    '<span class="target-value">'+cash(extra)+icon('ChevronRight')+'</span></button>'
  }).join('')
  list.querySelectorAll('button').forEach(button=>{
   button.onclick=()=>useAmount(Number(button.dataset.extra))
  })
 }

 dateInput.oninput=renderDate
 if(compare){
  scenarioAmounts.forEach((value,index)=>{
   const input=$('scenario-'+index)
   input.value=value
   input.oninput=()=>{
    scenarioAmounts[index]=input.value
    renderScenario(index)
   }
   input.onblur=()=>{
    const cents=parseAmount(input.value)
    if(cents)scenarioAmounts[index]=input.value=number(cents/100)
   }
  })
 }
 renderDate()
}
$('compare').onclick=()=>openPlanner(true)
$('targets').onclick=()=>openPlanner(false)

const budgetKey=key+'.monthly'
let budget=Number(localStorage.getItem(budgetKey))||0

function refreshMonthlyPlan(){
 refreshCountdown()
 $('monthly').disabled=!next
 const summary=$('monthly-summary')
 if(!next||!budget){
  summary.textContent=next?'Дата закрытия':'Кредит закрыт'
  return
 }
 const forecast=project(entries,false,budget)
 summary.innerHTML=cash(budget)+' → '+dateText(forecast.end)
}

$('monthly').onclick=()=>{
 const minimum=Math.min(loan.monthly,next.cap)
 popup('Ежемесячный план',
  '<div class="switch"><button id="by-amount" class="active">По сумме</button><button id="by-date">По дате</button></div>'+
  '<label class="field planner-date" id="deadline-field" hidden><span>Закрыть к</span><strong id="deadline-label"></strong>'+icon('CalendarDays')+
  '<input type="date" id="deadline" aria-label="Закрыть к"></label>'+
  '<label class="field budget-field"><span>Всего в месяц</span>'+
  '<input id="budget" inputmode="decimal" autocomplete="off" maxlength="15" aria-label="Всего в месяц"><b>₽</b></label>'+
  '<p class="planner-note">Включая обязательный платёж. Расчёт с '+dateText(next.date)+' по датам графика.</p>'+
  '<div id="budget-result" aria-live="polite"></div>'+
  '<button class="primary" id="remember-budget">Запомнить план</button>'+
  (budget?'<button class="wide" id="clear-budget">Убрать план</button>':''))
 const input=$('budget')
 if(document.body.classList.contains('hide'))input.type='password'
 input.value=number((budget||Math.min(next.cap,Math.max(loan.monthly,5000000)))/100)
 const deadline=$('deadline')
 deadline.min=next.date
 deadline.max=plan.end
 deadline.value=budget?project(entries,false,budget).end:shiftMonths(plan.end,-12)
 if(deadline.value<next.date)deadline.value=next.date
 let reverse=false
 function switchMode(byDate){
  reverse=byDate
  $('deadline-field').hidden=!reverse
  input.parentElement.hidden=reverse
  $('by-date').classList.toggle('active',reverse)
  $('by-amount').classList.toggle('active',!reverse)
  calculate()
 }
 $('by-amount').onclick=()=>switchMode(false)
 $('by-date').onclick=()=>switchMode(true)
 deadline.oninput=calculate
 let amount
 function calculate(){
  $('deadline-label').textContent=deadline.value?dateText(deadline.value,true):'Выберите дату'
  if(reverse&&(!deadline.value||!deadline.validity.valid)){
   $('budget-result').innerHTML='<p>Выбери дату с '+dateText(next.date)+' по '+dateText(plan.end)+'.</p>'
   $('remember-budget').disabled=true
   return
  }
  amount=reverse?budgetForDeadline(entries,plan,deadline.value):parseAmount(input.value)
  const result=$('budget-result')
  $('remember-budget').disabled=amount<minimum
  if(amount<minimum){
   result.innerHTML='<p>Укажи не меньше '+cash(minimum)+' в месяц, чтобы покрыть платёж по графику.</p>'
   return
  }
  const forecast=project(entries,false,amount)
  const upcoming=forecast.rows.filter(row=>row.auto)
  const final=upcoming.at(-1)
  const saved=plan.total-forecast.total
  result.innerHTML='<div class="payoff">'+(reverse?metric('Минимум в месяц',cash(amount)):metric('Прогноз закрытия',dateText(forecast.end,true)))+'</div>'+
   (reverse?line('Закрытие по графику взносов',dateText(forecast.end))+line('Сверх обычного платежа',cash(Math.max(0,amount-loan.monthly))):'')+
   line('Осталось платежей',upcoming.length)+
   line('Сокращение срока',forecast.end<plan.end?period(forecast.end,plan.end):'Без изменений')+
   (upcoming.length>1&&upcoming[0].pay!==amount?line('Ближайший взнос',cash(upcoming[0].pay)):'')+
   line('Последний взнос',cash(final.pay))+
   line('Переплата за весь срок',cash(forecast.total))+
   line('Экономия на процентах',cash(saved))+
   (final.pay>amount?'<p>По графику последний взнос больше указанного бюджета.</p>':'')
 }
 input.onfocus=()=>input.select()
 input.oninput=calculate
 input.onblur=()=>{if(parseAmount(input.value))input.value=number(parseAmount(input.value)/100)}
 function remember(amount){
  try{
   if(amount)localStorage.setItem(budgetKey,String(amount))
   else localStorage.removeItem(budgetKey)
  }catch{
   alert('Не удалось сохранить план на устройстве.')
   return
  }
  budget=amount
  refreshMonthlyPlan()
  if(page===3)renderAnalytics()
  modal.close()
  toast(amount?'План сохранён':'План убран')
 }
 $('remember-budget').onclick=()=>remember(amount)
 if(budget)$('clear-budget').onclick=()=>remember(0)
 calculate()
}

function commit(items,msg,saved=false){
 try{localStorage.setItem(key,JSON.stringify(items))}catch{return alert('Не удалось сохранить. Проверьте доступ к памяти устройства.')}
 const before=saved?achievements().filter(goal=>goal.done).map(goal=>goal.title):[]
 entries=items;modal.close();sync(saved)
 const unlocked=saved?achievements().filter(goal=>goal.done&&!before.includes(goal.title)):[]
 toast(unlocked.length?msg+' · '+unlocked.map(goal=>goal.title).join(' · '):msg)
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
 $('home').hidden=page!==0
 $('hero').hidden=page===3
 $('list').hidden=page!==1&&page!==2
 $('analytics').hidden=page!==3
 document.querySelectorAll('nav button').forEach((el,i)=>el.classList.toggle('active',i===page))
 if(page===3)return renderAnalytics()
 if(!page)return
 const history=page===2,rows=history?[...actual].reverse():plan.rows.filter(r=>r.auto)
 $('list').innerHTML='<h2>'+icon(history?'History':'CalendarDays')+(history?'История платежей':'График платежей')+'</h2>'+
 (history?line('Внесено',cash(actual.reduce((v,r)=>v+r.pay,0)))+line('Экономия за весь срок ≈',cash(original.total-plan.total)):line('Осталось платежей',rows.length)+line('Осталось внести',cash(rows.reduce((v,r)=>v+r.pay,0)))+line('Из них проценты',cash(rows.reduce((v,r)=>v+r.fee,0))))+
 rows.map((r,i)=>'<details><summary class="split"><div>'+dateText(r.date,true)+(r.id==='bank'||entries.some(item=>item.id===r.id&&item.schedule)?'<div class="label">Из графика банка</div>':'')+'</div><b>'+cash(r.pay)+' '+icon('ChevronDown')+'</b></summary>'+line('В основной долг',cash(r.body))+line('Проценты',cash(r.fee))+line('Остаток',cash(r.balance))+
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
 '<p>Проценты начисляются на остаток долга за каждый день с учётом длины года. Платёж сначала покрывает начисленные проценты, затем уменьшает долг.</p><p>Досрочный взнос сокращает срок. Ежемесячный платёж сохраняется. Взнос в день планового платежа засчитывается в него. Для досрочных взносов в другие дни расчёт предполагает сохранение ближайшего платежа. Обнулённые платежи и особый последний взнос учитываются при загрузке уточнённого графика. При неполной оплате в графике остаётся разница.</p><p>Переплата включает все проценты за срок кредита. Экономия нового платежа сравнивается с текущим графиком. Общая экономия приблизительная. Исходного графика нет. Для сравнения взяты 60 платежей по 17-м числам с '+dateText(loan.firstDue)+', последний — по остатку.</p>'+line('План банка',cash(startPlan.total))+line('Экономия после выписки',cash(startPlan.total-plan.total))+'<p>Расчёт без штрафов и комиссий. Фактические суммы и даты уточняйте в банке.</p>')})
$('settings').onclick=()=>{
 popup('Параметры кредита',line('Сумма кредита',cash(loan.principal))+line('Дата выдачи',dateText(loan.start))+line('Исходный срок','5 лет')+line('Ставка',String(loan.rate).replace('.',',')+'%')+line('Платёж',cash(loan.monthly))+line('Ближайший по графику',next?dateText(next.date):'—')+
 '<button class="wide" id="reconcile">'+icon('CalendarCheck')+'Сверить с банком</button>'+
 '<input id="statement" type="file" accept=".json,application/json" hidden>'+
 '<p>История хранится только на этом устройстве. Сохраняйте копию перед очисткой данных или переносом на другой телефон.</p><button class="wide" id="export">'+icon('Download')+'Скачать копию</button><button class="wide" id="import">'+icon('Upload')+'Восстановить из файла</button><input id="backup" type="file" accept=".json" hidden><div id="activation"></div>')
 $('reconcile').onclick=()=>$('statement').click()
 $('statement').onchange=async event=>{
  const file=event.target.files[0]
  if(!file)return
  try{
   const data=JSON.parse(await file.text())
   const merged=statementHistory(data,entries)
   const cutoff=data.statement.at(-1)
   const message='Обновить историю по '+dateText(cutoff.date)+' включительно? Более поздние записи сохранятся. Следующий платёж по выписке — '+dateText(cutoff.schedule.next)+', последний — '+dateText(cutoff.schedule.last)+'.'
   if(confirm(message))commit(merged,'График обновлён')
  }catch{
   alert('Проверь JSON с графиком банка и более поздние платежи. История сохранена без изменений.')
  }
  event.target.value=''
 }
 $('export').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({key,entries})],{type:'application/json'}));a.download='civic-'+last.date+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
 $('import').onclick=()=>$('backup').click()
 $('backup').onchange=async e=>{
 try{
  const data=JSON.parse(await e.target.files[0].text()),items=data.entries
  if(data.key!==key||!Array.isArray(items)||items.length>3000)throw Error()
  const clean=validateHistory(items)
  if(confirm('Заменить текущую историю копией? Добавленных платежей в копии — '+clean.length))commit(clean,'Копия восстановлена')
 }catch{alert('Файл повреждён или относится к другому кредиту.')}
 }
 if(typeof activate==='function')activate()
}
const mobile=matchMedia('(max-width:780px)')
function placeSave(){document.querySelector(mobile.matches?'.results':'.form').append($('save'))}
mobile.addEventListener('change',placeSave)
placeSave()
$('count-strip').onclick=()=>document.querySelector('[data-page="3"]').click()
sync()
startAnalyticsClock()
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js')
