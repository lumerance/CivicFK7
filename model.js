// Денежные величины хранятся в копейках, даты — календарные без часового пояса.
const day=86400000,iso=d=>new Date(d).toISOString().slice(0,10)
function month(d,n=1){return iso(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1))}
function shiftMonths(date,count){
 const first=month(date,count)
 const daysInMonth=(Date.parse(month(first))-Date.parse(first))/day
 const dateOfMonth=Math.min(Number(date.slice(8)),daysInMonth)
 return first.slice(0,8)+String(dateOfMonth).padStart(2,'0')
}
function interest(balance,from,to){
 let sum=0
 for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++){
  const start=Date.UTC(y,0,1),end=Date.UTC(y+1,0,1)
  const days=Math.max(0,Math.min(Date.parse(to),end-day)-Math.max(Date.parse(from),start-day))
  sum+=days/(end-start)
 }
 return Math.round(balance*loan.rate/100*sum)
}
function project(entries=[],original=false,monthlyBudget=loan.monthly){
 let balance=loan.principal,date=loan.start,carry=0,total=0,rows=[]
 function post(d,amount,id,auto=false){
  const accrued=interest(balance,date,d)+carry,cap=balance+accrued
  const pay=Math.min(amount,cap),fee=Math.min(accrued,pay),body=pay-fee
  carry=accrued-fee
  total+=fee
  balance-=body
  date=d
  rows.push({date,pay,fee,body,balance,cap,id,auto,carry})
 }
 if(original){
  for(let i=0;i<60&&balance;i++){
   const d=month(loan.firstDue,i).slice(0,8)+loan.firstDue.slice(8)
   post(d,i===59?Infinity:loan.monthly,'original')
  }
  return {rows,total,end:date}
 }
 post(loan.initial,loan.paid,'bank')
 let due=loan.next,regular=0,maturity=loan.last
 for(const item of [...entries].sort((a,b)=>a.date.localeCompare(b.date))){
  while(due<item.date&&balance) scheduled()
  post(item.date,item.amount,item.id)
  // A revised statement can waive a due date and set a larger final installment.
  // Leave the interest start date at the actual payment, even across a waived month.
  if(item.schedule){
   due=item.schedule.next
   maturity=item.schedule.last
   regular=0
  }else if(item.date===due){
   regular+=item.amount
   if((regular>=loan.monthly&&due!==maturity)||!balance){due=month(due);regular=0}
  }
 }
 function scheduled(){
  const dueTotal=balance+interest(balance,date,due)+carry
  // A partial payment on this date already counts towards the monthly budget.
  const available=monthlyBudget-regular
  const amount=due===maturity?dueTotal:Math.min(dueTotal,available)
  post(due,amount,null,true)
  regular=0
  due=month(due)
 }
 while(balance>0&&rows.length<entries.length+120)scheduled()
 return {rows,total,end:rows.at(-1).date}
}

function projectPayment(entries,date,amount){
 const item={date,amount,id:Symbol('preview')}
 const forecast=project([...entries,item])
 return {forecast,payment:forecast.rows.find(row=>row.id===item.id)}
}

function minimumExtraPayments(entries,current,date,regular,limit){
 const projections=new Map()
 function simulate(extra){
  if(!projections.has(extra)){
   projections.set(extra,projectPayment(entries,date,extra+regular).forecast.end)
  }
  return projections.get(extra)
 }
 return Array.from({length:6},(_,index)=>{
  const months=index+1
  const target=shiftMonths(current.end,-months)
  // Even a full payoff cannot move the end date before the payment date.
  if(date>target||limit<1)return {months,target,extra:null}
  let low=1,high=limit
  while(low<high){
   const middle=Math.floor((low+high)/2)
   if(simulate(middle)<=target)high=middle
   else low=middle+1
  }
  return {months,target,extra:low,end:simulate(low)}
 })
}

// Search in kopecks, including the potentially larger final bank installment.
function budgetForDeadline(entries,current,deadline){
 const first=current.rows.find(row=>row.auto)
 const alreadyPaid=entries.reduce((sum,item)=>item.date===first.date?sum+item.amount:sum,0)
 let high=first.cap+alreadyPaid
 let low=Math.min(high,loan.monthly)
 while(low<high){
  const mid=Math.floor((low+high)/2)
  const forecast=project(entries,false,mid)
  const final=forecast.rows.at(-1)
  const finalTotal=final.pay+(final.date===first.date?alreadyPaid:0)
  if(forecast.end<=deadline&&finalTotal<=mid)high=mid
  else low=mid+1
 }
 return low
}

function validateHistory(items){
 if(!Array.isArray(items)||items.length>3000)throw Error('Invalid history')
 const clean=[]
 for(const item of items){
  const {date,amount,schedule}=item
  if(!Number.isSafeInteger(amount)||amount<=0||typeof date!=='string'||
     date<(clean.at(-1)?.date||loan.initial)||date>loan.last||iso(date)!==date)throw Error('Invalid payment')
  const entry={date,amount,id:crypto.randomUUID()}
  clean.push(entry)
  if(schedule){
   const {next,last,final,balance}=schedule
   for(const due of [next,last]){
    if(typeof due!=='string'||!/^\d{4}-\d{2}-01$/.test(due)||iso(due)!==due)throw Error('Invalid date')
   }
   if(next<=date||last<next||last>loan.last)throw Error('Invalid schedule')
   entry.schedule={next,last,final,balance}
   const revised=project(clean)
   const future=revised.rows.filter(row=>row.auto)
   if(future[0]?.date!==next||revised.end!==last||future.at(-1)?.pay!==final||
      revised.rows[clean.length]?.balance!==balance)throw Error('Schedule mismatch')
  }
 }
 const payments=project(clean).rows.slice(1,1+clean.length)
 if(payments.some((row,i)=>row.auto||row.pay!==clean[i].amount))throw Error('History mismatch')
 return clean
}

function statementHistory(data,existing){
 for(const field of ['principal','rate','start','initial','paid','firstDue','next','monthly','last','final']){
  if(data[field]!==loan[field])throw Error('Different loan')
 }
 const cutoff=data.statement.at(-1)
 if(!cutoff?.schedule)throw Error('Missing schedule')
 const later=existing.filter(item=>item.date>cutoff.date)
 return validateHistory([...data.statement,...later])
}
