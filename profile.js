const storageKey='CivicFK7.local.profile.v2'
let loan=JSON.parse(localStorage.getItem(storageKey)||'null')
const gate=document.getElementById('gate')
function launch(){
 gate.close()
 document.body.classList.remove('locked')
 const script=document.createElement('script')
 script.src='main.js'
 document.body.append(script)
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')
if(loan)launch()
else{
 gate.showModal()
 gate.oncancel=e=>e.preventDefault()
 document.getElementById('file').onchange=async e=>{
  try{
   const data=JSON.parse(await e.target.files[0].text())
   for(const k of ['start','initial','firstDue','next','last']){
    if(typeof data[k]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data[k])||iso(data[k])!==data[k])throw Error()
   }
   for(const k of ['principal','paid','monthly'])if(!Number.isSafeInteger(data[k])||data[k]<=0)throw Error()
   if(!Number.isFinite(data.rate)||data.rate<=0||data.rate>100||data.start>=data.initial||data.initial>=data.next||data.next>=data.last||data.paid>data.principal)throw Error()
   loan=data
   const plan=project()
   if(plan.rows.at(-1).balance!==0||plan.end!==data.last||plan.rows.at(-1).pay!==data.final)throw Error()
   localStorage.setItem(storageKey,JSON.stringify(data))
   launch()
  }catch{
   e.target.value=''
   document.getElementById('hint').textContent='Не удалось открыть профиль. Выберите исходный файл кредита в формате JSON и разрешите хранение данных сайта.'
  }
 }
}
