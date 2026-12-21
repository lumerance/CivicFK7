function localDate(now=new Date()){
 return iso(now.getTime()-now.getTimezoneOffset()*60000)
}

function daysLabel(count){
 const lastDigit=count%10
 const suffix=count%100>=11&&count%100<=14?'дней':
  lastDigit===1?'день':lastDigit>=2&&lastDigit<=4?'дня':'дней'
 return number(count)+' '+suffix
}

function monthlyForecast(){
 return budget&&next?project(entries,false,budget):plan
}

function daysRemaining(end){
 return Math.max(0,(Date.parse(end)-Date.parse(localDate()))/day)
}

function refreshCountdown(){
 const forecast=monthlyForecast()
 const days=daysRemaining(forecast.end)
 const title=next?'До свободы':'Кредит закрыт'
 const time=next?daysLabel(days)+' · ':''
 $('count-strip').innerHTML=icon('Clock3')+title+'<strong>'+time+dateText(forecast.end)+'</strong>'+icon('ChevronRight')
}

function achievements(){
 const progress=(loan.principal-last.balance)/loan.principal
 return [
  {title:'Первый платёж',done:actual.length>0,icon:'Banknote'},
  {title:'Долг меньше миллиона',done:last.balance<100000000,icon:'TrendingDown'},
  ...[25,50,75].map(percent=>({
   title:'Погашено '+percent+'%',done:progress>=percent/100,icon:'Percent'
  })),
  {title:'Экономия ≈ 100 000 ₽ или больше',done:original.total-plan.total>=10000000,icon:'PiggyBank'},
  {title:'Остался год или меньше',done:plan.end<=shiftMonths(localDate(),12),icon:'CalendarCheck'},
  {title:'Кредит погашен',done:!last.balance,icon:'Check'}
 ]
}

function updateInterestClock(now){
 const today=localDate(now)
 const year=now.getFullYear()
 const length=(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/day
 const daily=last.balance*loan.rate/100/length
 const seconds=now.getHours()*3600+now.getMinutes()*60+now.getSeconds()
 $('accrued').textContent=number(Math.round(daily*seconds/86400)/100)+' ₽'
 if($('rates').dataset.date!==today){
  $('rates').dataset.date=today
  $('rates').innerHTML=metric('За сутки',cash(Math.round(daily)))+
   metric('За час',cash(Math.round(daily/24)))+metric('За минуту',cash(Math.round(daily/1440)))
 }
}

function startAnalyticsClock(){
 let today=localDate()
 function tick(){
  if(document.hidden)return
  const now=new Date()
  if(today!==localDate(now)){
   today=localDate(now)
   refreshCountdown()
   if(page===3)renderAnalytics()
  }
  if(page===3)updateInterestClock(now)
 }
 document.addEventListener('visibilitychange',tick)
 setInterval(tick,1000)
}

function renderAnalytics(){
 const forecast=monthlyForecast()
 const paid=actual.reduce((total,row)=>total+row.pay,0)
 const principal=loan.principal-last.balance
 const fees=paid-principal
 const activeMonths=new Set(actual.map(row=>row.date.slice(0,7))).size
 const largest=Math.max(...actual.map(row=>row.pay))
 const goals=achievements()
 const complete=goals.filter(goal=>goal.done).length
 const days=daysRemaining(forecast.end)
 $('analytics').innerHTML=`
  <section class="card freedom">
   <div><div class="label">${next?'До свободы':'Кредит закрыт'}</div>
    <strong>${next?daysLabel(days):dateText(last.date)}</strong>
    <div>${next?dateText(forecast.end,true)+(budget?'<br>'+cash(budget)+' в месяц':' · по графику'):'Долг погашен полностью'}</div>
   </div>
   ${next?'<button id="goal-date">'+icon('CalendarClock')+'Моя дата</button>':''}
  </section>
  <div class="insight-grid">
   <section class="card debt-chart">
    <h2>${icon('TrendingDown')}Остаток долга</h2>
    <div class="split chart-values">
     <div>${metric(budget&&next?'Мой план':'Мой график','<span id="my-value"></span>')}</div>
     <div class="right">${metric('График из PDF','<span id="bank-value"></span>')}</div>
    </div>
    <div class="plot">
     <svg id="curves" aria-hidden="true" viewBox="0 0 320 144" preserveAspectRatio="none"></svg>
     <input id="chart-slider" type="range" min="0" step="1" aria-label="Дата на графике долга">
    </div>
    <div class="split chart-dates"><span>${loan.start.slice(0,4)}</span><output id="chart-date"></output><span>${startPlan.end.slice(0,4)}</span></div>
    <div class="label">Проведи по графику, чтобы увидеть остаток на дату платежа.</div>
   </section>
   <section class="card interest-card">
    <h2>${icon('Clock3')}Стоимость дня</h2>
    <div class="payoff"><span class="label">С начала суток ≈</span><b class="cash" id="accrued"></b></div>
    <div id="rates"></div>
    <p>Оценка по последнему сохранённому остатку. Проценты за сутки распределены равномерно по местному времени.</p>
   </section>
   <section class="card">
    <h2>${icon('ChartNoAxesCombined')}Статистика<button class="info" aria-label="Об экономии">${icon('Info')}</button></h2>
    ${line('Всего внесено',cash(paid))}
    ${track(100*principal/paid)}
    ${line('В основной долг',cash(principal))}
    ${line('На проценты · '+(100*fees/paid).toFixed(1).replace('.',',')+'%',cash(fees))}
    ${line('Среднее за месяц со взносами',cash(Math.round(paid/activeMonths)))}
    ${line('Самый крупный взнос',cash(largest))}
    ${line('Экономия за весь срок ≈',cash(original.total-plan.total))}
   </section>
   <section class="card">
    <h2>${icon('CalendarCheck')}Достижения <span class="tally">${complete} / ${goals.length}</span></h2>
    ${goals.map(goal=>'<div class="milestone '+(goal.done?'reached':'')+'">'+icon(goal.icon)+
     goal.title+'<span aria-label="'+(goal.done?'Достигнуто':'Впереди')+'">'+(goal.done?icon('Check'):'')+'</span></div>').join('')}
   </section>
  </div>`
 if(next)$('goal-date').onclick=()=>{
  $('monthly').click()
  $('by-date').click()
 }
 renderDebtChart(forecast)
 updateInterestClock(new Date())
}

function renderDebtChart(forecast){
 const dates=[...new Set([loan.start,...forecast.rows.map(row=>row.date),...startPlan.rows.map(row=>row.date)])].sort()
 const start=Date.parse(loan.start)
 const span=Date.parse(dates.at(-1))-start
 const x=date=>320*(Date.parse(date)-start)/span
 const y=value=>7+130*(1-value/loan.principal)
 function balances(rows){
  const values=new Map(rows.map(row=>[row.date,row.balance]))
  let balance=loan.principal
  return dates.map(date=>balance=values.get(date)??balance)
 }
 const mine=balances(forecast.rows)
 const bank=balances(startPlan.rows)
 // The principal changes only when a payment posts.
 function path(values){
  return 'M0 7'+dates.map((date,i)=>'H'+x(date)+'V'+y(values[i])).join('')
 }
 $('curves').innerHTML=`
  <path class="guides" d="M0 7H320 M0 72H320 M0 137H320"/>
  <path d="${path(mine)} L320 137 H0Z" fill="currentColor" opacity=".055" stroke="none"/>
  <path d="${path(bank)}" class="bank-line"/>
  <path d="${path(mine)}" stroke-width="2.4"/>
  <g id="cursor"><path d="M0 1V143" stroke-width="1"/><circle id="point" r="4" fill="currentColor"/></g>`
 const slider=$('chart-slider')
 slider.max=dates.length-1
 function show(i){
  slider.value=i
  $('chart-date').textContent=dateText(dates[i],true)
  $('my-value').innerHTML=cash(mine[i])
  $('bank-value').innerHTML=cash(bank[i])
  $('cursor').setAttribute('transform','translate('+x(dates[i])+' 0)')
  $('point').setAttribute('cy',y(mine[i]))
  slider.setAttribute('aria-valuetext',dateText(dates[i])+', остаток '+number(mine[i]/100)+' ₽')
 }
 slider.oninput=()=>show(+slider.value)
 function select(event){
  const box=slider.getBoundingClientRect()
  const at=320*(event.clientX-box.left)/box.width
  const index=dates.findIndex(date=>x(date)>=at)
  if(index<0)return show(dates.length-1)
  show(index&&at-x(dates[index-1])<x(dates[index])-at?index-1:index)
 }
 slider.onpointerdown=event=>{
  event.preventDefault()
  slider.setPointerCapture(event.pointerId)
  select(event)
 }
 slider.onpointermove=event=>{if(slider.hasPointerCapture(event.pointerId))select(event)}
 show(dates.indexOf(last.date))
}
