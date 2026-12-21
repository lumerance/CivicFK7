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
 let due=loan.next,regular=0
 for(const item of [...entries].sort((a,b)=>a.date.localeCompare(b.date))){
  while(due<item.date&&balance) scheduled()
  post(item.date,item.amount,item.id)
  if(item.date===due){
   regular+=item.amount
   if((regular>=loan.monthly&&due!==loan.last)||!balance){due=month(due);regular=0}
  }
 }
 function scheduled(){
  const dueTotal=balance+interest(balance,date,due)+carry
  // A partial payment on this date already counts towards the monthly budget.
  const available=monthlyBudget-regular
  const amount=due===loan.last?dueTotal:Math.min(dueTotal,available)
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
