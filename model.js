// Денежные величины хранятся в копейках, даты — календарные без часового пояса.
const day=86400000,iso=d=>new Date(d).toISOString().slice(0,10)
function month(d,n=1){return iso(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1))}
function interest(balance,from,to){
 let sum=0
 for(let y=+from.slice(0,4);y<=+to.slice(0,4);y++){
  const start=Date.UTC(y,0,1),end=Date.UTC(y+1,0,1)
  const days=Math.max(0,Math.min(Date.parse(to),end-day)-Math.max(Date.parse(from),start-day))
  sum+=days/(end-start)
 }
 return Math.round(balance*loan.rate/100*sum)
}
function project(entries=[],original=false){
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
  const amount=due===loan.last||dueTotal<=loan.monthly-regular?dueTotal:loan.monthly-regular
  post(due,amount,null,true)
  regular=0
  due=month(due)
 }
 while(balance>0&&rows.length<entries.length+120)scheduled()
 return {rows,total,end:rows.at(-1).date}
}
